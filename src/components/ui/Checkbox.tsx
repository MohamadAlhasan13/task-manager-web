import type { InputHTMLAttributes } from 'react'
import styles from './Checkbox.module.css'

export type CheckboxProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'className'> & {
  label: string
}

/** A native checkbox with its label; the whole label is clickable. */
export function Checkbox({ label, ...inputProps }: CheckboxProps) {
  return (
    <label className={styles.checkbox}>
      <input {...inputProps} type="checkbox" className={styles.input} />
      <span>{label}</span>
    </label>
  )
}
