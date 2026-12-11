'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, type FormEvent } from 'react'
import { Button } from '@/components/shared/button'
import { ConfirmDialog } from '@/components/shared/confirm-dialog'
import { localized } from '@/lib/catalog/rules'
import type { AttributeAssignment, AttributeDefinition, AttributeKind, CatalogContext, Copy, Image, Role, TaxonomyRecord } from '@/lib/catalog/types'
import { Bilingual, emptyCopy, ImagesEditor, NumberField } from './fields'
import { translateAdminError } from './copy'
import { useAdminLocale } from './navigation'
import { request } from './shared'

export type ManagementArea = 'departments' | 'categories' | 'brands' | 'attributes'
type Row = { code: string; label: Copy; slug?: string; active?: boolean; intro?: Copy; image?: Image; department?: string; defaultType?: string; sortOrder?: number; country?: string; definition?: AttributeDefinition }

export function CatalogManagement({ area, rows, tree, context, role, code, creating, title }: {
  area: ManagementArea; rows: Row[]; tree: TaxonomyRecord[]; context: CatalogContext; role: Role;
  code?: string; creating: boolean; title: string
}) {
  const locale = useAdminLocale()
  const t = (english: string, arabic: string) => locale === 'ar' ? arabic : english
  const router = useRouter()
  const route = '/' + area
  const [row, setRow] = useState<Row>(() => rows.find(item => item.code === code) ?? {
    code: '', slug: '', label: emptyCopy, active: true, sortOrder: 0,
    department: tree.find(item => item.kind === 'department' && item.active)?.code,
    definition: { label: emptyCopy, kind: 'text' },
  })
  const [busy, setBusy] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [query, setQuery] = useState('')
  const canEdit = role === 'owner'
  const attribute = area === 'attributes'
  const brand = area === 'brands'
  const brandCode = code ?? row.slug ?? ''
  const category = area === 'categories' && code ? context.categories[code] : undefined
  const defaultType = row.defaultType && Object.hasOwn(category?.types ?? {}, row.defaultType) ? row.defaultType : category?.defaultType
  const patch = (value: Partial<Row>) => setRow(current => ({ ...current, ...value }))
  const report = (reason: unknown) => setError(reason instanceof Error ? translateAdminError(locale, reason.message) : t('Request failed.', 'تعذّر تنفيذ الطلب.'))
  const write = async (path: string, method: string, value?: unknown) => {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await request(path, method, value)
      setNotice(t('Saved.', 'تم الحفظ.'))
      router.refresh()
      return true
    } catch (reason) {
      report(reason)
      return false
    } finally { setBusy(false) }
  }
  async function save(event: FormEvent) {
    event.preventDefault()
    const payload = attribute
      ? { ...row.definition, label: row.label, code: row.code }
      : brand ? { slug: row.slug, name: row.label, description: row.intro, country: row.country || undefined, logoImage: row.image, active: row.active }
        : { code: row.code, slug: row.slug, label: row.label, intro: row.intro, image: row.image,
          department: area === 'categories' ? row.department : undefined, defaultType, active: row.active, sortOrder: row.sortOrder }
    if (await write(creating ? route : route + '/' + encodeURIComponent(code!), creating ? 'POST' : 'PATCH', payload) && creating) {
      router.replace('/admin' + route + '/' + encodeURIComponent(brand ? brandCode : row.code))
    }
  }
  async function remove() {
    if (await write(route + '/' + encodeURIComponent(row.code), 'DELETE')) router.replace('/admin' + route)
  }
  if (!creating && !code) {
    const needle = query.trim().toLocaleLowerCase()
    const filtered = rows.filter(item => [item.code, item.label.ar, item.label.en].some(value => value.toLocaleLowerCase().includes(needle)))
    return <div className="stack">
      <div className="admin-page-heading"><h1>{title}</h1>
        {canEdit && <Link className="button" href={'/admin' + route + '/create/new'}>{t('Create', 'إنشاء')}</Link>}
      </div>
      <label>{t('Search records', 'ابحث في السجلات')}<input type="search" value={query} onChange={event => setQuery(event.target.value)} /></label>
      {filtered.length ? <div className="panel scroll admin-table"><table>
        <caption>{title}</caption><thead><tr><th>{t('Name', 'الاسم')}</th><th>{t('Code', 'الرمز')}</th>{!attribute && <th>{t('Status', 'الحالة')}</th>}</tr></thead>
        <tbody>{filtered.map(item => <tr key={item.code}>
          <th scope="row"><Link href={'/admin' + route + '/' + encodeURIComponent(item.code)}>{localized(item.label, locale)}</Link></th>
          <td><bdi>{item.code}</bdi></td>
          {!attribute && <td>{item.active ? t('Active', 'نشط') : t('Inactive', 'غير نشط')}</td>}
        </tr>)}</tbody>
      </table></div> : <p role="status">{t('No matching records.', 'لا توجد سجلات مطابقة.')}</p>}
    </div>
  }
  const definition = row.definition ?? { kind: 'text' as const, label: row.label }
  return <div className="stack admin-fullscreen">
    <Link href={'/admin' + route}>{t('Back to list', 'العودة إلى القائمة')}</Link>
    <h1>{creating ? t('New record', 'سجل جديد') : localized(row.label, locale)}</h1>
    {error && <p className="error" role="alert">{error}</p>}
    {notice && <p role="status">{notice}</p>}
    <form className="panel stack" onSubmit={save}>
      <fieldset className="stack" disabled={!canEdit || busy || uploading}>
        {!brand && <label>{t('Code', 'الرمز')}<input dir="ltr" required readOnly={!creating} value={row.code} onChange={event => {
          const code = event.target.value
          patch({ code, slug: row.slug === row.code ? code : row.slug })
        }} /></label>}
        {!attribute && <label>{t('Public slug', 'الرابط المختصر')}<input dir="ltr" required value={row.slug ?? row.code} onChange={event => patch({ slug: event.target.value })} /></label>}
        <Bilingual label={attribute ? t('Label', 'التسمية') : t('Name', 'الاسم')} required value={row.label} onChange={label => patch({ label })} />
        {!attribute && <Bilingual label={t('Description', 'الوصف')} long value={row.intro ?? emptyCopy} onChange={intro => patch({ intro })} />}
        {area === 'categories' && <label>{t('Department', 'القسم')}<select required value={row.department ?? ''} onChange={event => patch({ department: event.target.value })}>
          <option value="">{t('Select a department', 'اختر قسمًا')}</option>
          {tree.filter(item => item.kind === 'department').map(item => <option key={item.code} value={item.code}>{localized(item.label, locale)}</option>)}
        </select></label>}
        {category && <label>{t('Default product type', 'نوع المنتج الافتراضي')}
          <select value={defaultType ?? Object.keys(category.types)[0]} onChange={event => patch({ defaultType: event.target.value })}>
            {Object.entries(category.types).map(([type, label]) => <option key={type} value={type}>{localized(label, locale)}</option>)}
          </select>
        </label>}
        {brand && <label>{t('Country of origin', 'بلد المنشأ')}<input value={row.country ?? ''} onChange={event => patch({ country: event.target.value })} /></label>}
        {!attribute && !brand && <NumberField label={t('Display order', 'ترتيب العرض')} value={row.sortOrder} onChange={sortOrder => patch({ sortOrder: sortOrder ?? 0 })} />}
        {!attribute && <label className="inline"><input type="checkbox" checked={row.active} onChange={event => patch({ active: event.target.checked })} />{t('Active', 'نشط')}</label>}
        {attribute && <AttributeDefinitionFields definition={definition} change={value => patch({ definition: value })} />}
      </fieldset>
      {!attribute && <ImagesEditor single value={row.image ? [row.image] : []} change={images => patch({ image: images[0] })} canUpload={canEdit} disabled={!canEdit || busy} onUploadChange={setUploading} />}
      {canEdit && <div className="row"><Button type="submit" disabled={busy || uploading}>{t('Save', 'حفظ')}</Button>
        {!creating && <ConfirmDialog dir={locale === 'ar' ? 'rtl' : 'ltr'} title={t('Delete this record?', 'هل تريد حذف هذا السجل؟')}
          confirmLabel={t('Delete', 'حذف')} cancelLabel={t('Cancel', 'إلغاء')} onConfirm={remove}>
          {open => <Button type="button" variant="secondary" disabled={busy || uploading} onClick={open}>{t('Delete', 'حذف')}</Button>}
        </ConfirmDialog>}
      </div>}
    </form>
    {category && code && <CategoryDetails key={JSON.stringify(category)} code={code} category={category} attributes={context.attributes} canEdit={canEdit && !busy} write={write} />}
  </div>
}

function AttributeDefinitionFields({ definition, change }: { definition: AttributeDefinition; change: (definition: AttributeDefinition) => void }) {
  const locale = useAdminLocale()
  const t = (english: string, arabic: string) => locale === 'ar' ? arabic : english
  const [options, setOptions] = useState(() => Object.entries(definition.choices ?? {}).map(([code, label], id) => ({ id, code, label })))
  const [nextId, setNextId] = useState(options.length)
  const select = definition.kind === 'single' || definition.kind === 'multiple'
  const update = (values: typeof options) => {
    setOptions(values)
    change({ ...definition, choices: Object.fromEntries(values.map(({ code, label }) => [code, label])) })
  }
  return <>
    <label>{t('Data type', 'نوع البيانات')}<select value={definition.kind} onChange={event => {
      const kind = event.target.value as AttributeKind
      change({ ...definition, kind, choices: kind === 'single' || kind === 'multiple' ? Object.fromEntries(options.map(row => [row.code, row.label])) : undefined,
        unit: kind === 'number' ? definition.unit : undefined })
    }}>
      <option value="text">{t('Text', 'نص')}</option><option value="number">{t('Number', 'رقم')}</option>
      <option value="boolean">{t('Yes or no', 'نعم أو لا')}</option><option value="single">{t('Select', 'اختيار واحد')}</option>
      <option value="multiple">{t('Multi-select', 'اختيارات متعددة')}</option>
    </select></label>
    {definition.kind === 'number' && <label>{t('Unit', 'الوحدة')}<input value={definition.unit ?? ''} onChange={event => change({ ...definition, unit: event.target.value || undefined })} /></label>}
    {select && <fieldset className="stack"><legend>{t('Allowed options', 'الخيارات المسموح بها')}</legend>
      {options.map(option => <div key={option.id} className="controls">
        <label>{t('Option code', 'رمز الخيار')}<input dir="ltr" required pattern="[a-z0-9]+(-[a-z0-9]+)*" value={option.code}
          onChange={event => update(options.map(row => row.id === option.id ? { ...row, code: event.target.value } : row))} /></label>
        <Bilingual label={t('Option label', 'تسمية الخيار')} required value={option.label} onChange={label => update(options.map(row => row.id === option.id ? { ...row, label } : row))} />
        <Button type="button" variant="secondary" onClick={() => update(options.filter(row => row.id !== option.id))}>{t('Remove option', 'إزالة الخيار')}</Button>
      </div>)}
      <Button type="button" variant="secondary" onClick={() => {
        update([...options, { id: nextId, code: '', label: emptyCopy }])
        setNextId(id => id + 1)
      }}>{t('Add option', 'إضافة خيار')}</Button>
    </fieldset>}
  </>
}

function CategoryDetails({ code, category, attributes, canEdit, write }: {
  code: string; category: CatalogContext['categories'][string]; attributes: CatalogContext['attributes']; canEdit: boolean;
  write: (path: string, method: string, value?: unknown) => Promise<boolean>
}) {
  const locale = useAdminLocale()
  const t = (english: string, arabic: string) => locale === 'ar' ? arabic : english
  const [types, setTypes] = useState(category.types)
  const [newCode, setNewCode] = useState('')
  const [newLabel, setNewLabel] = useState<Copy>(emptyCopy)
  const [assignments, setAssignments] = useState(category.assignments ?? [])
  const base = '/categories/' + encodeURIComponent(code)
  const addAttribute = (attribute: string, scope: AttributeAssignment['scope'], required: boolean) => {
    const remains = assignments.filter(row => row.attribute !== attribute || row.scope !== scope)
    const previous = assignments.find(row => row.attribute === attribute && row.scope === scope)
    setAssignments([...remains, { attribute, scope, required, sortOrder: previous?.sortOrder ?? remains.length }])
  }
  return <>
    <section className="panel stack"><h2>{t('Product types', 'أنواع المنتجات')}</h2>
      {Object.entries(types).map(([type, label]) => <form className="controls" key={type} onSubmit={event => {
        event.preventDefault()
        void write(base + '/types/' + encodeURIComponent(type), 'PATCH', { label })
      }}>
        <fieldset className="controls" disabled={!canEdit}>
          <bdi>{type}</bdi><Bilingual label={t('Type name', 'اسم النوع')} required value={label} onChange={value => setTypes({ ...types, [type]: value })} />
          <Button type="submit" variant="secondary">{t('Save type', 'حفظ النوع')}</Button>
          <ConfirmDialog dir={locale === 'ar' ? 'rtl' : 'ltr'} title={t('Delete this type?', 'هل تريد حذف هذا النوع؟')}
            confirmLabel={t('Delete', 'حذف')} cancelLabel={t('Cancel', 'إلغاء')}
            onConfirm={() => write(base + '/types/' + encodeURIComponent(type), 'DELETE').then(() => undefined)}>
            {open => <Button type="button" variant="secondary" onClick={open}>{t('Delete type', 'حذف النوع')}</Button>}
          </ConfirmDialog>
        </fieldset>
      </form>)}
      {canEdit && <form className="controls" onSubmit={async event => {
        event.preventDefault()
        if (await write(base + '/types', 'POST', { code: newCode, label: newLabel })) {
          setNewCode('')
          setNewLabel(emptyCopy)
        }
      }}>
        <label>{t('New type code', 'رمز النوع الجديد')}<input dir="ltr" required value={newCode} onChange={event => setNewCode(event.target.value)} /></label>
        <Bilingual label={t('Type name', 'اسم النوع')} required value={newLabel} onChange={setNewLabel} />
        <Button type="submit">{t('Add type', 'إضافة نوع')}</Button>
      </form>}
    </section>
    <form className="panel stack" onSubmit={event => {
      event.preventDefault()
      void write(base + '/attributes', 'PUT', { assignments })
    }}>
      <h2>{t('Attribute assignments', 'تعيين السمات')}</h2>
      <fieldset className="stack" disabled={!canEdit}>
        {Object.entries(attributes).map(([attribute, field]) => <div className="controls" key={attribute}>
          <strong>{localized(field.label, locale)}</strong>
          {(['product', 'variant'] as const).map(scope => {
            const assignment = assignments.find(row => row.attribute === attribute && row.scope === scope)
            return <div className="controls" key={scope}>
              <label>{scope === 'product' ? t('Product', 'المنتج') : t('Variant', 'المتغير')}
                <select value={assignment ? (assignment.required ? 'required' : 'optional') : ''} onChange={event => {
                  const value = event.target.value
                  if (value) addAttribute(attribute, scope, value === 'required')
                  else setAssignments(assignments.filter(row => row.attribute !== attribute || row.scope !== scope))
                }}>
                  <option value="">{t('Unassigned', 'غير معيّنة')}</option>
                  <option value="optional">{t('Optional', 'اختيارية')}</option><option value="required">{t('Required', 'إلزامية')}</option>
                </select>
              </label>
              {assignment && <NumberField label={t('Display order', 'ترتيب العرض')} value={assignment.sortOrder} onChange={sortOrder => {
                setAssignments(assignments.map(row => row === assignment ? { ...row, sortOrder: sortOrder ?? 0 } : row))
              }} />}
            </div>
          })}
        </div>)}
        <Button type="submit">{t('Save assignments', 'حفظ التعيينات')}</Button>
      </fieldset>
    </form>
  </>
}
