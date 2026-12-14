import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { api } from '../api'
import Icon from '../components/Icon'
import QuizRunner from '../components/QuizRunner'

const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`

const COUNTS = {
  quiz: [5, 10, 20],
  mock: [10, 25, 50, 100],
}

const inputClass =
  'min-h-[48px] w-full rounded-xl border border-line bg-input px-4 py-3 text-base text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30'

export default function Practice({ mode }) {
  const isMock = mode === 'mock'

  const [subjects, setSubjects] = useState(null)
  const [loadError, setLoadError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [subjectId, setSubjectId] = useState('')
  const [count, setCount] = useState(isMock ? 25 : 10)
  const [starting, setStarting] = useState(false)
  const [error, setError] = useState('')
  const [session, setSession] = useState(null)

  useEffect(() => {
    let active = true
    api('/stats/subjects')
      .then((data) => {
        if (!active) return
        setSubjects(data)
        setLoadError('')
      })
      .catch((err) => {
        if (active) setLoadError(err.message)
      })
    return () => {
      active = false
    }
  }, [reloadKey])

  const subjectMap = useMemo(
    () => new Map((subjects ?? []).map((s) => [s.subject_id, s.name])),
    [subjects],
  )

  const withQuestions = useMemo(
    () => (subjects ?? []).filter((subject) => subject.questions > 0),
    [subjects],
  )
  const totalQuestions = withQuestions.reduce((sum, s) => sum + s.questions, 0)

  const chosenSubject = withQuestions.find((s) => String(s.subject_id) === subjectId)
  const available = isMock || !chosenSubject ? totalQuestions : chosenSubject.questions
  const willGet = Math.min(count, available)

  async function start() {
    if (starting || willGet === 0) return
    setStarting(true)
    setError('')
    try {
      const attempt = await api('/attempts', {
        method: 'POST',
        body: {
          mode,
          subject_id: !isMock && chosenSubject ? chosenSubject.subject_id : null,
          num_questions: count,
        },
      })
      setSession({
        attempt,
        timeLimitSeconds: isMock ? attempt.total * 60 : 0,
        deadline: isMock ? Date.now() + attempt.total * 60 * 1000 : 0,
      })
    } catch (err) {
      setError(
        err.status === 404
          ? 'There are no questions to practice yet. Add some first.'
          : err.message,
      )
    } finally {
      setStarting(false)
    }
  }

  if (session) {
    return (
      <QuizRunner
        key={session.attempt.id}
        attempt={session.attempt}
        mode={mode}
        deadline={session.deadline}
        timeLimitSeconds={session.timeLimitSeconds}
        subjectMap={subjectMap}
        onExit={() => {
          setSession(null)
          setReloadKey((value) => value + 1)
        }}
      />
    )
  }

  let content
  if (loadError) {
    content = (
      <div className="mt-6 rounded-2xl border border-line bg-surface p-6 text-center shadow-xs">
        <p className="font-semibold">Could not load your subjects</p>
        <p className="mt-1 text-sm text-muted">{loadError}</p>
        <button
          type="button"
          onClick={() => setReloadKey((value) => value + 1)}
          className="mt-4 min-h-[44px] rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-on-brand transition hover:bg-brand-hover"
        >
          Try again
        </button>
      </div>
    )
  } else if (subjects === null) {
    content = (
      <div className="mt-6 h-72 animate-pulse rounded-2xl border border-line bg-surface" />
    )
  } else if (totalQuestions === 0) {
    content = (
      <div className="mt-6 rounded-2xl border border-dashed border-line-strong bg-surface p-8 text-center">
        <p className="font-bold">No questions yet</p>
        <p className="mt-1 text-sm text-muted">
          Add multiple-choice questions first, by hand or from an image or PDF.
        </p>
        <Link
          to="/add"
          className="mt-5 inline-flex min-h-[44px] items-center rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-on-brand transition hover:bg-brand-hover"
        >
          Add questions
        </Link>
      </div>
    )
  } else {
    content = (
      <div className="mt-6 space-y-6 rounded-2xl border border-line bg-surface p-4 shadow-xs sm:p-8">
        {isMock ? (
          <div className="rounded-xl border border-line border-l-4 border-l-brand bg-brand-soft/60 p-4 text-sm">
            <p className="flex items-center gap-2 font-bold text-brand-strong">
              <Icon name="clipboardCheck" className="size-4 shrink-0" />
              How the mock exam works
            </p>
            <ul className="mt-2 list-disc space-y-1 pl-5 leading-relaxed text-muted">
              <li>Random clinical items sampled across all your subjects.</li>
              <li>1 minute per question—auto-submits when the timer hits 0:00.</li>
              <li>Answers and clinical rationales unlock together at the end.</li>
            </ul>
          </div>
        ) : (
          <div>
            <label htmlFor="quiz-subject" className="block text-sm font-semibold">
              Clinical Subject
            </label>
            <select
              id="quiz-subject"
              value={subjectId}
              onChange={(event) => setSubjectId(event.target.value)}
              className={`${inputClass} mt-2`}
            >
              <option value="">
                All subjects ({plural(totalQuestions, 'question')})
              </option>
              {withQuestions.map((subject) => (
                <option key={subject.subject_id} value={subject.subject_id}>
                  {subject.name} ({plural(subject.questions, 'question')})
                </option>
              ))}
            </select>
          </div>
        )}

        <div>
          <p className="text-sm font-semibold">Number of questions</p>
          <div
            className={`mt-2.5 grid gap-2 sm:flex sm:flex-wrap sm:gap-2.5 ${
              isMock ? 'grid-cols-4' : 'grid-cols-3'
            }`}
          >
            {COUNTS[mode].map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setCount(value)}
                aria-pressed={count === value}
                className={`min-h-[46px] rounded-xl border px-2 py-2.5 text-sm font-bold tabular-nums transition sm:min-w-[68px] sm:px-5 ${
                  count === value
                    ? 'border-brand bg-brand text-on-brand shadow-xs'
                    : 'border-line bg-surface text-muted hover:border-brand/40 hover:bg-surface-2 hover:text-ink'
                }`}
              >
                {value}
              </button>
            ))}
          </div>
          <p className="mt-2.5 text-xs font-medium tabular-nums text-muted">
            Session size: {plural(willGet, 'question')}
            {willGet < count ? ` (all available${isMock ? '' : ' in this subject'})` : ''}
            {isMock ? ` · ${plural(willGet, 'minute')} on the clock` : ' · Untimed with rationales'}
          </p>
        </div>

        {error && (
          <p role="alert" className="text-sm font-medium text-wrong">
            {error}
          </p>
        )}

        <button
          type="button"
          onClick={start}
          disabled={starting || willGet === 0}
          className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-brand px-6 py-3.5 text-sm font-semibold text-on-brand transition hover:bg-brand-hover disabled:opacity-60"
        >
          {starting ? 'Preparing session...' : isMock ? 'Start mock exam' : 'Start practice quiz'}
          {!starting && <Icon name="arrowRight" className="size-4" />}
        </button>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-[760px]">
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-soft px-3 py-1 text-xs font-semibold text-brand-strong">
          <Icon name={isMock ? 'clipboardCheck' : 'stethoscope'} className="size-3.5" />
          {isMock ? 'Timed Board Simulation' : 'Tutor Mode · Immediate Rationale'}
        </span>
        <span className="inline-flex items-center rounded-full border border-line bg-surface px-2.5 py-1 text-[11px] font-semibold text-muted">
          Board-Style Multiple Choice
        </span>
      </div>
      <h1 className="mt-2.5 text-2xl font-extrabold tracking-tight sm:text-3xl">
        {isMock ? 'Mock Exam' : 'Practice Quiz'}
      </h1>
      <p className="mt-1 text-sm text-muted sm:text-base">
        {isMock
          ? 'Simulate board exam pacing across all subjects without hints.'
          : 'Work through patient scenarios with immediate clinical rationales.'}
      </p>
      {content}
    </div>
  )
}
