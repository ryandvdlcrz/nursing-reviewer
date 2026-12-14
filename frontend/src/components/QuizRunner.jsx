import { useEffect, useRef, useState } from 'react'
import { Link, useOutletContext } from 'react-router'
import { api } from '../api'
import Icon, { EcgWave, SubjectIcon } from './Icon'
import NotesPanel from './NotesPanel'

const LETTERS = 'ABCDEF'
const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`

const primaryButton =
  'inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-brand px-5 py-3 text-sm font-semibold text-on-brand transition hover:bg-brand-hover disabled:opacity-50'
const secondaryButton =
  'inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-line bg-surface px-4 py-3 text-sm font-semibold text-ink transition hover:bg-surface-2 disabled:opacity-50'

function formatTime(totalSeconds) {
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return `${minutes}:${String(seconds).padStart(2, '0')}`
}

function extractKeyTakeaway(rationale) {
  if (!rationale) return null
  const lines = rationale
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)

  for (let i = 0; i < lines.length; i += 1) {
    const match = lines[i].match(
      /^(?:nursing priority|key takeaway|takeaway|priority|remember|clinical pearl)\s*:\s*(.+)$/i,
    )
    if (match) {
      return {
        takeaway: match[1].trim(),
        rest: lines.filter((_, idx) => idx !== i).join('\n\n'),
      }
    }
  }
  return { takeaway: null, rest: rationale }
}

function ProgressRing({ percent, size = 56, stroke = 5, className = '' }) {
  const clamped = Math.max(0, Math.min(100, Number.isFinite(percent) ? percent : 0))
  const radius = (size - stroke) / 2
  const circumference = 2 * Math.PI * radius
  const offset = circumference - (clamped / 100) * circumference

  return (
    <div
      className={`relative inline-flex shrink-0 items-center justify-center ${className}`}
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={stroke}
          className="opacity-20"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-all duration-300"
        />
      </svg>
      <span className="absolute text-xs font-bold tabular-nums">
        {Math.round(clamped)}%
      </span>
    </div>
  )
}

function Results({ result, questions, answers, timeUp, subjectMap, onExit }) {
  const answered = result.breakdown.reduce((sum, row) => sum + row.answered, 0)
  const notAnswered = Math.max(result.total - answered, 0)
  const missed = questions.filter(
    (question) => answers[question.id] && answers[question.id].is_correct === false,
  )

  const encouragement =
    result.percent >= 75
      ? 'Strong board-ready performance—keep reinforcing your rationales.'
      : result.percent >= 60
        ? 'Solid progress toward the 75% board benchmark. Review the missed priorities below.'
        : 'Every missed item is a high-yield study guide. Focus on the clinical rationales below.'

  return (
    <div className="mx-auto max-w-[760px] pb-8">
      <div className="clinical-hero clinical-hero-grid relative overflow-hidden rounded-3xl border p-6 text-hero-ink shadow-sm sm:p-8">
        <EcgWave className="pointer-events-none absolute inset-x-0 bottom-0 h-10 w-full text-white/15 dark:text-brand-strong/25" />
        <div className="relative z-10 flex flex-col items-center gap-5 text-center sm:flex-row sm:text-left">
          <div className="relative flex size-24 shrink-0 items-center justify-center">
            <ProgressRing percent={result.percent} size={96} stroke={8} />
          </div>
          <div className="min-w-0 flex-1">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold uppercase tracking-wider dark:border dark:border-brand-soft-border dark:bg-brand-soft dark:text-brand-strong">
              <Icon name="stethoscope" className="size-3.5" />
              {result.mode === 'mock' ? 'Mock Exam Complete' : 'Quiz Complete'}
            </span>
            <p className="mt-2 text-2xl font-extrabold tabular-nums sm:text-3xl">
              {result.score} of {result.total} correct
            </p>
            <p className="mt-1 text-sm opacity-90">{encouragement}</p>
            {timeUp && (
              <p className="mt-2 text-xs font-semibold opacity-90">
                Time expired—saved answers were graded automatically.
              </p>
            )}
            {notAnswered > 0 && (
              <p className="mt-1 text-xs tabular-nums opacity-85">
                {plural(notAnswered, 'unanswered question')} counted as incorrect.
              </p>
            )}
          </div>
        </div>
      </div>

      {result.breakdown.length > 0 && (
        <section className="mt-6 rounded-2xl border border-line bg-surface p-5 sm:p-6">
          <h2 className="text-base font-bold">Performance by Subject</h2>
          <div className="mt-4 space-y-4">
            {result.breakdown.map((row) => {
              const accuracy = row.answered
                ? Math.round((row.correct / row.answered) * 100)
                : 0
              const barColor =
                accuracy >= 75
                  ? 'bg-correct'
                  : accuracy >= 60
                    ? 'bg-brand'
                    : 'bg-warn'
              return (
                <div key={row.subject_id}>
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="flex min-w-0 items-center gap-2 font-semibold">
                      <SubjectIcon
                        subject={row.subject_name}
                        className="size-4 shrink-0 text-brand-strong"
                      />
                      <span className="truncate">{row.subject_name}</span>
                    </span>
                    <span className="shrink-0 font-semibold tabular-nums text-muted">
                      {row.correct}/{row.answered} ({accuracy}%)
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-surface-2">
                    <div
                      className={`h-full rounded-full transition-all ${barColor}`}
                      style={{ width: `${accuracy}%` }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        </section>
      )}

      <section className="mt-6">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold">Clinical Review ({missed.length} missed)</h2>
        </div>
        {missed.length === 0 ? (
          <div className="mt-3 rounded-2xl border border-correct-border bg-correct-bg p-5 text-sm font-medium text-correct">
            {answered === 0
              ? 'No questions were answered in this session.'
              : 'Excellent work—you got every answered question right.'}
          </div>
        ) : (
          <div className="mt-3 space-y-4">
            {missed.map((question) => {
              const answer = answers[question.id]
              const subjectName = subjectMap?.get(question.subject_id)
              const parsed = extractKeyTakeaway(answer.rationale)
              return (
                <article
                  key={question.id}
                  className="rounded-2xl border border-line bg-surface p-5 sm:p-6"
                >
                  {subjectName && (
                    <span className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-brand-soft px-3 py-1 text-xs font-semibold text-brand-strong">
                      <SubjectIcon subject={subjectName} className="size-3.5" />
                      {subjectName}
                    </span>
                  )}
                  <p className="whitespace-pre-wrap break-words text-base font-semibold leading-[1.68]">
                    {question.question}
                  </p>

                  <div className="mt-4 space-y-2 text-sm">
                    <div className="flex items-start gap-2.5 rounded-xl border border-wrong-border bg-wrong-bg px-3.5 py-2.5 text-wrong">
                      <Icon name="x" className="mt-0.5 size-4 shrink-0" />
                      <div className="min-w-0">
                        <span className="font-bold">Your answer: </span>
                        <span className="break-words text-ink">
                          {LETTERS[answer.chosen]}. {question.choices[answer.chosen]}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-start gap-2.5 rounded-xl border border-correct-border bg-correct-bg px-3.5 py-2.5 text-correct">
                      <Icon name="check" className="mt-0.5 size-4 shrink-0" />
                      <div className="min-w-0">
                        <span className="font-bold">Correct answer: </span>
                        <span className="break-words text-ink">
                          {LETTERS[answer.correct_index]}. {question.choices[answer.correct_index]}
                        </span>
                      </div>
                    </div>
                  </div>

                  {answer.rationale && (
                    <div className="mt-4 rounded-xl border border-brand-soft-border border-l-4 border-l-brand-strong bg-brand-soft p-4 text-sm">
                      <p className="text-xs font-bold uppercase tracking-wider text-brand-strong">
                        Clinical Rationale
                      </p>
                      <p className="mt-1.5 whitespace-pre-wrap break-words leading-[1.68] text-ink">
                        {parsed?.rest || answer.rationale}
                      </p>
                      {parsed?.takeaway && (
                        <div className="mt-3 rounded-lg border border-brand/20 bg-surface p-3">
                          <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-brand-strong">
                            <Icon name="lightbulb" className="size-3.5" />
                            Nursing Priority / Key Takeaway
                          </p>
                          <p className="mt-1 text-sm font-medium leading-[1.6] text-ink">
                            {parsed.takeaway}
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                  <NotesPanel targetType="question" targetId={question.id} />
                </article>
              )
            })}
          </div>
        )}
      </section>

      <div className="mt-8 flex flex-wrap items-center gap-3">
        <button type="button" onClick={onExit} className={primaryButton}>
          Practice again
        </button>
        <Link to="/" className={secondaryButton}>
          Back to Home
        </Link>
      </div>
    </div>
  )
}

function SessionNavigatorPanel({
  mode,
  timed,
  remaining,
  questions,
  index,
  answers,
  flagged,
  flaggedOnly,
  onToggleFlaggedOnly,
  onSelectQuestion,
  onEnd,
  busy,
}) {
  const answeredList = Object.values(answers)
  const answeredCount = answeredList.length
  const correctCount = answeredList.filter((a) => a.is_correct).length
  const flaggedCount = questions.filter((q) => flagged[q.id]).length
  const progressPercent = questions.length
    ? Math.round((answeredCount / questions.length) * 100)
    : 0
  const quizAccuracy =
    mode === 'quiz' && answeredCount > 0
      ? Math.round((correctCount / answeredCount) * 100)
      : null

  const timerTone =
    remaining <= 60
      ? 'border-wrong-border bg-wrong-bg text-wrong'
      : remaining <= 300
        ? 'border-warn-border bg-warn-bg text-warn'
        : 'border-line bg-surface-2 text-ink'

  const visibleQuestions = flaggedOnly
    ? questions
        .map((q, idx) => ({ q, idx }))
        .filter(({ q }) => flagged[q.id])
    : questions.map((q, idx) => ({ q, idx }))

  return (
    <div className="space-y-4">
      {timed && (
        <div className={`rounded-2xl border p-4 ${timerTone}`}>
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider">
              <Icon name="timer" className="size-4" />
              Time Remaining
            </span>
            <span className="text-2xl font-extrabold tabular-nums">
              {formatTime(remaining)}
            </span>
          </div>
        </div>
      )}

      <div className="rounded-2xl border border-line bg-surface p-4">
        <div className="flex items-center gap-3.5">
          <ProgressRing percent={progressPercent} className="text-brand-strong" />
          <div className="min-w-0 flex-1 space-y-1 text-xs">
            <p className="text-sm font-bold tabular-nums text-ink">
              {answeredCount} of {questions.length} answered
            </p>
            {quizAccuracy !== null ? (
              <p className="font-medium tabular-nums text-muted">
                Session accuracy: <span className="font-bold text-ink">{quizAccuracy}%</span>
              </p>
            ) : (
              <p className="font-medium tabular-nums text-muted">
                {questions.length - answeredCount} remaining
              </p>
            )}
            {flaggedCount > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-warn-bg px-2 py-0.5 text-[11px] font-bold tabular-nums text-warn">
                <Icon name="flag" className="size-3" filled />
                {flaggedCount} flagged
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-line bg-surface p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xs font-bold uppercase tracking-wider text-muted">
            Question Navigator
          </h2>
          {flaggedCount > 0 && (
            <button
              type="button"
              onClick={onToggleFlaggedOnly}
              aria-pressed={flaggedOnly}
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold transition ${
                flaggedOnly
                  ? 'bg-warn-bg text-warn ring-1 ring-warn-border'
                  : 'bg-surface-2 text-muted hover:text-ink'
              }`}
            >
              Flagged ({flaggedCount})
            </button>
          )}
        </div>

        {visibleQuestions.length === 0 ? (
          <p className="mt-3 text-xs text-muted">No flagged questions.</p>
        ) : (
          <div className="mt-3 grid grid-cols-5 gap-2">
            {visibleQuestions.map(({ q, idx }) => {
              const isCurrent = idx === index
              const ans = answers[q.id]
              const isFlagged = Boolean(flagged[q.id])

              let cellStyle =
                'border-line bg-surface text-muted hover:border-brand/40 hover:text-ink'
              if (isCurrent) {
                cellStyle = 'border-brand bg-brand text-on-brand shadow-xs'
              } else if (ans) {
                if (mode === 'quiz') {
                  cellStyle = ans.is_correct
                    ? 'border-correct-border bg-correct-bg text-correct'
                    : 'border-wrong-border bg-wrong-bg text-wrong'
                } else {
                  cellStyle = 'border-brand/30 bg-brand-soft text-brand-strong'
                }
              }

              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => onSelectQuestion(idx)}
                  aria-label={`Question ${idx + 1}${isFlagged ? ', flagged' : ''}${
                    ans ? ', answered' : ''
                  }`}
                  aria-current={isCurrent ? 'step' : undefined}
                  className={`relative flex min-h-[38px] items-center justify-center rounded-xl border text-xs font-bold tabular-nums transition ${cellStyle}`}
                >
                  {idx + 1}
                  {isFlagged && (
                    <span
                      aria-hidden="true"
                      className="absolute -right-1 -top-1 size-2.5 rounded-full bg-warn ring-2 ring-surface"
                    />
                  )}
                </button>
              )
            })}
          </div>
        )}

        <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 border-t border-line pt-3 text-[11px] text-muted">
          <span className="inline-flex items-center gap-1">
            <span className="size-2.5 rounded-full bg-brand" /> Current
          </span>
          {mode === 'quiz' ? (
            <>
              <span className="inline-flex items-center gap-1">
                <span className="size-2.5 rounded-full bg-correct" /> Correct
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="size-2.5 rounded-full bg-wrong" /> Incorrect
              </span>
            </>
          ) : (
            <span className="inline-flex items-center gap-1">
              <span className="size-2.5 rounded-full bg-brand/40" /> Answered
            </span>
          )}
          <span className="inline-flex items-center gap-1">
            <span className="size-2.5 rounded-full bg-warn" /> Flagged
          </span>
        </div>
      </div>

      <button
        type="button"
        onClick={onEnd}
        disabled={busy}
        className="min-h-[44px] w-full rounded-xl border border-line bg-surface px-4 py-2.5 text-sm font-semibold text-brand-strong transition hover:bg-surface-2 disabled:opacity-50"
      >
        {mode === 'mock' ? 'Finish Exam Early' : 'End Quiz'}
      </button>
    </div>
  )
}

export default function QuizRunner({
  attempt,
  mode,
  deadline,
  timeLimitSeconds,
  subjectMap,
  onExit,
}) {
  const outlet = useOutletContext() ?? {}
  const setImmersive = outlet.setImmersive
  const openLabs = outlet.openLabs

  const timed = mode === 'mock'
  const questions = attempt.questions

  const [index, setIndex] = useState(0)
  const [drafts, setDrafts] = useState({})
  const [eliminated, setEliminated] = useState({})
  const [flagged, setFlagged] = useState({})
  const [answers, setAnswers] = useState({})
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState(null)
  const [remaining, setRemaining] = useState(timeLimitSeconds)
  const [timeUp, setTimeUp] = useState(false)
  const [bookmarks, setBookmarks] = useState({})
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [flaggedOnly, setFlaggedOnly] = useState(false)
  const timeUpRef = useRef(null)

  const question = questions[index]
  const answer = answers[question.id]
  const selected = drafts[question.id] ?? null
  const currentEliminated = eliminated[question.id] ?? []
  const isLast = index + 1 >= questions.length
  const isLocked = Boolean(answer)
  const showFeedback = mode === 'quiz' && Boolean(answer)
  const isBookmarked = bookmarks[question.id] ?? question.bookmarked
  const isFlagged = Boolean(flagged[question.id])
  const subjectName = subjectMap?.get(question.subject_id) || 'Clinical Nursing'

  const answeredCount = Object.keys(answers).length
  const flaggedCount = questions.filter((q) => flagged[q.id]).length

  useEffect(() => {
    setImmersive?.(!result && !timeUp)
    return () => setImmersive?.(false)
  }, [setImmersive, result, timeUp])

  useEffect(() => {
    if (!drawerOpen) return
    function onKeyDown(event) {
      if (event.key === 'Escape') setDrawerOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [drawerOpen])

  async function finish() {
    setBusy(true)
    setError('')
    setDrawerOpen(false)
    try {
      const data = await api(`/attempts/${attempt.id}/finish`, { method: 'POST' })
      setResult(data)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  function goTo(targetIndex) {
    const clamped = Math.max(0, Math.min(questions.length - 1, targetIndex))
    setIndex(clamped)
    setError('')
    setDrawerOpen(false)
  }

  async function advance() {
    if (isLast) {
      await finish()
      return
    }
    goTo(index + 1)
  }

  function selectChoice(choiceIndex) {
    if (isLocked || busy) return
    if (currentEliminated.includes(choiceIndex)) {
      setEliminated((current) => ({
        ...current,
        [question.id]: (current[question.id] ?? []).filter((i) => i !== choiceIndex),
      }))
    }
    setDrafts((current) => ({ ...current, [question.id]: choiceIndex }))
  }

  function toggleEliminate(choiceIndex) {
    if (isLocked || busy) return
    const exists = currentEliminated.includes(choiceIndex)
    setEliminated((current) => {
      const list = current[question.id] ?? []
      return {
        ...current,
        [question.id]: exists
          ? list.filter((i) => i !== choiceIndex)
          : [...list, choiceIndex],
      }
    })
    if (!exists && selected === choiceIndex) {
      setDrafts((current) => ({ ...current, [question.id]: null }))
    }
  }

  function toggleFlag() {
    setFlagged((current) => ({ ...current, [question.id]: !current[question.id] }))
  }

  async function confirmChoice() {
    if (selected === null || busy || isLocked) return
    setBusy(true)
    setError('')
    try {
      const data = await api(`/attempts/${attempt.id}/answer`, {
        method: 'POST',
        body: { question_id: question.id, chosen_index: selected },
      })
      setAnswers((current) => ({
        ...current,
        [question.id]: { chosen: selected, ...data },
      }))
      if (mode === 'mock') await advance()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  async function handleTimeUp() {
    setTimeUp(true)
    const pendingSelected = drafts[question.id] ?? null
    if (pendingSelected !== null && !answers[question.id]) {
      try {
        await api(`/attempts/${attempt.id}/answer`, {
          method: 'POST',
          body: { question_id: question.id, chosen_index: pendingSelected },
        })
      } catch {
        // pending answer failed to save, finish exam anyway
      }
    }
    await finish()
  }

  useEffect(() => {
    timeUpRef.current = handleTimeUp
  })

  useEffect(() => {
    if (!timed || result) return
    const timer = setInterval(() => {
      const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000))
      setRemaining(left)
      if (left === 0) {
        clearInterval(timer)
        timeUpRef.current?.()
      }
    }, 500)
    return () => clearInterval(timer)
  }, [timed, deadline, result])

  function endEarly() {
    const ok = window.confirm(
      'End now? Questions you have not answered will count as wrong.',
    )
    if (ok) finish()
  }

  async function toggleBookmark() {
    const next = !isBookmarked
    setBookmarks((current) => ({ ...current, [question.id]: next }))
    try {
      await api(`/questions/${question.id}`, {
        method: 'PUT',
        body: { bookmarked: next },
      })
    } catch (err) {
      setBookmarks((current) => ({ ...current, [question.id]: !next }))
      setError(err.message)
    }
  }

  if (result) {
    return (
      <Results
        result={result}
        questions={questions}
        answers={answers}
        timeUp={timeUp}
        subjectMap={subjectMap}
        onExit={onExit}
      />
    )
  }

  if (timeUp) {
    return (
      <div className="mx-auto max-w-[760px] py-8">
        <div className="rounded-3xl border border-line bg-surface p-8 text-center">
          <h1 className="text-2xl font-bold">Time is up</h1>
          <p className="mt-2 text-muted">
            {busy ? 'Finalizing your exam results...' : 'We could not finish your exam yet.'}
          </p>
          {error && (
            <p role="alert" className="mt-3 text-sm font-medium text-wrong">
              {error}
            </p>
          )}
          {!busy && (
            <button type="button" onClick={finish} className={`${primaryButton} mt-5`}>
              Try again
            </button>
          )}
        </div>
      </div>
    )
  }

  const parsedRationale = answer?.rationale ? extractKeyTakeaway(answer.rationale) : null
  const timerColor =
    remaining <= 60 ? 'text-wrong' : remaining <= 300 ? 'text-warn' : 'text-ink'

  const renderMobilePrimary = () => {
    if (mode === 'quiz' && !answer) {
      return (
        <button
          type="button"
          onClick={confirmChoice}
          disabled={selected === null || busy}
          className={`${primaryButton} min-w-0 flex-1 px-3 text-xs sm:text-sm`}
        >
          <span className="truncate">{busy ? 'Checking...' : 'Check Answer'}</span>
        </button>
      )
    }
    if (mode === 'quiz' && answer) {
      return (
        <button
          type="button"
          onClick={advance}
          disabled={busy}
          className={`${primaryButton} min-w-0 flex-1 px-3 text-xs sm:text-sm`}
        >
          <span className="truncate">{isLast ? 'See Results' : 'Next'}</span>
          <Icon name="chevronRight" className="size-4 shrink-0" />
        </button>
      )
    }
    if (mode === 'mock' && !answer) {
      if (selected !== null) {
        return (
          <button
            type="button"
            onClick={confirmChoice}
            disabled={busy}
            className={`${primaryButton} min-w-0 flex-1 px-3 text-xs sm:text-sm`}
          >
            <span className="truncate">
              {busy ? 'Saving...' : isLast ? 'Submit Exam' : 'Next'}
            </span>
          </button>
        )
      }
      return (
        <button
          type="button"
          onClick={advance}
          disabled={busy}
          className={`${secondaryButton} min-w-0 flex-1 px-3 text-xs text-brand-strong sm:text-sm`}
        >
          <span className="truncate">{isLast ? 'Skip & Finish' : 'Skip'}</span>
        </button>
      )
    }
    return (
      <button
        type="button"
        onClick={advance}
        disabled={busy}
        className={`${primaryButton} min-w-0 flex-1 px-3 text-xs sm:text-sm`}
      >
        <span className="truncate">{isLast ? 'Finish Exam' : 'Next'}</span>
      </button>
    )
  }

  return (
    <div>
      {/* Mobile Sticky Compact Top Bar (< 768px) */}
      <div className="sticky top-0 z-20 -mx-4 mb-4 border-b border-line bg-surface/95 backdrop-blur md:hidden">
        <div className="flex items-center justify-between gap-2 px-4 py-2.5">
          <button
            type="button"
            onClick={endEarly}
            disabled={busy}
            className="min-h-[36px] rounded-lg px-2 text-xs font-bold text-brand-strong hover:bg-surface-2 disabled:opacity-50"
          >
            {mode === 'mock' ? 'End' : 'Exit'}
          </button>

          <p className="text-sm font-extrabold tabular-nums text-ink">
            Q {index + 1} <span className="font-semibold text-muted">/ {questions.length}</span>
          </p>

          <div className="flex items-center gap-1.5">
            {timed && (
              <p
                role="timer"
                className={`flex items-center gap-1 rounded-lg bg-surface-2 px-2 py-1 text-xs font-bold tabular-nums ${timerColor}`}
              >
                <Icon name="timer" className="size-3.5" />
                {formatTime(remaining)}
              </p>
            )}
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open question navigator"
              className="relative flex size-9 items-center justify-center rounded-lg border border-line bg-surface text-ink hover:bg-surface-2"
            >
              <Icon name="grid" className="size-4" />
              {flaggedCount > 0 && (
                <span
                  aria-hidden="true"
                  className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full bg-warn ring-2 ring-surface"
                />
              )}
            </button>
          </div>
        </div>
        <div
          className="h-[3px] w-full bg-surface-2"
          role="progressbar"
          aria-label="Session progress"
          aria-valuemin={0}
          aria-valuemax={questions.length}
          aria-valuenow={answeredCount}
        >
          <div
            className="h-full bg-brand transition-all duration-300"
            style={{ width: `${(answeredCount / questions.length) * 100}%` }}
          />
        </div>
      </div>

      {/* Tablet Top Utility Bar (768px–1023px) */}
      <div className="mb-5 hidden items-center justify-between gap-4 rounded-2xl border border-line bg-surface px-4 py-3 md:flex lg:hidden">
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-3 text-xs font-semibold text-muted">
            <span className="tabular-nums text-ink">
              Question {index + 1} of {questions.length}
            </span>
            <span className="tabular-nums">
              {answeredCount} answered{flaggedCount > 0 ? ` · ${flaggedCount} flagged` : ''}
            </span>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-2">
            <div
              className="h-full rounded-full bg-brand transition-all duration-300"
              style={{ width: `${(answeredCount / questions.length) * 100}%` }}
            />
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {timed && (
            <p
              role="timer"
              className={`flex items-center gap-1.5 rounded-xl bg-surface-2 px-3 py-2 text-sm font-bold tabular-nums ${timerColor}`}
            >
              <Icon name="timer" className="size-4" />
              {formatTime(remaining)}
            </p>
          )}
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-line bg-surface px-3.5 py-2 text-xs font-bold text-ink transition hover:bg-surface-2"
          >
            <Icon name="grid" className="size-4 text-brand-strong" />
            Navigator
          </button>
          <button
            type="button"
            onClick={endEarly}
            disabled={busy}
            className="min-h-[40px] rounded-xl px-3 text-xs font-bold text-brand-strong hover:bg-surface-2 disabled:opacity-50"
          >
            {mode === 'mock' ? 'Finish' : 'End'}
          </button>
        </div>
      </div>

      {/* Main Responsive Grid */}
      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_288px] lg:items-start lg:gap-7 xl:grid-cols-[minmax(0,1fr)_304px]">
        {/* Left: Constrained Clinical Reading Column (720px–800px) */}
        <div className="mx-auto w-full max-w-[760px] min-w-0">
          {/* Clinical Case Chart Card: Category Header Band + Scenario Stem */}
          <article className="overflow-hidden rounded-2xl border border-line bg-surface shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-surface-2/70 px-3.5 py-2.5 sm:px-6 sm:py-3">
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                <span className="inline-flex max-w-[165px] items-center gap-1.5 rounded-full bg-brand-soft px-2.5 py-1 text-xs font-bold text-brand-strong sm:max-w-none sm:px-3">
                  <SubjectIcon subject={subjectName} className="size-3.5 shrink-0" />
                  <span className="truncate">{subjectName}</span>
                </span>
                <span className="text-xs font-bold uppercase tracking-wider tabular-nums text-muted">
                  Case #{String(index + 1).padStart(2, '0')}
                </span>
                {isFlagged && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-warn-border bg-warn-bg px-2.5 py-0.5 text-[11px] font-bold text-warn">
                    <Icon name="flag" className="size-3" filled />
                    Flagged
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1">
                {openLabs && (
                  <button
                    type="button"
                    onClick={openLabs}
                    aria-label="Open normal lab values and vitals"
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-line bg-surface px-2.5 py-1.5 text-xs font-semibold text-brand-strong transition hover:bg-surface-2"
                  >
                    <Icon name="flask" className="size-3.5" />
                    <span className="sm:hidden">Labs</span>
                    <span className="hidden sm:inline">Lab Values</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={toggleBookmark}
                  aria-label={isBookmarked ? 'Remove bookmark' : 'Bookmark this question'}
                  aria-pressed={isBookmarked}
                  className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-semibold transition ${
                    isBookmarked
                      ? 'bg-brand-soft text-brand-strong'
                      : 'text-muted hover:bg-surface hover:text-ink'
                  }`}
                >
                  <Icon name="bookmark" className="size-4" filled={isBookmarked} />
                  <span className="hidden sm:inline">{isBookmarked ? 'Saved' : 'Save'}</span>
                </button>
              </div>
            </div>

            <div className="p-4 sm:p-7">
              <p className="whitespace-pre-wrap break-words text-[16px] font-medium leading-[1.7] text-ink sm:text-[18px]">
                {question.question}
              </p>
            </div>
          </article>

          {/* 3. Answer Options */}
          <div className="mt-4 space-y-3" role="radiogroup" aria-label="Answer choices">
            {question.choices.map((choice, i) => {
              const isSelected = selected === i || (isLocked && answer.chosen === i)
              const isCorrect = showFeedback && answer.correct_index === i
              const isWrongPick = showFeedback && answer.chosen === i && !answer.is_correct
              const isMockSaved = mode === 'mock' && isLocked && answer.chosen === i
              const isEliminated = !isLocked && currentEliminated.includes(i)

              let cardClass =
                'border-line bg-surface hover:border-brand/40 hover:bg-surface-2/60'
              let badgeClass = 'bg-surface-2 text-brand-strong'

              if (showFeedback) {
                if (isCorrect) {
                  cardClass = 'border-correct-border bg-correct-bg'
                  badgeClass = 'bg-correct text-white dark:text-[#0d2417]'
                } else if (isWrongPick) {
                  cardClass = 'border-wrong-border bg-wrong-bg'
                  badgeClass = 'bg-wrong text-white dark:text-[#2a0d16]'
                } else {
                  cardClass = 'border-line bg-surface opacity-60'
                }
              } else if (isMockSaved || isSelected) {
                cardClass = 'border-brand bg-brand-soft/60 ring-2 ring-brand/25'
                badgeClass = 'bg-brand text-on-brand'
              } else if (isEliminated) {
                cardClass = 'border-line bg-surface/70 opacity-60'
              }

              return (
                <div
                  key={i}
                  onContextMenu={(event) => {
                    if (!isLocked && !busy) {
                      event.preventDefault()
                      toggleEliminate(i)
                    }
                  }}
                  className={`flex items-stretch overflow-hidden rounded-2xl border transition ${cardClass}`}
                >
                  <button
                    type="button"
                    disabled={isLocked || busy}
                    onClick={() => selectChoice(i)}
                    aria-pressed={isSelected}
                    className="flex min-h-[52px] min-w-0 flex-1 items-start gap-2.5 px-3 py-3 text-left sm:gap-3.5 sm:px-4 sm:py-3.5"
                  >
                    <span
                      className={`flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-bold transition ${badgeClass}`}
                    >
                      {LETTERS[i]}
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col gap-1.5 sm:flex-row sm:items-start sm:gap-3">
                      <span
                        className={`min-w-0 flex-1 whitespace-pre-wrap break-words pt-0.5 text-[15px] leading-[1.65] sm:text-base ${
                          isEliminated ? 'line-through decoration-muted/70' : ''
                        }`}
                      >
                        {choice}
                      </span>
                      {isCorrect && (
                        <span className="inline-flex w-fit shrink-0 items-center gap-1 rounded-full bg-correct-pill px-2.5 py-1 text-xs font-bold text-correct">
                          <Icon name="check" className="size-3.5" />
                          Correct
                        </span>
                      )}
                      {isWrongPick && (
                        <span className="inline-flex w-fit shrink-0 items-center gap-1 rounded-full bg-wrong-pill px-2.5 py-1 text-xs font-bold text-wrong">
                          <Icon name="x" className="size-3.5" />
                          Your pick
                        </span>
                      )}
                      {isMockSaved && (
                        <span className="w-fit shrink-0 rounded-full bg-surface px-2.5 py-1 text-xs font-bold text-brand-strong">
                          Saved
                        </span>
                      )}
                    </span>
                  </button>

                  {!isLocked && !busy && (
                    <button
                      type="button"
                      onClick={() => toggleEliminate(i)}
                      aria-label={`${isEliminated ? 'Restore' : 'Strike out'} option ${LETTERS[i]}`}
                      aria-pressed={isEliminated}
                      title={isEliminated ? 'Restore option' : 'Strike out distractor'}
                      className={`flex min-w-[44px] shrink-0 items-center justify-center border-l border-line/70 px-2 transition hover:bg-surface-2 ${
                        isEliminated ? 'bg-surface-2 text-brand-strong' : 'text-muted'
                      }`}
                    >
                      <Icon name="strikethrough" className="size-4" />
                    </button>
                  )}
                </div>
              )
            })}
          </div>

          {!isLocked && (
            <p className="mt-2.5 hidden text-xs text-muted md:block">
              Tip: Click the strikethrough icon or right-click an option to eliminate distractors.
            </p>
          )}

          {/* 4. Clinical Rationale Box */}
          {showFeedback && (
            <section
              role="status"
              aria-label="Clinical rationale"
              className="mt-5 rounded-2xl border border-brand-soft-border border-l-4 border-l-brand-strong bg-brand-soft p-5 sm:p-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${
                    answer.is_correct
                      ? 'border-correct-border bg-correct-bg text-correct'
                      : 'border-wrong-border bg-wrong-bg text-wrong'
                  }`}
                >
                  <Icon name={answer.is_correct ? 'check' : 'x'} className="size-3.5" />
                  {answer.is_correct ? 'Correct Clinical Choice' : 'Review Clinical Priority'}
                </span>
                <span className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-brand-strong">
                  <Icon name="stethoscope" className="size-3.5" />
                  Clinical Rationale
                </span>
              </div>

              {answer.rationale ? (
                <p className="mt-3 whitespace-pre-wrap break-words text-[15px] leading-[1.68] text-ink">
                  {parsedRationale?.rest || answer.rationale}
                </p>
              ) : (
                <p className="mt-3 text-sm text-muted">
                  No written rationale was added for this item yet.
                </p>
              )}

              <div className="mt-4 rounded-xl border border-brand/20 bg-surface p-4">
                <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-brand-strong">
                  <Icon name="lightbulb" className="size-4" />
                  Nursing Priority / Key Takeaway
                </p>
                <p className="mt-1.5 text-sm font-medium leading-[1.65] text-ink">
                  {parsedRationale?.takeaway
                    ? parsedRationale.takeaway
                    : `${LETTERS[answer.correct_index]}. ${question.choices[answer.correct_index]}`}
                </p>
              </div>
            </section>
          )}

          {error && (
            <p role="alert" className="mt-4 text-sm font-medium text-wrong">
              {error}
            </p>
          )}

          {/* Desktop & Tablet Action Bar */}
          <div className="mt-6 hidden items-center justify-between gap-3 md:flex">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => goTo(index - 1)}
                disabled={index === 0 || busy}
                className={secondaryButton}
              >
                <Icon name="chevronLeft" className="size-4" />
                Previous
              </button>
              <button
                type="button"
                onClick={toggleFlag}
                aria-pressed={isFlagged}
                className={`inline-flex min-h-[48px] items-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold transition ${
                  isFlagged
                    ? 'border-warn-border bg-warn-bg text-warn'
                    : 'border-line bg-surface text-muted hover:bg-surface-2 hover:text-ink'
                }`}
              >
                <Icon name="flag" className="size-4" filled={isFlagged} />
                {isFlagged ? 'Flagged' : 'Flag for Review'}
              </button>
            </div>

            <div className="flex items-center gap-2.5">
              {mode === 'quiz' && !answer && (
                <>
                  {!isLast && (
                    <button
                      type="button"
                      onClick={advance}
                      disabled={busy}
                      className={secondaryButton}
                    >
                      Skip
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={confirmChoice}
                    disabled={selected === null || busy}
                    className={primaryButton}
                  >
                    {busy ? 'Checking...' : 'Check Answer'}
                  </button>
                </>
              )}
              {mode === 'quiz' && answer && (
                <button
                  type="button"
                  onClick={advance}
                  disabled={busy}
                  className={primaryButton}
                >
                  {isLast ? 'See Results' : 'Next Question'}
                  <Icon name="chevronRight" className="size-4" />
                </button>
              )}
              {mode === 'mock' && !answer && (
                <>
                  <button
                    type="button"
                    onClick={advance}
                    disabled={busy}
                    className={secondaryButton}
                  >
                    {isLast ? 'Skip & Finish' : 'Skip'}
                  </button>
                  <button
                    type="button"
                    onClick={confirmChoice}
                    disabled={selected === null || busy}
                    className={primaryButton}
                  >
                    {busy ? 'Saving...' : isLast ? 'Save & Finish' : 'Save & Next'}
                  </button>
                </>
              )}
              {mode === 'mock' && answer && (
                <button
                  type="button"
                  onClick={advance}
                  disabled={busy}
                  className={primaryButton}
                >
                  {isLast ? 'Finish Exam' : 'Next Question'}
                  <Icon name="chevronRight" className="size-4" />
                </button>
              )}
            </div>
          </div>

          {showFeedback && (
            <NotesPanel key={question.id} targetType="question" targetId={question.id} />
          )}
        </div>

        {/* Right: Sticky Desktop Utility Panel (>= 1024px) */}
        <aside className="hidden lg:sticky lg:top-8 lg:block">
          <SessionNavigatorPanel
            mode={mode}
            timed={timed}
            remaining={remaining}
            questions={questions}
            index={index}
            answers={answers}
            flagged={flagged}
            flaggedOnly={flaggedOnly}
            onToggleFlaggedOnly={() => setFlaggedOnly((v) => !v)}
            onSelectQuestion={goTo}
            onEnd={endEarly}
            busy={busy}
          />
        </aside>
      </div>

      {/* Mobile Sticky Bottom Action Bar (< 768px) */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface/95 px-3 py-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))] backdrop-blur md:hidden">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => goTo(index - 1)}
            disabled={index === 0 || busy}
            aria-label="Previous question"
            className="inline-flex min-h-[48px] shrink-0 items-center justify-center rounded-xl border border-line bg-surface px-3 text-sm font-semibold text-ink transition hover:bg-surface-2 disabled:opacity-40"
          >
            <Icon name="chevronLeft" className="size-5" />
          </button>

          <button
            type="button"
            onClick={toggleFlag}
            aria-label={isFlagged ? 'Remove flag' : 'Flag for review'}
            aria-pressed={isFlagged}
            className={`inline-flex min-h-[48px] shrink-0 items-center justify-center gap-1.5 rounded-xl border px-3.5 text-sm font-semibold transition ${
              isFlagged
                ? 'border-warn-border bg-warn-bg text-warn'
                : 'border-line bg-surface text-muted hover:bg-surface-2'
            }`}
          >
            <Icon name="flag" className="size-4" filled={isFlagged} />
            <span>Flag</span>
          </button>

          {renderMobilePrimary()}
        </div>
      </div>

      {/* Tablet & Mobile Slide-Over Navigator Drawer */}
      {drawerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Question Navigator"
          className="fixed inset-0 z-40 flex justify-end lg:hidden"
        >
          <div
            onClick={() => setDrawerOpen(false)}
            className="fixed inset-0 bg-ink/40 backdrop-blur-[1px]"
          />
          <div className="relative z-10 flex h-full w-80 max-w-[88vw] flex-col overflow-y-auto border-l border-line bg-app p-5 shadow-2xl">
            <div className="mb-4 flex items-center justify-between gap-2">
              <p className="text-base font-extrabold">Session Overview</p>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close navigator"
                className="flex size-11 items-center justify-center rounded-xl border border-line bg-surface text-ink hover:bg-surface-2"
              >
                <Icon name="x" className="size-5" />
              </button>
            </div>
            <SessionNavigatorPanel
              mode={mode}
              timed={timed}
              remaining={remaining}
              questions={questions}
              index={index}
              answers={answers}
              flagged={flagged}
              flaggedOnly={flaggedOnly}
              onToggleFlaggedOnly={() => setFlaggedOnly((v) => !v)}
              onSelectQuestion={goTo}
              onEnd={endEarly}
              busy={busy}
            />
          </div>
        </div>
      )}
    </div>
  )
}
