import {
  createContext,
  useContext,
  useId,
  type HTMLAttributes,
  type InputHTMLAttributes,
  type TextareaHTMLAttributes,
  type SelectHTMLAttributes,
  type ReactNode,
} from 'react'
import { Icon } from './icons'

const Control = createContext<{ id?: string; 'aria-describedby'?: string; 'aria-invalid'?: true }>(
  {},
)
export function Form({ children, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div {...rest} className="g-form">
      {children}
    </div>
  )
}
export function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string
  hint?: ReactNode
  error?: string | null
  children: ReactNode
}) {
  const id = useId(),
    described =
      [hint ? `${id}-hint` : '', error ? `${id}-error` : ''].filter(Boolean).join(' ') || undefined
  return (
    <div className="g-field">
      <label htmlFor={id}>{label}</label>
      <Control.Provider
        value={{ id, 'aria-describedby': described, 'aria-invalid': error ? true : undefined }}
      >
        {children}
      </Control.Provider>
      {hint && (
        <p className="g-hint" id={`${id}-hint`}>
          {hint}
        </p>
      )}
      {error && (
        <p className="g-error" id={`${id}-error`}>
          <Icon name="info" small />
          {error}
        </p>
      )}
    </div>
  )
}
export function Group({
  label,
  hint,
  children,
}: {
  label: string
  hint?: ReactNode
  children: ReactNode
}) {
  return (
    <div className="g-field" role="group" aria-label={label}>
      <span className="g-lab">{label}</span>
      {children}
      {hint && <p className="g-hint">{hint}</p>}
    </div>
  )
}
export function TextInput({ className = '', ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  const context = useContext(Control)
  return <input {...context} {...rest} className={`g-input ${className}`} />
}
export function TextArea({
  voice = false,
  className = '',
  rows = 3,
  ...rest
}: TextareaHTMLAttributes<HTMLTextAreaElement> & { voice?: boolean }) {
  const context = useContext(Control)
  return (
    <textarea
      {...context}
      {...rest}
      rows={rows}
      className={`g-area ${voice ? 'is-voice' : ''} ${className}`}
    />
  )
}
export function Select({ className = '', ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  const context = useContext(Control)
  return <select {...context} {...rest} className={`g-select ${className}`} />
}
export function SearchInput(props: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className="g-find">
      <span>
        <Icon name="search" />
      </span>
      <TextInput {...props} />
    </div>
  )
}
