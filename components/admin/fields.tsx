'use client'

import { cloneElement, createContext, useContext, useRef, useState, type InputHTMLAttributes, type ReactElement } from 'react'
import { attributes, factDefinitions } from '@/config/catalog'
import { maxProductImageBytes, maxProductImages, acceptedProductImageTypes } from '@/lib/media/constants'
import type { AttributeDefinition, AttributeValue, Copy, Fact, Image, Unit } from '@/lib/catalog/types'
import { ConfirmDialog } from '@/components/shared/confirm-dialog'
import { FormControl, FormField } from '@/components/shared/form-field'
import MediaUpload, { type MediaUploadItem } from '@/components/shared/MediaUpload'
import { admin, uploadAdminImage } from './shared'
import { IconAction } from '@/components/store/icons'
import { useAdminLabels, useAdminLocale } from './navigation'
import { translateAdmin, translateAdminError } from './copy'
import type { FieldIssue } from './validation'

export const emptyCopy: Copy = { en: '', ar: '' }
export const AdminFieldIssues = createContext<readonly FieldIssue[]>([])

export function AdminField({ label, fieldPath, required, children }: {
  label: string; fieldPath?: string; required?: boolean
  children: ReactElement<InputHTMLAttributes<HTMLInputElement> & { 'data-field-path'?: string }>
}) {
  const locale = useAdminLocale()
  const issues = useContext(AdminFieldIssues)
  const issue = fieldPath ? issues.find(item => item.path === fieldPath) : undefined
  return <FormField label={label} required={required} optionalLabel={locale === 'ar' ? 'اختياري' : 'optional'}
    error={issue && translateAdmin(locale, issue.message)}>
    <FormControl>{cloneElement(children, { 'data-field-path': fieldPath })}</FormControl>
  </FormField>
}

export function Bilingual({ label, value = emptyCopy, onChange, long = false, required, fieldPath }: {
  label: string; value?: Copy; onChange: (value: Copy) => void; long?: boolean; required?: boolean; fieldPath?: string;
}) {
  const locale = useAdminLocale()
  return <div className="admin-field-grid">
    {(['en', 'ar'] as const).map(fieldLocale => <AdminField key={fieldLocale} required={required}
      label={`${translateAdmin(locale, label)} (${translateAdmin(locale, admin[fieldLocale === 'en' ? 'english' : 'arabic'])})`}
      fieldPath={fieldPath ? `${fieldPath}.${fieldLocale}` : undefined}>
      {long ?
        <textarea dir={fieldLocale === 'ar' ? 'rtl' : 'ltr'} lang={fieldLocale} value={value[fieldLocale]} onChange={event => onChange({ ...value, [fieldLocale]: event.target.value })} /> :
        <input dir={fieldLocale === 'ar' ? 'rtl' : 'ltr'} lang={fieldLocale} value={value[fieldLocale]} onChange={event => onChange({ ...value, [fieldLocale]: event.target.value })} />}
    </AdminField>)}
  </div>
}

export function NumberField({ label, value, onChange, min = 0, step = 1, fieldPath, required }: {
  label: string; value?: number; onChange: (value: number | undefined) => void; min?: number; step?: string | number; fieldPath?: string; required?: boolean;
}) {
  const locale = useAdminLocale()
  return <AdminField label={translateAdmin(locale, label)} fieldPath={fieldPath} required={required}>
    <input type="number" min={min} step={step} value={value ?? ''} onChange={event => {
    onChange(event.target.value === '' ? undefined : event.target.valueAsNumber)
  }} /></AdminField>
}

export function AttributeInput({ code, value, required, change, fieldPath, definition }: {
  code: string; definition?: AttributeDefinition; value?: AttributeValue; required: boolean; change: (value: AttributeValue | undefined) => void; fieldPath?: string;
}) {
  const locale = useAdminLocale()
  const field = definition ?? attributes[code]
  const title = (locale === 'ar' ? field.label.ar : field.label.en) + (required ? ' *' : '')
  if (field.kind === 'multiple') return <fieldset><legend>{title}</legend>
    {Object.entries(field.choices ?? {}).map(([key, label]) => <label key={key} className="inline">
      <input data-field-path={fieldPath} type="checkbox" checked={Array.isArray(value) && value.includes(key)} onChange={event => {
        const existing = Array.isArray(value) ? value : []
        const next = event.target.checked ? [...existing, key] : existing.filter(item => item !== key)
        change(next.length ? next : undefined)
      }} />{locale === 'ar' ? label.ar : label.en}
    </label>)}
  </fieldset>
  if (field.kind === 'single') return <label>{title}<select data-field-path={fieldPath} value={String(value ?? '')} onChange={event => change(event.target.value || undefined)}>
    <option value="">{translateAdmin(locale, admin.choose)}</option>
    {Object.entries(field.choices ?? {}).map(([key, label]) => <option key={key} value={key}>{locale === 'ar' ? label.ar : label.en}</option>)}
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

export function ImagesEditor({
  value, change, fieldPrefix, single = false, canUpload = false, disabled = false, onUploadChange,
}: {
  value: Image[]; change: (value: Image[]) => void; fieldPrefix?: string; single?: boolean; canUpload?: boolean;
  disabled?: boolean; onUploadChange?: (uploading: boolean) => void;
}) {
  const locale = useAdminLocale()
  const labels = useAdminLabels()
  const ar = locale === 'ar'
  const issues = useContext(AdminFieldIssues)
  const limit = single ? 1 : maxProductImages
  const uploadLock = useRef(false)
  const [progress, setProgress] = useState<{ index: number; total: number; ratio: number }>()
  const [replacementIndex, setReplacementIndex] = useState<number | undefined>()
  const [uploaded, setUploaded] = useState(false)
  const [errors, setErrors] = useState<string[]>([])

  async function upload(files: File[], replace?: number) {
    if (disabled || uploadLock.current || !files.length) return
    setUploaded(false)
    setErrors([])
    if (files.length > (replace === undefined ? limit - value.length : 1)) {
      setErrors([ar ? 'عدد الصور المحددة يتجاوز الحد المتاح.' : 'The selection exceeds the remaining image slots.'])
      return
    }
    setReplacementIndex(replace)
    uploadLock.current = true
    onUploadChange?.(true)
    const next = [...value]
    const failures: string[] = []
    let count = 0
    try {
      for (const [index, file] of files.entries()) {
        const position = { index: index + 1, total: files.length }
        setProgress({ ...position, ratio: 0 })
        try {
          if (file.size > maxProductImageBytes) throw new Error('MEDIA_FILE_TOO_LARGE')
          if (!acceptedProductImageTypes.includes(file.type as typeof acceptedProductImageTypes[number])) throw new Error('MEDIA_INVALID_IMAGE')
          const image = await uploadAdminImage(file, ratio => setProgress({ ...position, ratio }))
          if (replace === undefined) next.push(image)
          else next[replace] = { ...image, alt: next[replace].alt }
          count++
        } catch (error) {
          const message = error instanceof Error ? error.message : 'MEDIA_UPLOAD_FAILED'
          failures.push(file.name + ' · ' + translateAdminError(locale, message))
        }
      }
      if (count) change(next)
      setUploaded(count > 0)
      setErrors(failures)
    } finally {
      setProgress(undefined)
      setReplacementIndex(undefined)
      uploadLock.current = false
      onUploadChange?.(false)
    }
  }

  const mediaItems: MediaUploadItem[] = value.map((image, index) => {
    const fieldPath = fieldPrefix
      ? `${fieldPrefix}.${single ? '' : `${index}.`}`.replace(/\.$/, '')
      : undefined
    return {
      key: image.publicId ?? `${image.url}-${index}`,
      name: image.url.split('/').pop() || translateAdmin(locale, 'Image'),
      kind: 'image',
      src: image.url,
      fit: 'contain',
      fieldPath,
    }
  })
  const fieldErrors = fieldPrefix
    ? issues.filter(issue => issue.path === fieldPrefix || issue.path.startsWith(fieldPrefix + '.'))
    : []
  const loadingIndex = progress && replacementIndex !== undefined ? replacementIndex : undefined

  return <fieldset className="stack admin-media-editor" disabled={disabled || !!progress}>
    <legend>{translateAdmin(locale, admin.images)}</legend>
    <MediaUpload
      accept={acceptedProductImageTypes.join(',')}
      addLabel={translateAdmin(locale, single ? 'Add cover image' : 'Add image')}
      allowRemove
      allowReplace={canUpload}
      addDisabled={!canUpload}
      addFieldPath={fieldPrefix}
      changeLabel={translateAdmin(locale, 'Change')}
      disabled={disabled || !!progress}
      aspectRatio={single ? '16 / 9' : '1'}
      invalid={fieldErrors.length > 0}
      items={mediaItems}
      loadingAdd={!!progress && replacementIndex === undefined}
      loadingIndex={loadingIndex}
      maxCount={limit}
      multiple={!single}
      onRemove={index => change(value.filter((_, itemIndex) => itemIndex !== index))}
      onSelect={(files, replace) => upload(files, replace)}
      removeLabel={translateAdmin(locale, 'Remove image')}
    />
    {!!progress && <span className="sr-only" role="status">
      {labels.uploadingImage} {progress.index} / {progress.total}
    </span>}
    {uploaded && <p role="status">{labels.imageUploaded}</p>}
    {!!errors.length && <ul role="alert" className="error">{errors.map((error, index) => <li key={index}>{error}</li>)}</ul>}
    {!!fieldErrors.length && <ul role="alert" className="error">{fieldErrors.map((issue, index) =>
      <li key={`${issue.path}-${index}`}>{translateAdmin(locale, issue.message)}</li>)}</ul>}
  </fieldset>
}
