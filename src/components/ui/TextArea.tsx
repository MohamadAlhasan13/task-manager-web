import type { TextareaHTMLAttributes } from 'react'
import { FormField, type FieldProps } from './FormField'

export type TextAreaProps = FieldProps & Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'className' | 'required'>

/** A labelled multi-line input with optional hint and error. */
export function TextArea({ label, hint, error, required, id, ...textareaProps }: TextAreaProps) {
  return (
    <FormField id={id} label={label} hint={hint} error={error} required={required}>
      {(control) => <textarea {...textareaProps} {...control} />}
    </FormField>
  )
}
