import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { ApplicationInput } from '../types'
import { ApplicationForm } from './ApplicationForm'

/**
 * Testing Library tests what the user sees and does: find elements by label or role,
 * type and click like a person would, then check the result. No component internals.
 */
describe('ApplicationForm', () => {
  it('shows errors and does not submit when required fields are empty', async () => {
    const onSubmit = vi.fn()
    render(<ApplicationForm submitLabel="Add" onSubmit={onSubmit} />)

    await userEvent.click(screen.getByRole('button', { name: 'Add' }))

    expect(screen.getByText('Company is required.')).toBeInTheDocument()
    expect(screen.getByLabelText('Company')).toHaveAttribute('aria-invalid', 'true')
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('submits trimmed values with the salary as a number', async () => {
    const onSubmit = vi.fn()
    render(<ApplicationForm submitLabel="Add" onSubmit={onSubmit} />)

    await userEvent.type(screen.getByLabelText('Company'), '  Acme  ')
    await userEvent.type(screen.getByLabelText('Role'), 'Frontend Engineer')
    await userEvent.selectOptions(screen.getByLabelText('Status'), 'Interview')
    await userEvent.type(screen.getByLabelText('Salary (USD / month)'), '4500')
    await userEvent.click(screen.getByRole('button', { name: 'Add' }))

    expect(onSubmit).toHaveBeenCalledTimes(1)
    const sent: ApplicationInput = onSubmit.mock.calls[0][0]
    expect(sent).toMatchObject({ company: 'Acme', role: 'Frontend Engineer', status: 'Interview', salaryUsd: 4500 })
  })

  it('starts from the initial values when editing', () => {
    const initial: ApplicationInput = {
      company: 'Acme',
      role: 'Engineer',
      status: 'Offer',
      appliedOn: '2026-11-01',
      salaryUsd: null,
      region: 'Brazil',
      link: '',
      notes: 'Call back Monday',
    }
    render(<ApplicationForm initial={initial} submitLabel="Save" onSubmit={() => {}} />)

    expect(screen.getByLabelText('Company')).toHaveValue('Acme')
    expect(screen.getByLabelText('Status')).toHaveValue('Offer')
    expect(screen.getByLabelText('Salary (USD / month)')).toHaveValue(null)
    expect(screen.getByLabelText('Notes')).toHaveValue('Call back Monday')
  })
})
