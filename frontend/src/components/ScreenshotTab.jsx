import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { api } from '../api'
import { prepareImage } from '../utils/image'
import Icon from './Icon'

const inputClass =
  'min-h-[48px] w-full rounded-xl border border-line bg-input px-4 py-3 text-base text-ink placeholder:text-muted/70 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30'
const labelClass = 'block text-sm font-semibold'
const primaryButton =
  'min-h-[48px] rounded-xl bg-brand px-6 py-3 text-sm font-semibold text-on-brand transition hover:bg-brand-hover disabled:opacity-60'

const LETTERS = 'ABCDEF'
const MAX_PDF_MB = 15
const MAX_PDF_BYTES = MAX_PDF_MB * 1024 * 1024
const ACCEPT_TYPES = 'image/*,.pdf,application/pdf'
const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`

function formatFileSize(bytes) {
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

let nextDraftId = 1

function toDraft(raw) {
  return {
    id: nextDraftId++,
    question: raw.question,
    choices: raw.choices,
    correct: raw.correct_index,
    rationale: raw.rationale ?? '',
  }
}

function toCardDraft(raw) {
  return {
    id: nextDraftId++,
    front: raw.front,
    back: raw.back,
  }
}

function validate(draft) {
  if (!draft.question.trim()) return 'The question is empty.'
  const emptyIndex = draft.choices.findIndex((choice) => !choice.trim())
  if (emptyIndex !== -1) return `Choice ${LETTERS[emptyIndex]} is empty.`
  const lowered = draft.choices.map((choice) => choice.trim().toLowerCase())
  if (new Set(lowered).size !== lowered.length) return 'Two choices are the same.'
  if (draft.correct === null || draft.correct >= draft.choices.length) {
    return 'Mark the correct answer.'
  }
  return ''
}

function validateCard(draft) {
  if (!draft.front.trim()) return 'The front of the card is empty.'
  if (!draft.back.trim()) return 'The back of the card is empty.'
  return ''
}

export default function ScreenshotTab({ subjectId }) {
  const [source, setSource] = useState(null)
  const [mode, setMode] = useState('questions')
  const [draftMode, setDraftMode] = useState('questions')
  const [usage, setUsage] = useState(null)
  const [generating, setGenerating] = useState(false)
  const [error, setError] = useState('')
  const [drafts, setDrafts] = useState(null)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [savedCount, setSavedCount] = useState(0)
  const urlRef = useRef(null)

  useEffect(() => {
    let active = true
    api('/generate/usage')
      .then((data) => {
        if (active) setUsage(data)
      })
      .catch(() => {
        // usage is only informational, generating still works without it
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(
    () => () => {
      if (urlRef.current) URL.revokeObjectURL(urlRef.current)
    },
    [],
  )

  async function onPick(event) {
    const picked = event.target.files?.[0]
    event.target.value = ''
    if (!picked) return

    setError('')
    const isPdf =
      picked.type === 'application/pdf' || picked.name.toLowerCase().endsWith('.pdf')

    if (isPdf) {
      if (picked.size > MAX_PDF_BYTES) {
        setError(
          `This PDF is larger than ${MAX_PDF_MB} MB. Try splitting it or exporting fewer pages.`,
        )
        return
      }
      if (urlRef.current) URL.revokeObjectURL(urlRef.current)
      const url = URL.createObjectURL(picked)
      urlRef.current = url
      setSource({
        kind: 'pdf',
        file: picked,
        name: picked.name,
        size: picked.size,
        url,
      })
      return
    }

    if (!picked.type.startsWith('image/')) {
      setError('Please choose an image (JPEG, PNG, WEBP) or a PDF file.')
      return
    }

    try {
      const prepared = await prepareImage(picked)
      if (urlRef.current) URL.revokeObjectURL(urlRef.current)
      const url = URL.createObjectURL(prepared)
      urlRef.current = url
      setSource({
        kind: 'image',
        file: prepared,
        name: picked.name,
        size: prepared.size,
        url,
      })
    } catch (err) {
      setError(err.message)
    }
  }

  async function generate() {
    if (!source || generating) return

    setGenerating(true)
    setError('')
    setSaveError('')
    setSavedCount(0)
    try {
      const form = new FormData()
      form.append('file', source.file)
      const endpoint = mode === 'cards' ? '/generate/cards' : '/generate/questions'
      const data = await api(endpoint, { method: 'POST', body: form })
      setUsage(data.usage)
      setDraftMode(mode)
      setDrafts(data.drafts.map(mode === 'cards' ? toCardDraft : toDraft))
    } catch (err) {
      setError(err.message)
      if (err.status === 429) {
        api('/generate/usage')
          .then(setUsage)
          .catch(() => {})
      }
    } finally {
      setGenerating(false)
    }
  }

  function updateDraft(id, patch) {
    setDrafts((current) =>
      current.map((draft) => (draft.id === id ? { ...draft, ...patch } : draft)),
    )
  }

  function updateChoice(id, index, value) {
    setDrafts((current) =>
      current.map((draft) =>
        draft.id === id
          ? {
              ...draft,
              choices: draft.choices.map((choice, i) => (i === index ? value : choice)),
            }
          : draft,
      ),
    )
  }

  function removeDraft(id) {
    setDrafts((current) => current.filter((draft) => draft.id !== id))
  }

  function startOver() {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current)
    urlRef.current = null
    setSource(null)
    setDrafts(null)
    setError('')
    setSaveError('')
    setSavedCount(0)
  }

  function reuseSourceInOtherMode() {
    const nextMode = draftMode === 'cards' ? 'questions' : 'cards'
    setMode(nextMode)
    setDrafts(null)
    setError('')
    setSaveError('')
    setSavedCount(0)
  }

  async function saveAll() {
    if (!subjectId || saving || !drafts || drafts.length === 0) return

    setSaving(true)
    setSaveError('')
    const remaining = [...drafts]
    let saved = 0
    const noun = draftMode === 'cards' ? 'flashcard' : 'question'
    try {
      for (const draft of drafts) {
        if (draftMode === 'cards') {
          await api('/cards', {
            method: 'POST',
            body: {
              subject_id: Number(subjectId),
              front: draft.front.trim(),
              back: draft.back.trim(),
            },
          })
        } else {
          await api('/questions', {
            method: 'POST',
            body: {
              subject_id: Number(subjectId),
              question: draft.question.trim(),
              choices: draft.choices.map((choice) => choice.trim()),
              correct_index: draft.correct,
              rationale: draft.rationale.trim() || null,
              source: 'ai',
            },
          })
        }
        saved += 1
        remaining.shift()
      }
    } catch (err) {
      setSaveError(
        `${err.message}. ${plural(saved, noun)} saved so far, the rest are still here.`,
      )
    } finally {
      setDrafts(remaining)
      setSavedCount((current) => current + saved)
      setSaving(false)
    }
  }

  const limitReached = usage !== null && usage.remaining <= 0
  const itemNoun = draftMode === 'cards' ? 'flashcard' : 'question'
  const problems = drafts
    ? drafts.map(draftMode === 'cards' ? validateCard : validate)
    : []
  const hasProblems = problems.some(Boolean)

  if (drafts === null) {
    const generatingLabel =
      source?.kind === 'pdf' ? 'Reading your PDF...' : 'Reading your image...'
    const idleLabel = mode === 'cards' ? 'Generate flashcards' : 'Generate questions'

    return (
      <div className="space-y-5">
        <div>
          <span className={labelClass}>What do you want to generate?</span>
          <div className="mt-2 grid grid-cols-2 gap-1 rounded-xl bg-surface-2 p-1 sm:gap-2">
            {[
              { id: 'questions', label: 'Quiz Questions' },
              { id: 'cards', label: 'Flashcards' },
            ].map((option) => (
              <button
                key={option.id}
                type="button"
                onClick={() => setMode(option.id)}
                aria-pressed={mode === option.id}
                className={`min-h-[42px] rounded-lg px-3 py-2 text-xs font-semibold transition sm:text-sm ${
                  mode === option.id
                    ? 'bg-brand text-on-brand shadow-xs'
                    : 'text-muted hover:text-ink'
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-line border-l-4 border-l-brand bg-brand-soft/55 p-4 text-sm text-muted">
          <p className="font-bold text-brand-strong">For the best extraction results</p>
          <ul className="mt-1.5 list-disc space-y-1 pl-5 leading-relaxed">
            <li>
              Upload a clear screenshot/photo or a lecture notes PDF (up to {MAX_PDF_MB} MB).
            </li>
            <li>
              Count is chosen automatically based on your notes (up to 15 questions or 20
              flashcards).
            </li>
            <li>
              For large textbooks or multi-chapter handouts, split into smaller PDFs by topic
              for deeper coverage.
            </li>
            <li>Do not upload anything with personal or patient-identifying information.</li>
          </ul>
        </div>

        {source ? (
          source.kind === 'image' ? (
            <div>
              <img
                src={source.url}
                alt="Your selected screenshot"
                className="max-h-80 w-full rounded-2xl border border-line bg-app object-contain"
              />
              <label className="mt-3 inline-block cursor-pointer text-sm font-semibold text-brand-strong hover:underline">
                Choose a different file
                <input
                  type="file"
                  accept={ACCEPT_TYPES}
                  onChange={onPick}
                  className="sr-only"
                />
              </label>
            </div>
          ) : (
            <div className="rounded-2xl border border-line bg-app/60 p-4">
              <div className="flex items-center gap-3.5">
                <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-strong">
                  <Icon name="fileText" className="size-6" />
                </div>
                <div className="min-w-0 flex-1 text-sm">
                  <p className="truncate font-semibold text-ink">{source.name}</p>
                  <p className="mt-0.5 text-xs text-muted">
                    PDF document · {formatFileSize(source.size)}
                  </p>
                </div>
                <a
                  href={source.url}
                  target="_blank"
                  rel="noreferrer"
                  className="shrink-0 rounded-lg px-3 py-1.5 text-sm font-semibold text-brand-strong hover:bg-surface-2 hover:underline"
                >
                  Open PDF
                </a>
              </div>
              <label className="mt-3 inline-block cursor-pointer text-sm font-semibold text-brand-strong hover:underline">
                Choose a different file
                <input
                  type="file"
                  accept={ACCEPT_TYPES}
                  onChange={onPick}
                  className="sr-only"
                />
              </label>
            </div>
          )
        ) : (
          <label className="flex cursor-pointer flex-col items-center rounded-2xl border-2 border-dashed border-line-strong bg-app/50 p-10 text-center transition hover:bg-surface-2">
            <span className="text-base font-bold text-brand-strong">
              Choose an image or PDF
            </span>
            <span className="mt-1 text-sm text-muted">
              Screenshot, photo, or lecture notes PDF (up to {MAX_PDF_MB} MB)
            </span>
            <input
              type="file"
              accept={ACCEPT_TYPES}
              onChange={onPick}
              className="sr-only"
            />
          </label>
        )}

        {error && (
          <p role="alert" className="text-sm font-medium text-wrong">
            {error}
          </p>
        )}

        <div>
          <button
            type="button"
            onClick={generate}
            disabled={!source || generating || limitReached}
            className={`${primaryButton} w-full`}
          >
            {generating ? generatingLabel : idleLabel}
          </button>
          {generating && (
            <p className="mt-2 text-center text-xs text-muted">
              {source?.kind === 'pdf'
                ? 'Reading multi-page PDFs can take up to a minute.'
                : 'This can take up to a minute if the server is waking up.'}
            </p>
          )}
          {usage && (
            <p className="mt-2 text-center text-xs font-medium tabular-nums text-muted">
              {limitReached
                ? "You reached today's limit. It resets at midnight."
                : `${usage.remaining} of ${usage.limit} generations left today`}
            </p>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      {source && (
        <div className="flex items-center gap-4 rounded-2xl border border-line bg-app/60 p-3">
          {source.kind === 'image' ? (
            <img
              src={source.url}
              alt="The image the drafts came from"
              className="size-20 shrink-0 rounded-xl object-cover"
            />
          ) : (
            <div className="flex size-14 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-strong">
              <Icon name="fileText" className="size-6" />
            </div>
          )}
          <div className="min-w-0 text-sm">
            <p className="truncate font-semibold">
              {source.kind === 'pdf' ? source.name : 'Your image'}
            </p>
            {source.kind === 'pdf' && (
              <p className="text-xs text-muted">PDF · {formatFileSize(source.size)}</p>
            )}
            <a
              href={source.url}
              target="_blank"
              rel="noreferrer"
              className="font-semibold text-brand-strong hover:underline"
            >
              {source.kind === 'pdf' ? 'Open PDF' : 'Open full size'}
            </a>
          </div>
        </div>
      )}

      {drafts.length > 0 && (
        <div className="rounded-2xl border border-warn-border bg-warn-bg p-4 text-sm">
          <p className="font-bold text-warn">Verify clinical accuracy before saving</p>
          <p className="mt-1 text-ink/90">
            The AI can make mistakes. Compare each {itemNoun} and dosage with your notes,
            edit anything inaccurate, and remove unwanted drafts.
          </p>
        </div>
      )}

      {savedCount > 0 && (
        <p
          role="status"
          className="rounded-xl border border-correct-border bg-correct-bg px-4 py-3 text-sm font-medium text-correct"
        >
          Saved. {plural(savedCount, itemNoun)} added to this subject.{' '}
          <Link
            to={`/library?subject=${subjectId}&tab=${draftMode === 'cards' ? 'cards' : 'questions'}`}
            className="font-bold underline hover:opacity-80"
          >
            View or edit in Library
          </Link>
        </p>
      )}

      {drafts.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line-strong p-8 text-center">
          <p className="font-bold">
            {savedCount > 0 ? 'All done' : `No ${itemNoun}s to review`}
          </p>
          <p className="mt-1 text-sm text-muted">
            {savedCount > 0
              ? 'You can upload another file or generate the other format from this one.'
              : 'Nothing usable came from this file. Try a clearer image or a smaller, focused PDF.'}
          </p>
        </div>
      ) : draftMode === 'cards' ? (
        drafts.map((draft, position) => (
          <article
            key={draft.id}
            className="rounded-2xl border border-line bg-app/50 p-5"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold">Flashcard {position + 1}</h3>
              <button
                type="button"
                onClick={() => removeDraft(draft.id)}
                className="rounded-lg px-3 py-1.5 text-sm font-semibold text-muted hover:bg-surface-2 hover:text-ink"
              >
                Remove
              </button>
            </div>

            <label htmlFor={`card-front-${draft.id}`} className={`${labelClass} mt-3`}>
              Front (question or clinical term)
            </label>
            <textarea
              id={`card-front-${draft.id}`}
              value={draft.front}
              onChange={(event) => updateDraft(draft.id, { front: event.target.value })}
              rows={2}
              className={`${inputClass} mt-2`}
            />

            <label htmlFor={`card-back-${draft.id}`} className={`${labelClass} mt-4`}>
              Back (answer)
            </label>
            <textarea
              id={`card-back-${draft.id}`}
              value={draft.back}
              onChange={(event) => updateDraft(draft.id, { back: event.target.value })}
              rows={3}
              className={`${inputClass} mt-2`}
            />

            {problems[position] && (
              <p role="alert" className="mt-3 text-sm font-medium text-wrong">
                {problems[position]}
              </p>
            )}
          </article>
        ))
      ) : (
        drafts.map((draft, position) => (
          <article
            key={draft.id}
            className="rounded-2xl border border-line bg-app/50 p-5"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold">Question {position + 1}</h3>
              <button
                type="button"
                onClick={() => removeDraft(draft.id)}
                className="rounded-lg px-3 py-1.5 text-sm font-semibold text-muted hover:bg-surface-2 hover:text-ink"
              >
                Remove
              </button>
            </div>

            <textarea
              value={draft.question}
              onChange={(event) => updateDraft(draft.id, { question: event.target.value })}
              rows={3}
              aria-label={`Question ${position + 1} text`}
              className={`${inputClass} mt-3`}
            />

            <div className="mt-4 space-y-3">
              {draft.choices.map((choice, index) => (
                <div key={index} className="flex items-center gap-3">
                  <input
                    type="radio"
                    name={`correct-${draft.id}`}
                    checked={draft.correct === index}
                    onChange={() => updateDraft(draft.id, { correct: index })}
                    aria-label={`Mark choice ${LETTERS[index]} as correct`}
                    className="size-5 shrink-0 accent-brand"
                  />
                  <span className="w-5 shrink-0 text-sm font-bold text-muted">
                    {LETTERS[index]}
                  </span>
                  <input
                    value={choice}
                    onChange={(event) => updateChoice(draft.id, index, event.target.value)}
                    aria-label={`Choice ${LETTERS[index]}`}
                    className={inputClass}
                  />
                </div>
              ))}
            </div>

            <label htmlFor={`rationale-${draft.id}`} className={`${labelClass} mt-4`}>
              Rationale
            </label>
            <textarea
              id={`rationale-${draft.id}`}
              value={draft.rationale}
              onChange={(event) => updateDraft(draft.id, { rationale: event.target.value })}
              rows={2}
              className={`${inputClass} mt-2`}
            />

            {problems[position] && (
              <p role="alert" className="mt-3 text-sm font-medium text-wrong">
                {problems[position]}
              </p>
            )}
          </article>
        ))
      )}

      {saveError && (
        <p role="alert" className="text-sm font-medium text-wrong">
          {saveError}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-3">
        {drafts.length > 0 && (
          <button
            type="button"
            onClick={saveAll}
            disabled={!subjectId || hasProblems || saving}
            className={primaryButton}
          >
            {saving ? 'Saving...' : `Save ${plural(drafts.length, itemNoun)}`}
          </button>
        )}
        {drafts.length === 0 && savedCount > 0 && source && (
          <button
            type="button"
            onClick={reuseSourceInOtherMode}
            className={primaryButton}
          >
            Generate {draftMode === 'cards' ? 'questions' : 'flashcards'} from this file
          </button>
        )}
        <button
          type="button"
          onClick={startOver}
          className="min-h-[48px] rounded-xl border border-line bg-surface px-5 py-3 text-sm font-semibold text-brand-strong transition hover:bg-surface-2"
        >
          {drafts.length === 0 ? 'Upload another file' : 'Start over'}
        </button>
      </div>
      {drafts.length > 0 && !subjectId && (
        <p className="text-xs text-muted">Choose a subject at the top to save.</p>
      )}
    </div>
  )
}
