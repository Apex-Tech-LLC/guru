import { Field, TextInput } from './fields'
export function TimeField({
  label,
  value,
  onChange,
  hint,
  error,
}: {
  label: string
  value: string | null
  onChange(value: string | null): void
  hint?: string
  error?: string | null
}) {
  return (
    <Field label={label} hint={hint} error={error}>
      <TextInput
        type="time"
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value || null)}
      />
    </Field>
  )
}
