import logging
import time

from google import genai
from google.genai import errors, types
from pydantic import BaseModel, ValidationError

from app.config import settings

logger = logging.getLogger(__name__)

RETRYABLE_CODES = {429, 500, 503, 504}
RETRY_WAITS = [2, 5, 10]  # seconds to wait before retry 1 and retry 2
MAX_QUESTIONS = 10


class GeminiBusyError(Exception):
    """Gemini kept failing with temporary errors on every model we tried."""


class GeminiBadOutputError(Exception):
    """Gemini answered, but not in a usable format."""


class DraftQuestion(BaseModel):
    question: str
    choices: list[str]
    correct_index: int
    rationale: str


class DraftQuestionList(BaseModel):
    questions: list[DraftQuestion]


PROMPT_TEMPLATE = """You are helping a nursing student review her own study material.
The image is a screenshot or photo of lecture notes, slides, or an existing practice question.

{count_instruction}

Rules:
- Each question has exactly 4 choices, with exactly one correct answer.
- Wrong choices must be plausible, distinct, and clearly wrong (for notes, wrong according to the image; if a shown question has fewer than 4 choices, add plausible distractors to make 4).
- Do not put letters or numbers like "A." in front of the choices.
- correct_index is the 0-based position of the correct choice. Vary it across questions when generating multiple.
- rationale is 1 to 3 sentences explaining why the answer is correct.
- Write in the same language as the image.
- If the image is unreadable or has no study content, return an empty list.
"""


def _build_prompt(num_questions: int | None) -> str:
    if num_questions is None:
        instruction = (
            f"Decide how many multiple-choice questions to create based on the content shown (from 1 up to {MAX_QUESTIONS}):\n"
            f"- If the image is lecture notes or slides: create as many non-overlapping questions as the distinct testable facts genuinely support (e.g., 1-3 for brief notes, more for dense notes, up to {MAX_QUESTIONS}). Base every question and answer ONLY on facts shown in the image; do not add outside facts or pad with repetitive questions.\n"
            f"- If the image shows existing practice/quiz question(s): extract each question shown (e.g., 1 draft if there is 1 question in the image, up to {MAX_QUESTIONS}) instead of inventing extra questions. If the correct answer or rationale is shown in the image, follow it; if the question is unanswered, select the most clinically accurate answer and explain why concisely."
        )
    else:
        instruction = (
            f"Write {num_questions} multiple-choice questions based ONLY on facts shown in the image. "
            "Do not add outside facts."
        )
    return PROMPT_TEMPLATE.format(count_instruction=instruction)


def _call_model(
    client: genai.Client,
    model: str,
    image_bytes: bytes,
    mime_type: str,
    num_questions: int | None,
) -> str | None:
    response = client.models.generate_content(
        model=model,
        contents=[
            types.Part.from_bytes(data=image_bytes, mime_type=mime_type),
            _build_prompt(num_questions),
        ],
        config=types.GenerateContentConfig(
            response_mime_type="application/json",
            response_schema=DraftQuestionList,
            temperature=0.3,
        ),
    )
    return response.text


def _call_with_retry(client, model, image_bytes, mime_type, num_questions):
    for attempt in range(len(RETRY_WAITS) + 1):
        try:
            return _call_model(client, model, image_bytes, mime_type, num_questions)
        except errors.APIError as exc:
            code = getattr(exc, "code", None)
            message = str(getattr(exc, "message", exc))
            logger.warning(
                "Gemini call failed: model=%s attempt=%d code=%s message=%s",
                model,
                attempt + 1,
                code,
                message,
            )
            daily_quota_used_up = code == 429 and "per day" in message.lower()
            if (
                daily_quota_used_up
                or code not in RETRYABLE_CODES
                or attempt == len(RETRY_WAITS)
            ):
                raise
            time.sleep(RETRY_WAITS[attempt])


def _clean(
    drafts: DraftQuestionList, num_questions: int | None
) -> list[DraftQuestion]:
    cap = num_questions if num_questions is not None else MAX_QUESTIONS
    cleaned: list[DraftQuestion] = []
    for draft in drafts.questions:
        question = draft.question.strip()
        choices = [c.strip() for c in draft.choices]
        if not question or any(not c for c in choices):
            continue
        if not 2 <= len(choices) <= 6:
            continue
        if not 0 <= draft.correct_index < len(choices):
            continue
        cleaned.append(
            DraftQuestion(
                question=question,
                choices=choices,
                correct_index=draft.correct_index,
                rationale=draft.rationale.strip(),
            )
        )
    return cleaned[:cap]


def generate_drafts(
    image_bytes: bytes, mime_type: str, num_questions: int | None = None
) -> list[DraftQuestion]:
    client = genai.Client(
        api_key=settings.gemini_api_key,
        http_options=types.HttpOptions(timeout=60_000),  # milliseconds
    )

    models = [settings.gemini_model]
    if settings.gemini_fallback_model and (
        settings.gemini_fallback_model != settings.gemini_model
    ):
        models.append(settings.gemini_fallback_model)

    text = None
    succeeded = False
    for model in models:
        try:
            text = _call_with_retry(
                client, model, image_bytes, mime_type, num_questions
            )
            succeeded = True
            break
        except errors.APIError as exc:
            code = getattr(exc, "code", None)
            if code in RETRYABLE_CODES or code == 404:
                logger.warning(
                    "Giving up on model %s (code=%s), trying next model if any",
                    model,
                    code,
                )
                continue  # try the next model
            raise

    if not succeeded:
        raise GeminiBusyError()
    if not text:
        raise GeminiBadOutputError()

    try:
        drafts = DraftQuestionList.model_validate_json(text)
    except ValidationError:
        raise GeminiBadOutputError()

    return _clean(drafts, num_questions)