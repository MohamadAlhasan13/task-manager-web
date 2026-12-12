import type { SelectHTMLAttributes } from 'react'
import { FormField, type FieldProps } from './FormField'

export interface SelectOption {
  value: string
  label: string
}

export type SelectProps = FieldProps &
  Omit<SelectHTMLAttributes<HTMLSelectElement>, 'className' | 'required' | 'children'> & {
    options: readonly SelectOption[]
    /** Optional first entry with an empty value, for example "Any status". */
    placeholder?: string
  }

/** A labelled native <select>: keyboard and screen-reader support come from the browser. */
export function Select({ label, hint, error, required, id, options, placeholder, ...selectProps }: SelectProps) {
  return (
    <FormField id={id} label={label} hint={hint} error={error} required={required}>
      {(control) => (
        <select {...selectProps} {...control}>
          {placeholder !== undefined && <option value="">{placeholder}</option>}
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      )}
    </FormField>
  )
}
