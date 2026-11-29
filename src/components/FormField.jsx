import { Children, createContext, isValidElement, useContext, useId } from 'react'
import clsx from 'clsx'
import { Button as UIButton } from '@/components/ui/button'
import { Input as UIInput } from '@/components/ui/input'
import { Textarea as UITextarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Checkbox as UICheckbox } from '@/components/ui/checkbox'
import { Switch } from '@/components/ui/switch'
import { Select as UISelect, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

// Connects a field's label and help text to the control inside it.
const Field = createContext(null)

function useField(props) {
  const field = useContext(Field)
  // a control with its own name (the currency beside an amount) does not take over the field's label
  if (!field || props['aria-label']) return {}
  return {
    id: props.id ?? field.id,
    'aria-required': props['aria-required'] ?? (field.required || undefined),
    'aria-describedby': [props['aria-describedby'], field.hintId].filter(Boolean).join(' ') || undefined,
  }
}

// Every field has a visible label. Required fields carry *, ones that may be left empty say (optional),
// and `hint` is help that stays on screen while typing (a placeholder disappears, so it only shows an example).
// Use `group` when the field is a set of buttons and not a single input.
export function FormField({ label, required, optional, group, children, hint, tag }) {
  const id = useId()
  const hintId = hint ? `${id}-hint` : undefined
  return (
    <Field.Provider value={group ? null : { id, hintId, required }}>
      <div className="flex flex-col gap-2" {...(group && { role: 'group', 'aria-labelledby': `${id}-label`, 'aria-describedby': hintId })}>
        <Label id={`${id}-label`} htmlFor={group ? undefined : id} className="text-sm font-medium leading-5 text-surface-700 min-h-5">
          <span>
            {label}
            {required && <span className="text-danger ml-1" aria-hidden="true">*</span>}
            {optional && <span className="font-normal text-surface-500 ml-1">(optional)</span>}
          </span>
          {tag}
        </Label>
        {children}
        {hint && <p id={hintId} className="text-xs text-surface-500">{hint}</p>}
      </div>
    </Field.Provider>
  )
}

export function Input(props) {
  return <UIInput {...props} {...useField(props)} />
}

export function Textarea(props) {
  return <UITextarea rows={3} {...props} {...useField(props)} />
}

// Native-style <Select onChange={e => e.target.value}><option/></Select> backed by shadcn Select.
export function Select({ value, onChange, children, className, required, disabled, name, size, ...rest }) {
  const field = useField(rest)
  const options = []
  let placeholder
  Children.forEach(children, child => {
    if (!isValidElement(child)) return
    const v = String(child.props.value ?? '')
    const text = child.props.children
    if (v === '') placeholder = text
    else options.push({ value: v, label: text })
  })
  return (
    <UISelect
      value={value === '' || value == null ? undefined : String(value)}
      onValueChange={v => onChange?.({ target: { value: v } })}
      required={required}
      disabled={disabled}
      name={name}
    >
      <SelectTrigger size={size} className={clsx('w-full', className)} {...rest} {...field}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent className="z-[60]">
        {options.map(o => <SelectItem key={o.value} value={o.value} className="capitalize">{o.label}</SelectItem>)}
      </SelectContent>
    </UISelect>
  )
}

const VARIANTS = { primary: 'default', secondary: 'secondary', tertiary: 'ghost', ghost: 'ghost', danger: 'destructive' }

export function Button({ variant = 'primary', size = 'md', className, ...props }) {
  const sizes = { sm: 'sm', md: 'default', lg: 'lg' }
  return <UIButton variant={VARIANTS[variant]} size={sizes[size]} className={className} {...props} />
}

export function Checkbox({ checked, onChange, label, supporting }) {
  return (
    <label className="flex items-start gap-3 cursor-pointer">
      <UICheckbox checked={checked} onCheckedChange={v => onChange?.({ target: { checked: v === true } })} className="mt-0.5" />
      <span>
        <span className="block text-sm font-medium text-surface-700">{label}</span>
        {supporting && <span className="block text-sm text-surface-500">{supporting}</span>}
      </span>
    </label>
  )
}

export function Toggle({ checked, onChange, label, supporting }) {
  return (
    <label className="flex items-start justify-between gap-6 cursor-pointer">
      <span>
        <span className="block text-sm font-medium text-surface-700">{label}</span>
        {supporting && <span className="block text-sm text-surface-500">{supporting}</span>}
      </span>
      <Switch checked={checked} onCheckedChange={v => onChange?.({ target: { checked: v } })} />
    </label>
  )
}

const ALERT_TONES = {
  info: 'bg-info-light border-brand-200 text-brand-700',
  success: 'bg-success-light border-success-border text-success-dark',
  warning: 'bg-warning-light border-warning-border text-warning-dark',
  error: 'bg-danger-light border-danger-border text-danger-dark',
}

export function Alert({ tone = 'info', icon, action, children }) {
  return (
    <div className={clsx('flex flex-wrap items-center gap-3 p-4 border rounded-lg text-sm', ALERT_TONES[tone])}>
      {icon}
      <div className="flex-1 min-w-[12rem]">{children}</div>
      {action}
    </div>
  )
}
