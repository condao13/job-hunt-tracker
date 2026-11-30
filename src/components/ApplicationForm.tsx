import { useId, useState, type ChangeEvent, type FormEvent, type ReactNode } from 'react'
import { localIsoDate, validateApplication, type FormErrors } from '../domain/applications'
import { STATUSES, isStatus, type ApplicationInput } from '../types'

interface Props {
  /** Values to start from (editing). The form copies them into its own state once, on mount. */
  initial?: ApplicationInput
  submitLabel: string
  isSubmitting?: boolean
  /** Errors the server found (400), shown next to their fields like the form's own errors. */
  serverErrors?: FormErrors
  onSubmit: (input: ApplicationInput) => void
  onCancel?: () => void
}

/** Inputs hold strings; this is the form's own state, converted to `ApplicationInput` on submit. */
type Fields = Record<keyof ApplicationInput, string>

function toFields(input?: ApplicationInput): Fields {
  return {
    company: input?.company ?? '',
    role: input?.role ?? '',
    status: input?.status ?? 'Applied',
    appliedOn: input?.appliedOn ?? localIsoDate(),
    salaryUsd: input?.salaryUsd == null ? '' : String(input.salaryUsd),
    region: input?.region ?? 'LATAM',
    link: input?.link ?? '',
    notes: input?.notes ?? '',
  }
}

function toInput(fields: Fields): ApplicationInput {
  return {
    company: fields.company.trim(),
    role: fields.role.trim(),
    status: isStatus(fields.status) ? fields.status : 'Applied',
    appliedOn: fields.appliedOn,
    salaryUsd: fields.salaryUsd.trim() === '' ? null : Number(fields.salaryUsd),
    region: fields.region.trim(),
    link: fields.link.trim(),
    notes: fields.notes.trim(),
  }
}

/**
 * A controlled form: every input's value comes from state and every keystroke goes through
 * `setFields`. That is React's version of Vue's v-model, written out by hand.
 *
 * To load different `initial` values, the parent gives the form a new `key`: React then throws
 * this instance away and mounts a fresh one. No effect is needed to "sync" props into state.
 */
export function ApplicationForm({ initial, submitLabel, isSubmitting = false, serverErrors, onSubmit, onCancel }: Props) {
  const [fields, setFields] = useState<Fields>(() => toFields(initial))
  const [localErrors, setErrors] = useState<FormErrors>({})
  // The form's own checks run first; whatever the server still rejects is added on top. Derived
  // during render, not copied into state, so it always matches the latest server answer.
  const errors: FormErrors = { ...serverErrors, ...localErrors }
  // useId gives ids that are unique per form instance, so two forms on a page never clash.
  const id = useId()

  // One handler for every input: the input's `name` says which field changed.
  function handleChange(event: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) {
    const { name, value } = event.target
    // Functional update: always starts from the latest state, never from a stale copy.
    setFields((current) => ({ ...current, [name]: value }))
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const input = toInput(fields)
    const found = validateApplication(input)
    setErrors(found)
    if (Object.keys(found).length === 0) onSubmit(input)
  }

  // Small helper so each field gets a label, an id and an error message the same way.
  function field(name: keyof Fields, label: string, control: ReactNode) {
    return (
      <div className="field">
        <label htmlFor={`${id}-${name}`}>{label}</label>
        {control}
        {errors[name] && (
          <p className="error" id={`${id}-${name}-error`} role="alert">
            {errors[name]}
          </p>
        )}
      </div>
    )
  }

  const inputProps = (name: keyof Fields) => ({
    id: `${id}-${name}`,
    name,
    value: fields[name],
    onChange: handleChange,
    'aria-invalid': errors[name] ? true : undefined,
    'aria-describedby': errors[name] ? `${id}-${name}-error` : undefined,
  })

  return (
    <form className="card form" onSubmit={handleSubmit} noValidate>
      <div className="grid-2">
        {field('company', 'Company', <input {...inputProps('company')} autoComplete="organization" />)}
        {field('role', 'Role', <input {...inputProps('role')} />)}
        {field(
          'status',
          'Status',
          <select {...inputProps('status')}>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>,
        )}
        {field('appliedOn', 'Date', <input type="date" {...inputProps('appliedOn')} />)}
        {field('salaryUsd', 'Salary (USD / month)', <input type="number" min={0} step={100} {...inputProps('salaryUsd')} />)}
        {field('region', 'Region', <input {...inputProps('region')} placeholder="LATAM, Brazil, Anywhere…" />)}
      </div>
      {field('link', 'Link', <input type="url" {...inputProps('link')} placeholder="https://" />)}
      {field('notes', 'Notes', <textarea rows={3} {...inputProps('notes')} />)}

      <div className="actions">
        <button type="submit" className="primary" disabled={isSubmitting}>
          {isSubmitting ? 'Saving…' : submitLabel}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
    </form>
  )
}
