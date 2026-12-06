'use client'

import { attributes, factDefinitions } from '@/config/catalog'
import type { AttributeValue, Copy, Fact, Image, Unit } from '@/lib/catalog/types'
import { admin } from './shared'
import { IconAction } from '@/components/store/icons'

export const emptyCopy: Copy = { en: '', ar: '' }

export function Bilingual({ label, value = emptyCopy, onChange, long = false, fieldPath }: {
  label: string; value?: Copy; onChange: (value: Copy) => void; long?: boolean; fieldPath?: string;
}) {
  return <fieldset className="controls"><legend>{label}</legend>
    {(['en', 'ar'] as const).map(locale => <label key={locale}>{admin[locale === 'en' ? 'english' : 'arabic']}
      {long ?
        <textarea data-field-path={fieldPath ? `${fieldPath}.${locale}` : undefined} dir={locale === 'ar' ? 'rtl' : 'ltr'} value={value[locale]} onChange={event => onChange({ ...value, [locale]: event.target.value })} /> :
        <input data-field-path={fieldPath ? `${fieldPath}.${locale}` : undefined} dir={locale === 'ar' ? 'rtl' : 'ltr'} value={value[locale]} onChange={event => onChange({ ...value, [locale]: event.target.value })} />}
    </label>)}
  </fieldset>
}

export function NumberField({ label, value, onChange, min = 0, step = 1, fieldPath }: {
  label: string; value?: number; onChange: (value: number | undefined) => void; min?: number; step?: string | number; fieldPath?: string;
}) {
  return <label>{label}<input data-field-path={fieldPath} type="number" min={min} step={step} value={value ?? ''} onChange={event => {
    onChange(event.target.value === '' ? undefined : event.target.valueAsNumber)
  }} /></label>
}

export function AttributeInput({ code, value, required, change, fieldPath }: {
  code: string; value?: AttributeValue; required: boolean; change: (value: AttributeValue | undefined) => void; fieldPath?: string;
}) {
  const field = attributes[code]
  const title = field.label.en + (required ? ' *' : '')
  if (field.kind === 'multiple') return <fieldset><legend>{title}</legend>
    {Object.entries(field.choices).map(([key, label]) => <label key={key} className="inline">
      <input data-field-path={fieldPath} type="checkbox" checked={Array.isArray(value) && value.includes(key)} onChange={event => {
        const existing = Array.isArray(value) ? value : []
        const next = event.target.checked ? [...existing, key] : existing.filter(item => item !== key)
        change(next.length ? next : undefined)
      }} />{label.en}
    </label>)}
  </fieldset>
  if (field.kind === 'single') return <label>{title}<select data-field-path={fieldPath} value={String(value ?? '')} onChange={event => change(event.target.value || undefined)}>
    <option value="">{admin.choose}</option>
    {Object.entries(field.choices).map(([key, label]) => <option key={key} value={key}>{label.en}</option>)}
  </select></label>
  if (field.kind === 'boolean') return <label>{title}<select data-field-path={fieldPath} value={value === undefined ? '' : String(value)} onChange={event =>
    change(event.target.value ? event.target.value === 'true' : undefined)}>
    <option value="">{admin.choose}</option><option value="true">{admin.yes}</option><option value="false">{admin.no}</option>
  </select></label>
  if (field.kind === 'number') return <NumberField fieldPath={fieldPath} label={title + (field.unit ? ' (' + field.unit + ')' : '')}
    value={typeof value === 'number' ? value : undefined} onChange={change} step={code === 'spf' ? 1 : 'any'} />
  return <label>{title}<input data-field-path={fieldPath} value={String(value ?? '')} onChange={event => change(event.target.value || undefined)} /></label>
}

export function FactsEditor({ value, change, fieldPrefix }: { value: Fact[]; change: (value: Fact[]) => void; fieldPrefix?: string }) {
  function update(index: number, fact: Fact) {
    change(value.map((old, i) => i === index ? fact : old))
  }
  return <fieldset className="stack"><legend>{admin.facts}</legend>
    {value.map((fact, index) => <div className="controls" key={index}>
      <label>{admin.factsCode}<select data-field-path={fieldPrefix ? `${fieldPrefix}.${index}.code` : undefined} value={fact.code} onChange={event => {
        const code = event.target.value
        update(index, { ...fact, code, unit: factDefinitions[code].units[0] })
      }}>{Object.entries(factDefinitions).map(([code, definition]) => <option value={code} key={code}>{definition.label.en}</option>)}</select></label>
      <NumberField fieldPath={fieldPrefix ? `${fieldPrefix}.${index}.amount` : undefined} label={admin.amount} value={fact.amount} step="any" onChange={amount => update(index, { ...fact, amount: amount ?? 0 })} />
      <label>{admin.unit}<select data-field-path={fieldPrefix ? `${fieldPrefix}.${index}.unit` : undefined} value={fact.unit} onChange={event => update(index, { ...fact, unit: event.target.value as Unit })}>
        {factDefinitions[fact.code]?.units.map(unit => <option value={unit} key={unit}>{unit}</option>)}
      </select></label>
      <IconAction icon="remove" label={`Remove fact ${index + 1}`} text={admin.remove} tooltip={false} variant="destructive" onClick={() => {
        if (window.confirm('Remove this label fact?')) change(value.filter((_, i) => i !== index))
      }} />
    </div>)}
    <IconAction icon="add" label={admin.addFact} text={admin.addFact} tooltip={false}
      onClick={() => change([...value, { code: 'protein', amount: 0, unit: 'g' }])} />
  </fieldset>
}

export function ImagesEditor({ value, change, fieldPrefix, single = false }: { value: Image[]; change: (value: Image[]) => void; fieldPrefix?: string; single?: boolean }) {
  function update(index: number, image: Image) {
    change(value.map((old, i) => i === index ? image : old))
  }
  return <fieldset className="stack"><legend>{admin.images}</legend>
    {value.map((image, index) => <div className="panel stack" key={index}>
      <label>{admin.imageUrl}<input data-field-path={fieldPrefix ? `${fieldPrefix}.${single ? '' : `${index}.`}url` : undefined} type="url" value={image.url} onChange={event => update(index, { ...image, url: event.target.value })} /></label>
      <Bilingual fieldPath={fieldPrefix ? `${fieldPrefix}.${single ? '' : `${index}.`}alt` : undefined} label={admin.alt} value={image.alt} onChange={alt => update(index, { ...image, alt })} />
      <IconAction icon="remove" label={`Remove image ${index + 1}`} text={admin.remove} tooltip={false} variant="destructive" onClick={() => {
        if (window.confirm('Remove this image and its descriptions?')) change(value.filter((_, i) => i !== index))
      }} />
    </div>)}
    <IconAction icon="add" label={admin.addImage} text={admin.addImage} tooltip={false}
      onClick={() => change([...value, { url: '', alt: emptyCopy }])} />
  </fieldset>
}
