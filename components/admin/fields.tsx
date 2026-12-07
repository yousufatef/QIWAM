'use client'

import { attributes, factDefinitions } from '@/config/catalog'
import type { AttributeValue, Copy, Fact, Image, Unit } from '@/lib/catalog/types'
import { admin } from './shared'
import { IconAction } from '@/components/store/icons'
import { useAdminLocale } from './navigation'
import { translateAdmin } from './copy'

export const emptyCopy: Copy = { en: '', ar: '' }

export function Bilingual({ label, value = emptyCopy, onChange, long = false, fieldPath }: {
  label: string; value?: Copy; onChange: (value: Copy) => void; long?: boolean; fieldPath?: string;
}) {
  const locale = useAdminLocale()
  return <fieldset className="controls"><legend>{translateAdmin(locale, label)}</legend>
    {(['en', 'ar'] as const).map(fieldLocale => <label key={fieldLocale}>{translateAdmin(locale, admin[fieldLocale === 'en' ? 'english' : 'arabic'])}
      {long ?
        <textarea data-field-path={fieldPath ? `${fieldPath}.${fieldLocale}` : undefined} dir={fieldLocale === 'ar' ? 'rtl' : 'ltr'} value={value[fieldLocale]} onChange={event => onChange({ ...value, [fieldLocale]: event.target.value })} /> :
        <input data-field-path={fieldPath ? `${fieldPath}.${fieldLocale}` : undefined} dir={fieldLocale === 'ar' ? 'rtl' : 'ltr'} value={value[fieldLocale]} onChange={event => onChange({ ...value, [fieldLocale]: event.target.value })} />}
    </label>)}
  </fieldset>
}

export function NumberField({ label, value, onChange, min = 0, step = 1, fieldPath }: {
  label: string; value?: number; onChange: (value: number | undefined) => void; min?: number; step?: string | number; fieldPath?: string;
}) {
  const locale = useAdminLocale()
  return <label>{translateAdmin(locale, label)}<input data-field-path={fieldPath} type="number" min={min} step={step} value={value ?? ''} onChange={event => {
    onChange(event.target.value === '' ? undefined : event.target.valueAsNumber)
  }} /></label>
}

export function AttributeInput({ code, value, required, change, fieldPath }: {
  code: string; value?: AttributeValue; required: boolean; change: (value: AttributeValue | undefined) => void; fieldPath?: string;
}) {
  const locale = useAdminLocale()
  const field = attributes[code]
  const title = (locale === 'ar' ? field.label.ar : field.label.en) + (required ? ' *' : '')
  if (field.kind === 'multiple') return <fieldset><legend>{title}</legend>
    {Object.entries(field.choices).map(([key, label]) => <label key={key} className="inline">
      <input data-field-path={fieldPath} type="checkbox" checked={Array.isArray(value) && value.includes(key)} onChange={event => {
        const existing = Array.isArray(value) ? value : []
        const next = event.target.checked ? [...existing, key] : existing.filter(item => item !== key)
        change(next.length ? next : undefined)
      }} />{locale === 'ar' ? label.ar : label.en}
    </label>)}
  </fieldset>
  if (field.kind === 'single') return <label>{title}<select data-field-path={fieldPath} value={String(value ?? '')} onChange={event => change(event.target.value || undefined)}>
    <option value="">{translateAdmin(locale, admin.choose)}</option>
    {Object.entries(field.choices).map(([key, label]) => <option key={key} value={key}>{locale === 'ar' ? label.ar : label.en}</option>)}
  </select></label>
  if (field.kind === 'boolean') return <label>{title}<select data-field-path={fieldPath} value={value === undefined ? '' : String(value)} onChange={event =>
    change(event.target.value ? event.target.value === 'true' : undefined)}>
    <option value="">{translateAdmin(locale, admin.choose)}</option><option value="true">{translateAdmin(locale, admin.yes)}</option><option value="false">{translateAdmin(locale, admin.no)}</option>
  </select></label>
  if (field.kind === 'number') return <NumberField fieldPath={fieldPath} label={title + (field.unit ? ' (' + field.unit + ')' : '')}
    value={typeof value === 'number' ? value : undefined} onChange={change} step={code === 'spf' ? 1 : 'any'} />
  return <label>{title}<input data-field-path={fieldPath} value={String(value ?? '')} onChange={event => change(event.target.value || undefined)} /></label>
}

export function FactsEditor({ value, change, fieldPrefix }: { value: Fact[]; change: (value: Fact[]) => void; fieldPrefix?: string }) {
  const locale = useAdminLocale()
  function update(index: number, fact: Fact) {
    change(value.map((old, i) => i === index ? fact : old))
  }
  return <fieldset className="stack"><legend>{translateAdmin(locale, admin.facts)}</legend>
    {value.map((fact, index) => <div className="controls" key={index}>
      <label>{translateAdmin(locale, admin.factsCode)}<select data-field-path={fieldPrefix ? `${fieldPrefix}.${index}.code` : undefined} value={fact.code} onChange={event => {
        const code = event.target.value
        update(index, { ...fact, code, unit: factDefinitions[code].units[0] })
      }}>{Object.entries(factDefinitions).map(([code, definition]) => <option value={code} key={code}>{locale === 'ar' ? definition.label.ar : definition.label.en}</option>)}</select></label>
      <NumberField fieldPath={fieldPrefix ? `${fieldPrefix}.${index}.amount` : undefined} label={admin.amount} value={fact.amount} step="any" onChange={amount => update(index, { ...fact, amount: amount ?? 0 })} />
      <label>{translateAdmin(locale, admin.unit)}<select data-field-path={fieldPrefix ? `${fieldPrefix}.${index}.unit` : undefined} value={fact.unit} onChange={event => update(index, { ...fact, unit: event.target.value as Unit })}>
        {factDefinitions[fact.code]?.units.map(unit => <option value={unit} key={unit}>{unit}</option>)}
      </select></label>
      <IconAction icon="remove" label={`${translateAdmin(locale, 'Remove fact')} ${index + 1}`} text={translateAdmin(locale, admin.remove)} tooltip={false} variant="destructive" onClick={() => {
        if (window.confirm(translateAdmin(locale, 'Remove this label fact?'))) change(value.filter((_, i) => i !== index))
      }} />
    </div>)}
    <IconAction icon="add" label={translateAdmin(locale, admin.addFact)} text={translateAdmin(locale, admin.addFact)} tooltip={false}
      onClick={() => change([...value, { code: 'protein', amount: 0, unit: 'g' }])} />
  </fieldset>
}

export function ImagesEditor({ value, change, fieldPrefix, single = false }: { value: Image[]; change: (value: Image[]) => void; fieldPrefix?: string; single?: boolean }) {
  const locale = useAdminLocale()
  function update(index: number, image: Image) {
    change(value.map((old, i) => i === index ? image : old))
  }
  return <fieldset className="stack"><legend>{translateAdmin(locale, admin.images)}</legend>
    {value.map((image, index) => <div className="panel stack" key={index}>
      <label>{translateAdmin(locale, admin.imageUrl)}<input data-field-path={fieldPrefix ? `${fieldPrefix}.${single ? '' : `${index}.`}url` : undefined} type="url" value={image.url} onChange={event => update(index, { ...image, url: event.target.value })} /></label>
      <Bilingual fieldPath={fieldPrefix ? `${fieldPrefix}.${single ? '' : `${index}.`}alt` : undefined} label={admin.alt} value={image.alt} onChange={alt => update(index, { ...image, alt })} />
      <IconAction icon="remove" label={`${translateAdmin(locale, 'Remove image')} ${index + 1}`} text={translateAdmin(locale, admin.remove)} tooltip={false} variant="destructive" onClick={() => {
        if (window.confirm(translateAdmin(locale, 'Remove this image and its descriptions?'))) change(value.filter((_, i) => i !== index))
      }} />
    </div>)}
    <IconAction icon="add" label={translateAdmin(locale, admin.addImage)} text={translateAdmin(locale, admin.addImage)} tooltip={false}
      onClick={() => change([...value, { url: '', alt: emptyCopy }])} />
  </fieldset>
}
