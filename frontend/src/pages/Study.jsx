import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useOutletContext, useSearchParams } from 'react-router'
import { api } from '../api'
import Icon, { SubjectIcon } from '../components/Icon'
import NotesPanel from '../components/NotesPanel'

const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`

const RATINGS = [
  {
    value: 'again',
    label: 'Again',
    key: '1',
    style: 'border border-wrong-border bg-wrong-bg text-wrong hover:opacity-90',
    tallyStyle: 'border border-wrong-border bg-wrong-bg text-wrong',
  },
  {
    value: 'good',
    label: 'Good',
    key: '2',
    style: 'bg-brand text-on-brand hover:bg-brand-hover',
    tallyStyle: 'border border-brand/30 bg-brand-soft text-brand-strong',
  },
  {
    value: 'easy',
    label: 'Easy',
    key: '3',
    style: 'border border-correct-border bg-correct-bg text-correct hover:opacity-90',
    tallyStyle: 'border border-correct-border bg-correct-bg text-correct',
  },
]

const EMPTY_TALLY = { again: 0, good: 0, easy: 0 }

export default function Study() {
  const outlet = useOutletContext() ?? {}
  const openLabs = outlet.openLabs
  const [params, setParams] = useSearchParams()
  const subjectId = params.get('subject') ?? ''

  const [subjects, setSubjects] = useState([])
  const [reloadKey, setReloadKey] = useState(0)
  const [load, setLoad] = useState({ key: '', data: null, error: '' })
  const [index, setIndex] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [busy, setBusy] = useState(false)
  const [tally, setTally] = useState(EMPTY_TALLY)
  const [bookmarked, setBookmarked] = useState({})
  const [actionError, setActionError] = useState('')

  const key = `${subjectId}|${reloadKey}`
  const loading = load.key !== key
  const cards = load.data?.cards ?? []
  const card = cards[index]
  const isBookmarked = card ? (bookmarked[card.id] ?? card.bookmarked) : false

  const subjectMap = useMemo(
    () => new Map(subjects.map((s) => [s.id, s.name])),
    [subjects],
  )

  useEffect(() => {
    let active = true
    api('/subjects')
      .then((list) => {
        if (active) setSubjects(list)
      })
      .catch(() => {
        // the filter is optional, the study session still works without it
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    let active = true
    const query = new URLSearchParams({ limit: '20' })
    if (subjectId) query.set('subject_id', subjectId)

    api(`/study/due?${query}`)
      .then((data) => {
        if (!active) return
        setLoad({ key, data, error: '' })
        setIndex(0)
        setFlipped(false)
        setTally(EMPTY_TALLY)
        setBookmarked({})
        setActionError('')
      })
      .catch((err) => {
        if (active) setLoad({ key, data: null, error: err.message })
      })

    return () => {
      active = false
    }
  }, [key, subjectId])

  const rate = useCallback(
    async (rating) => {
      if (!card || !flipped || busy) return
      setBusy(true)
      setActionError('')
      try {
        await api('/study/review', {
          method: 'POST',
          body: { card_id: card.id, rating },
        })
        setTally((current) => ({ ...current, [rating]: current[rating] + 1 }))
        setIndex((current) => current + 1)
        setFlipped(false)
      } catch (err) {
        setActionError(err.message)
      } finally {
        setBusy(false)
      }
    },
    [card, flipped, busy],
  )

  useEffect(() => {
    function onKeyDown(event) {
      if (event.metaKey || event.ctrlKey || event.altKey) return
      const tag = event.target.tagName
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return
      if (!card) return

      if (event.key === ' ' || event.key === 'Enter') {
        if (!flipped) {
          event.preventDefault()
          setFlipped(true)
        }
        return
      }
      if (flipped) {
        const match = RATINGS.find((item) => item.key === event.key)
        if (match) rate(match.value)
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [card, flipped, rate])

  async function toggleBookmark() {
    if (!card) return
    const next = !isBookmarked
    setBookmarked((current) => ({ ...current, [card.id]: next }))
    try {
      await api(`/cards/${card.id}`, { method: 'PUT', body: { bookmarked: next } })
    } catch (err) {
      setBookmarked((current) => ({ ...current, [card.id]: !next }))
      setActionError(err.message)
    }
  }

  function changeSubject(value) {
    setParams(value ? { subject: value } : {})
  }

  const done = !loading && load.data && cards.length > 0 && index >= cards.length
  const moreDue = load.data ? load.data.total_due - cards.length : 0
  const currentSubjectName = card ? subjectMap.get(card.subject_id) : null

  let body
  if (loading) {
    body = (
      <div className="h-80 animate-pulse rounded-3xl border border-line bg-surface" />
    )
  } else if (load.error) {
    body = (
      <div className="rounded-2xl border border-line bg-surface p-6 text-center shadow-xs">
        <p className="font-semibold">Could not load your cards</p>
        <p className="mt-1 text-sm text-muted">{load.error}</p>
        <button
          type="button"
          onClick={() => setReloadKey((value) => value + 1)}
          className="mt-4 min-h-[44px] rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-on-brand hover:bg-brand-hover"
        >
          Try again
        </button>
      </div>
    )
  } else if (cards.length === 0) {
    body = (
      <div className="rounded-3xl border border-dashed border-line-strong bg-surface p-10 text-center">
        <p className="text-xl font-bold">Nothing due right now</p>
        <p className="mt-1 text-sm text-muted sm:text-base">
          You are all caught up. Cards scheduled via spaced repetition will reappear here when due.
        </p>
        <Link
          to="/"
          className="mt-6 inline-flex min-h-[48px] items-center rounded-xl bg-brand px-5 py-3 text-sm font-semibold text-on-brand hover:bg-brand-hover"
        >
          Back to Home
        </Link>
      </div>
    )
  } else if (done) {
    body = (
      <div className="rounded-3xl border border-line bg-surface p-6 text-center shadow-xs sm:p-8">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-correct-bg px-3 py-1 text-xs font-bold text-correct">
          <Icon name="check" className="size-3.5" />
          Review Complete
        </span>
        <h2 className="mt-3 text-2xl font-extrabold">Great clinical session!</h2>
        <p className="mt-1 text-sm text-muted">
          You reviewed {plural(cards.length, 'flashcard')}.
        </p>

        <dl className="mt-6 grid grid-cols-3 gap-3">
          {RATINGS.map((item) => (
            <div key={item.value} className={`rounded-2xl p-4 ${item.tallyStyle}`}>
              <dd className="text-2xl font-extrabold tabular-nums">{tally[item.value]}</dd>
              <dt className="mt-0.5 text-xs font-semibold">{item.label}</dt>
            </div>
          ))}
        </dl>

        {moreDue > 0 ? (
          <>
            <p className="mt-6 text-sm text-muted">
              {plural(moreDue, 'more card')} {moreDue === 1 ? 'is' : 'are'} still due.
            </p>
            <button
              type="button"
              onClick={() => setReloadKey((value) => value + 1)}
              className="mt-3 min-h-[48px] rounded-xl bg-brand px-6 py-3 text-sm font-semibold text-on-brand hover:bg-brand-hover"
            >
              Study more
            </button>
          </>
        ) : (
          <p className="mt-6 text-sm font-medium text-muted">
            You are all caught up for today.
          </p>
        )}

        <div className="mt-4">
          <Link to="/" className="text-sm font-semibold text-brand-strong hover:underline">
            Back to Home
          </Link>
        </div>
      </div>
    )
  } else {
    body = (
      <>
        <div className="flex items-center justify-between gap-3 text-xs font-semibold tabular-nums text-muted">
          <span>
            Card {index + 1} of {cards.length}
          </span>
          <span>{Math.round((index / cards.length) * 100)}% complete</span>
        </div>
        <div
          className="mt-2 h-2 overflow-hidden rounded-full bg-surface-2"
          role="progressbar"
          aria-label="Session progress"
          aria-valuemin={0}
          aria-valuemax={cards.length}
          aria-valuenow={index}
        >
          <div
            className="h-full rounded-full bg-brand transition-all duration-300"
            style={{ width: `${(index / cards.length) * 100}%` }}
          />
        </div>

        <div className="relative mt-5">
          <div className="overflow-hidden rounded-3xl border border-line border-t-4 border-t-brand bg-surface shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-surface-2/65 px-4 py-3 sm:px-8 sm:py-3.5">
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                {currentSubjectName && (
                  <span className="inline-flex max-w-[165px] items-center gap-1.5 rounded-full bg-brand-soft px-2.5 py-1 text-xs font-bold text-brand-strong sm:max-w-none sm:px-3">
                    <SubjectIcon subject={currentSubjectName} className="size-3.5 shrink-0" />
                    <span className="truncate">{currentSubjectName}</span>
                  </span>
                )}
                <span className="text-xs font-bold uppercase tracking-wider tabular-nums text-muted">
                  Card #{String(index + 1).padStart(2, '0')}
                </span>
              </div>
              <div className="flex items-center gap-1">
                {openLabs && (
                  <button
                    type="button"
                    onClick={openLabs}
                    aria-label="Open normal lab values"
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-line bg-surface px-2.5 py-1.5 text-xs font-semibold text-brand-strong transition hover:bg-surface-2"
                  >
                    <Icon name="flask" className="size-3.5" />
                    <span className="hidden sm:inline">Lab Values</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={toggleBookmark}
                  aria-label={isBookmarked ? 'Remove bookmark' : 'Bookmark this card'}
                  aria-pressed={isBookmarked}
                  className={`flex size-9 items-center justify-center rounded-xl transition ${
                    isBookmarked
                      ? 'bg-brand-soft text-brand-strong'
                      : 'text-muted hover:bg-surface hover:text-ink'
                  }`}
                >
                  <Icon name="bookmark" className="size-4" filled={isBookmarked} />
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setFlipped(true)}
              aria-label={flipped ? 'Card, answer shown' : 'Show answer'}
              className="block min-h-56 w-full p-4 text-left sm:p-9"
            >
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted">
                Clinical Prompt
              </p>
              <p className="mt-2 whitespace-pre-wrap break-words text-lg font-semibold leading-[1.68] text-ink sm:text-xl">
                {card.front}
              </p>

              {flipped ? (
                <div className="mt-6 rounded-2xl border border-brand-soft-border border-l-4 border-l-brand-strong bg-brand-soft p-5">
                  <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-brand-strong">
                    <Icon name="stethoscope" className="size-3.5" />
                    Nursing Answer / Intervention
                  </p>
                  <p className="mt-2 whitespace-pre-wrap break-words text-base leading-[1.68] text-ink sm:text-lg">
                    {card.back}
                  </p>
                </div>
              ) : (
                <p className="mt-10 text-sm font-medium text-muted">
                  Tap anywhere on the card to reveal the answer
                </p>
              )}
            </button>
          </div>
        </div>

        <div className="mt-4">
          {flipped ? (
            <div className="grid grid-cols-3 gap-2 sm:gap-3">
              {RATINGS.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  disabled={busy}
                  onClick={() => rate(item.value)}
                  className={`min-h-[50px] rounded-xl px-2 py-3 text-xs font-bold transition disabled:opacity-60 sm:text-sm ${item.style}`}
                >
                  {item.label}
                  <span className="ml-1.5 hidden text-xs opacity-65 md:inline">
                    {item.key}
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setFlipped(true)}
              className="min-h-[50px] w-full rounded-xl bg-brand py-3.5 text-sm font-semibold text-on-brand transition hover:bg-brand-hover"
            >
              Show Answer
            </button>
          )}

          {actionError && (
            <p role="alert" className="mt-3 text-sm font-medium text-wrong">
              {actionError}
            </p>
          )}

          <p className="mt-3 hidden text-center text-xs text-muted md:block">
            Space shows the answer. Then press 1 for Again, 2 for Good, 3 for Easy.
          </p>
        </div>

        {flipped && (
          <NotesPanel key={card.id} targetType="card" targetId={card.id} />
        )}
      </>
    )
  }

  return (
    <div className="mx-auto max-w-[760px]">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
            Flashcard Study
          </h1>
          {!loading && load.data && (
            <p className="mt-1 text-sm font-medium tabular-nums text-muted">
              {plural(load.data.total_due, 'card')} due in queue
            </p>
          )}
        </div>

        <div className="w-full sm:w-auto">
          <label htmlFor="subject-filter" className="sr-only">
            Subject
          </label>
          <select
            id="subject-filter"
            value={subjectId}
            onChange={(event) => changeSubject(event.target.value)}
            className="min-h-[44px] w-full rounded-xl border border-line bg-input px-4 py-2 text-sm font-medium text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30 sm:w-auto"
          >
            <option value="">All subjects</option>
            {subjects.map((subject) => (
              <option key={subject.id} value={subject.id}>
                {subject.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="mt-6">{body}</div>
    </div>
  )
}
