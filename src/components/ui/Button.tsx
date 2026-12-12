import type { ComponentProps } from 'react'
import { buttonClassName, type ButtonStyleOptions } from './buttonClassName'
import { Spinner } from './Spinner'

export interface ButtonProps extends ComponentProps<'button'>, Omit<ButtonStyleOptions, 'className'> {
  /** Shows a spinner, disables the button and sets aria-busy while an action runs. */
  loading?: boolean
}

/**
 * The only button style in the app. Defaults to type="button" so it never submits a form by accident;
 * pass type="submit" for form buttons.
 */
export function Button({
  variant,
  size,
  fullWidth,
  loading = false,
  disabled,
  className,
  type = 'button',
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      {...rest}
      type={type}
      className={buttonClassName({ variant, size, fullWidth, className })}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
    >
      {loading && <Spinner size="sm" decorative />}
      {children}
    </button>
  )
}
