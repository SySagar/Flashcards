import { useFormik } from 'formik'
import type { FormikErrors } from 'formik'
import { getErrorMessage } from '../errors/app-error'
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
  const formik = useFormik<LoginValues>({
    initialValues,
    validate(values) {
      const errors: FormikErrors<LoginValues> = {}
      if (!values.email.trim()) errors.email = 'Email is required.'
      if (!values.password) errors.password = 'Password is required.'
      return errors
    },
    async onSubmit(values, helpers) {
      try {
        await runWithLoading(() => authService.signIn(values.email.trim(), values.password))
      } catch (error) {
        helpers.setStatus(getErrorMessage(error))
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
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          value={formik.values.password}
          onChange={formik.handleChange}
          onBlur={formik.handleBlur}
        />
        {formik.touched.password && formik.errors.password && (
          <p className="field-error">{formik.errors.password}</p>
        )}

        {formik.status && <p className="error form-error">{formik.status}</p>}

        <button type="submit" className="primary" disabled={formik.isSubmitting}>
          {formik.isSubmitting ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </main>
  )
}
