import { useEffect, useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/useAuth.js'
import { validateLoginInput } from '../../services/authService.js'
import './Login.scss'

function Login() {
  const { user, signIn } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [form, setForm] = useState({ email: '', password: '' })
  const [visible, setVisible] = useState(false)
  const [errors, setErrors] = useState({})
  const [isSubmitting, setIsSubmitting] = useState(false)

  const updateField = (event) => {
    const { name, value } = event.target
    setForm((current) => ({ ...current, [name]: value }))
  }

  const submit = async (event) => {
    event.preventDefault()
    const nextErrors = validateLoginInput(form.email, form.password)
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length) return

    setIsSubmitting(true)
    try {
      await signIn(form)
    } catch (error) {
      setErrors({ form: error.response?.data?.error?.message || 'Sign in failed. Check your connection and credentials.' })
      setIsSubmitting(false)
    }
  }

  useEffect(() => {
    if (!user) return

    const requestedRoute = location.state?.from
      || window.sessionStorage.getItem('snapblog.requested-route')
    const safeRoute = typeof requestedRoute === 'string'
      && requestedRoute.startsWith('/')
      && !requestedRoute.startsWith('//')
      ? requestedRoute
      : '/'

    window.sessionStorage.removeItem('snapblog.requested-route')
    navigate(safeRoute, { replace: true })
  }, [user, location.state, navigate])

  return (
    <main className="auth-page">
      <section className="auth-card">
        <Link className="auth-card__brand" to="/">SnapBlog</Link>
        <h1>Welcome back</h1>
        <p className="auth-card__description">Sign in to continue to your SnapBlog workspace.</p>

        <form className="auth-card__form" onSubmit={submit} noValidate>
          {errors.form && <p className="auth-card__error" role="alert">{errors.form}</p>}
          <div className="auth-card__field">
            <label htmlFor="login-email">Email</label>
            <input id="login-email" name="email" type="email" autoComplete="email" value={form.email} onChange={updateField} aria-invalid={Boolean(errors.email)} />
            {errors.email && <p className="auth-card__error">{errors.email}</p>}
          </div>

          <div className="auth-card__field">
            <label htmlFor="login-password">Password</label>
            <div className="auth-card__password">
              <input id="login-password" name="password" type={visible ? 'text' : 'password'} autoComplete="current-password" value={form.password} onChange={updateField} aria-invalid={Boolean(errors.password)} />
              <button type="button" aria-label={visible ? 'Hide password' : 'Show password'} onClick={() => setVisible((current) => !current)}>
                {visible ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            {errors.password && <p className="auth-card__error">{errors.password}</p>}
          </div>

          <button className="auth-card__submit" type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Signing in...' : 'Sign in'}
          </button>
        </form>

        <p className="auth-card__footer">New to SnapBlog? <Link to="/register">Create an account</Link></p>
      </section>
    </main>
  )
}

export default Login
