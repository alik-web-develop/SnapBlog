import { useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/useAuth.js'
import '../Login/Login.scss'

function Register() {
  const { isAuthenticated, signInDemo } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ username: '', email: '', password: '', confirmPassword: '' })
  const [visible, setVisible] = useState({ password: false, confirmPassword: false })
  const [errors, setErrors] = useState({})
  const [message, setMessage] = useState('')

  if (isAuthenticated) return <Navigate to="/" replace />

  const updateField = (event) => {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }))
  }

  const submit = (event) => {
    event.preventDefault()
    const nextErrors = {}

    if (!/^[-A-Za-z0-9_]{3,24}$/.test(form.username.trim())) nextErrors.username = 'Use 3–24 letters, numbers, underscores or hyphens.'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) nextErrors.email = 'Enter a valid email address.'
    if (form.password.length < 8) nextErrors.password = 'Password must contain at least 8 characters.'
    if (form.confirmPassword !== form.password) nextErrors.confirmPassword = 'Passwords must match.'

    setErrors(nextErrors)
    if (Object.keys(nextErrors).length) return

    setMessage('This demo validated the form. Actual account creation requires the future backend.')
  }

  return (
    <main className="auth-page">
      <section className="auth-card">
        <Link className="auth-card__brand" to="/">SnapBlog</Link>
        <h1>Join SnapBlog</h1>
        <p className="auth-card__description">Create a demonstration profile for the local publishing experience.</p>
        <p className="auth-card__notice">No password or email is stored. Real account creation remains pending backend implementation.</p>

        <form className="auth-card__form" onSubmit={submit} noValidate>
          <div className="auth-card__field">
            <label htmlFor="register-username">Username</label>
            <input id="register-username" name="username" autoComplete="username" value={form.username} onChange={updateField} />
            {errors.username && <p className="auth-card__error">{errors.username}</p>}
          </div>
          <div className="auth-card__field">
            <label htmlFor="register-email">Email</label>
            <input id="register-email" name="email" type="email" autoComplete="email" value={form.email} onChange={updateField} />
            {errors.email && <p className="auth-card__error">{errors.email}</p>}
          </div>
          {['password', 'confirmPassword'].map((field) => (
            <div className="auth-card__field" key={field}>
              <label htmlFor={`register-${field}`}>{field === 'password' ? 'Password' : 'Confirm password'}</label>
              <div className="auth-card__password">
                <input id={`register-${field}`} name={field} type={visible[field] ? 'text' : 'password'} autoComplete="new-password" value={form[field]} onChange={updateField} />
                <button type="button" aria-label={`${visible[field] ? 'Hide' : 'Show'} ${field === 'password' ? 'password' : 'password confirmation'}`} onClick={() => setVisible((current) => ({ ...current, [field]: !current[field] }))}>
                  {visible[field] ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              {errors[field] && <p className="auth-card__error">{errors[field]}</p>}
            </div>
          ))}

          {message && <p className="auth-card__notice">{message}</p>}
          <button className="auth-card__submit" type="submit">Create account</button>
          <button className="auth-card__demo" type="button" onClick={() => { signInDemo(); navigate('/'); }}>Continue with demo profile</button>
        </form>

        <p className="auth-card__footer">Already have an account? <Link to="/login">Sign in</Link></p>
      </section>
    </main>
  )
}

export default Register
