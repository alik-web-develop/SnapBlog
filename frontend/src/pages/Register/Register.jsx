import { useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/useAuth.js'
import { validateRegistrationInput } from '../../services/authService.js'
import '../Login/Login.scss'

function Register() {
  const { user, register } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ username: '', displayName: '', email: '', password: '', confirmPassword: '' })
  const [visible, setVisible] = useState({ password: false, confirmPassword: false })
  const [errors, setErrors] = useState({})
  const [message, setMessage] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  if (user) return <Navigate to="/" replace />

  const updateField = (event) => {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }))
  }

  const submit = async (event) => {
    event.preventDefault()
    const nextErrors = validateRegistrationInput(form)
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length) return

    setIsSubmitting(true)
    try {
      await register({
        username: form.username.trim(),
        email: form.email.trim(),
        password: form.password,
        ...(form.displayName.trim() ? { displayName: form.displayName.trim() } : {}),
      })
      setMessage('Account created successfully.')
      navigate('/', { replace: true })
    } catch (error) {
      const responseError = error.response?.data?.error
      setErrors(responseError?.fields || { form: responseError?.message || 'Registration failed. Please try again.' })
      setIsSubmitting(false)
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card">
        <Link className="auth-card__brand" to="/">SnapBlog</Link>
        <h1>Join SnapBlog</h1>
        <p className="auth-card__description">Create an account to publish and manage your stories.</p>

        <form className="auth-card__form" onSubmit={submit} noValidate>
          {errors.form && <p className="auth-card__error" role="alert">{errors.form}</p>}
          <div className="auth-card__field">
            <label htmlFor="register-username">Username</label>
            <input id="register-username" name="username" autoComplete="username" value={form.username} onChange={updateField} />
            {errors.username && <p className="auth-card__error">{errors.username}</p>}
          </div>
          <div className="auth-card__field">
            <label htmlFor="register-display-name">Display name</label>
            <input id="register-display-name" name="displayName" autoComplete="name" value={form.displayName} onChange={updateField} />
            {errors.displayName && <p className="auth-card__error">{errors.displayName}</p>}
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
          <button className="auth-card__submit" type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Creating account...' : 'Create account'}
          </button>
        </form>

        <p className="auth-card__footer">Already have an account? <Link to="/login">Sign in</Link></p>
      </section>
    </main>
  )
}

export default Register
