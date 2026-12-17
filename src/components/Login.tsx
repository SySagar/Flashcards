import { useState } from 'react'
import { useFormik } from 'formik'
import type { FormikErrors } from 'formik'
import { authService } from '../services/auth.service'
import { runWithLoading } from '../stores/app.store'

interface LoginValues {
  email: string
  password: string
}

const initialValues: LoginValues = {
  email: '',
  password: '',
}

export function Login() {
  const [passwordVisible, setPasswordVisible] = useState(false)
  const formik = useFormik<LoginValues>({
    initialValues,
    validate(values) {
      const errors: FormikErrors<LoginValues> = {}
      if (!values.email.trim()) errors.email = 'Email is required.'
      if (!values.password) errors.password = 'Password is required.'
      return errors
    },
    async onSubmit(values) {
      try {
        await runWithLoading(() => authService.signIn(values.email.trim(), values.password))
      } catch {
        // runWithLoading publishes service errors to the global error banner.
      }
    },
  })

  return (
    <main className="center">
      <form className="panel login" onSubmit={formik.handleSubmit} noValidate>
        <h1>Flashcards</h1>
        <p className="muted">Sign in to your vocabulary.</p>

        <label htmlFor="email">Email</label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          value={formik.values.email}
          onChange={formik.handleChange}
          onBlur={formik.handleBlur}
        />
        {formik.touched.email && formik.errors.email && (
          <p className="field-error">{formik.errors.email}</p>
        )}

        <label htmlFor="password">Password</label>
        <div className="password-field">
          <input
            id="password"
            name="password"
            type={passwordVisible ? 'text' : 'password'}
            autoComplete="current-password"
            value={formik.values.password}
            onChange={formik.handleChange}
            onBlur={formik.handleBlur}
          />
          <button
            type="button"
            className="password-toggle"
            aria-label={passwordVisible ? 'Hide password' : 'Show password'}
            aria-pressed={passwordVisible}
            onClick={() => setPasswordVisible((visible) => !visible)}
          >
            {passwordVisible ? 'Hide' : 'Show'}
          </button>
        </div>
        {formik.touched.password && formik.errors.password && (
          <p className="field-error">{formik.errors.password}</p>
        )}

        <button type="submit" className="primary" disabled={formik.isSubmitting}>
          {formik.isSubmitting ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </main>
  )
}
