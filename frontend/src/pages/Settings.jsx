import { useState } from 'react'
import { useOutletContext } from 'react-router'
import { api } from '../api'
import Icon from '../components/Icon'

const BACKUP_KEY = 'thaling_last_backup'

const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`

const ACTIONS = {
  quiz: {
    scope: 'quiz',
    button: 'Reset quiz and exam progress',
    title: 'Reset quiz and exam progress?',
    detail:
      'This deletes all quiz and mock exam results. Every subject goes back to "No quiz answers yet", and your recent attempts are cleared. Your cards, questions, notes, and bookmarks stay.',
    done: (result) =>
      `Done. ${plural(result.attempts_deleted, 'attempt')} cleared. Every subject is back to "No quiz answers yet".`,
  },
  cards: {
    scope: 'cards',
    button: 'Reset flashcard schedule',
    title: 'Reset flashcard schedule?',
    detail:
      'Every card becomes new again and is due today, as if you had never studied it. Your cards, notes, and bookmarks stay.',
    done: (result) =>
      `Done. ${plural(result.cards_reset, 'card')} ${
        result.cards_reset === 1 ? 'is' : 'are'
      } new again and due today.`,
  },
}

const THEME_OPTIONS = [
  {
    id: 'light',
    label: 'Daylight Clinical',
    desc: 'Soft lavender canvas & crisp white cards',
    icon: 'sun',
  },
  {
    id: 'dark',
    label: 'Late-Night Study',
    desc: 'Muted slate-plum canvas to reduce eye strain',
    icon: 'moon',
  },
]

function readLastBackup() {
  try {
    return localStorage.getItem(BACKUP_KEY)
  } catch {
    return null
  }
}

function saveLastBackup() {
  const now = new Date().toISOString()
  try {
    localStorage.setItem(BACKUP_KEY, now)
  } catch {
    // storage unavailable, the backup itself still worked
  }
  return now
}

function formatWhen(iso) {
  return new Date(iso).toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

function summarizeImport(result) {
  const parts = []
  if (result.subjects_added) parts.push(plural(result.subjects_added, 'subject'))
  if (result.cards_added) parts.push(plural(result.cards_added, 'card'))
  if (result.questions_added) parts.push(plural(result.questions_added, 'question'))
  if (result.notes_added) parts.push(plural(result.notes_added, 'note'))
  if (result.attempts_added) {
    parts.push(plural(result.attempts_added, 'quiz or exam result'))
  }
  if (parts.length === 0) {
    return 'Nothing new to restore. Everything in that backup is already here.'
  }
  return `Restored ${parts.join(', ')}.`
}

const outlineButton =
  'inline-flex min-h-[48px] items-center justify-center rounded-xl border border-line bg-surface px-5 py-3 text-sm font-semibold text-brand-strong transition hover:bg-surface-2 disabled:opacity-60'

export default function Settings() {
  const { theme, setTheme, onLogout } = useOutletContext()

  const [confirming, setConfirming] = useState(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  const [lastBackup, setLastBackup] = useState(readLastBackup)
  const [exporting, setExporting] = useState(false)
  const [importing, setImporting] = useState(false)
  const [backupMessage, setBackupMessage] = useState('')
  const [backupError, setBackupError] = useState('')

  async function runReset(key) {
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const data = await api('/progress/reset', {
        method: 'POST',
        body: { scope: ACTIONS[key].scope },
      })
      setMessage(ACTIONS[key].done(data))
      setConfirming(null)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  async function downloadBackup() {
    setExporting(true)
    setBackupError('')
    setBackupMessage('')
    try {
      const data = await api('/export/json')
      const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: 'application/json',
      })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `thaling-backup-${new Date().toLocaleDateString('en-CA')}.json`
      document.body.appendChild(link)
      link.click()
      link.remove()
      setTimeout(() => URL.revokeObjectURL(url), 1000)

      setLastBackup(saveLastBackup())
      setBackupMessage(
        'Backup downloaded. Keep the file somewhere safe, like Google Drive.',
      )
    } catch (err) {
      setBackupError(err.message)
    } finally {
      setExporting(false)
    }
  }

  async function onPickBackup(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    setImporting(true)
    setBackupError('')
    setBackupMessage('')
    try {
      const form = new FormData()
      form.append('file', file)
      const result = await api('/import/json', { method: 'POST', body: form })
      setBackupMessage(summarizeImport(result))
      window.dispatchEvent(new Event('thaling:subjects-changed'))
    } catch (err) {
      setBackupError(err.message)
    } finally {
      setImporting(false)
    }
  }

  return (
    <div className="mx-auto max-w-[760px]">
      <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Settings</h1>
      <p className="mt-1 text-sm text-muted sm:text-base">
        Customize study appearance, data backups, and session resets.
      </p>

      <section className="mt-6 rounded-2xl border border-line bg-surface p-5 shadow-xs sm:p-6">
        <h2 className="text-base font-bold">Study Theme</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {THEME_OPTIONS.map((option) => {
            const active = theme === option.id
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => setTheme(option.id)}
                aria-pressed={active}
                className={`flex min-h-[72px] items-start gap-3 rounded-2xl border p-4 text-left transition ${
                  active
                    ? 'border-brand bg-brand-soft/60 ring-2 ring-brand/25'
                    : 'border-line bg-surface hover:bg-surface-2'
                }`}
              >
                <span
                  className={`flex size-9 shrink-0 items-center justify-center rounded-xl ${
                    active ? 'bg-brand text-on-brand' : 'bg-surface-2 text-muted'
                  }`}
                >
                  <Icon name={option.icon} className="size-4" />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-bold text-ink">
                    {option.label}
                  </span>
                  <span className="mt-0.5 block text-xs text-muted">{option.desc}</span>
                </span>
              </button>
            )
          })}
        </div>
      </section>

      <section className="mt-4 rounded-2xl border border-line bg-surface p-5 shadow-xs sm:p-6">
        <h2 className="text-base font-bold">Backup &amp; Restore</h2>
        <p className="mt-1 text-sm leading-relaxed text-muted">
          Save a copy of your subjects, cards, questions, notes, and results to
          this device. Keep the file private since it contains all your study material.
        </p>
        <p className="mt-2 text-xs font-medium text-muted">
          {lastBackup
            ? `Last backup from this device: ${formatWhen(lastBackup)}`
            : 'No backup made from this device yet.'}
        </p>

        <div className="mt-4 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={downloadBackup}
            disabled={exporting || importing}
            className="min-h-[48px] rounded-xl bg-brand px-5 py-3 text-sm font-semibold text-on-brand transition hover:bg-brand-strong disabled:opacity-60"
          >
            {exporting ? 'Preparing...' : 'Download backup'}
          </button>

          <label
            className={`cursor-pointer ${outlineButton} ${
              importing || exporting ? 'pointer-events-none opacity-60' : ''
            }`}
          >
            {importing ? 'Restoring...' : 'Restore from backup'}
            <input
              type="file"
              accept=".json,application/json"
              onChange={onPickBackup}
              disabled={importing || exporting}
              className="sr-only"
            />
          </label>
        </div>

        <p className="mt-3 text-xs text-muted">
          Restoring merges with existing content and skips duplicates safely.
        </p>

        {backupMessage && (
          <p
            role="status"
            className="mt-3 rounded-xl border border-correct-border bg-correct-bg px-4 py-2.5 text-sm font-medium text-correct"
          >
            {backupMessage}
          </p>
        )}
        {backupError && (
          <p role="alert" className="mt-3 text-sm font-medium text-wrong">
            {backupError}
          </p>
        )}
      </section>

      <section className="mt-4 rounded-2xl border border-line bg-surface p-5 shadow-xs sm:p-6">
        <h2 className="text-base font-bold">Reset Progress</h2>
        <p className="mt-1 text-sm leading-relaxed text-muted">
          Start fresh to measure improvement. Your cards, questions, notes,
          and bookmarks are always preserved.
        </p>

        <div className="mt-4 space-y-3">
          {Object.entries(ACTIONS).map(([key, action]) =>
            confirming === key ? (
              <div
                key={key}
                role="alertdialog"
                aria-label={action.title}
                className="rounded-xl border border-wrong-border bg-wrong-bg/60 p-4"
              >
                <p className="font-bold text-ink">{action.title}</p>
                <p className="mt-1 text-sm text-muted">{action.detail}</p>
                <p className="mt-2 text-sm font-bold text-wrong">
                  This cannot be undone.
                </p>
                <div className="mt-3 flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => runReset(key)}
                    disabled={busy}
                    className="min-h-[44px] rounded-xl bg-wrong px-5 py-2.5 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-60 dark:text-[#2a0d16]"
                  >
                    {busy ? 'Resetting...' : 'Yes, reset'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirming(null)}
                    disabled={busy}
                    className="min-h-[44px] rounded-xl border border-line bg-surface px-5 py-2.5 text-sm font-semibold text-brand-strong transition hover:bg-surface-2 disabled:opacity-60"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setConfirming(key)
                  setMessage('')
                  setError('')
                }}
                disabled={busy}
                className="block min-h-[48px] w-full rounded-xl border border-wrong-border bg-surface px-5 py-3 text-left text-sm font-semibold text-wrong transition hover:bg-wrong-bg/50 disabled:opacity-60 sm:w-auto"
              >
                {action.button}
              </button>
            ),
          )}
        </div>

        {message && (
          <p
            role="status"
            className="mt-4 rounded-xl border border-correct-border bg-correct-bg px-4 py-2.5 text-sm font-medium text-correct"
          >
            {message}
          </p>
        )}
        {error && (
          <p role="alert" className="mt-4 text-sm font-medium text-wrong">
            {error}
          </p>
        )}
      </section>

      <section className="mt-4 rounded-2xl border border-line bg-surface p-5 shadow-xs sm:p-6">
        <h2 className="text-base font-bold">Account</h2>
        <button type="button" onClick={onLogout} className={`mt-3 ${outlineButton}`}>
          Log out
        </button>
      </section>
    </div>
  )
}
