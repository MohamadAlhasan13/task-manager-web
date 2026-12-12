import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { Select } from './Select'
import { TextArea } from './TextArea'
import { TextField } from './TextField'

describe('TextField', () => {
  it('links the label to the input and passes input props through', async () => {
    render(<TextField label="Email" type="email" name="email" />)

    const input = screen.getByLabelText('Email')
    expect(input).toHaveAttribute('type', 'email')
    expect(input).toHaveAttribute('name', 'email')
    await userEvent.type(input, 'a@example.com')
    expect(input).toHaveValue('a@example.com')
  })

  it('is valid with no description when there is no hint or error', () => {
    render(<TextField label="Name" />)

    const input = screen.getByLabelText('Name')
    expect(input).not.toHaveAttribute('aria-invalid')
    expect(input).not.toHaveAttribute('aria-describedby')
  })

  it('reads the hint and the error with the input and marks it invalid', () => {
    render(<TextField label="Password" hint="At least 8 characters." error="Password is too short" />)

    const input = screen.getByLabelText('Password')
    expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(input).toHaveAccessibleDescription('At least 8 characters. Password is too short')
  })

  it('marks required fields on the control, keeping the label text plain', () => {
    render(<TextField label="Title" required />)

    expect(screen.getByLabelText('Title')).toBeRequired()
  })

  it('uses a given id', () => {
    render(<TextField id="task-title" label="Title" />)

    expect(screen.getByLabelText('Title')).toHaveAttribute('id', 'task-title')
  })
})

describe('TextArea', () => {
  it('renders a labelled textarea with its error', () => {
    render(<TextArea label="Description" error="Description is too long" />)

    const textarea = screen.getByLabelText('Description')
    expect(textarea.tagName).toBe('TEXTAREA')
    expect(textarea).toHaveAccessibleDescription('Description is too long')
  })
})

describe('Select', () => {
  const options = [
    { value: 'TODO', label: 'To do' },
    { value: 'DONE', label: 'Done' },
  ]

  it('renders the options with an optional empty placeholder first', async () => {
    render(<Select label="Status" options={options} placeholder="Any status" defaultValue="" />)

    const select = screen.getByLabelText('Status')
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
      'Any status',
      'To do',
      'Done',
    ])
    await userEvent.selectOptions(select, 'DONE')
    expect(select).toHaveValue('DONE')
  })

  it('has no placeholder option unless asked', () => {
    render(<Select label="Priority" options={options} />)

    expect(screen.getAllByRole('option')).toHaveLength(2)
  })
})
