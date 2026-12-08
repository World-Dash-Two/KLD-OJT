import { useEffect, useState } from 'react'
import { Icon } from '../components/primitives'
import { RoleSwitcher } from '../components/RoleSwitcher'
import { api, ApiError, type SessionUser } from '../lib/api'
import type { Role } from '../types'

/**
 * Sign-in screen.
 *
 * This now performs real authentication against the Express API: the email and
 * password are posted to `/api/auth/login`, which checks a bcrypt hash and sets
 * an httpOnly session cookie. The demo buttons remain, because this is still a
 * school project that has to be demonstrable, but they call `onDemoAccess` which
 * signs in with the seeded demo accounts rather than faking a role in memory.
 *
 * Deliberately minimal — one centred card over the campus photograph.
 */
export function Login({
  onChangeRole,
  onDemoAccess,
  onSignedIn,
}: {
  onChangeRole: (role: Role) => void
  onDemoAccess: (role: Role) => void | Promise<void>
  onSignedIn: (user: SessionUser) => void
}) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [passwordVisible, setPasswordVisible] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  /**
   * Whether no API answered at all.
   *
   * This used to be a build-time constant, which could only be right by accident:
   * the same bundle is served both by the Express server (API on its own origin)
   * and by a static host (no API anywhere). Asking the server once is the only way
   * to know, and it keeps the banner from appearing in front of a working app.
   */
  const [serverMissing, setServerMissing] = useState(false)

  useEffect(() => {
    let cancelled = false
    api.health()
      .then(() => { if (!cancelled) setServerMissing(false) })
      .catch(() => { if (!cancelled) setServerMissing(true) })
    return () => { cancelled = true }
  }, [])
  const isInvalidEmail = email.length > 4 && !email.endsWith('@kld.edu.ph')

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (submitting) return
    setError(null)
    setSubmitting(true)
    try {
      const { user } = await api.login(email, password)
      onSignedIn(user)
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Could not sign in')
    } finally {
      setSubmitting(false)
    }
  }

  return <div className="login-shell bg-[#f3f0e8] selection:bg-amber-200">
    <RoleSwitcher role="login" onChangeRole={onChangeRole}/>

    <main className="login-form-side">
      <form className="login-card" onSubmit={submit} noValidate>
        <div className="login-mark">
          {/* Files in public/ are not rewritten by Vite, so a bare "/kld-seal.png" would
              break under the GitHub Pages base (/KLD-OJT/). BASE_URL carries it. */}
          <img className="brand-seal" src={`${import.meta.env.BASE_URL}kld-seal.png`} alt="Kolehiyo ng Lungsod ng Dasmariñas seal" width={72} height={72} decoding="async"/>
        </div>

        <h1 className="login-title">KLD Intern Portal</h1>
        <p className="login-subtitle">Kolehiyo ng Lungsod ng Dasmariñas</p>

        <label htmlFor="login-email">Institutional email</label>
        <div className={`input-wrap ${isInvalidEmail ? 'input-error' : ''}`}>
          <Icon name="users" size={17}/>
          <input
            id="login-email" name="email" type="email" autoComplete="email"
            value={email} onChange={event => setEmail(event.target.value)}
            placeholder="name@kld.edu.ph"
            aria-invalid={isInvalidEmail} aria-describedby={isInvalidEmail ? 'login-email-error' : undefined}
          />
        </div>
        {isInvalidEmail && <div className="validation error" id="login-email-error">
          Please use your @kld.edu.ph email address.
        </div>}

        <label htmlFor="login-password">Password</label>
        <div className="input-wrap">
          <Icon name="shield" size={17}/>
          <input
            id="login-password" name="password"
            type={passwordVisible ? 'text' : 'password'}
            autoComplete="current-password" placeholder="Enter your password"
            value={password} onChange={event => setPassword(event.target.value)}
            aria-describedby={error ? 'login-error' : undefined}
          />
          <button
            type="button"
            aria-label={passwordVisible ? 'Hide password' : 'Show password'}
            aria-pressed={passwordVisible}
            onClick={() => setPasswordVisible(!passwordVisible)}
          ><Icon name="eye" size={16}/></button>
        </div>

        <div className="login-options">
          <label><input type="checkbox" name="remember"/> Remember me</label>
          <button
            type="button"
            onClick={() => setError('Password reset is not wired up yet. Contact Student Industry Relations to reset an account.')}
          >Forgot password?</button>
        </div>

        <button className="btn btn-primary btn-full" type="submit" disabled={submitting}>
          {submitting ? 'Signing in…' : 'Sign in'}
        </button>

        {/* The server's own message, announced rather than only coloured. */}
        {error && <div className="validation error" id="login-error" role="alert">{error}</div>}

        {serverMissing && <div className="validation" role="note" style={{ marginTop: 14 }}>
          No API is answering on this address, so signing in cannot work here.
          Start the server (<code>npm run demo</code> in <code>server/</code>) — see
          MERN_SETUP.md.
        </div>}

        <div className="divider"><span>DEMO ACCESS</span></div>
        <div className="quick-buttons">
          <button type="button" onClick={() => void onDemoAccess('student')}><Icon name="users"/><span><b>Student</b></span></button>
          <button type="button" onClick={() => void onDemoAccess('admin')}><Icon name="briefcase"/><span><b>Coordinator</b></span></button>
        </div>
      </form>
    </main>
  </div>
}
