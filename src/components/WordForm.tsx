import { useId } from 'react'
import { useFormik } from 'formik'
import type { FormikErrors } from 'formik'
import { getErrorMessage } from '../errors/app-error'

export interface WordValues {
  word: string
  meaning: string
}

interface Props {
  title?: string
  initialValues?: WordValues
  submitLabel: string
  onSave: (values: WordValues) => Promise<void>
  onCancel?: () => void
}

const emptyValues: WordValues = {
  word: '',
  meaning: '',
}

export function WordForm({
  title,
  initialValues = emptyValues,
  submitLabel,
  onSave,
  onCancel,
}: Props) {
  const formId = useId()

  const formik = useFormik<WordValues>({
    initialValues,
    enableReinitialize: true,
    validate(values) {
      const errors: FormikErrors<WordValues> = {}
      if (!values.word.trim()) errors.word = 'Word is required.'
      if (!values.meaning.trim()) errors.meaning = 'Meaning is required.'
      return errors
    },
    async onSubmit(values, helpers) {
      try {
        await onSave({ word: values.word.trim(), meaning: values.meaning.trim() })
        helpers.resetForm()
      } catch (error) {
        helpers.setStatus(getErrorMessage(error))
      }
    },
  })

  return (
    <form className="panel word-form" onSubmit={formik.handleSubmit} noValidate>
      {title && <h2>{title}</h2>}

      <label htmlFor={`${formId}-word`}>Word</label>
      <input
        id={`${formId}-word`}
        name="word"
        value={formik.values.word}
        onChange={formik.handleChange}
        onBlur={formik.handleBlur}
        placeholder="reluctant"
        autoComplete="off"
      />
      {formik.touched.word && formik.errors.word && (
        <p className="field-error">{formik.errors.word}</p>
      )}

      <label htmlFor={`${formId}-meaning`}>Meaning</label>
      <textarea
        id={`${formId}-meaning`}
        name="meaning"
        value={formik.values.meaning}
        onChange={formik.handleChange}
        onBlur={formik.handleBlur}
        placeholder="Unwilling or hesitant to do something."
        rows={2}
      />
      {formik.touched.meaning && formik.errors.meaning && (
        <p className="field-error">{formik.errors.meaning}</p>
      )}

      {formik.status && <p className="error form-error">{formik.status}</p>}

      <div className="row-actions">
        <button type="submit" className="primary" disabled={formik.isSubmitting}>
          {formik.isSubmitting ? 'Saving…' : submitLabel}
        </button>
        {onCancel && (
          <button
            type="button"
            className="secondary"
            onClick={onCancel}
            disabled={formik.isSubmitting}
          >
            Cancel
          </button>
        )}
      </div>
    </form>
  )
}
