import type { InputHTMLAttributes } from 'react'
import { FormField, type FieldProps } from './FormField'

export type TextFieldProps = FieldProps & Omit<InputHTMLAttributes<HTMLInputElement>, 'className' | 'required'>

/** A labelled single-line input with optional hint and error. */
export function TextField({ label, hint, error, required, id, ...inputProps }: TextFieldProps) {
  return (
    <FormField id={id} label={label} hint={hint} error={error} required={required}>
      {(control) => <input {...inputProps} {...control} />}
    </FormField>
  )
}
