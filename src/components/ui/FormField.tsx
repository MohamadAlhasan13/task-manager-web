import { useId, type ReactNode } from 'react'
import styles from './FormField.module.css'

/** Props every labelled control (TextField, TextArea, Select) accepts. */
export interface FieldProps {
  label: string
  /** Help text under the control. */
  hint?: string
  /** Validation message: marks the control invalid and is read with it. */
  error?: string
  required?: boolean
}

export interface ControlProps {
  id: string
  className: string
  required?: boolean
  'aria-invalid'?: true
  'aria-describedby'?: string
}

interface FormFieldProps extends FieldProps {
  id?: string
  children: (control: ControlProps) => ReactNode
}

/**
 * Label + control + hint + error, wired together for screen readers: the label is linked with htmlFor,
 * and the hint and error are linked with aria-describedby.
 */
export function FormField({ id, label, hint, error, required, children }: FormFieldProps) {
  const generatedId = useId()
  const controlId = id ?? generatedId
  const hintId = hint ? `${controlId}-hint` : undefined
  const errorId = error ? `${controlId}-error` : undefined
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined

  return (
    <div className={styles.field}>
      {/* The required marker is CSS-only, so the accessible name stays the plain label;
          the control's own `required` attribute tells screen readers it is required. */}
      <label className={[styles.label, required && styles.required].filter(Boolean).join(' ')} htmlFor={controlId}>
        {label}
      </label>
      {children({
        id: controlId,
        className: styles.control,
        required,
        'aria-invalid': error ? true : undefined,
        'aria-describedby': describedBy,
      })}
      {hint && (
        <p id={hintId} className={styles.hint}>
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className={styles.error}>
          {error}
        </p>
      )}
    </div>
  )
}
