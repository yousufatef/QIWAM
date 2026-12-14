'use client'

import { cloneElement, createContext, useContext, useId, type AriaAttributes, type HTMLAttributes, type ReactElement, type ReactNode } from 'react'

type FieldContextValue = {
  id: string
  descriptionId?: string
  messageId?: string
  required: boolean
  disabled: boolean
  error: boolean
}

const FieldContext = createContext<FieldContextValue | null>(null)

function useField() {
  const field = useContext(FieldContext)
  if (!field) throw new Error('Form field parts must be rendered inside FormField.')
  return field
}

export function FormField({ id, label, required = false, optionalLabel = 'optional', disabled = false, description, error, children, dir, className = '', labelClassName = '' }: {
  id?: string
  label: string
  required?: boolean
  optionalLabel?: string
  disabled?: boolean
  description?: ReactNode
  error?: ReactNode
  children: ReactNode
  dir?: 'ltr' | 'rtl' | 'auto'
  className?: string
  labelClassName?: string
}) {
  const generatedId = useId()
  const fieldId = id ?? `q-field-${generatedId}`
  const field: FieldContextValue = {
    id: fieldId,
    descriptionId: description ? `${fieldId}-description` : undefined,
    messageId: `${fieldId}-message`,
    required, disabled, error: Boolean(error),
  }
  return <FieldContext.Provider value={field}>
    <div className={['q-form-field', className].filter(Boolean).join(' ')} dir={dir}>
      <FormLabel optionalLabel={optionalLabel} className={labelClassName}>{label}</FormLabel>
      {children}
      {description && <FormDescription>{description}</FormDescription>}
      <FormMessage>{error}</FormMessage>
    </div>
  </FieldContext.Provider>
}

export function FormLabel({ children, optionalLabel = 'optional', className = '' }: { children?: ReactNode; optionalLabel?: string; className?: string }) {
  const field = useField()
  return <label className={['q-form-label', className].filter(Boolean).join(' ')} htmlFor={field.id}>
    {children ?? null}
    {field.required ? <span className="q-form-required" aria-hidden="true"> *</span> : <span className="q-form-optional"> ({optionalLabel})</span>}
  </label>
}

type ControlProps = { id?: string; disabled?: boolean; required?: boolean; 'aria-invalid'?: AriaAttributes['aria-invalid']; 'aria-describedby'?: string }
export function FormControl<T extends ControlProps>({ children }: { children: ReactElement<T> }) {
  const field = useField()
  const oldDescription = children.props['aria-describedby']
  const describedBy = [oldDescription, field.descriptionId, field.messageId].filter(Boolean).join(' ') || undefined
  return cloneElement(children, {
    id: children.props.id ?? field.id,
    disabled: field.disabled || children.props.disabled,
    required: field.required || children.props.required,
    'aria-invalid': field.error || children.props['aria-invalid'] || undefined,
    'aria-describedby': describedBy,
  } as Partial<T>)
}

export function FormDescription({ children, ...props }: HTMLAttributes<HTMLParagraphElement>) {
  const field = useField()
  return <p {...props} id={field.descriptionId} className={['q-form-description', props.className].filter(Boolean).join(' ')}>{children}</p>
}

export function FormMessage({ children, ...props }: HTMLAttributes<HTMLParagraphElement>) {
  const field = useField()
  return <p {...props} id={field.messageId} className={['q-form-message', props.className].filter(Boolean).join(' ')}>{children}</p>
}
