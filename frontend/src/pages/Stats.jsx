import { useEffect, useMemo, useState } from 'react'
import { api } from '../api'
import Icon, { EcgWave, SubjectIcon } from '../components/Icon'

const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`

function formatWhen(iso) {
  return new Date(iso).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

function MasteryRing({ percent }) {
  const size = 64
  const stroke = 6
  const hasValue = percent !== null && percent !== undefined
  const clamped = hasValue ? Math.max(0, Math.min(100, percent)) : 0
  const radius = (size - stroke) / 2
  const circumference = 2 * Math.PI * radius
  const offset = circumference - (clamped / 100) * circumference

  return (
    <div
      className="relative inline-flex shrink-0 items-center justify-center text-brand-strong"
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
        />
      </svg>
      <span className="absolute text-xs font-extrabold tabular-nums text-ink">
        {hasValue ? `${Math.round(clamped)}%` : '—'}
      </span>
    </div>
  )
}

function AccuracyBar({ accuracy }) {
  if (accuracy === null) {
    return <div className="h-2 rounded-full bg-surface-2" />
  }
  const barColor =
    accuracy >= 75 ? 'bg-correct' : accuracy >= 60 ? 'bg-brand' : 'bg-warn'
  return (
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
  )
}

function StatCard({ label, value, hint, ring }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-2xl border border-line bg-surface p-5 shadow-xs">
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted">
          {label}
        </p>
        <p className="mt-1.5 text-3xl font-extrabold tabular-nums">{value}</p>
        {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
      </div>
      {ring}
    </div>
  )
}

function Section({ title, subtitle, children }) {
  return (
    <section className="mt-6 rounded-2xl border border-line bg-surface p-5 shadow-xs sm:p-6">
      <h2 className="text-base font-bold">{title}</h2>
      {subtitle && <p className="mt-0.5 text-xs text-muted">{subtitle}</p>}
      <div className="mt-4">{children}</div>
    </section>
  )
}

export default function Stats() {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let active = true
    Promise.all([api('/stats/subjects'), api('/stats/weak'), api('/stats/recent')])
      .then(([subjects, weak, recent]) => {
        if (!active) return
        setData({ subjects, weak, recent })
        setError('')
      })
      .catch((err) => {
        if (active) setError(err.message)
      })
    return () => {
      active = false
    }
  }, [reloadKey])

  const totals = useMemo(() => {
    const subjects = data?.subjects ?? []
    const answered = subjects.reduce((sum, s) => sum + s.answered, 0)
    const correct = subjects.reduce((sum, s) => sum + s.correct, 0)
    const due = subjects.reduce((sum, s) => sum + s.due_cards, 0)
    return {
      answered,
      due,
      accuracy: answered ? Math.round((correct / answered) * 1000) / 10 : null,
    }
  }, [data])

  let body
  if (error) {
    body = (
      <div className="mt-6 rounded-2xl border border-line bg-surface p-6 text-center">
        <p className="font-semibold">Could not load your stats</p>
        <p className="mt-1 text-sm text-muted">{error}</p>
        <button
          type="button"
          onClick={() => setReloadKey((value) => value + 1)}
          className="mt-4 min-h-[44px] rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-on-brand hover:bg-brand-hover"
        >
          Try again
        </button>
      </div>
    )
  } else if (data === null) {
    body = (
      <div className="mt-6 space-y-4">
        <div className="h-28 animate-pulse rounded-2xl border border-line bg-surface" />
        <div className="h-48 animate-pulse rounded-2xl border border-line bg-surface" />
      </div>
    )
  } else if (data.subjects.length === 0) {
    body = (
      <div className="mt-6 rounded-2xl border border-dashed border-line-strong bg-surface p-8 text-center">
        <p className="font-bold">No stats yet</p>
        <p className="mt-1 text-sm text-muted">
          Create a subject and take a quiz, and your progress will show up here.
        </p>
      </div>
    )
  } else {
    const chronological = [...data.recent].reverse()
    const focus = data.weak.filter((subject) => subject.accuracy < 80)
    const readinessBadge =
      totals.accuracy === null
        ? 'Baseline Pending'
        : totals.accuracy >= 75
          ? 'Board-Ready (≥ 75%)'
          : totals.accuracy >= 60
            ? 'Approaching 75% Benchmark'
            : 'Diagnostic Building'

    body = (
      <>
        <div className="clinical-hero clinical-hero-grid relative mt-6 overflow-hidden rounded-2xl border px-5 py-4 text-hero-ink shadow-xs">
          <EcgWave className="pointer-events-none absolute inset-x-0 bottom-0 h-8 w-full text-white/15 dark:text-brand-strong/25" />
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Icon name="graduationCap" className="size-5 shrink-0" />
              <p className="text-sm font-bold">RN Licensure Readiness Benchmark: 75%</p>
            </div>
            <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-bold dark:border dark:border-brand-soft-border dark:bg-brand-soft dark:text-brand-strong">
              {readinessBadge}
            </span>
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <StatCard
            label="Overall accuracy"
            value={totals.accuracy === null ? '—' : `${totals.accuracy}%`}
            hint="75% board benchmark"
            ring={<MasteryRing percent={totals.accuracy} />}
          />
          <StatCard
            label="Questions answered"
            value={totals.answered}
            hint="Quiz & mock attempts"
          />
          <StatCard
            label="Cards due today"
            value={totals.due}
            hint="Ready for SRS review"
          />
        </div>

        <Section
          title="Score Trajectory"
          subtitle="Dashed line marks the 75% board-exam passing benchmark."
        >
          {chronological.length === 0 ? (
            <p className="text-sm text-muted">
              Finish a quiz or mock exam, and your scores will show up here.
            </p>
          ) : (
            <>
              <div className="relative flex items-end gap-2 pt-3">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-[calc(20px+0.75*7rem)] border-t border-dashed border-brand/45"
                />
                {chronological.map((attempt) => {
                  const pct = Math.round(attempt.percent)
                  const barTone =
                    pct >= 75 ? 'bg-correct' : pct >= 60 ? 'bg-brand' : 'bg-warn'
                  return (
                    <div
                      key={attempt.id}
                      className="relative flex min-w-0 flex-1 flex-col items-center gap-1"
                    >
                      <div className="flex h-28 w-full items-end">
                        <div
                          className={`w-full rounded-t-lg transition-all ${barTone}`}
                          style={{ height: `${Math.max(attempt.percent, 4)}%` }}
                        />
                      </div>
                      <span className="text-[11px] font-bold tabular-nums text-muted">
                        {pct}%
                      </span>
                    </div>
                  )
                })}
              </div>
              <p className="mt-3 text-xs text-muted">
                Last {plural(chronological.length, 'attempt')}, oldest on the left.
              </p>
            </>
          )}
        </Section>

        <Section title="Mastery by Subject">
          <div className="space-y-4">
            {data.subjects.map((subject) => (
              <div key={subject.subject_id}>
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="flex min-w-0 items-center gap-2 font-semibold">
                    <SubjectIcon
                      subject={subject.name}
                      className="size-4 shrink-0 text-brand-strong"
                    />
                    <span className="truncate">{subject.name}</span>
                  </span>
                  <span className="shrink-0 font-medium tabular-nums text-muted">
                    {subject.accuracy === null
                      ? 'No answers yet'
                      : `${subject.accuracy}% (${subject.correct}/${subject.answered})`}
                  </span>
                </div>
                <div className="mt-1.5">
                  <AccuracyBar accuracy={subject.accuracy} />
                </div>
              </div>
            ))}
          </div>
        </Section>

        <Section title="Priority Focus Areas">
          {data.weak.length === 0 ? (
            <p className="text-sm text-muted">
              Answer at least 5 questions in a subject to unlock diagnostic focus alerts.
            </p>
          ) : focus.length === 0 ? (
            <div className="flex items-center gap-2 rounded-xl border border-correct-border bg-correct-bg px-4 py-3 text-sm font-medium text-correct">
              <Icon name="check" className="size-4 shrink-0" />
              Every practiced subject is currently at 80% mastery or higher.
            </div>
          ) : (
            <ul className="space-y-2.5">
              {focus.map((subject) => (
                <li
                  key={subject.subject_id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-warn-border bg-warn-bg/60 px-4 py-3"
                >
                  <span className="flex min-w-0 items-center gap-2 font-semibold text-ink">
                    <SubjectIcon
                      subject={subject.name}
                      className="size-4 shrink-0 text-warn"
                    />
                    <span className="truncate">{subject.name}</span>
                  </span>
                  <span className="shrink-0 rounded-full border border-warn-border bg-warn-bg px-2.5 py-0.5 text-xs font-extrabold tabular-nums text-warn">
                    {subject.accuracy}%
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section title="Recent Attempts">
          {data.recent.length === 0 ? (
            <p className="text-sm text-muted">No finished quizzes or exams yet.</p>
          ) : (
            <ul className="divide-y divide-line">
              {data.recent.map((attempt) => {
                const pct = Math.round(attempt.percent)
                return (
                  <li
                    key={attempt.id}
                    className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0">
                      <span
                        className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-bold ${
                          attempt.mode === 'mock'
                            ? 'bg-brand-soft text-brand-strong'
                            : 'bg-surface-2 text-ink'
                        }`}
                      >
                        {attempt.mode === 'mock' ? 'Mock exam' : 'Practice quiz'}
                      </span>
                      <p className="mt-1 text-xs text-muted">
                        {formatWhen(attempt.finished_at)}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <span
                        className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-extrabold tabular-nums ${
                          pct >= 75
                            ? 'bg-correct-bg text-correct'
                            : 'bg-warn-bg text-warn'
                        }`}
                      >
                        {pct}%
                      </span>
                      <p className="mt-1 text-xs font-medium tabular-nums text-muted">
                        {attempt.score} of {attempt.total}
                      </p>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </Section>
      </>
    )
  }

  return (
    <div className="mx-auto max-w-4xl">
      <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
        Stats &amp; Readiness
      </h1>
      <p className="mt-1 text-sm text-muted sm:text-base">
        Track board exam accuracy, weak areas, and attempt history.
      </p>
      {body}
    </div>
  )
}
