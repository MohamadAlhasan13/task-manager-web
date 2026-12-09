import { Link, type LinkProps } from 'react-router'
import { buttonClassName, type ButtonStyleOptions } from './buttonClassName'

export type ButtonLinkProps = LinkProps & Omit<ButtonStyleOptions, 'className'>

/** A router link that looks like a button: use it for navigation, and <Button> for actions. */
export function ButtonLink({ variant = 'secondary', size, fullWidth, className, ...rest }: ButtonLinkProps) {
  return <Link {...rest} className={buttonClassName({ variant, size, fullWidth, className })} />
}
