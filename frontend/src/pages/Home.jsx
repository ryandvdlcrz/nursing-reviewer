import { useEffect, useMemo, useState } from 'react'
import { Link, useOutletContext } from 'react-router'
import { api } from '../api'
import Icon, { EcgWave, SubjectIcon } from '../components/Icon'

const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`

function ReadinessRing({ percent, size = 88, stroke = 7 }) {
  const hasValue = percent !== null && percent !== undefined
  const clamped = hasValue ? Math.max(0, Math.min(100, percent)) : 0
  const radius = (size - stroke) / 2
  const circumference = 2 * Math.PI * radius
  const offset = circumference - (clamped / 100) * circumference

  return (
    <div
      className="relative inline-flex shrink-0 items-center justify-center"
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
      <div className="absolute text-center">
        <p className="text-lg font-extrabold leading-none tabular-nums">
          {hasValue ? `${Math.round(clamped)}%` : '—'}
        </p>
        <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-wider opacity-80">
          Mastery
        </p>
      </div>
    </div>
  )
}

function AccuracyBar({ accuracy, answered }) {
  if (accuracy === null) {
    return (
      <div>
        <div className="h-2 rounded-full bg-surface-2" />
        <p className="mt-1.5 text-xs text-muted">No quiz answers yet</p>
      </div>
    )
  }
  const barColor =
    accuracy >= 75 ? 'bg-correct' : accuracy >= 60 ? 'bg-brand' : 'bg-warn'
  const statusLabel =
    accuracy >= 75 ? 'Board-Ready' : accuracy >= 60 ? 'Building' : 'Focus Area'
  const statusStyle =
    accuracy >= 75
      ? 'bg-correct-bg text-correct'
      : accuracy >= 60
        ? 'bg-brand-soft text-brand-strong'
        : 'bg-warn-bg text-warn'

  return (
    <div>
      <div
        className="h-2 overflow-hidden rounded-full bg-surface-2"
        role="progressbar"
        aria-label="Accuracy"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(accuracy)}
      >
        <div
          className={`h-full rounded-full transition-all ${barColor}`}
          style={{ width: `${accuracy}%` }}
        />
      </div>
      <div className="mt-2 flex items-center justify-between gap-2">
        <p className="text-xs font-medium tabular-nums text-muted">
          {accuracy}% accuracy · {answered} answered
        </p>
        <span
          className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${statusStyle}`}
        >
          {statusLabel}
        </span>
      </div>
    </div>
  )
}

function SubjectCard({ subject }) {
  return (
    <article className="rounded-2xl border border-line bg-surface p-5 shadow-xs transition hover:border-brand/40">
      <div className="flex items-start justify-between gap-3">
        <Link
          to={`/library?subject=${subject.subject_id}`}
          className="group flex min-w-0 flex-1 items-start gap-3"
        >
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-strong transition group-hover:bg-brand group-hover:text-on-brand">
            <SubjectIcon subject={subject.name} className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <h3 className="truncate text-base font-bold group-hover:text-brand-strong sm:text-lg">
                {subject.name}
              </h3>
              <Icon
                name="chevronRight"
                className="size-4 shrink-0 text-muted transition group-hover:translate-x-0.5 group-hover:text-brand"
              />
            </div>
            <p className="mt-0.5 text-xs font-medium tabular-nums text-muted sm:text-sm">
              {plural(subject.cards, 'card')} · {plural(subject.questions, 'question')}
            </p>
          </div>
        </Link>
        {subject.due_cards > 0 && (
          <Link
            to={`/study?subject=${subject.subject_id}`}
            className="shrink-0 rounded-full bg-brand-soft px-3 py-1 text-xs font-bold tabular-nums text-brand-strong transition hover:opacity-85"
          >
            {subject.due_cards} due
          </Link>
        )}
      </div>
      <Link to={`/library?subject=${subject.subject_id}`} className="mt-4 block">
        <AccuracyBar accuracy={subject.accuracy} answered={subject.answered} />
      </Link>
    </article>
  )
}

const PRIORITY_LENSES = [
  { key: 'ABCs', title: 'Airway → Breathing → Circulation' },
  { key: 'ADPIE', title: 'Assess before you intervene' },
  { key: 'Maslow', title: 'Physiological & safety first' },
]

export default function Home() {
  const outlet = useOutletContext() ?? {}
  const openLabs = outlet.openLabs

  const [subjects, setSubjects] = useState(null)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [query, setQuery] = useState('')
  const [adding, setAdding] = useState(false)
  const [name, setName] = useState('')
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let active = true
    api('/stats/subjects')
      .then((data) => {
        if (!active) return
        setSubjects(data)
        setError('')
      })
      .catch((err) => {
        if (active) setError(err.message)
      })
    return () => {
      active = false
    }
  }, [reloadKey])

  const reload = () => setReloadKey((key) => key + 1)

  const summary = useMemo(() => {
    const list = subjects ?? []
    const totalDue = list.reduce((sum, s) => sum + s.due_cards, 0)
    const totalQuestions = list.reduce((sum, s) => sum + s.questions, 0)
    const answered = list.reduce((sum, s) => sum + s.answered, 0)
    const correct = list.reduce((sum, s) => sum + s.correct, 0)
    const overallAccuracy = answered > 0 ? Math.round((correct / answered) * 100) : null
    return { totalDue, totalQuestions, overallAccuracy }
  }, [subjects])

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return (subjects ?? []).filter((s) => s.name.toLowerCase().includes(needle))
  }, [subjects, query])

  async function addSubject(event) {
    event.preventDefault()
    const trimmed = name.trim()
    if (!trimmed || saving) return

    setSaving(true)
    setFormError('')
    try {
      await api('/subjects', { method: 'POST', body: { name: trimmed } })
      setName('')
      setAdding(false)
      reload()
      window.dispatchEvent(new Event('thaling:subjects-changed'))
    } catch (err) {
      setFormError(
        err.status === 409
          ? 'You already have a subject with that name.'
          : err.message,
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <div>
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
          Hi, Nurse Thaling
        </h1>
        <p className="mt-1 text-sm text-muted sm:text-base">
          Steady clinical review builds PNLE &amp; NCLEX confidence.
        </p>
      </div>

      <section className="clinical-hero-grid relative mt-6 overflow-hidden rounded-3xl border border-brand/20 bg-hero-bg p-6 text-hero-ink shadow-sm sm:p-8">
        <EcgWave className="pointer-events-none absolute inset-x-0 bottom-0 h-11 w-full text-white/15" />

        <div className="relative z-10 flex items-center justify-between gap-6">
          <div className="min-w-0 flex-1">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold uppercase tracking-wider">
              <Icon name="stethoscope" className="size-3.5" />
              RN Board Readiness Queue
            </span>
            <p className="mt-2.5 text-2xl font-extrabold tabular-nums sm:text-3xl">
              {subjects === null
                ? 'Loading queue...'
                : summary.totalDue > 0
                  ? `${plural(summary.totalDue, 'card')} due today`
                  : 'All flashcards caught up'}
            </p>
            <p className="mt-1 text-sm opacity-90">
              {subjects !== null && summary.totalQuestions > 0
                ? `${plural(summary.totalQuestions, 'board-style question')} ready in your clinical bank.`
                : 'Build your flashcards and clinical patient scenarios below.'}
            </p>
          </div>
          {subjects !== null && (
            <div className="hidden sm:block">
              <ReadinessRing percent={summary.overallAccuracy} />
            </div>
          )}
        </div>

        <div className="relative z-10 mt-6 flex flex-wrap gap-2.5">
          <Link
            to="/study"
            className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-bold text-[#5B21B6] transition hover:bg-white/90"
          >
            <Icon name="cards" className="size-4" />
            Start studying
          </Link>
          <Link
            to="/quiz"
            className="inline-flex min-h-[46px] items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-white/20"
          >
            <Icon name="quiz" className="size-4" />
            Practice quiz
          </Link>
          <Link
            to="/mock"
            className="inline-flex min-h-[46px] items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-white/20"
          >
            <Icon name="timer" className="size-4" />
            Mock exam
          </Link>
          {openLabs && (
            <button
              type="button"
              onClick={openLabs}
              className="inline-flex min-h-[46px] items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/20"
            >
              <Icon name="flask" className="size-4" />
              Lab values
            </button>
          )}
        </div>
      </section>

      {subjects !== null && (
        <div className="mt-4 grid grid-cols-3 gap-2.5 sm:gap-3">
          <div className="min-w-0 rounded-2xl border border-line bg-surface px-3 py-3.5 sm:px-4">
            <p className="truncate text-xs font-medium text-muted">Subjects</p>
            <p className="mt-0.5 text-xl font-extrabold tabular-nums">
              {subjects.length}
            </p>
          </div>
          <div className="min-w-0 rounded-2xl border border-line bg-surface px-3 py-3.5 sm:px-4">
            <p className="truncate text-xs font-medium text-muted">Questions</p>
            <p className="mt-0.5 text-xl font-extrabold tabular-nums">
              {summary.totalQuestions}
            </p>
          </div>
          <div className="min-w-0 rounded-2xl border border-line bg-surface px-3 py-3.5 sm:px-4">
            <p className="truncate text-xs font-medium text-muted">Mastery</p>
            <p className="mt-0.5 text-xl font-extrabold tabular-nums">
              {summary.overallAccuracy === null ? '—' : `${summary.overallAccuracy}%`}
            </p>
          </div>
        </div>
      )}

      {/* Nursing Priority Framework Quick-Reference Strip */}
      <section
        aria-label="Clinical Priority Lenses"
        className="mt-4 rounded-2xl border border-line bg-surface p-4 shadow-xs"
      >
        <div className="flex items-center justify-between gap-2">
          <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-brand-strong">
            <Icon name="activity" className="size-3.5" />
            Clinical Priority Lenses
          </p>
          <span className="text-[11px] font-medium text-muted">
            Board triage mindset
          </span>
        </div>
        <div className="mt-2.5 grid gap-2 sm:grid-cols-3">
          {PRIORITY_LENSES.map((lens) => (
            <div
              key={lens.key}
              className="flex items-center gap-2.5 rounded-xl bg-surface-2/75 px-3 py-2"
            >
              <span className="shrink-0 rounded-md bg-brand-soft px-2 py-0.5 text-xs font-extrabold text-brand-strong">
                {lens.key}
              </span>
              <span className="min-w-0 truncate text-xs font-medium text-ink">
                {lens.title}
              </span>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-6">
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Icon
              name="search"
              className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted"
            />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search nursing subjects..."
              aria-label="Search subjects"
              className="min-h-[48px] w-full rounded-xl border border-line bg-surface py-3 pl-12 pr-4 text-base text-ink placeholder:text-muted/70 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30"
            />
          </div>
          <button
            type="button"
            onClick={() => setAdding((value) => !value)}
            className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-line bg-surface px-5 py-3 text-sm font-semibold text-brand-strong transition hover:bg-surface-2"
          >
            <Icon name="plus" className="size-4" />
            New subject
          </button>
        </div>

        {adding && (
          <form
            onSubmit={addSubject}
            className="mt-3 rounded-2xl border border-line bg-surface p-4 shadow-xs"
          >
            <label htmlFor="subject-name" className="block text-sm font-semibold">
              Subject name
            </label>
            <div className="mt-2 flex flex-col gap-3 sm:flex-row">
              <input
                id="subject-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                maxLength={100}
                placeholder="e.g., Medical-Surgical Nursing"
                className="min-h-[48px] flex-1 rounded-xl border border-line bg-surface px-4 py-3 text-base text-ink placeholder:text-muted/70 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30"
              />
              <button
                type="submit"
                disabled={!name.trim() || saving}
                className="min-h-[48px] rounded-xl bg-brand px-5 py-3 text-sm font-semibold text-on-brand transition hover:bg-brand-strong disabled:opacity-60"
              >
                {saving ? 'Saving...' : 'Save subject'}
              </button>
            </div>
            {formError && (
              <p role="alert" className="mt-2 text-sm font-medium text-wrong">
                {formError}
              </p>
            )}
          </form>
        )}

        <div className="mt-5">
          {error ? (
            <div className="rounded-2xl border border-line bg-surface p-6 text-center">
              <p className="font-semibold">Could not load your subjects</p>
              <p className="mt-1 text-sm text-muted">{error}</p>
              <button
                type="button"
                onClick={reload}
                className="mt-4 min-h-[44px] rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-on-brand hover:bg-brand-strong"
              >
                Try again
              </button>
            </div>
          ) : subjects === null ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {[0, 1, 2, 3].map((item) => (
                <div
                  key={item}
                  className="h-32 animate-pulse rounded-2xl border border-line bg-surface"
                />
              ))}
            </div>
          ) : subjects.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-line-strong bg-surface p-8 text-center">
              <p className="font-bold">No subjects yet</p>
              <p className="mt-1 text-sm text-muted">
                Tap New subject to create your first nursing category (e.g., Pharmacology, Maternal &amp; Child).
              </p>
            </div>
          ) : filtered.length === 0 ? (
            <p className="py-6 text-center text-muted">
              No subject matches your search.
            </p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {filtered.map((subject) => (
                <SubjectCard key={subject.subject_id} subject={subject} />
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  )
}
