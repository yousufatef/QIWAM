'use client'

import { useState } from 'react'
import NextImage from 'next/image'
import { Spinner } from '@/components/shared/spinner'
import { attributes, factDefinitions } from '@/config/catalog'
import { maxProductImageBytes, acceptedProductImageTypes } from '@/lib/media/constants'
import type { AttributeValue, Copy, Fact, Image, Unit } from '@/lib/catalog/types'
import { Button } from '@/components/shared/button'
import { ConfirmDialog } from '@/components/shared/confirm-dialog'
import { admin, request } from './shared'
import { IconAction } from '@/components/store/icons'
import { useAdminLabels, useAdminLocale } from './navigation'
import { translateAdmin, translateAdminError } from './copy'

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
      <ConfirmDialog dir={locale === 'ar' ? 'rtl' : 'ltr'} title={translateAdmin(locale, 'Remove this label fact?')}
        confirmLabel={translateAdmin(locale, admin.remove)} cancelLabel={translateAdmin(locale, 'Cancel')}
        onConfirm={() => change(value.filter((_, i) => i !== index))}>
        {open => <IconAction icon="remove" label={`${translateAdmin(locale, 'Remove fact')} ${index + 1}`}
          text={translateAdmin(locale, admin.remove)} tooltip={false} variant="destructive" onClick={open} />}
      </ConfirmDialog>
    </div>)}
    <IconAction icon="add" label={translateAdmin(locale, admin.addFact)} text={translateAdmin(locale, admin.addFact)} tooltip={false}
      onClick={() => change([...value, { code: 'protein', amount: 0, unit: 'g' }])} />
  </fieldset>
}

export function ImagesEditor({ value, change, fieldPrefix, single = false, canUpload = false }: {
  value: Image[]; change: (value: Image[]) => void; fieldPrefix?: string; single?: boolean; canUpload?: boolean;
}) {
  const locale = useAdminLocale()
  const labels = useAdminLabels()
  const [uploading, setUploading] = useState(false)
  const [uploadMessage, setUploadMessage] = useState('')
  async function upload(file: File, input: HTMLInputElement) {
    input.value = ''
    if (file.size > maxProductImageBytes) {
      setUploadMessage(translateAdmin(locale, admin.imageTooLarge))
      return
    }
    if (!acceptedProductImageTypes.includes(file.type as typeof acceptedProductImageTypes[number])) {
      setUploadMessage(translateAdmin(locale, admin.imageFormats))
      return
    }
    const body = new FormData()
    body.append('file', file)
    setUploading(true)
    setUploadMessage('')
    try {
      const result = await request<{ image: Image }>('/media/upload', 'POST', body)
      change(single ? [result.image] : [...value, result.image])
      setUploadMessage(labels.imageUploaded)
    } catch (error) {
      setUploadMessage(translateAdminError(locale, error instanceof Error ? error.message : admin.failed))
    } finally {
      setUploading(false)
    }
  }
  function update(index: number, image: Image) {
    change(value.map((old, i) => i === index ? image : old))
  }
  function move(index: number, offset: -1 | 1) {
    const target = index + offset
    if (target < 0 || target >= value.length) return
    const next = [...value]
    ;[next[index], next[target]] = [next[target], next[index]]
    change(next)
  }
  return <fieldset className="stack"><legend>{translateAdmin(locale, admin.images)}</legend>
    {canUpload && <div className="stack">
      <label>{labels.uploadImage}<input type="file" accept={acceptedProductImageTypes.join(',')} disabled={uploading}
        onChange={event => { const file = event.currentTarget.files?.[0]; if (file) void upload(file, event.currentTarget) }} /></label>
      <small>{labels.imageFormats}</small>
      {uploading ? <Spinner label={labels.uploadingImage} /> : <p role="status">{uploadMessage}</p>}
    </div>}
    {value.map((image, index) => <div className="panel stack" key={index}>
      <NextImage className="admin-media-preview" src={image.url} alt={image.alt[locale]} width={320} height={240} unoptimized />
      <label>{translateAdmin(locale, admin.imageUrl)}<input data-field-path={fieldPrefix ? `${fieldPrefix}.${single ? '' : `${index}.`}url` : undefined} type="url" value={image.url} onChange={event => update(index, { ...image, url: event.target.value })} /></label>
      <Bilingual fieldPath={fieldPrefix ? `${fieldPrefix}.${single ? '' : `${index}.`}alt` : undefined} label={admin.alt} value={image.alt} onChange={alt => update(index, { ...image, alt })} />
      <div className="row">
        <Button type="button" variant="secondary" disabled={index === 0} onClick={() => move(index, -1)}>{labels.moveImageEarlier}</Button>
        <Button type="button" variant="secondary" disabled={index === value.length - 1} onClick={() => move(index, 1)}>{labels.moveImageLater}</Button>
      </div>
      <ConfirmDialog dir={locale === 'ar' ? 'rtl' : 'ltr'} title={translateAdmin(locale, 'Remove this image and its descriptions?')}
        confirmLabel={translateAdmin(locale, admin.remove)} cancelLabel={translateAdmin(locale, 'Cancel')}
        onConfirm={() => change(value.filter((_, i) => i !== index))}>
        {open => <IconAction icon="remove" label={`${translateAdmin(locale, 'Remove image')} ${index + 1}`}
          text={translateAdmin(locale, admin.remove)} tooltip={false} variant="destructive" onClick={open} />}
      </ConfirmDialog>
    </div>)}
    <IconAction icon="add" label={translateAdmin(locale, admin.addImage)} text={translateAdmin(locale, admin.addImage)} tooltip={false}
      onClick={() => change([...value, { url: '', alt: emptyCopy }])} />
  </fieldset>
}
