'use client'

import { attributes, factDefinitions } from '@/config/catalog'
import type { AttributeValue, Copy, Fact, Image, Unit } from '@/lib/catalog/types'
import { admin } from './shared'

export const emptyCopy: Copy = { en: '', ar: '' }

export function Bilingual({ label, value = emptyCopy, onChange, long = false }: {
  label: string; value?: Copy; onChange: (value: Copy) => void; long?: boolean;
}) {
  return <fieldset className="controls"><legend>{label}</legend>
    {(['en', 'ar'] as const).map(locale => <label key={locale}>{admin[locale === 'en' ? 'english' : 'arabic']}
      {long ?
        <textarea dir={locale === 'ar' ? 'rtl' : 'ltr'} value={value[locale]} onChange={event => onChange({ ...value, [locale]: event.target.value })} /> :
        <input dir={locale === 'ar' ? 'rtl' : 'ltr'} value={value[locale]} onChange={event => onChange({ ...value, [locale]: event.target.value })} />}
    </label>)}
  </fieldset>
}

export function NumberField({ label, value, onChange, min = 0, step = 1 }: {
  label: string; value?: number; onChange: (value: number | undefined) => void; min?: number; step?: string | number;
}) {
  return <label>{label}<input type="number" min={min} step={step} value={value ?? ''} onChange={event => {
    onChange(event.target.value === '' ? undefined : event.target.valueAsNumber)
  }} /></label>
}

export function AttributeInput({ code, value, required, change }: {
  code: string; value?: AttributeValue; required: boolean; change: (value: AttributeValue | undefined) => void;
}) {
  const field = attributes[code]
  const title = field.label.en + (required ? ' *' : '')
  if (field.kind === 'multiple') return <fieldset><legend>{title}</legend>
    {Object.entries(field.choices).map(([key, label]) => <label key={key} className="inline">
      <input type="checkbox" checked={Array.isArray(value) && value.includes(key)} onChange={event => {
        const existing = Array.isArray(value) ? value : []
        const next = event.target.checked ? [...existing, key] : existing.filter(item => item !== key)
        change(next.length ? next : undefined)
      }} />{label.en}
    </label>)}
  </fieldset>
  if (field.kind === 'single') return <label>{title}<select value={String(value ?? '')} onChange={event => change(event.target.value || undefined)}>
    <option value="">{admin.choose}</option>
    {Object.entries(field.choices).map(([key, label]) => <option key={key} value={key}>{label.en}</option>)}
  </select></label>
  if (field.kind === 'boolean') return <label>{title}<select value={value === undefined ? '' : String(value)} onChange={event =>
    change(event.target.value ? event.target.value === 'true' : undefined)}>
    <option value="">{admin.choose}</option><option value="true">{admin.yes}</option><option value="false">{admin.no}</option>
  </select></label>
  if (field.kind === 'number') return <NumberField label={title + (field.unit ? ' (' + field.unit + ')' : '')}
    value={typeof value === 'number' ? value : undefined} onChange={change} step={code === 'spf' ? 1 : 'any'} />
  return <label>{title}<input value={String(value ?? '')} onChange={event => change(event.target.value || undefined)} /></label>
}

export function FactsEditor({ value, change }: { value: Fact[]; change: (value: Fact[]) => void }) {
  function update(index: number, fact: Fact) {
    change(value.map((old, i) => i === index ? fact : old))
  }
  return <fieldset className="stack"><legend>{admin.facts}</legend>
    {value.map((fact, index) => <div className="controls" key={index}>
      <label>{admin.factsCode}<select value={fact.code} onChange={event => {
        const code = event.target.value
        update(index, { ...fact, code, unit: factDefinitions[code].units[0] })
      }}>{Object.entries(factDefinitions).map(([code, definition]) => <option value={code} key={code}>{definition.label.en}</option>)}</select></label>
      <NumberField label={admin.amount} value={fact.amount} step="any" onChange={amount => update(index, { ...fact, amount: amount ?? 0 })} />
      <label>{admin.unit}<select value={fact.unit} onChange={event => update(index, { ...fact, unit: event.target.value as Unit })}>
        {factDefinitions[fact.code]?.units.map(unit => <option value={unit} key={unit}>{unit}</option>)}
      </select></label>
      <button type="button" className="secondary" onClick={() => change(value.filter((_, i) => i !== index))}>{admin.remove}</button>
    </div>)}
    <button type="button" className="secondary" onClick={() => change([...value, { code: 'protein', amount: 0, unit: 'g' }])}>{admin.addFact}</button>
  </fieldset>
}

export function ImagesEditor({ value, change }: { value: Image[]; change: (value: Image[]) => void }) {
  function update(index: number, image: Image) {
    change(value.map((old, i) => i === index ? image : old))
  }
  return <fieldset className="stack"><legend>{admin.images}</legend>
    {value.map((image, index) => <div className="panel stack" key={index}>
      <label>{admin.imageUrl}<input type="url" value={image.url} onChange={event => update(index, { ...image, url: event.target.value })} /></label>
      <Bilingual label={admin.alt} value={image.alt} onChange={alt => update(index, { ...image, alt })} />
      <button type="button" className="secondary" onClick={() => change(value.filter((_, i) => i !== index))}>{admin.remove}</button>
    </div>)}
    <button type="button" className="secondary" onClick={() => change([...value, { url: '', alt: emptyCopy }])}>{admin.addImage}</button>
  </fieldset>
}
