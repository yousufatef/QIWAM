'use client'

import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { IconAction } from '@/components/store/icons'
import { AdminConfirmAction, AdminRowActions, AdminRowCommand, AdminRowLink, AdminTableSearch } from './table-ui'
import { translateAdminError } from './copy'
import { useAdminLocale } from './navigation'

export type CatalogRecordKind = 'department' | 'category' | 'brand' | 'type' | 'attribute' | 'value' | 'assignment' | 'product' | 'variant' | 'image'
const recordNames: Record<CatalogRecordKind, [string, string]> = {
  department: ['Department', 'القسم'], category: ['Category', 'الفئة'], brand: ['Brand', 'العلامة التجارية'],
  type: ['Product type', 'نوع المنتج'], attribute: ['Attribute definition', 'تعريف السمة'], value: ['Attribute value', 'قيمة السمة'],
  assignment: ['Category attribute assignment', 'تعيين سمة الفئة'], product: ['Product', 'المنتج'],
  variant: ['Variant', 'المتغير'], image: ['Image', 'الصورة'],
}
const deletionMessages: Record<CatalogRecordKind, [string, string]> = {
  department: ['Move its categories before deleting this department.', 'انقل الفئات التابعة قبل حذف القسم.'],
  category: ['Reassign its products before deleting this category. Its type and attribute assignments will be removed.', 'أعد تعيين المنتجات قبل حذف الفئة. ستُزال أنواعها وتعيينات سماتها.'],
  brand: ['Clear or change the brand on its products before deletion.', 'أزل العلامة التجارية من منتجاتها أو غيّرها قبل الحذف.'],
  type: ['Reassign any products using this type first.', 'أعد تعيين المنتجات التي تستخدم هذا النوع أولًا.'],
  attribute: ['Remove category assignments before deleting this definition and its options.', 'أزل تعيينات الفئات قبل حذف التعريف وخياراته.'],
  value: ['Replace or clear this option on any product or variant that uses it before deleting it.', 'استبدل هذا الخيار أو أزله من المنتجات والمتغيرات التي تستخدمه أولًا.'],
  assignment: ['Clear existing values before removing this assignment. Required fields may also affect publication.', 'أزل القيم الحالية قبل حذف التعيين. قد تؤثر الحقول الإلزامية أيضًا في النشر.'],
  product: ['This removes the product and its unused variants. Archive products with order or approval history.', 'سيُحذف المنتج ومتغيراته غير المرتبطة. أرشف المنتجات التي لها سجل طلبات أو موافقات.'],
  variant: ['This removes the SKU. Archive variants with order or approval history. Unpublish the product if it would have no purchasable variant.', 'سيُحذف رمز المتغير. أرشف المتغيرات التي لها سجل طلبات أو موافقات، وألغِ نشر المنتج إذا لم يبقَ له متغير قابل للشراء.'],
  image: ['This removes the image from this record when you save. Other records that use the image keep their copies.', 'ستُزال الصورة من هذا السجل عند الحفظ. تحتفظ السجلات الأخرى التي تستخدمها بالصورة.'],
}

export function useCatalogText() {
  const locale = useAdminLocale()
  return (english: string, arabic: string) => locale === 'ar' ? arabic : english
}

export function CatalogDialog({ title, children, onClose, className }: { title: string; children: ReactNode; onClose: () => void; className?: string }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const id = useId()
  const t = useCatalogText()
  const locale = useAdminLocale()
  useEffect(() => {
    const element = dialog.current
    if (element && !element.open) element.showModal()
    return () => { if (element?.open) element.close() }
  }, [])
  return createPortal(<dialog ref={dialog} className={['admin-confirm-dialog', className].filter(Boolean).join(' ')} dir={locale === 'ar' ? 'rtl' : 'ltr'} aria-labelledby={id}
    onCancel={event => { event.preventDefault(); onClose() }}>
    <div className="stack">
      <div className="admin-page-heading"><h2 id={id}>{title}</h2><IconAction icon="close" label={t('Close', 'إغلاق')} onClick={onClose} /></div>
      {children}
    </div>
  </dialog>, document.body)
}

export function CatalogDetails({ fields }: { fields: [string, ReactNode][] }) {
  return <dl className="admin-catalog-details">{fields.filter(([, value]) => value !== undefined && value !== null && value !== '').map(([label, value]) =>
    <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
}

export function CatalogActions({ kind, name, details, edit, remove, related, onDeleted, extra }: {
  kind: CatalogRecordKind; name: string; details: ReactNode; edit?: string | (() => void);
  remove?: () => void | Promise<void>; related?: ReactNode; onDeleted?: () => void; extra?: ReactNode
}) {
  const locale = useAdminLocale()
  const t = useCatalogText()
  const [view, setView] = useState(false)
  const entity = t(...recordNames[kind])
  return <>
    <AdminRowActions label={t('More actions', 'المزيد من الإجراءات') + ' · ' + name}>
      <AdminRowCommand icon="eye" label={t('View', 'عرض')} onSelect={() => setView(true)} />
      {typeof edit === 'string' ? <AdminRowLink href={edit} icon="edit" label={t('Edit', 'تعديل')} text={t('Edit', 'تعديل')} />
        : edit && <AdminRowCommand icon="edit" label={t('Edit', 'تعديل')} onSelect={edit} />}
      {remove && <AdminConfirmAction label={t('Delete', 'حذف')} icon="trash-2"
        title={t('Delete ' + entity.toLowerCase() + '?', 'حذف ' + entity + '؟')}
        description={<div className="admin-delete-description"><strong><bdi>{name}</bdi></strong><span>{t(...deletionMessages[kind])}</span></div>}
        confirmLabel={t('Delete ' + entity.toLowerCase(), 'حذف ' + entity)} cancelLabel={t('Cancel', 'إلغاء')}
        dir={locale === 'ar' ? 'rtl' : 'ltr'} pendingLabel={t('Deleting…', 'جارٍ الحذف…')}
        className="admin-confirm-dialog--compact"
        errorMessage={error => error instanceof Error ? translateAdminError(locale, error.message) : t('Deletion failed.', 'تعذّر الحذف.')}
        onConfirm={async () => { await remove(); onDeleted?.() }} />}
      {extra}
    </AdminRowActions>
    {view && <CatalogDialog title={name} onClose={() => setView(false)}>{details}</CatalogDialog>}
  </>
}

export function CatalogSection({ title, create, children }: { title: string; create?: () => void; children: ReactNode }) {
  const t = useCatalogText()
  return <section className="panel stack">
    <div className="admin-page-heading"><h2>{title}</h2>
      {create && <IconAction icon="add" label={t('Create', 'إنشاء')} text={t('Create', 'إنشاء')} variant="primary" tooltip={false} onClick={create} />}
    </div>
    {children}
  </section>
}

export function CatalogTable<T>({ title, rows, identify, name, headers = [], cells, actions, filter }: {
  title: string; rows: T[]; identify: (row: T) => string; name: (row: T) => ReactNode;
  headers?: string[]; cells?: (row: T) => ReactNode[]; actions: (row: T) => ReactNode; filter?: (row: T, query: string) => boolean
}) {
  const t = useCatalogText()
  const [query, setQuery] = useState('')
  const needle = query.trim().toLocaleLowerCase()
  const visible = filter && needle ? rows.filter(row => filter(row, needle)) : rows
  return <>
    {filter && <AdminTableSearch label={t('Search records', 'ابحث في السجلات')} placeholder={t('Search records', 'ابحث في السجلات')} value={query} onChange={setQuery} />}
    {visible.length ? <div className="panel scroll admin-table"><table>
      <caption>{title}</caption><thead><tr><th scope="col">{t('Name', 'الاسم')}</th>
        {headers.map(header => <th scope="col" key={header}>{header}</th>)}<th scope="col">{t('More', 'المزيد')}</th></tr></thead>
      <tbody>{visible.map(row => <tr key={identify(row)}><th scope="row">{name(row)}</th>
        {cells?.(row).map((cell, index) => <td key={index}>{cell}</td>)}<td>{actions(row)}</td>
      </tr>)}</tbody>
    </table></div> : <p role="status">{t('No matching records.', 'لا توجد سجلات مطابقة.')}</p>}
  </>
}
