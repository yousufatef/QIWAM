'use client'

import { cloneElement, createContext, useContext, useId, useRef, useState, type InputHTMLAttributes, type ReactElement } from 'react'
import NextImage from 'next/image'
import { attributes, factDefinitions } from '@/config/catalog'
import { maxProductImageBytes, maxProductImages, acceptedProductImageTypes } from '@/lib/media/constants'
import type { AttributeDefinition, AttributeValue, Copy, Fact, Image, Unit } from '@/lib/catalog/types'
import { ConfirmDialog } from '@/components/shared/confirm-dialog'
import { FormControl, FormField } from '@/components/shared/form-field'
import { StoreImage } from '@/components/store/store-image'
import { Button } from '@/components/shared/button'
import { admin, uploadAdminImage } from './shared'
import { IconAction } from '@/components/store/icons'
import { useAdminLocale } from './navigation'
import { translateAdmin, translateAdminError } from './copy'
import { AdminDeleteDescription, CatalogActions, CatalogDetails, CatalogDialog, CatalogSection, CatalogTable, useCatalogText } from './catalog-actions'
import type { FieldIssue } from './validation'
import { englishText, arabicText } from '@/lib/catalog/editor-schemas'

export const emptyCopy: Copy = { en: '', ar: '' }
export const AdminFieldIssues = createContext<readonly FieldIssue[]>([])

export function AdminField({ label, fieldPath, required, error: localError, children }: {
  label: string; fieldPath?: string; required?: boolean
  error?: string
  children: ReactElement<InputHTMLAttributes<HTMLInputElement> & { 'data-field-path'?: string }>
}) {
  const locale = useAdminLocale()
  const issues = useContext(AdminFieldIssues)
  const issue = fieldPath ? issues.find(item => item.path === fieldPath) : undefined
  return <FormField label={label} required={required} optionalLabel={locale === 'ar' ? 'اختياري' : 'optional'}
    error={localError ?? (issue && translateAdmin(locale, issue.message))}>
    <FormControl>{cloneElement(children, { 'data-field-path': fieldPath })}</FormControl>
  </FormField>
}

export function Bilingual({ label, value = emptyCopy, onChange, long = false, required, fieldPath }: {
  label: string; value?: Copy; onChange: (value: Copy) => void; long?: boolean; required?: boolean; fieldPath?: string;
}) {
  const locale = useAdminLocale()
  const [blurErrors, setBlurErrors] = useState<Partial<Record<'en' | 'ar', string>>>(() => ({
    en: englishText().safeParse(value.en).error?.issues[0]?.message,
    ar: arabicText().safeParse(value.ar).error?.issues[0]?.message,
  }))
  return <div className="admin-field-grid">
    {(['en', 'ar'] as const).map(fieldLocale => <AdminField key={fieldLocale} required={required}
      label={`${translateAdmin(locale, label)} (${translateAdmin(locale, admin[fieldLocale === 'en' ? 'english' : 'arabic'])})`}
      fieldPath={fieldPath ? `${fieldPath}.${fieldLocale}` : undefined} error={blurErrors[fieldLocale]}>
      {long ?
        <textarea dir={fieldLocale === 'ar' ? 'rtl' : 'ltr'} lang={fieldLocale} value={value[fieldLocale]} onBlur={event => setBlurErrors(current => ({ ...current, [fieldLocale]: (fieldLocale === 'en' ? englishText() : arabicText()).safeParse(event.target.value).error?.issues[0]?.message }))} onChange={event => { onChange({ ...value, [fieldLocale]: event.target.value }); if ((fieldLocale === 'en' ? englishText() : arabicText()).safeParse(event.target.value).success) setBlurErrors(current => ({ ...current, [fieldLocale]: undefined })) }} /> :
        <input dir={fieldLocale === 'ar' ? 'rtl' : 'ltr'} lang={fieldLocale} value={value[fieldLocale]} onBlur={event => setBlurErrors(current => ({ ...current, [fieldLocale]: (fieldLocale === 'en' ? englishText() : arabicText()).safeParse(event.target.value).error?.issues[0]?.message }))} onChange={event => { onChange({ ...value, [fieldLocale]: event.target.value }); if ((fieldLocale === 'en' ? englishText() : arabicText()).safeParse(event.target.value).success) setBlurErrors(current => ({ ...current, [fieldLocale]: undefined })) }} />}
    </AdminField>)}
  </div>
}

export function NumberField({ label, value, onChange, min = 0, step = 1, fieldPath, required, disabled }: {
  label: string; value?: number; onChange: (value: number | undefined) => void; min?: number; step?: string | number; fieldPath?: string; required?: boolean; disabled?: boolean;
}) {
  const locale = useAdminLocale()
  return <AdminField label={translateAdmin(locale, label)} fieldPath={fieldPath} required={required}>
    <input type="number" min={min} step={step} disabled={disabled} value={value ?? ''} onChange={event => {
    onChange(event.target.value === '' ? undefined : event.target.valueAsNumber)
  }} /></AdminField>
}

async function prepareProductImage(file: File): Promise<File> {
  if (acceptedProductImageTypes.includes(file.type as typeof acceptedProductImageTypes[number]) && file.size <= maxProductImageBytes) return file
  const objectUrl = URL.createObjectURL(file)
  try {
    const source = new window.Image()
    await new Promise<void>((resolve, reject) => {
      source.onload = () => resolve()
      source.onerror = () => reject(new Error('MEDIA_INVALID_IMAGE'))
      source.src = objectUrl
    })
    const canvas = document.createElement('canvas')
    const context = canvas.getContext('2d')
    if (!context || !source.naturalWidth || !source.naturalHeight) throw new Error('MEDIA_INVALID_IMAGE')
    for (let attempt = 0; attempt < 4; attempt++) {
      const maxSide = 2200 * (0.82 ** attempt)
      const scale = Math.min(1, maxSide / Math.max(source.naturalWidth, source.naturalHeight))
      canvas.width = Math.max(1, Math.round(source.naturalWidth * scale))
      canvas.height = Math.max(1, Math.round(source.naturalHeight * scale))
      context.clearRect(0, 0, canvas.width, canvas.height)
      context.drawImage(source, 0, 0, canvas.width, canvas.height)
      const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/webp', 0.84 - attempt * 0.06))
      if (blob && acceptedProductImageTypes.includes(blob.type as typeof acceptedProductImageTypes[number]) && blob.size <= maxProductImageBytes) {
        const name = file.name.replace(/\.[^.]+$/, '') || 'product-image'
        const extension = blob.type === 'image/jpeg' ? '.jpg' : blob.type === 'image/png' ? '.png' : '.webp'
        return new File([blob], `${name}${extension}`, { type: blob.type, lastModified: Date.now() })
      }
    }
    throw new Error('MEDIA_FILE_TOO_LARGE')
  } catch (error) {
    if (error instanceof Error && error.message === 'MEDIA_FILE_TOO_LARGE') throw error
    throw new Error('MEDIA_INVALID_IMAGE')
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}

export function AttributeInput({ code, value, required, change, fieldPath, definition }: {
  code: string; definition?: AttributeDefinition; value?: AttributeValue; required: boolean; change: (value: AttributeValue | undefined) => void; fieldPath?: string;
}) {
  const locale = useAdminLocale()
  const issues = useContext(AdminFieldIssues)
  const issue = fieldPath ? issues.find(item => item.path === fieldPath) : undefined
  const errorId = useId()
  const field = definition ?? attributes[code]
  const title = (locale === 'ar' ? field.label.ar : field.label.en) + (required ? ' *' : '')
  if (field.kind === 'multiple') return <><fieldset tabIndex={-1} aria-invalid={Boolean(issue)} aria-describedby={issue ? errorId : undefined} data-field-path={fieldPath}><legend>{title}</legend>
    {Object.entries(field.choices ?? {}).map(([key, label]) => <label key={key} className="inline">
      <input data-field-path={fieldPath} type="checkbox" checked={Array.isArray(value) && value.includes(key)} onChange={event => {
        const existing = Array.isArray(value) ? value : []
        const next = event.target.checked ? [...existing, key] : existing.filter(item => item !== key)
        change(next.length ? next : undefined)
      }} />{locale === 'ar' ? label.ar : label.en}
    </label>)}
  </fieldset>{issue && <p id={errorId} className="q-form-message" role="alert">{translateAdmin(locale, issue.message)}</p>}</>
  if (field.kind === 'single') return <><label>{title}<select aria-invalid={Boolean(issue)} aria-describedby={issue ? errorId : undefined} data-field-path={fieldPath} value={String(value ?? '')} onChange={event => change(event.target.value || undefined)}>
    <option value="">{translateAdmin(locale, admin.choose)}</option>
    {Object.entries(field.choices ?? {}).map(([key, label]) => <option key={key} value={key}>{locale === 'ar' ? label.ar : label.en}</option>)}
  </select></label>{issue && <p id={errorId} className="q-form-message" role="alert">{translateAdmin(locale, issue.message)}</p>}</>
  if (field.kind === 'boolean') return <><label>{title}<select aria-invalid={Boolean(issue)} aria-describedby={issue ? errorId : undefined} data-field-path={fieldPath} value={value === undefined ? '' : String(value)} onChange={event =>
    change(event.target.value ? event.target.value === 'true' : undefined)}>
    <option value="">{translateAdmin(locale, admin.choose)}</option><option value="true">{translateAdmin(locale, admin.yes)}</option><option value="false">{translateAdmin(locale, admin.no)}</option>
  </select></label>{issue && <p id={errorId} className="q-form-message" role="alert">{translateAdmin(locale, issue.message)}</p>}</>
  if (field.kind === 'number') return <NumberField fieldPath={fieldPath} label={title + (field.unit ? ' (' + field.unit + ')' : '')}
    value={typeof value === 'number' ? value : undefined} onChange={change} step={code === 'spf' ? 1 : 'any'} />
  return <><label>{title}<input aria-invalid={Boolean(issue)} aria-describedby={issue ? errorId : undefined} data-field-path={fieldPath} value={String(value ?? '')} onChange={event => change(event.target.value || undefined)} /></label>{issue && <p id={errorId} className="q-form-message" role="alert">{translateAdmin(locale, issue.message)}</p>}</>
}

export function FactsEditor({ value, change, fieldPrefix, compact = false, requiredCodes = [] }: {
  value: Fact[]; change: (value: Fact[]) => void; fieldPrefix?: string; compact?: boolean; requiredCodes?: string[]
}) {
  const locale = useAdminLocale()
  const t = useCatalogText()
  const issues = useContext(AdminFieldIssues)
  const issue = fieldPrefix ? issues.find(item => item.path === fieldPrefix) : undefined
  const errorId = useId()
  function update(index: number, fact: Fact) {
    change(value.map((old, i) => i === index ? fact : old))
  }
  return <><fieldset className={compact ? 'creation-facts' : 'stack'} data-field-path={fieldPrefix} tabIndex={fieldPrefix ? -1 : undefined}
    aria-invalid={Boolean(issue)} aria-describedby={issue ? errorId : undefined}><legend>{translateAdmin(locale, admin.facts)}{requiredCodes.length > 0 && ' *'}</legend>
    {compact && requiredCodes.length > 0 && <p>{t('Required', 'مطلوب')} · {requiredCodes.map(code => factDefinitions[code]?.label[locale] ?? code).join(', ')}</p>}
    {value.map((fact, index) => <div className={compact ? 'creation-fact-row' : 'controls'} key={index}>
      <AdminField required label={translateAdmin(locale, admin.factsCode)} fieldPath={fieldPrefix ? `${fieldPrefix}.${index}.code` : undefined}><select value={fact.code} onChange={event => {
        const code = event.target.value
        update(index, { ...fact, code, unit: factDefinitions[code].units[0] })
      }}>{Object.entries(factDefinitions).map(([code, definition]) => <option value={code} key={code}>{locale === 'ar' ? definition.label.ar : definition.label.en}</option>)}</select></AdminField>
      <NumberField required fieldPath={fieldPrefix ? `${fieldPrefix}.${index}.amount` : undefined} label={admin.amount} value={Number.isNaN(fact.amount) ? undefined : fact.amount} step="any" onChange={amount => update(index, { ...fact, amount: amount ?? (compact ? NaN : 0) })} />
      <AdminField required label={translateAdmin(locale, admin.unit)} fieldPath={fieldPrefix ? `${fieldPrefix}.${index}.unit` : undefined}><select dir="ltr" value={fact.unit} onChange={event => update(index, { ...fact, unit: event.target.value as Unit })}>
        {factDefinitions[fact.code]?.units.map(unit => <option value={unit} key={unit}>{unit}</option>)}
      </select></AdminField>
      <ConfirmDialog dir={locale === 'ar' ? 'rtl' : 'ltr'} className="admin-confirm-dialog--delete"
        title={t('Delete Label Fact', 'حذف بيان الملصق')}
        description={<AdminDeleteDescription entity={t('Label Fact', 'بيان الملصق')} name={factDefinitions[fact.code]?.label[locale] ?? fact.code}
          detail={t('This label fact will be removed when you save.', 'سيُحذف بيان الملصق عند حفظ التغييرات.')} />}
        confirmLabel={t('Delete', 'حذف')} cancelLabel={translateAdmin(locale, 'Cancel')}
        onConfirm={() => change(value.filter((_, i) => i !== index))}>
        {open => <IconAction icon="remove" label={`${translateAdmin(locale, 'Remove fact')} ${index + 1}`}
          text={compact ? undefined : translateAdmin(locale, admin.remove)} tooltip={false} variant="destructive" onClick={open} />}
      </ConfirmDialog>
    </div>)}
    <IconAction icon="add" label={translateAdmin(locale, admin.addFact)} text={translateAdmin(locale, admin.addFact)} tooltip={false}
      onClick={() => {
        const code = requiredCodes.find(code => factDefinitions[code] && !value.some(fact => fact.code === code)) ?? 'protein'
        change([...value, { code, amount: compact ? NaN : 0, unit: factDefinitions[code].units[0] }])
        if (compact) requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-field-path="${fieldPrefix}.${value.length}.code"]`)?.focus())
      }} />
  </fieldset>{issue && <p id={errorId} className="q-form-message" role="alert">{translateAdmin(locale, issue.message)}</p>}</>
}


export function ImagesEditor({ value, change, fieldPrefix, single = false, canUpload = false, disabled = false, onUploadChange }: {
  value: Image[]; change: (value: Image[]) => void; fieldPrefix?: string; single?: boolean; canUpload?: boolean;
  disabled?: boolean; onUploadChange?: (uploading: boolean) => void
}) {
  const locale = useAdminLocale()
  const formId = useId()
  const t = useCatalogText()
  const title = single && canUpload ? t('Main product image *', 'صورة المنتج الرئيسية *') : translateAdmin(locale, admin.images)
  const issues = useContext(AdminFieldIssues)
  const limit = single ? 1 : maxProductImages
  const writable = canUpload && !disabled
  const lock = useRef(false)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [editing, setEditing] = useState<{ index?: number; image: Image; position: number }>()
  const [files, setFiles] = useState<File[]>([])
  const [progress, setProgress] = useState(0)
  const [dragging, setDragging] = useState(false)
  const [previewUrl, setPreviewUrl] = useState('')
  const originalPosition = (editing?.index ?? value.length) + 1
  const originalAlt = editing?.index === undefined ? emptyCopy : value[editing.index]?.alt ?? emptyCopy
  const dirty = editing && (files.length > 0 || editing.position !== originalPosition ||
    editing.image.alt.en !== originalAlt.en || editing.image.alt.ar !== originalAlt.ar)
  function selectFiles(selected: File[]) {
    if (previewUrl) URL.revokeObjectURL(previewUrl)
    setFiles(selected)
    setPreviewUrl(selected[0] ? URL.createObjectURL(selected[0]) : '')
  }
  const staged = t('Save this record to apply the image changes.', 'احفظ هذا السجل لتطبيق تغييرات الصور.')
  const fieldErrors = fieldPrefix ? issues.filter(issue => issue.path === fieldPrefix || issue.path.startsWith(fieldPrefix + '.')) : []
  function open(index?: number) {
    setError('')
    selectFiles([])
    setProgress(0)
    setEditing({ index, image: index === undefined ? { url: '', alt: emptyCopy } : value[index], position: (index ?? value.length) + 1 })
  }
  async function save() {
    if (!editing || !writable || lock.current) return
    const { index, image, position } = editing
    if (index === undefined && files.length === 0) {
      setError(t('Choose an image file to upload.', 'اختر ملف صورة لرفعه.'))
      return
    }
    if (files.length > (index === undefined ? limit - value.length : 1)) {
      setError(t('The selection exceeds the available image slots.', 'عدد الصور المحددة يتجاوز الحد المتاح.'))
      return
    }
    lock.current = true
    setBusy(true)
    setError('')
    if (files.length) onUploadChange?.(true)
    try {
      const next: Image[] = []
      if (files.length) {
        for (const file of files) {
          const prepared = await prepareProductImage(file)
          if (prepared.size > maxProductImageBytes) throw new Error('MEDIA_FILE_TOO_LARGE')
          next.push({ ...await uploadAdminImage(prepared, ratio => setProgress(Math.round(ratio * 100))), alt: image.alt })
        }
      } else {
        next.push(image)
      }
      const images = value.filter((_, current) => current !== index)
      images.splice(Math.max(0, Math.min(position - 1, images.length)), 0, ...next)
      change(images)
      setNotice(staged)
      setEditing(undefined)
      selectFiles([])
    } catch (reason) {
      setError(translateAdminError(locale, reason instanceof Error ? reason.message : 'MEDIA_UPLOAD_FAILED'))
    } finally {
      lock.current = false
      setBusy(false)
      if (files.length) onUploadChange?.(false)
    }
  }
  function imageName(image: Image, index: number) {
    return image.alt[locale] || t('Image', 'الصورة') + ' ' + (index + 1)
  }
  return <div className="admin-media-editor" data-field-path={fieldPrefix} tabIndex={-1}
    aria-invalid={fieldErrors.length > 0} aria-describedby={fieldErrors.length ? formId + '-errors' : undefined}>
    <CatalogSection title={title} createLabel={t('Upload image', 'رفع صورة')} create={writable && value.length < limit ? () => open() : undefined}>
      {notice && <p role="status">{notice}</p>}
      {value.length === 0 ? <p role="status">{t('No images yet. The first image is used as the main image.', 'لا توجد صور بعد. ستُستخدم الصورة الأولى كصورة رئيسية للمنتج.')}</p> : <CatalogTable title={title} rows={value.map((image, index) => ({ image, index }))}
        identify={({ image, index }) => (image.publicId ?? image.url) + ':' + index}
        name={({ image, index }) => <span className="admin-record-name"><StoreImage src={image.url} alt="" width={44} height={44} unoptimized />
          {imageName(image, index)}</span>}
        headers={[t('Display order', 'ترتيب العرض')]} cells={({ index }) => [index + 1]}
        actions={({ image, index }) => <CatalogActions kind="image" name={imageName(image, index)}
          edit={writable ? () => open(index) : undefined}
          remove={writable ? () => change(value.filter((_, current) => current !== index)) : undefined} onDeleted={() => setNotice(staged)}
          details={<><StoreImage className="admin-catalog-image" src={image.url} alt={image.alt[locale]} width={300} height={250} unoptimized />
            <CatalogDetails fields={[[t('English alt text', 'النص البديل بالإنجليزية'), image.alt.en],
              [t('Arabic alt text', 'النص البديل بالعربية'), image.alt.ar], [t('Display order', 'ترتيب العرض'), index + 1]]} /></>} />} />
      }
      {!!fieldErrors.length && <ul id={formId + '-errors'} role="alert" className="error">{fieldErrors.map((issue, index) => <li key={index}>{translateAdmin(locale, issue.message)}</li>)}</ul>}
    </CatalogSection>
    {editing && <CatalogDialog className="admin-media-dialog" title={editing.index === undefined ? t('Create image', 'إضافة صورة') : t('Edit image', 'تعديل الصورة')}
      onClose={() => { if (!lock.current) { setEditing(undefined); selectFiles([]) } }} busy={busy} dirty={dirty}
      footer={dismiss => <>
        <Button variant="secondary" disabled={busy} onClick={dismiss}>{t('Cancel', 'إلغاء')}</Button>
        <Button type="submit" form={formId} loading={busy}>{busy ? t('Uploading…', 'جارٍ الرفع…') : t('Save image', 'حفظ الصورة')}</Button>
      </>}>
      <form id={formId} className="stack" onSubmit={event => { event.preventDefault(); event.stopPropagation(); void save() }}>
        <fieldset className="stack" disabled={busy}>
          {previewUrl ? <NextImage className="admin-catalog-image" src={previewUrl} alt={t('Selected image preview', 'معاينة الصورة المحددة')} width={300} height={250} unoptimized /> : editing.index !== undefined &&
            <StoreImage className="admin-catalog-image" src={editing.image.url} alt={editing.image.alt[locale]} width={300} height={250} unoptimized />}
          <label className={'admin-image-dropzone' + (dragging ? ' is-dragging' : '')} onDragOver={event => { event.preventDefault(); setDragging(true) }}
            onDragLeave={() => setDragging(false)} onDrop={event => { event.preventDefault(); setDragging(false); selectFiles(Array.from(event.dataTransfer.files).slice(0, single ? 1 : limit - value.length || 1)) }}>
            <span>{t('Upload image', 'رفع صورة')} · {t('Choose image files', 'اختر ملفات الصور')}</span>
            <input type="file" accept="image/*" multiple={editing.index === undefined && !single}
              onChange={event => selectFiles(Array.from(event.currentTarget.files ?? []))} />
          </label>
          {!!files.length && <p>{files.map(file => file.name).join(', ')}</p>}
          {busy && <progress max={100} value={progress}>{progress}%</progress>}
          <Bilingual label={t('Alt text', 'النص البديل')} value={editing.image.alt} onChange={alt => setEditing({ ...editing, image: { ...editing.image, alt } })} />
          {!single && <NumberField min={1} label={t('Display order', 'ترتيب العرض')} value={editing.position} onChange={position => setEditing({ ...editing, position: position ?? 1 })} />}
        </fieldset>
        {error && <p role="alert" className="error">{error}</p>}
      </form>
    </CatalogDialog>}
  </div>
}
