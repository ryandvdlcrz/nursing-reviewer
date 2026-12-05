import { useState } from 'react'
import { login, setToken } from '../api'
import Icon from '../components/Icon'

export default function Login({ onSuccess }) {
  const [passcode, setPasscode] = useState('')
  const [showPasscode, setShowPasscode] = useState(false)
  const [remember, setRemember] = useState(true)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    if (!passcode || loading) return

    setLoading(true)
    setError('')
    try {
      const data = await login(passcode)
      setToken(data.access_token, remember)
      onSuccess()
    } catch (err) {
      setError(
        err.status === 401
          ? 'That passcode is not right. Please try again.'
          : err.message,
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 bg-app p-4 text-ink sm:p-8">
      <div className="w-full max-w-md rounded-3xl border border-line bg-surface p-6 shadow-sm sm:p-10">
        <header className="flex flex-col items-center text-center">
          <div className="flex size-12 items-center justify-center rounded-2xl bg-brand text-on-brand shadow-xs">
            <Icon name="cross" className="size-6" />
          </div>
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
            Thaling
          </h1>
          <p className="mt-1 text-xs font-bold uppercase tracking-[0.2em] text-brand">
            Nursing Board Reviewer
          </p>
        </header>

        <div className="mt-7 text-center">
          <h2 className="text-lg font-bold sm:text-xl">Welcome back, Thaling.</h2>
          <p className="mt-1 text-sm text-muted">
            Calm, focused preparation for your nursing licensure exams.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-7">
          <label htmlFor="passcode" className="block text-sm font-semibold">
            Passcode
          </label>
          <div className="relative mt-2">
            <input
              id="passcode"
              type={showPasscode ? 'text' : 'password'}
              value={passcode}
              onChange={(event) => setPasscode(event.target.value)}
              placeholder="Enter your passcode"
              autoComplete="current-password"
              className="min-h-[48px] w-full rounded-xl border border-line bg-surface px-4 py-3.5 pr-20 text-base text-ink placeholder:text-muted/70 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30"
            />
            <button
              type="button"
              onClick={() => setShowPasscode((value) => !value)}
              className="absolute inset-y-0 right-4 text-sm font-semibold text-brand-strong"
            >
              {showPasscode ? 'Hide' : 'Show'}
            </button>
          </div>

          {error && (
            <p role="alert" className="mt-3 text-sm font-medium text-wrong">
              {error}
            </p>
          )}

          <label className="mt-5 flex items-center gap-2.5 text-sm text-muted">
            <input
              type="checkbox"
              checked={remember}
              onChange={(event) => setRemember(event.target.checked)}
              className="size-5 rounded accent-brand"
            />
            Remember me on this device
          </label>

          <button
            type="submit"
            disabled={!passcode || loading}
            className="mt-6 min-h-[50px] w-full rounded-xl bg-brand py-3.5 text-base font-semibold text-on-brand transition hover:bg-brand-strong disabled:opacity-60"
          >
            {loading ? 'Signing in...' : 'Sign in'}
          </button>
        </form>
      </div>

      <p className="text-sm text-muted">Made with love, just for you.</p>
    </main>
  )
}
