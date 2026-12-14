import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { api } from '../api'
import Icon, { SubjectIcon } from '../components/Icon'

const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`

const MIN_CHOICES = 2
const MAX_CHOICES = 6
const LETTERS = 'ABCDEF'

const SOURCE_LABELS = {
  ai: 'AI',
  manual: 'Manual',
  csv: 'CSV',
}

const QUESTION_FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'bookmarked', label: 'Bookmarked' },
  { id: 'ai', label: 'AI' },
  { id: 'manual', label: 'Manual' },
]

const CARD_FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'bookmarked', label: 'Bookmarked' },
]

const inputClass =
  'min-h-[48px] w-full rounded-xl border border-line bg-input px-4 py-3 text-base text-ink placeholder:text-muted/70 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30'
const labelClass = 'block text-sm font-semibold'
const primaryButton =
  'min-h-[44px] rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-on-brand transition hover:bg-brand-hover disabled:opacity-60'
const secondaryButton =
  'min-h-[44px] rounded-xl border border-line bg-surface px-4 py-2.5 text-sm font-semibold text-brand-strong transition hover:bg-surface-2 disabled:opacity-60'

function QuestionEditor({ item, subjects, onSave, onCancel }) {
  const [subjectId, setSubjectId] = useState(String(item.subject_id))
  const [question, setQuestion] = useState(item.question)
  const [choices, setChoices] = useState([...item.choices])
  const [correct, setCorrect] = useState(item.correct_index)
  const [rationale, setRationale] = useState(item.rationale ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const canSave =
    Boolean(subjectId) &&
    question.trim() &&
    choices.every((choice) => choice.trim()) &&
    correct !== null &&
    !saving

  function updateChoice(index, value) {
    setChoices((current) =>
      current.map((choice, i) => (i === index ? value : choice)),
    )
  }

  function addChoice() {
    setChoices((current) =>
      current.length < MAX_CHOICES ? [...current, ''] : current,
    )
  }

  function removeChoice(index) {
    setChoices((current) => current.filter((_, i) => i !== index))
    setCorrect((current) => {
      if (current === null || current === index) return null
      return current > index ? current - 1 : current
    })
  }

  async function submit(event) {
    event.preventDefault()
    if (!canSave) return

    const cleaned = choices.map((choice) => choice.trim())
    if (
      new Set(cleaned.map((choice) => choice.toLowerCase())).size !==
      cleaned.length
    ) {
      setError('Two of the choices are the same. Please make each one different.')
      return
    }

    setSaving(true)
    setError('')
    try {
      const updated = await api(`/questions/${item.id}`, {
        method: 'PUT',
        body: {
          subject_id: Number(subjectId),
          question: question.trim(),
          choices: cleaned,
          correct_index: correct,
          rationale: rationale.trim() || null,
        },
      })
      onSave(updated)
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  function onKeyDown(event) {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) submit(event)
  }

  return (
    <form
      onSubmit={submit}
      onKeyDown={onKeyDown}
      className="space-y-4 rounded-2xl border-2 border-brand bg-surface p-5 shadow-xs sm:p-6"
    >
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-bold text-brand-strong">Edit question</p>
        <button
          type="button"
          onClick={onCancel}
          disabled={saving}
          className="text-xs font-semibold text-muted hover:text-ink disabled:opacity-60"
        >
          Cancel
        </button>
      </div>

      <div>
        <label htmlFor={`edit-q-subject-${item.id}`} className={labelClass}>
          Subject
        </label>
        <select
          id={`edit-q-subject-${item.id}`}
          value={subjectId}
          onChange={(event) => setSubjectId(event.target.value)}
          className={`${inputClass} mt-1.5`}
        >
          {subjects.map((subject) => (
            <option key={subject.id} value={subject.id}>
              {subject.name}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor={`edit-q-text-${item.id}`} className={labelClass}>
          Question
        </label>
        <textarea
          id={`edit-q-text-${item.id}`}
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          rows={3}
          autoFocus
          className={`${inputClass} mt-1.5`}
        />
      </div>

      <fieldset>
        <legend className={labelClass}>Choices</legend>
        <p className="mt-0.5 text-xs text-muted">
          Select the circle next to the correct answer.
        </p>
        <div className="mt-2.5 space-y-2.5">
          {choices.map((choice, index) => (
            <div key={index} className="flex items-center gap-3">
              <input
                type="radio"
                name={`edit-correct-${item.id}`}
                checked={correct === index}
                onChange={() => setCorrect(index)}
                aria-label={`Mark choice ${LETTERS[index]} as correct`}
                className="size-5 shrink-0 accent-brand"
              />
              <span className="w-5 shrink-0 text-sm font-bold text-muted">
                {LETTERS[index]}
              </span>
              <input
                value={choice}
                onChange={(event) => updateChoice(index, event.target.value)}
                placeholder={`Choice ${LETTERS[index]}`}
                aria-label={`Choice ${LETTERS[index]}`}
                className={inputClass}
              />
              {choices.length > MIN_CHOICES && (
                <button
                  type="button"
                  onClick={() => removeChoice(index)}
                  aria-label={`Remove choice ${LETTERS[index]}`}
                  className="shrink-0 rounded-lg px-2.5 py-1 text-xl leading-none text-muted hover:bg-surface-2 hover:text-ink"
                >
                  ×
                </button>
              )}
            </div>
          ))}
        </div>
        {choices.length < MAX_CHOICES && (
          <button
            type="button"
            onClick={addChoice}
            className="mt-3 text-sm font-semibold text-brand-strong"
          >
            + Add another choice
          </button>
        )}
      </fieldset>

      <div>
        <label htmlFor={`edit-q-rationale-${item.id}`} className={labelClass}>
          Rationale <span className="font-normal text-muted">(optional)</span>
        </label>
        <textarea
          id={`edit-q-rationale-${item.id}`}
          value={rationale}
          onChange={(event) => setRationale(event.target.value)}
          rows={3}
          placeholder="Why is this the correct answer?"
          className={`${inputClass} mt-1.5`}
        />
      </div>

      {error && (
        <p role="alert" className="text-sm font-medium text-wrong">
          {error}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={!canSave} className={primaryButton}>
          {saving ? 'Saving...' : 'Save changes'}
        </button>
        <button
          type="button"
          onClick={onCancel}
          disabled={saving}
          className={secondaryButton}
        >
          Cancel
        </button>
        <span className="hidden text-xs text-muted md:inline">
          Ctrl + Enter to save
        </span>
      </div>
    </form>
  )
}

function QuestionItem({
  item,
  subjectName,
  showSubject,
  subjects,
  isEditing,
  isDeleting,
  onStartEdit,
  onCancelEdit,
  onSaveEdit,
  onStartDelete,
  onCancelDelete,
  onDeleted,
  onToggleBookmark,
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  if (isEditing) {
    return (
      <QuestionEditor
        item={item}
        subjects={subjects}
        onSave={onSaveEdit}
        onCancel={onCancelEdit}
      />
    )
  }

  async function confirmDelete() {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await api(`/questions/${item.id}`, { method: 'DELETE' })
      onDeleted(item.id)
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <article className="overflow-hidden rounded-2xl border border-line bg-surface p-4 shadow-xs sm:p-6">
      <div className="-mx-4 -mt-4 mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-line bg-surface-2/50 px-4 py-3 sm:-mx-6 sm:-mt-6 sm:px-6">
        <div className="flex flex-wrap items-center gap-2">
          {showSubject && subjectName && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-soft px-3 py-1 text-xs font-semibold text-brand-strong">
              <SubjectIcon subject={subjectName} className="size-3.5" />
              {subjectName}
            </span>
          )}
          <span className="rounded-full border border-line bg-surface px-2.5 py-0.5 text-xs font-medium text-muted">
            {SOURCE_LABELS[item.source] ?? item.source}
          </span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onToggleBookmark(item)}
            aria-label={item.bookmarked ? 'Remove bookmark' : 'Bookmark question'}
            aria-pressed={item.bookmarked}
            className={`rounded-xl p-2 transition ${
              item.bookmarked
                ? 'bg-brand-soft text-brand-strong'
                : 'text-muted hover:bg-surface-2 hover:text-ink'
            }`}
          >
            <Icon name="bookmark" className="size-4" filled={item.bookmarked} />
          </button>
          <button
            type="button"
            onClick={onStartEdit}
            aria-label="Edit question"
            className="flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-brand-strong transition hover:bg-surface-2"
          >
            <Icon name="edit" className="size-4" />
            Edit
          </button>
          <button
            type="button"
            onClick={() => {
              setError('')
              onStartDelete()
            }}
            aria-label="Delete question"
            className="flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-muted transition hover:bg-wrong-bg hover:text-wrong"
          >
            <Icon name="trash" className="size-4" />
            Delete
          </button>
        </div>
      </div>

      <p className="mt-3 whitespace-pre-wrap break-words text-base font-semibold leading-[1.65]">
        {item.question}
      </p>

      <ul className="mt-3.5 space-y-2">
        {item.choices.map((choice, index) => {
          const isCorrect = index === item.correct_index
          return (
            <li
              key={index}
              className={`flex items-start gap-3 rounded-xl border px-3.5 py-2.5 text-sm ${
                isCorrect
                  ? 'border-correct-border bg-correct-bg font-medium'
                  : 'border-line bg-surface'
              }`}
            >
              <span
                className={`flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                  isCorrect
                    ? 'bg-correct text-white dark:text-[#0d2417]'
                    : 'bg-surface-2 text-brand-strong'
                }`}
              >
                {LETTERS[index]}
              </span>
              <span className="min-w-0 flex-1 whitespace-pre-wrap break-words pt-0.5 leading-[1.6]">
                {choice}
              </span>
              {isCorrect && (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-correct-pill px-2 py-0.5 text-xs font-bold text-correct">
                  <Icon name="check" className="size-3.5" />
                  Correct
                </span>
              )}
            </li>
          )
        })}
      </ul>

      {item.rationale && (
        <div className="mt-3.5 rounded-xl border border-brand-soft-border border-l-4 border-l-brand-strong bg-brand-soft p-4 text-sm">
          <p className="text-xs font-bold uppercase tracking-wider text-brand-strong">
            Clinical Rationale
          </p>
          <p className="mt-1 whitespace-pre-wrap break-words leading-[1.65] text-ink">
            {item.rationale}
          </p>
        </div>
      )}

      {isDeleting && (
        <div
          role="alertdialog"
          aria-label="Delete this question?"
          className="mt-4 rounded-xl border border-wrong-border bg-wrong-bg/60 p-4"
        >
          <p className="text-sm font-bold text-ink">Delete this question?</p>
          <p className="mt-1 text-xs text-muted">
            Its notes will also be removed. This cannot be undone.
          </p>
          {error && (
            <p role="alert" className="mt-2 text-xs font-medium text-wrong">
              {error}
            </p>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={confirmDelete}
              disabled={busy}
              className="rounded-xl bg-wrong px-4 py-2 text-xs font-semibold text-white transition hover:opacity-90 disabled:opacity-60 dark:text-[#2a0d16]"
            >
              {busy ? 'Deleting...' : 'Yes, delete'}
            </button>
            <button
              type="button"
              onClick={onCancelDelete}
              disabled={busy}
              className="rounded-xl border border-line bg-surface px-4 py-2 text-xs font-semibold text-brand-strong transition hover:bg-surface-2 disabled:opacity-60"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </article>
  )
}

function CardEditor({ item, subjects, onSave, onCancel }) {
  const [subjectId, setSubjectId] = useState(String(item.subject_id))
  const [front, setFront] = useState(item.front)
  const [back, setBack] = useState(item.back)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const canSave = Boolean(subjectId) && front.trim() && back.trim() && !saving

  async function submit(event) {
    event.preventDefault()
    if (!canSave) return

    setSaving(true)
    setError('')
    try {
      const updated = await api(`/cards/${item.id}`, {
        method: 'PUT',
        body: {
          subject_id: Number(subjectId),
          front: front.trim(),
          back: back.trim(),
        },
      })
      onSave(updated)
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  function onKeyDown(event) {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) submit(event)
  }

  return (
    <form
      onSubmit={submit}
      onKeyDown={onKeyDown}
      className="space-y-4 rounded-2xl border-2 border-brand bg-surface p-5 shadow-xs sm:p-6"
    >
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-bold text-brand-strong">Edit card</p>
        <button
          type="button"
          onClick={onCancel}
          disabled={saving}
          className="text-xs font-semibold text-muted hover:text-ink disabled:opacity-60"
        >
          Cancel
        </button>
      </div>

      <div>
        <label htmlFor={`edit-c-subject-${item.id}`} className={labelClass}>
          Subject
        </label>
        <select
          id={`edit-c-subject-${item.id}`}
          value={subjectId}
          onChange={(event) => setSubjectId(event.target.value)}
          className={`${inputClass} mt-1.5`}
        >
          {subjects.map((subject) => (
            <option key={subject.id} value={subject.id}>
              {subject.name}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor={`edit-c-front-${item.id}`} className={labelClass}>
          Front (question or term)
        </label>
        <textarea
          id={`edit-c-front-${item.id}`}
          value={front}
          onChange={(event) => setFront(event.target.value)}
          rows={3}
          autoFocus
          className={`${inputClass} mt-1.5`}
        />
      </div>

      <div>
        <label htmlFor={`edit-c-back-${item.id}`} className={labelClass}>
          Back (answer)
        </label>
        <textarea
          id={`edit-c-back-${item.id}`}
          value={back}
          onChange={(event) => setBack(event.target.value)}
          rows={4}
          className={`${inputClass} mt-1.5`}
        />
      </div>

      {error && (
        <p role="alert" className="text-sm font-medium text-wrong">
          {error}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={!canSave} className={primaryButton}>
          {saving ? 'Saving...' : 'Save changes'}
        </button>
        <button
          type="button"
          onClick={onCancel}
          disabled={saving}
          className={secondaryButton}
        >
          Cancel
        </button>
        <span className="hidden text-xs text-muted md:inline">
          Ctrl + Enter to save
        </span>
      </div>
    </form>
  )
}

function CardItem({
  item,
  subjectName,
  showSubject,
  subjects,
  isEditing,
  isDeleting,
  onStartEdit,
  onCancelEdit,
  onSaveEdit,
  onStartDelete,
  onCancelDelete,
  onDeleted,
  onToggleBookmark,
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  if (isEditing) {
    return (
      <CardEditor
        item={item}
        subjects={subjects}
        onSave={onSaveEdit}
        onCancel={onCancelEdit}
      />
    )
  }

  async function confirmDelete() {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await api(`/cards/${item.id}`, { method: 'DELETE' })
      onDeleted(item.id)
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <article className="rounded-2xl border border-line bg-surface p-4 shadow-xs sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          {showSubject && subjectName && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-soft px-3 py-1 text-xs font-semibold text-brand-strong">
              <SubjectIcon subject={subjectName} className="size-3.5" />
              {subjectName}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onToggleBookmark(item)}
            aria-label={item.bookmarked ? 'Remove bookmark' : 'Bookmark card'}
            aria-pressed={item.bookmarked}
            className={`rounded-xl p-2 transition ${
              item.bookmarked
                ? 'bg-brand-soft text-brand-strong'
                : 'text-muted hover:bg-surface-2 hover:text-ink'
            }`}
          >
            <Icon name="bookmark" className="size-4" filled={item.bookmarked} />
          </button>
          <button
            type="button"
            onClick={onStartEdit}
            aria-label="Edit card"
            className="flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-brand-strong transition hover:bg-surface-2"
          >
            <Icon name="edit" className="size-4" />
            Edit
          </button>
          <button
            type="button"
            onClick={() => {
              setError('')
              onStartDelete()
            }}
            aria-label="Delete card"
            className="flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-muted transition hover:bg-wrong-bg hover:text-wrong"
          >
            <Icon name="trash" className="size-4" />
            Delete
          </button>
        </div>
      </div>

      <div className="mt-3 space-y-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-muted">
            Prompt
          </p>
          <p className="mt-1 whitespace-pre-wrap break-words text-base font-semibold leading-[1.65]">
            {item.front}
          </p>
        </div>
        <hr className="border-line" />
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-brand-strong">
            Answer
          </p>
          <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-[1.65] sm:text-base">
            {item.back}
          </p>
        </div>
      </div>

      {isDeleting && (
        <div
          role="alertdialog"
          aria-label="Delete this card?"
          className="mt-4 rounded-xl border border-wrong-border bg-wrong-bg/60 p-4"
        >
          <p className="text-sm font-bold text-ink">Delete this card?</p>
          <p className="mt-1 text-xs text-muted">
            Its study schedule and notes will also be removed. This cannot be undone.
          </p>
          {error && (
            <p role="alert" className="mt-2 text-xs font-medium text-wrong">
              {error}
            </p>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={confirmDelete}
              disabled={busy}
              className="rounded-xl bg-wrong px-4 py-2 text-xs font-semibold text-white transition hover:opacity-90 disabled:opacity-60 dark:text-[#2a0d16]"
            >
              {busy ? 'Deleting...' : 'Yes, delete'}
            </button>
            <button
              type="button"
              onClick={onCancelDelete}
              disabled={busy}
              className="rounded-xl border border-line bg-surface px-4 py-2 text-xs font-semibold text-brand-strong transition hover:bg-surface-2 disabled:opacity-60"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </article>
  )
}

function SubjectBar({
  subject,
  questionCount,
  cardCount,
  onRenamed,
  onDeleted,
}) {
  const [renaming, setRenaming] = useState(false)
  const [nameDraft, setNameDraft] = useState(subject.name)
  const [deleting, setDeleting] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submitRename(event) {
    event.preventDefault()
    const trimmed = nameDraft.trim()
    if (!trimmed || busy) return
    if (trimmed === subject.name) {
      setRenaming(false)
      return
    }

    setBusy(true)
    setError('')
    try {
      const updated = await api(`/subjects/${subject.id}`, {
        method: 'PUT',
        body: { name: trimmed },
      })
      onRenamed(updated)
      setRenaming(false)
    } catch (err) {
      setError(
        err.status === 409
          ? 'You already have a subject with that name.'
          : err.message,
      )
    } finally {
      setBusy(false)
    }
  }

  async function confirmDelete() {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await api(`/subjects/${subject.id}`, { method: 'DELETE' })
      onDeleted(subject.id)
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <section className="mt-4 rounded-2xl border border-line bg-surface p-4 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-strong">
            <SubjectIcon subject={subject.name} className="size-4" />
          </span>
          <div className="min-w-0">
            <h2 className="truncate font-bold">{subject.name}</h2>
            <p className="text-xs font-medium tabular-nums text-muted">
              {plural(questionCount, 'question')} · {plural(cardCount, 'card')}
            </p>
          </div>
        </div>
        {!renaming && !deleting && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setNameDraft(subject.name)
                setRenaming(true)
                setDeleting(false)
                setError('')
              }}
              className="rounded-xl border border-line px-3 py-1.5 text-xs font-semibold text-brand-strong transition hover:bg-surface-2"
            >
              Rename
            </button>
            <button
              type="button"
              onClick={() => {
                setDeleting(true)
                setRenaming(false)
                setError('')
              }}
              className="rounded-xl border border-line px-3 py-1.5 text-xs font-semibold text-muted transition hover:bg-wrong-bg hover:text-wrong"
            >
              Delete
            </button>
          </div>
        )}
      </div>

      {renaming && (
        <form onSubmit={submitRename} className="mt-3 space-y-2">
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              value={nameDraft}
              onChange={(event) => setNameDraft(event.target.value)}
              maxLength={100}
              aria-label="Subject name"
              autoFocus
              className="flex-1 rounded-xl border border-line bg-input px-3.5 py-2 text-sm text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30"
            />
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={!nameDraft.trim() || busy}
                className="rounded-xl bg-brand px-4 py-2 text-xs font-semibold text-on-brand transition hover:bg-brand-hover disabled:opacity-60"
              >
                {busy ? 'Saving...' : 'Save'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setRenaming(false)
                  setError('')
                }}
                disabled={busy}
                className="rounded-xl border border-line px-4 py-2 text-xs font-semibold text-brand-strong transition hover:bg-surface-2 disabled:opacity-60"
              >
                Cancel
              </button>
            </div>
          </div>
          {error && (
            <p role="alert" className="text-xs font-medium text-wrong">
              {error}
            </p>
          )}
        </form>
      )}

      {deleting && (
        <div
          role="alertdialog"
          aria-label={`Delete ${subject.name}?`}
          className="mt-3 rounded-xl border border-wrong-border bg-wrong-bg/60 p-4"
        >
          <p className="text-sm font-bold text-ink">Delete {subject.name}?</p>
          <p className="mt-1 text-xs text-muted">
            This permanently deletes all {plural(cardCount, 'card')},{' '}
            {plural(questionCount, 'question')}, and their notes. This cannot be undone.
          </p>
          {error && (
            <p role="alert" className="mt-2 text-xs font-medium text-wrong">
              {error}
            </p>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={confirmDelete}
              disabled={busy}
              className="rounded-xl bg-wrong px-4 py-2 text-xs font-semibold text-white transition hover:opacity-90 disabled:opacity-60 dark:text-[#2a0d16]"
            >
              {busy ? 'Deleting...' : 'Yes, delete'}
            </button>
            <button
              type="button"
              onClick={() => {
                setDeleting(false)
                setError('')
              }}
              disabled={busy}
              className="rounded-xl border border-line bg-surface px-4 py-2 text-xs font-semibold text-brand-strong transition hover:bg-surface-2 disabled:opacity-60"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </section>
  )
}

function CreateSubjectForm({ onCreated, onCancel }) {
  const [name, setName] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function submit(event) {
    event.preventDefault()
    const trimmed = name.trim()
    if (!trimmed || saving) return

    setSaving(true)
    setError('')
    try {
      const created = await api('/subjects', {
        method: 'POST',
        body: { name: trimmed },
      })
      setName('')
      onCreated(created)
    } catch (err) {
      setError(
        err.status === 409
          ? 'You already have a subject with that name.'
          : err.message,
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <form
      onSubmit={submit}
      className="mt-4 rounded-2xl border border-line bg-surface p-4 text-left shadow-xs"
    >
      <label htmlFor="library-new-subject" className={labelClass}>
        New subject name
      </label>
      <div className="mt-2 flex flex-col gap-2.5 sm:flex-row">
        <input
          id="library-new-subject"
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={100}
          placeholder="e.g., Medical-Surgical Nursing"
          autoFocus
          className={inputClass}
        />
        <div className="flex gap-2">
          <button
            type="submit"
            disabled={!name.trim() || saving}
            className={`${primaryButton} shrink-0`}
          >
            {saving ? 'Saving...' : 'Save subject'}
          </button>
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              disabled={saving}
              className={secondaryButton}
            >
              Cancel
            </button>
          )}
        </div>
      </div>
      {error && (
        <p role="alert" className="mt-2 text-xs font-medium text-wrong">
          {error}
        </p>
      )}
    </form>
  )
}

function SubjectRenameInline({ subject, onRenamed, onCancel }) {
  const [nameDraft, setNameDraft] = useState(subject.name)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(event) {
    event.preventDefault()
    const trimmed = nameDraft.trim()
    if (!trimmed || busy) return
    if (trimmed === subject.name) {
      onCancel()
      return
    }

    setBusy(true)
    setError('')
    try {
      const updated = await api(`/subjects/${subject.id}`, {
        method: 'PUT',
        body: { name: trimmed },
      })
      onRenamed(updated)
    } catch (err) {
      setError(
        err.status === 409
          ? 'You already have a subject with that name.'
          : err.message,
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="mt-3 space-y-2 border-t border-line pt-3">
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          value={nameDraft}
          onChange={(event) => setNameDraft(event.target.value)}
          maxLength={100}
          aria-label={`Rename ${subject.name}`}
          autoFocus
          className="min-h-[42px] flex-1 rounded-xl border border-line bg-input px-3.5 py-2 text-sm text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30"
        />
        <div className="flex gap-2">
          <button
            type="submit"
            disabled={!nameDraft.trim() || busy}
            className="min-h-[42px] rounded-xl bg-brand px-4 py-2 text-xs font-semibold text-on-brand transition hover:bg-brand-hover disabled:opacity-60"
          >
            {busy ? 'Saving...' : 'Save'}
          </button>
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="min-h-[42px] rounded-xl border border-line bg-surface px-4 py-2 text-xs font-semibold text-brand-strong transition hover:bg-surface-2 disabled:opacity-60"
          >
            Cancel
          </button>
        </div>
      </div>
      {error && (
        <p role="alert" className="text-xs font-medium text-wrong">
          {error}
        </p>
      )}
    </form>
  )
}

function SubjectItem({
  subject,
  questionCount,
  cardCount,
  isEditing,
  isDeleting,
  onBrowse,
  onStartEdit,
  onCancelEdit,
  onRenamed,
  onStartDelete,
  onCancelDelete,
  onDeleted,
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const hasContent = questionCount > 0 || cardCount > 0

  async function confirmDelete() {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await api(`/subjects/${subject.id}`, { method: 'DELETE' })
      onDeleted(subject.id)
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <article className="rounded-2xl border border-line bg-surface p-4 shadow-xs sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-strong">
            <SubjectIcon subject={subject.name} className="size-5" />
          </span>
          <div className="min-w-0">
            <h2 className="truncate text-base font-bold">{subject.name}</h2>
            <p className="text-xs font-medium tabular-nums text-muted">
              {plural(questionCount, 'question')} · {plural(cardCount, 'card')}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={onBrowse}
            className="rounded-xl px-3 py-1.5 text-xs font-semibold text-brand-strong transition hover:bg-surface-2"
          >
            Browse
          </button>
          <button
            type="button"
            onClick={onStartEdit}
            aria-label={`Rename ${subject.name}`}
            className="flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-brand-strong transition hover:bg-surface-2"
          >
            <Icon name="edit" className="size-4" />
            Rename
          </button>
          <button
            type="button"
            onClick={() => {
              setError('')
              onStartDelete()
            }}
            aria-label={`Delete ${subject.name}`}
            className="flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-muted transition hover:bg-wrong-bg hover:text-wrong"
          >
            <Icon name="trash" className="size-4" />
            Delete
          </button>
        </div>
      </div>

      {isEditing && (
        <SubjectRenameInline
          key={subject.id}
          subject={subject}
          onRenamed={onRenamed}
          onCancel={onCancelEdit}
        />
      )}

      {isDeleting && (
        <div
          role="alertdialog"
          aria-label={`Delete ${subject.name}?`}
          className="mt-4 rounded-xl border border-wrong-border bg-wrong-bg/60 p-4"
        >
          <p className="text-sm font-bold text-ink">Delete {subject.name}?</p>
          <p className="mt-1 text-xs text-muted">
            {hasContent
              ? `This permanently deletes ${plural(cardCount, 'card')}, ${plural(questionCount, 'question')}, and their notes. This cannot be undone.`
              : 'This subject has no cards or questions yet. This cannot be undone.'}
          </p>
          {error && (
            <p role="alert" className="mt-2 text-xs font-medium text-wrong">
              {error}
            </p>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={confirmDelete}
              disabled={busy}
              className="rounded-xl bg-wrong px-4 py-2 text-xs font-semibold text-white transition hover:opacity-90 disabled:opacity-60 dark:text-[#2a0d16]"
            >
              {busy ? 'Deleting...' : 'Yes, delete'}
            </button>
            <button
              type="button"
              onClick={onCancelDelete}
              disabled={busy}
              className="rounded-xl border border-line bg-surface px-4 py-2 text-xs font-semibold text-brand-strong transition hover:bg-surface-2 disabled:opacity-60"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </article>
  )
}

export default function Library() {
  const [params, setParams] = useSearchParams()
  const rawTab = params.get('tab')
  const tab =
    rawTab === 'cards' ? 'cards' : rawTab === 'subjects' ? 'subjects' : 'questions'
  const subjectParam = params.get('subject') ?? ''

  const [reloadKey, setReloadKey] = useState(0)
  const [load, setLoad] = useState({
    key: -1,
    subjects: null,
    questions: [],
    cards: [],
    error: '',
  })

  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('all')
  const [editingId, setEditingId] = useState(null)
  const [deletingId, setDeletingId] = useState(null)
  const [addingSubject, setAddingSubject] = useState(false)
  const [actionError, setActionError] = useState('')

  useEffect(() => {
    let active = true
    Promise.all([api('/subjects'), api('/questions'), api('/cards')])
      .then(([subjects, questions, cards]) => {
        if (!active) return
        setLoad({
          key: reloadKey,
          subjects,
          questions,
          cards,
          error: '',
        })
      })
      .catch((err) => {
        if (!active) return
        setLoad({
          key: reloadKey,
          subjects: null,
          questions: [],
          cards: [],
          error: err.message,
        })
      })
    return () => {
      active = false
    }
  }, [reloadKey])

  const loading = load.key !== reloadKey
  const subjects = load.subjects
  const subjectMap = useMemo(
    () => new Map((subjects ?? []).map((s) => [s.id, s])),
    [subjects],
  )

  const selectedSubject =
    subjectParam && subjectMap.has(Number(subjectParam)) ? subjectParam : ''
  const activeSubjectObj = selectedSubject
    ? subjectMap.get(Number(selectedSubject))
    : null

  const scopedQuestions = useMemo(() => {
    const list = selectedSubject
      ? load.questions.filter((q) => String(q.subject_id) === selectedSubject)
      : load.questions
    return [...list].sort((a, b) => b.id - a.id)
  }, [load.questions, selectedSubject])

  const scopedCards = useMemo(() => {
    const list = selectedSubject
      ? load.cards.filter((c) => String(c.subject_id) === selectedSubject)
      : load.cards
    return [...list].sort((a, b) => b.id - a.id)
  }, [load.cards, selectedSubject])

  const filteredQuestions = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return scopedQuestions.filter((q) => {
      if (filter === 'bookmarked' && !q.bookmarked) return false
      if ((filter === 'ai' || filter === 'manual') && q.source !== filter) {
        return false
      }
      if (!needle) return true
      return (
        q.question.toLowerCase().includes(needle) ||
        q.choices.some((c) => c.toLowerCase().includes(needle)) ||
        (q.rationale ?? '').toLowerCase().includes(needle)
      )
    })
  }, [scopedQuestions, query, filter])

  const filteredCards = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return scopedCards.filter((c) => {
      if (filter === 'bookmarked' && !c.bookmarked) return false
      if (!needle) return true
      return (
        c.front.toLowerCase().includes(needle) ||
        c.back.toLowerCase().includes(needle)
      )
    })
  }, [scopedCards, query, filter])

  const subjectCounts = useMemo(() => {
    const counts = new Map()
    for (const q of load.questions) {
      const entry = counts.get(q.subject_id) ?? { questions: 0, cards: 0 }
      entry.questions += 1
      counts.set(q.subject_id, entry)
    }
    for (const c of load.cards) {
      const entry = counts.get(c.subject_id) ?? { questions: 0, cards: 0 }
      entry.cards += 1
      counts.set(c.subject_id, entry)
    }
    return counts
  }, [load.questions, load.cards])

  const filteredSubjects = useMemo(() => {
    const needle = query.trim().toLowerCase()
    const list = subjects ?? []
    if (!needle) return list
    return list.filter((s) => s.name.toLowerCase().includes(needle))
  }, [subjects, query])

  function updateParams(nextSubject, nextTab) {
    const next = new URLSearchParams()
    if (nextSubject) next.set('subject', nextSubject)
    if (nextTab && nextTab !== 'questions') next.set('tab', nextTab)
    setParams(next)
  }

  function changeSubject(nextSubject) {
    setEditingId(null)
    setDeletingId(null)
    setActionError('')
    updateParams(nextSubject, tab)
  }

  function changeTab(nextTab) {
    if (nextTab === tab) return
    setEditingId(null)
    setDeletingId(null)
    setAddingSubject(false)
    setActionError('')
    setFilter('all')
    updateParams(nextTab === 'subjects' ? '' : selectedSubject, nextTab)
  }

  async function toggleQuestionBookmark(item) {
    const next = !item.bookmarked
    setActionError('')
    setLoad((current) => ({
      ...current,
      questions: current.questions.map((q) =>
        q.id === item.id ? { ...q, bookmarked: next } : q,
      ),
    }))
    try {
      await api(`/questions/${item.id}`, {
        method: 'PUT',
        body: { bookmarked: next },
      })
    } catch (err) {
      setLoad((current) => ({
        ...current,
        questions: current.questions.map((q) =>
          q.id === item.id ? { ...q, bookmarked: !next } : q,
        ),
      }))
      setActionError(err.message)
    }
  }

  async function toggleCardBookmark(item) {
    const next = !item.bookmarked
    setActionError('')
    setLoad((current) => ({
      ...current,
      cards: current.cards.map((c) =>
        c.id === item.id ? { ...c, bookmarked: next } : c,
      ),
    }))
    try {
      await api(`/cards/${item.id}`, {
        method: 'PUT',
        body: { bookmarked: next },
      })
    } catch (err) {
      setLoad((current) => ({
        ...current,
        cards: current.cards.map((c) =>
          c.id === item.id ? { ...c, bookmarked: !next } : c,
        ),
      }))
      setActionError(err.message)
    }
  }

  function handleQuestionSaved(updated) {
    setLoad((current) => ({
      ...current,
      questions: current.questions.map((q) =>
        q.id === updated.id ? updated : q,
      ),
    }))
    setEditingId(null)
  }

  function handleQuestionDeleted(id) {
    setLoad((current) => ({
      ...current,
      questions: current.questions.filter((q) => q.id !== id),
    }))
    setDeletingId(null)
  }

  function handleCardSaved(updated) {
    setLoad((current) => ({
      ...current,
      cards: current.cards.map((c) => (c.id === updated.id ? updated : c)),
    }))
    setEditingId(null)
  }

  function handleCardDeleted(id) {
    setLoad((current) => ({
      ...current,
      cards: current.cards.filter((c) => c.id !== id),
    }))
    setDeletingId(null)
  }

  function handleSubjectCreated(created) {
    setLoad((current) => ({
      ...current,
      subjects: [...(current.subjects ?? []), created].sort((a, b) =>
        a.name.localeCompare(b.name),
      ),
    }))
    setAddingSubject(false)
    window.dispatchEvent(new Event('thaling:subjects-changed'))
  }

  function handleSubjectRenamed(updated) {
    setLoad((current) => ({
      ...current,
      subjects: [...(current.subjects ?? [])]
        .map((s) => (s.id === updated.id ? updated : s))
        .sort((a, b) => a.name.localeCompare(b.name)),
    }))
    setEditingId(null)
    window.dispatchEvent(new Event('thaling:subjects-changed'))
  }

  function handleSubjectDeleted(subjectId) {
    setLoad((current) => ({
      ...current,
      subjects: (current.subjects ?? []).filter((s) => s.id !== subjectId),
      questions: current.questions.filter((q) => q.subject_id !== subjectId),
      cards: current.cards.filter((c) => c.subject_id !== subjectId),
    }))
    setEditingId(null)
    setDeletingId(null)
    updateParams('', tab)
    window.dispatchEvent(new Event('thaling:subjects-changed'))
  }

  const addLink = `/add${selectedSubject ? `?subject=${selectedSubject}` : ''}`
  const filterOptions = tab === 'questions' ? QUESTION_FILTERS : CARD_FILTERS
  const hasFilters = Boolean(query.trim()) || filter !== 'all'

  let body
  if (loading) {
    body = (
      <div className="mt-6 space-y-4">
        <div className="h-14 animate-pulse rounded-2xl border border-line bg-surface" />
        <div className="h-44 animate-pulse rounded-2xl border border-line bg-surface" />
        <div className="h-44 animate-pulse rounded-2xl border border-line bg-surface" />
      </div>
    )
  } else if (load.error) {
    body = (
      <div className="mt-6 rounded-2xl border border-line bg-surface p-6 text-center">
        <p className="font-semibold">Could not load your library</p>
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
  } else if ((subjects ?? []).length === 0) {
    body = (
      <div className="mt-6 rounded-2xl border border-dashed border-line-strong bg-surface p-6 text-center sm:p-8">
        <p className="font-bold">Create your first subject</p>
        <p className="mt-1 text-sm text-muted">
          Cards and questions belong to a subject, like Pharmacology or Medical-Surgical Nursing.
        </p>
        <div className="mx-auto max-w-lg text-left">
          <CreateSubjectForm onCreated={handleSubjectCreated} />
        </div>
      </div>
    )
  } else {
    const activeScoped =
      tab === 'questions'
        ? scopedQuestions
        : tab === 'cards'
          ? scopedCards
          : subjects
    const activeFiltered =
      tab === 'questions'
        ? filteredQuestions
        : tab === 'cards'
          ? filteredCards
          : filteredSubjects

    body = (
      <>
        {tab === 'subjects' ? (
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Icon
                name="search"
                className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted"
              />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search subjects..."
                aria-label="Search subjects"
                className="min-h-[48px] w-full rounded-xl border border-line bg-input py-3 pl-12 pr-4 text-base text-ink placeholder:text-muted/70 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30"
              />
            </div>
            <button
              type="button"
              onClick={() => {
                setAddingSubject((value) => !value)
                setEditingId(null)
                setDeletingId(null)
              }}
              className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-line bg-surface px-5 py-3 text-sm font-semibold text-brand-strong transition hover:bg-surface-2"
            >
              <Icon name="plus" className="size-4" />
              New subject
            </button>
          </div>
        ) : (
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="library-subject" className="sr-only">
                Subject
              </label>
              <select
                id="library-subject"
                value={selectedSubject}
                onChange={(event) => changeSubject(event.target.value)}
                className={inputClass}
              >
                <option value="">All subjects</option>
                {subjects.map((subject) => (
                  <option key={subject.id} value={subject.id}>
                    {subject.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="relative">
              <Icon
                name="search"
                className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted"
              />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={
                  tab === 'questions' ? 'Search questions...' : 'Search cards...'
                }
                aria-label={
                  tab === 'questions' ? 'Search questions' : 'Search cards'
                }
                className="min-h-[48px] w-full rounded-xl border border-line bg-input py-3 pl-12 pr-4 text-base text-ink placeholder:text-muted/70 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30"
              />
            </div>
          </div>
        )}

        {tab === 'subjects' && addingSubject && (
          <CreateSubjectForm
            onCreated={handleSubjectCreated}
            onCancel={() => setAddingSubject(false)}
          />
        )}

        {tab !== 'subjects' && activeSubjectObj && (
          <SubjectBar
            key={activeSubjectObj.id}
            subject={activeSubjectObj}
            questionCount={scopedQuestions.length}
            cardCount={scopedCards.length}
            onRenamed={handleSubjectRenamed}
            onDeleted={handleSubjectDeleted}
          />
        )}

        <div className="mt-5 grid grid-cols-3 gap-1 rounded-xl bg-surface-2 p-1 sm:gap-1.5">
          <button
            type="button"
            onClick={() => changeTab('questions')}
            aria-pressed={tab === 'questions'}
            className={`min-h-[44px] whitespace-nowrap rounded-lg px-1.5 py-2 text-[11px] font-semibold tabular-nums transition sm:px-2 sm:py-2.5 sm:text-sm ${
              tab === 'questions'
                ? 'bg-brand text-on-brand shadow-xs'
                : 'text-muted hover:text-ink'
            }`}
          >
            Questions ({scopedQuestions.length})
          </button>
          <button
            type="button"
            onClick={() => changeTab('cards')}
            aria-pressed={tab === 'cards'}
            className={`min-h-[44px] whitespace-nowrap rounded-lg px-1.5 py-2 text-[11px] font-semibold tabular-nums transition sm:px-2 sm:py-2.5 sm:text-sm ${
              tab === 'cards'
                ? 'bg-brand text-on-brand shadow-xs'
                : 'text-muted hover:text-ink'
            }`}
          >
            Cards ({scopedCards.length})
          </button>
          <button
            type="button"
            onClick={() => changeTab('subjects')}
            aria-pressed={tab === 'subjects'}
            className={`min-h-[44px] whitespace-nowrap rounded-lg px-1.5 py-2 text-[11px] font-semibold tabular-nums transition sm:px-2 sm:py-2.5 sm:text-sm ${
              tab === 'subjects'
                ? 'bg-brand text-on-brand shadow-xs'
                : 'text-muted hover:text-ink'
            }`}
          >
            Subjects ({subjects.length})
          </button>
        </div>

        {tab !== 'subjects' && (
          <div className="mt-4 flex flex-wrap gap-2">
            {filterOptions.map((option) => (
              <button
                key={option.id}
                type="button"
                onClick={() => setFilter(option.id)}
                aria-pressed={filter === option.id}
                className={`min-h-[36px] rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                  filter === option.id
                    ? 'border-brand bg-brand text-on-brand'
                    : 'border-line bg-surface text-muted hover:bg-surface-2 hover:text-ink'
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        )}

        {actionError && (
          <p role="alert" className="mt-4 text-sm font-medium text-wrong">
            {actionError}
          </p>
        )}

        <div className="mt-5 space-y-4">
          {activeScoped.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-line-strong bg-surface p-8 text-center">
              <p className="font-bold">
                No {tab === 'questions' ? 'questions' : 'cards'} here yet
              </p>
              <p className="mt-1 text-sm text-muted">
                {activeSubjectObj
                  ? `Add ${tab === 'questions' ? 'questions' : 'cards'} to ${activeSubjectObj.name} to see them here.`
                  : `Add your first ${tab === 'questions' ? 'question' : 'card'} to start building your reviewer.`}
              </p>
              <Link
                to={addLink}
                className="mt-4 inline-flex min-h-[44px] items-center rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-on-brand hover:bg-brand-hover"
              >
                Add content
              </Link>
            </div>
          ) : activeFiltered.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-line-strong bg-surface p-8 text-center">
              <p className="font-bold">No matching {tab}</p>
              <p className="mt-1 text-sm text-muted">
                Try a different search term or clear your filters.
              </p>
              {hasFilters && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('')
                    setFilter('all')
                  }}
                  className="mt-4 min-h-[44px] rounded-xl border border-line bg-surface px-4 py-2 text-sm font-semibold text-brand-strong transition hover:bg-surface-2"
                >
                  Clear filters
                </button>
              )}
            </div>
          ) : tab === 'subjects' ? (
            filteredSubjects.map((subject) => {
              const counts = subjectCounts.get(subject.id) ?? {
                questions: 0,
                cards: 0,
              }
              return (
                <SubjectItem
                  key={subject.id}
                  subject={subject}
                  questionCount={counts.questions}
                  cardCount={counts.cards}
                  isEditing={editingId === `s-${subject.id}`}
                  isDeleting={deletingId === `s-${subject.id}`}
                  onBrowse={() => {
                    setEditingId(null)
                    setDeletingId(null)
                    setQuery('')
                    setFilter('all')
                    updateParams(String(subject.id), 'questions')
                  }}
                  onStartEdit={() => {
                    setEditingId(`s-${subject.id}`)
                    setDeletingId(null)
                  }}
                  onCancelEdit={() => setEditingId(null)}
                  onRenamed={handleSubjectRenamed}
                  onStartDelete={() => {
                    setDeletingId(`s-${subject.id}`)
                    setEditingId(null)
                  }}
                  onCancelDelete={() => setDeletingId(null)}
                  onDeleted={handleSubjectDeleted}
                />
              )
            })
          ) : tab === 'questions' ? (
            filteredQuestions.map((item) => (
              <QuestionItem
                key={item.id}
                item={item}
                subjectName={subjectMap.get(item.subject_id)?.name}
                showSubject={!selectedSubject}
                subjects={subjects}
                isEditing={editingId === `q-${item.id}`}
                isDeleting={deletingId === `q-${item.id}`}
                onStartEdit={() => {
                  setEditingId(`q-${item.id}`)
                  setDeletingId(null)
                }}
                onCancelEdit={() => setEditingId(null)}
                onSaveEdit={handleQuestionSaved}
                onStartDelete={() => {
                  setDeletingId(`q-${item.id}`)
                  setEditingId(null)
                }}
                onCancelDelete={() => setDeletingId(null)}
                onDeleted={handleQuestionDeleted}
                onToggleBookmark={toggleQuestionBookmark}
              />
            ))
          ) : (
            filteredCards.map((item) => (
              <CardItem
                key={item.id}
                item={item}
                subjectName={subjectMap.get(item.subject_id)?.name}
                showSubject={!selectedSubject}
                subjects={subjects}
                isEditing={editingId === `c-${item.id}`}
                isDeleting={deletingId === `c-${item.id}`}
                onStartEdit={() => {
                  setEditingId(`c-${item.id}`)
                  setDeletingId(null)
                }}
                onCancelEdit={() => setEditingId(null)}
                onSaveEdit={handleCardSaved}
                onStartDelete={() => {
                  setDeletingId(`c-${item.id}`)
                  setEditingId(null)
                }}
                onCancelDelete={() => setDeletingId(null)}
                onDeleted={handleCardDeleted}
                onToggleBookmark={toggleCardBookmark}
              />
            ))
          )}
        </div>
      </>
    )
  }

  return (
    <div className="mx-auto max-w-4xl">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
            Study Library
          </h1>
          <p className="mt-1 text-sm text-muted sm:text-base">
            Browse, edit, and organize your questions and flashcards.
          </p>
        </div>
        <Link
          to={addLink}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-on-brand transition hover:bg-brand-hover"
        >
          <Icon name="plus" className="size-4" />
          Add content
        </Link>
      </div>

      {body}
    </div>
  )
}
