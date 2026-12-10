'use client'

import { cloneElement, createContext, useContext, useRef, useState, type InputHTMLAttributes, type ReactElement } from 'react'
import NextImage from 'next/image'
import { attributes, factDefinitions } from '@/config/catalog'
import { maxProductImageBytes, maxProductImages, acceptedProductImageTypes } from '@/lib/media/constants'
import type { AttributeValue, Copy, Fact, Image, Unit } from '@/lib/catalog/types'
import { Button } from '@/components/shared/button'
import { ConfirmDialog } from '@/components/shared/confirm-dialog'
import { FormControl, FormField } from '@/components/shared/form-field'
import { admin, uploadAdminImage } from './shared'
import { IconAction, StoreIcon } from '@/components/store/icons'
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

export function ImagesEditor({
  value, change, fieldPrefix, single = false, canUpload = false, disabled = false, onUploadChange,
}: {
  value: Image[]; change: (value: Image[]) => void; fieldPrefix?: string; single?: boolean; canUpload?: boolean;
  disabled?: boolean; onUploadChange?: (uploading: boolean) => void;
}) {
  const locale = useAdminLocale()
  const labels = useAdminLabels()
  const ar = locale === 'ar'
  const uploadLabel = translateAdmin(locale, single ? 'Drag and drop cover image here, or click to upload' : 'Drag and drop images here, or click to upload')
  const replaceLabel = ar ? 'استبدال الصورة' : 'Replace image'
  const limit = single ? 1 : maxProductImages
  const picker = useRef<HTMLInputElement>(null)
  const replacement = useRef<number | undefined>(undefined)
  const uploadLock = useRef(false)
  const [progress, setProgress] = useState<{ index: number; total: number; ratio: number }>()
  const [dragging, setDragging] = useState(false)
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
      uploadLock.current = false
      onUploadChange?.(false)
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
  return <fieldset className="stack admin-media-editor" disabled={disabled || !!progress}>
    <legend>{translateAdmin(locale, admin.images)}</legend>
    {canUpload && <div className="stack">
      {!value.length && <label className="admin-image-dropzone" data-dragging={dragging}
        onDragOver={event => {
          event.preventDefault()
          if (!disabled && !progress) setDragging(true)
        }}
        onDragLeave={event => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false)
        }}
        onDrop={event => {
          event.preventDefault()
          setDragging(false)
          void upload(Array.from(event.dataTransfer.files))
        }}>
        <input className="visually-hidden" type="file" accept={acceptedProductImageTypes.join(',')} multiple={!single}
          onChange={event => {
            const files = Array.from(event.currentTarget.files ?? [])
            event.currentTarget.value = ''
            void upload(files)
          }} />
        <span className="admin-upload-icon"><StoreIcon name="upload" /></span>
        <span><strong>{uploadLabel}</strong>
          <small>{labels.imageFormats}{!single && ' · ' + translateAdmin(locale, 'Up to 12 images')}</small>
        </span>
      </label>}
      <input ref={picker} hidden type="file" accept={acceptedProductImageTypes.join(',')} aria-label={replaceLabel}
        onChange={event => {
          const files = Array.from(event.currentTarget.files ?? [])
          event.currentTarget.value = ''
          void upload(files, replacement.current)
        }} />
      {progress && <div className="stack">
        <span role="status">{labels.uploadingImage} {progress.index} / {progress.total}</span>
        <progress aria-label={labels.uploadingImage} max={1} value={progress.ratio < 1 ? progress.ratio : undefined} />
      </div>}
      {uploaded && <p role="status">{labels.imageUploaded}</p>}
      {!!errors.length && <ul role="alert" className="error">{errors.map((error, index) => <li key={index}>{error}</li>)}</ul>}
    </div>}
    {value.map((image, index) => <div className="panel stack admin-media-item" key={image.publicId ?? index}>
      {(image.url.startsWith('https://') || image.url.startsWith('/demo/')) && <div className="admin-image-frame">
        <NextImage className="admin-media-preview" src={image.url} alt={image.alt[locale]} fill sizes="(max-width: 40rem) 100vw, 64rem"
          unoptimized referrerPolicy="no-referrer" />
      </div>}
      <AdminField label={translateAdmin(locale, admin.imageUrl)} required
        fieldPath={fieldPrefix ? fieldPrefix + '.' + (single ? '' : index + '.') + 'url' : undefined}>
        <input type={image.url.startsWith('/demo/') ? 'text' : 'url'} inputMode="url" dir="ltr" value={image.url} readOnly={!!image.publicId}
          onChange={event => update(index, { ...image, url: event.target.value })} />
      </AdminField>
      <Bilingual fieldPath={fieldPrefix ? fieldPrefix + '.' + (single ? '' : index + '.') + 'alt' : undefined}
        label={admin.alt} value={image.alt} onChange={alt => update(index, { ...image, alt })} />
      {!single && value.length > 1 && <div className="row">
        <Button type="button" variant="secondary" disabled={index === 0} onClick={() => move(index, -1)}>{labels.moveImageEarlier}</Button>
        <Button type="button" variant="secondary" disabled={index === value.length - 1} onClick={() => move(index, 1)}>{labels.moveImageLater}</Button>
      </div>}
      <div className="row">
        {canUpload && <IconAction icon="swap" label={replaceLabel} text={replaceLabel} tooltip={false} onClick={() => {
          replacement.current = index
          picker.current?.click()
        }} />}
        <ConfirmDialog dir={ar ? 'rtl' : 'ltr'} title={translateAdmin(locale, 'Remove this image and its descriptions?')}
          confirmLabel={translateAdmin(locale, admin.remove)} cancelLabel={translateAdmin(locale, 'Cancel')}
          onConfirm={() => change(value.filter((_, i) => i !== index))}>
          {open => <IconAction icon="remove" label={translateAdmin(locale, 'Remove image') + ' ' + (index + 1)}
            text={translateAdmin(locale, admin.remove)} tooltip={false} variant="destructive" onClick={open} />}
        </ConfirmDialog>
      </div>
    </div>)}
    {value.length < limit && <div className="row">
      {canUpload && value.length > 0 && <label className="admin-media-add q-button q-button--secondary">
        <input className="visually-hidden" type="file" accept={acceptedProductImageTypes.join(',')} multiple
          disabled={disabled || !!progress} onChange={event => {
            const files = Array.from(event.currentTarget.files ?? [])
            event.currentTarget.value = ''
            void upload(files)
          }} />
        <StoreIcon name="upload" /><span>{labels.uploadImage}</span>
      </label>}
      <IconAction icon="add" label={translateAdmin(locale, admin.addImage)} text={translateAdmin(locale, admin.addImage)} tooltip={false}
        onClick={() => change([...value, { url: '', alt: emptyCopy }])} />
    </div>}
  </fieldset>
}
