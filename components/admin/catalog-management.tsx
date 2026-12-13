'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, type FormEvent } from 'react'
import { Button } from '@/components/shared/button'
import { IconAction } from '@/components/store/icons'
import { localized } from '@/lib/catalog/rules'
import type { AttributeAssignment, AttributeDefinition, AttributeKind, CatalogContext, Copy, Image, Role, TaxonomyRecord } from '@/lib/catalog/types'
import { Bilingual, emptyCopy, ImagesEditor, NumberField } from './fields'
import { translateAdminError } from './copy'
import { useAdminLocale } from './navigation'
import { useStoreActionToast } from '@/components/store/action-feedback'
import { request } from './shared'
import { CatalogActions, CatalogDetails, CatalogDialog, CatalogSection, CatalogTable, useCatalogText } from './catalog-actions'
import { AdminStatusFilter, AdminStatusSwitch, matchesAdminStatus, useAdminListStatus, type AdminFilterValues } from './table-ui'
import { AdminFormGuard } from './form-guard'

export type ManagementArea = 'departments' | 'categories' | 'brands' | 'attributes'
type Row = { code: string; label: Copy; slug?: string; active?: boolean; intro?: Copy; image?: Image; department?: string; defaultType?: string; sortOrder?: number; country?: string; definition?: AttributeDefinition }

export function CatalogManagement({ area, rows, tree, context, role, code, creating, title, usage }: {
  area: ManagementArea; rows: Row[]; tree: TaxonomyRecord[]; context: CatalogContext; role: Role;
  code?: string; creating: boolean; title: string; usage: Record<string, number>
}) {
  const locale = useAdminLocale()
  const t = (english: string, arabic: string) => locale === 'ar' ? arabic : english
  const router = useRouter()
  const notify = useStoreActionToast()
  const route = '/' + area
  const [row, setRow] = useState<Row>(() => rows.find(item => item.code === code) ?? {
    code: '', slug: '', label: emptyCopy, active: true, sortOrder: 0,
    department: tree.find(item => item.kind === 'department' && item.active)?.code,
    definition: { label: emptyCopy, kind: 'text' },
  })
  const [busy, setBusy] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [status, setStatus] = useState<AdminFilterValues>({})
  const [listRows, saveStatus] = useAdminListStatus(rows)
  const canEdit = role === 'owner'
  const attribute = area === 'attributes'
  const brand = area === 'brands'
  const category = area === 'categories' && code ? context.categories[code] : undefined
  const defaultType = row.defaultType && Object.hasOwn(category?.types ?? {}, row.defaultType) ? row.defaultType : category?.defaultType
  const patch = (value: Partial<Row>) => {
    setDirty(true)
    setRow(current => ({ ...current, ...value }))
  }
  async function save(event: FormEvent) {
    event.preventDefault()
    if (busy || uploading) return
    const payload = attribute
      ? { ...row.definition, label: row.label, code: row.code, preserveValues: !creating }
      : brand ? { slug: row.slug, name: row.label, description: row.intro, country: row.country || undefined, logoImage: row.image, active: row.active }
        : { code: row.code, slug: row.slug, label: row.label, intro: row.intro, image: row.image,
          department: area === 'categories' ? row.department : undefined, defaultType, active: row.active, sortOrder: row.sortOrder }
    setBusy(true)
    setError('')
    try {
      await request(creating ? route : route + '/' + encodeURIComponent(code!), creating ? 'POST' : 'PATCH', payload)
      setDirty(false)
      notify(creating ? t('Record added successfully.', 'تمت إضافة السجل بنجاح.') : t('Changes saved successfully.', 'تم حفظ التعديلات بنجاح.'))
      router.replace('/admin' + route)
    } catch (reason) {
      setError(reason instanceof Error ? translateAdminError(locale, reason.message) : t('Request failed.', 'تعذّر تنفيذ الطلب.'))
      setBusy(false)
    }
  }
  if (!creating && !code) {
    const kind = area === 'departments' ? 'department' : area === 'categories' ? 'category' : brand ? 'brand' : 'attribute'
    const active = (item: Row) => item.active ? t('Active', 'نشط') : t('Inactive', 'غير نشط')
    const selected = listRows.filter(item => matchesAdminStatus(Boolean(item.active), status))
    async function updateStatus(item: Row, next: boolean) {
      const path = route + '/' + encodeURIComponent(item.code)
      if (brand) await request(path, 'PATCH', { slug: item.slug, name: item.label, description: item.intro,
        country: item.country, logoImage: item.image, active: next })
      else if (!next) await request('/taxonomy/' + kind + '/' + encodeURIComponent(item.code), 'DELETE')
      else await request(path, 'PATCH', { slug: item.slug, label: item.label, intro: item.intro, image: item.image,
        department: item.department, defaultType: item.defaultType, active: next, sortOrder: item.sortOrder })
      saveStatus(item.code, next)
    }
    return <div className="stack">
      <div className="admin-page-heading"><h1>{title}</h1>
        {canEdit && <IconAction icon="add" label={t('Create', 'إنشاء')} text={t('Create', 'إنشاء')} variant="primary" tooltip={false} href={'/admin' + route + '/create/new'} />}
      </div>
      {notice && <p role="status">{notice}</p>}
      <CatalogTable title={title} rows={selected} identify={item => item.code} name={item => localized(item.label, locale)}
        filters={!attribute && <AdminStatusFilter values={status} onChange={setStatus} />}
        headers={attribute ? [t('Code', 'الرمز')] : [t('Code', 'الرمز'), t('Status', 'الحالة')]}
        cells={item => [<bdi key="code">{item.code}</bdi>, ...(!attribute ? [<AdminStatusSwitch key="status" name={localized(item.label, locale)}
          active={Boolean(item.active)} onChange={canEdit ? next => updateStatus(item, next) : undefined} />] : [])]}
        filter={(item, needle) => [item.code, item.slug ?? '', item.label.en, item.label.ar].some(value => value.toLocaleLowerCase().includes(needle))}
        actions={item => {
          const count = new Intl.NumberFormat(locale).format(usage[item.code] ?? 0)
          const relation = t('Linked records', 'السجلات المرتبطة') + ' (' + count + ')'
          const path = route + '/' + encodeURIComponent(item.code)
          return <CatalogActions kind={kind} name={localized(item.label, locale)} related={relation}
            edit={canEdit ? '/admin' + path : undefined}
            remove={canEdit ? async () => { await request(path, 'DELETE') } : undefined}
            onDeleted={() => { setNotice(t('Deleted.', 'تم الحذف.')); router.refresh() }}
            details={<CatalogDetails fields={[
              [t('English name', 'الاسم بالإنجليزية'), item.label.en], [t('Arabic name', 'الاسم بالعربية'), item.label.ar],
              [t('Code', 'الرمز'), <bdi key="code">{item.code}</bdi>], [t('Public slug', 'الرابط المختصر'), item.slug],
              [t('Status', 'الحالة'), attribute ? undefined : active(item)],
              [t('Department', 'القسم'), localized(tree.find(record => record.kind === 'department' && record.code === item.department)?.label, locale)],
              [t('Description', 'الوصف'), localized(item.intro, locale)], [t('Country of origin', 'بلد المنشأ'), item.country],
              [t('Allowed values', 'القيم المسموح بها'), Object.values(item.definition?.choices ?? {}).map(value => localized(value, locale)).join(', ')],
              [t('Image', 'الصورة'), item.image && <a href={item.image.url} target="_blank" rel="noreferrer">{t('View image', 'عرض الصورة')}</a>],
              [t('Display order', 'ترتيب العرض'), item.sortOrder], [t('Linked records', 'السجلات المرتبطة'), count],
            ]} />} />
        }} />
    </div>
  }
  const definition = row.definition ?? { kind: 'text' as const, label: row.label }
  return <div className="stack admin-fullscreen">
    <AdminFormGuard dirty={dirty} />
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
      {canEdit && <div className="row"><Button type="submit" loading={busy} disabled={uploading}>{t('Save', 'حفظ')}</Button></div>}
    </form>
    {attribute && (definition.kind === 'single' || definition.kind === 'multiple') && <NamedRecords kind="value"
      title={t('Attribute values', 'قيم السمة')} values={definition.choices ?? {}} canEdit={canEdit && !busy} usage={usage}
      staged={creating || rows.find(item => item.code === code)?.definition?.kind !== definition.kind}
      apply={async (option, label, create) => {
        const choices = { ...definition.choices }
        if (creating || rows.find(item => item.code === code)?.definition?.kind !== definition.kind) {
          if (label && create && Object.hasOwn(choices, option)) throw new Error('ATTRIBUTE_VALUE_EXISTS')
          if (label) choices[option] = label
          else delete choices[option]
          patch({ definition: { ...definition, choices } })
          return
        }
        const base = '/attributes/' + encodeURIComponent(row.code) + '/values'
        const saved = await request<AttributeDefinition>(create ? base : base + '/' + encodeURIComponent(option),
          create ? 'POST' : label ? 'PATCH' : 'DELETE', label ? { code: option, label } : undefined)
        setRow(current => ({ ...current, definition: { ...definition, ...current.definition, choices: saved.choices } }))
        router.refresh()
      }} />}
    {category && code && <CategoryDetails key={code} code={code} category={category} attributes={context.attributes} canEdit={canEdit && !busy} usage={usage} />}
  </div>
}


function AttributeDefinitionFields({ definition, change }: { definition: AttributeDefinition; change: (definition: AttributeDefinition) => void }) {
  const t = useCatalogText()
  return <>
    <label>{t('Data type', 'نوع البيانات')}<select value={definition.kind} onChange={event => {
      const kind = event.target.value as AttributeKind
      const select = kind === 'single' || kind === 'multiple'
      change({ ...definition, kind, choices: select ? definition.choices ?? {} : undefined,
        unit: kind === 'number' ? definition.unit : undefined })
    }}>
      <option value="text">{t('Text', 'نص')}</option><option value="number">{t('Number', 'رقم')}</option>
      <option value="boolean">{t('Yes or no', 'نعم أو لا')}</option><option value="single">{t('Select', 'اختيار واحد')}</option>
      <option value="multiple">{t('Multi-select', 'اختيارات متعددة')}</option>
    </select></label>
    {definition.kind === 'number' && <label>{t('Unit', 'الوحدة')}<input value={definition.unit ?? ''} onChange={event => change({ ...definition, unit: event.target.value || undefined })} /></label>}
  </>
}

type Named = { code: string; label: Copy }

function EditRecordDialog({ title, close, save, children }: {
  title: string; close: () => void; save: () => Promise<void>; children: React.ReactNode
}) {
  const locale = useAdminLocale()
  const t = useCatalogText()
  const [busy, setBusy] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [error, setError] = useState('')
  return <CatalogDialog title={title} onClose={close} busy={busy} dirty={dirty}
    footer={dismiss => <Button variant="secondary" onClick={dismiss} disabled={busy}>{t('Cancel', 'إلغاء')}</Button>}>
    <form className="stack" onChange={() => setDirty(true)} onSubmit={async event => {
      event.preventDefault()
      event.stopPropagation()
      if (busy) return
      setBusy(true)
      setError('')
      try {
        await save()
        close()
      } catch (reason) {
        setError(reason instanceof Error ? translateAdminError(locale, reason.message) : t('Save failed.', 'تعذّر الحفظ.'))
      } finally { setBusy(false) }
    }}>
      <fieldset disabled={busy} className="stack">{children}</fieldset>
      {error && <p role="alert" className="error">{error}</p>}
      <div className="admin-confirm-dialog-actions">
        <Button type="submit" loading={busy}>{t('Save', 'حفظ')}</Button>
      </div>
    </form>
  </CatalogDialog>
}

function NamedRecords({ kind, title, values, canEdit, apply, staged = false, usage = {} }: {
  kind: 'value' | 'type'; title: string; values: Record<string, Copy>; canEdit: boolean; staged?: boolean; usage?: Record<string, number>
  apply: (code: string, label: Copy | null, create: boolean) => Promise<void>
}) {
  const locale = useAdminLocale()
  const t = useCatalogText()
  const notify = useStoreActionToast()
  const [editing, setEditing] = useState<(Named & { create: boolean })>()
  const [notice, setNotice] = useState('')
  const rows = Object.entries(values).map(([code, label]) => ({ code, label }))
  const stagedNotice = t('Save the attribute definition to apply these changes.', 'احفظ تعريف السمة لتطبيق هذه التغييرات.')
  return <CatalogSection title={title} create={canEdit ? () => setEditing({ code: '', label: emptyCopy, create: true }) : undefined}>
    {notice && <p role="status">{notice}</p>}
    <CatalogTable title={title} rows={rows} identify={row => row.code} name={row => localized(row.label, locale)}
      headers={[t('Code', 'الرمز')]} cells={row => [<bdi key="code">{row.code}</bdi>]}
      filter={(row, needle) => [row.code, row.label.ar, row.label.en].some(text => text.toLocaleLowerCase().includes(needle))}
      actions={row => <CatalogActions kind={kind} name={localized(row.label, locale)} edit={canEdit ? () => setEditing({ ...row, create: false }) : undefined}
        remove={canEdit ? () => apply(row.code, null, false) : undefined} onDeleted={() => setNotice(staged ? stagedNotice : t('Deleted.', 'تم الحذف.'))}
        related={usage[row.code] !== undefined ? t('Linked records', 'السجلات المرتبطة') + ' (' + usage[row.code] + ')' : undefined}
        details={<CatalogDetails fields={[[t('Code', 'الرمز'), <bdi key="code">{row.code}</bdi>], [t('English label', 'التسمية بالإنجليزية'), row.label.en],
          [t('Arabic label', 'التسمية بالعربية'), row.label.ar]]} />} />} />
    {editing && <EditRecordDialog title={editing.create ? t('Create', 'إنشاء') : t('Edit', 'تعديل')} close={() => setEditing(undefined)}
      save={async () => {
        await apply(editing.code, editing.label, editing.create)
        if (staged) setNotice(stagedNotice)
        else notify(editing.create ? t('Record added successfully.', 'تمت إضافة السجل بنجاح.') : t('Changes saved successfully.', 'تم حفظ التعديلات بنجاح.'))
      }}>
      <label>{t('Code', 'الرمز')}<input dir="ltr" required readOnly={!editing.create} pattern="[a-z0-9]+(-[a-z0-9]+)*" value={editing.code}
        onChange={event => setEditing({ ...editing, code: event.target.value })} /></label>
      <Bilingual label={t('Label', 'التسمية')} required value={editing.label} onChange={label => setEditing({ ...editing, label })} />
    </EditRecordDialog>}
  </CatalogSection>
}

function CategoryDetails({ code, category, attributes, canEdit, usage }: {
  code: string; category: CatalogContext['categories'][string]; attributes: CatalogContext['attributes']; canEdit: boolean; usage: Record<string, number>
}) {
  const locale = useAdminLocale()
  const t = useCatalogText()
  const router = useRouter()
  const notify = useStoreActionToast()
  const [assignment, setAssignment] = useState<(AttributeAssignment & { create: boolean })>()
  const [notice, setNotice] = useState('')
  const base = '/categories/' + encodeURIComponent(code)
  const assignmentRoute = base + '/assignments'
  const scopeName = (scope: AttributeAssignment['scope']) => scope === 'product' ? t('Product', 'المنتج') : t('Variant', 'المتغير')
  const requirement = (row: AttributeAssignment) => row.required ? t('Required', 'إلزامية') : t('Optional', 'اختيارية')
  const name = (row: AttributeAssignment) => localized(attributes[row.attribute]?.label, locale) + ' · ' + scopeName(row.scope)
  const assignmentPath = (row: AttributeAssignment) => assignmentRoute + '/' + row.scope + '/' + encodeURIComponent(row.attribute)
  const assignments = category.assignments ?? []
  return <>
    <NamedRecords kind="type" title={t('Product types', 'أنواع المنتجات')} canEdit={canEdit} values={category.types} usage={usage}
      apply={async (type, label, create) => {
        const route = base + '/types'
        await request(create ? route : route + '/' + encodeURIComponent(type), create ? 'POST' : label ? 'PATCH' : 'DELETE',
          label ? { code: type, label } : undefined)
        router.refresh()
      }} />
    <CatalogSection title={t('Category attribute assignments', 'تعيينات سمات الفئة')} create={canEdit ? () =>
      setAssignment({ attribute: '', scope: 'product', required: false, sortOrder: assignments.length, create: true }) : undefined}>
      {notice && <p role="status">{notice}</p>}
      <CatalogTable title={t('Category attribute assignments', 'تعيينات سمات الفئة')} rows={assignments}
        identify={row => row.scope + ':' + row.attribute} name={name}
        headers={[t('Requirement', 'الإلزام'), t('Display order', 'ترتيب العرض')]} cells={row => [requirement(row), row.sortOrder]}
        filter={(row, needle) => [row.attribute, attributes[row.attribute]?.label.en ?? '', attributes[row.attribute]?.label.ar ?? ''].some(text => text.toLocaleLowerCase().includes(needle))}
        actions={row => <CatalogActions kind="assignment" name={name(row)} edit={canEdit ? () => setAssignment({ ...row, create: false }) : undefined}
          related={t('Records with saved values', 'السجلات ذات القيم المحفوظة') + ' (' + (usage[row.scope + ':' + row.attribute] ?? 0) + ')'}
          remove={canEdit ? async () => { await request(assignmentPath(row), 'DELETE') } : undefined}
          onDeleted={() => { setNotice(t('Deleted.', 'تم الحذف.')); router.refresh() }}
          details={<CatalogDetails fields={[[t('Attribute', 'السمة'), localized(attributes[row.attribute]?.label, locale)],
            [t('Applies to', 'تنطبق على'), scopeName(row.scope)], [t('Requirement', 'الإلزام'), requirement(row)],
            [t('Display order', 'ترتيب العرض'), row.sortOrder]]} />} />} />
      {assignment && <EditRecordDialog title={assignment.create ? t('Create assignment', 'إنشاء تعيين') : t('Edit assignment', 'تعديل التعيين')}
        close={() => setAssignment(undefined)} save={async () => {
          const { create, ...data } = assignment
          await request(create ? assignmentRoute : assignmentPath(data), create ? 'POST' : 'PATCH', data)
          notify(create ? t('Record added successfully.', 'تمت إضافة السجل بنجاح.') : t('Changes saved successfully.', 'تم حفظ التعديلات بنجاح.'))
          router.refresh()
        }}>
        <label>{t('Attribute', 'السمة')}<select required disabled={!assignment.create} value={assignment.attribute}
          onChange={event => setAssignment({ ...assignment, attribute: event.target.value })}>
          <option value="">{t('Select an attribute', 'اختر سمة')}</option>
          {Object.entries(attributes).map(([value, field]) => <option key={value} value={value}>{localized(field.label, locale)}</option>)}
        </select></label>
        <label>{t('Applies to', 'تنطبق على')}<select disabled={!assignment.create} value={assignment.scope}
          onChange={event => setAssignment({ ...assignment, scope: event.target.value as AttributeAssignment['scope'] })}>
          <option value="product">{scopeName('product')}</option><option value="variant">{scopeName('variant')}</option>
        </select></label>
        <label className="inline"><input type="checkbox" checked={assignment.required}
          onChange={event => setAssignment({ ...assignment, required: event.target.checked })} />{t('Required', 'إلزامية')}</label>
        <NumberField label={t('Display order', 'ترتيب العرض')} value={assignment.sortOrder} onChange={order => setAssignment({ ...assignment, sortOrder: order ?? 0 })} />
      </EditRecordDialog>}
    </CatalogSection>
  </>
}
