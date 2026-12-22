'use client'

import { useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import Link from 'next/link'
import { IconAction } from '@/components/store/icons'
import { AdminConfirmAction, AdminRowActions, AdminRowCommand, AdminRowLink, AdminTableSearch } from './table-ui'
import { translateAdminError } from './copy'
import { useAdminLocale } from './navigation'
import { Button } from '../shared/button'
import { ConfirmDialog } from '../shared/confirm-dialog'
import { clickedDialogBackdrop, DialogClose } from '../shared/dialog-dismissal'
import { closeAnimatedDialog, showAnimatedDialog } from '../shared/motion-dialog'

export type CatalogRecordKind = 'department' | 'category' | 'brand' | 'type' | 'attribute' | 'value' | 'assignment' | 'product' | 'variant' | 'image' | 'zone' | 'promotion'
const recordNames: Record<CatalogRecordKind, [string, string]> = {
  department: ['Department', 'القسم'], category: ['Category', 'الفئة'], brand: ['Brand', 'العلامة التجارية'],
  type: ['Product type', 'نوع المنتج'], attribute: ['Attribute definition', 'تعريف السمة'], value: ['Attribute value', 'قيمة السمة'],
  assignment: ['Category attribute assignment', 'تعيين سمة الفئة'], product: ['Product', 'المنتج'],
  variant: ['Variant', 'المتغير'], image: ['Image', 'الصورة'],
  zone: ['Delivery zone', 'منطقة التوصيل'], promotion: ['Promotion', 'العرض الترويجي'],
}
const deletionMessages: Record<CatalogRecordKind, [string, string]> = {
  department: ['Move its categories before deleting this department.', 'انقل الفئات التابعة قبل حذف القسم.'],
  category: ['Reassign its products before deleting this category. Its type and attribute assignments will be removed.', 'أعد تعيين المنتجات قبل حذف الفئة. ستُزال أنواعها وتعيينات سماتها.'],
  brand: ['Clear or change the brand on its products before deletion.', 'أزل العلامة التجارية من منتجاتها أو غيّرها قبل الحذف.'],
  type: ['Reassign any products using this type first.', 'أعد تعيين المنتجات التي تستخدم هذا النوع أولًا.'],
  attribute: ['Remove category assignments before deleting this definition and its options.', 'أزل تعيينات الفئات قبل حذف التعريف وخياراته.'],
  value: ['Replace or clear this option on any product or variant that uses it before deleting it.', 'استبدل هذا الخيار أو أزله من المنتجات والمتغيرات التي تستخدمه أولًا.'],
  assignment: ['Clear existing values before removing this assignment. Required fields may also affect publication.', 'أزل القيم الحالية قبل حذف التعيين. قد تؤثر الحقول الإلزامية أيضًا في النشر.'],
  product: ['Products with order or verification history cannot be deleted.', 'لا يمكن حذف المنتجات المرتبطة بطلبات أو بسجل تحقق.'],
  variant: ['This removes the SKU. Archive variants with order or approval history. Unpublish the product if it would have no purchasable variant.', 'سيُحذف رمز المتغير. أرشف المتغيرات التي لها سجل طلبات أو موافقات، وألغِ نشر المنتج إذا لم يبقَ له متغير قابل للشراء.'],
  image: ['This removes the image from this record when you save. Other records that use the image keep their copies.', 'ستُزال الصورة من هذا السجل عند الحفظ. تحتفظ السجلات الأخرى التي تستخدمها بالصورة.'],
  zone: ['Orders retain their saved delivery details.', 'تحتفظ الطلبات ببيانات التوصيل المحفوظة.'],
  promotion: ['Promotions with uses or order history cannot be deleted.', 'لا يمكن حذف العروض المستخدمة أو المرتبطة بطلبات.'],
}

export function useCatalogText() {
  const locale = useAdminLocale()
  return (english: string, arabic: string) => locale === 'ar' ? arabic : english
}

export function AdminDeleteDescription({ entity, name, detail }: { entity: string; name: string; detail: string }) {
  const t = useCatalogText()
  return <p className="admin-delete-description">
    {t('Are you sure you want to delete ' + entity.toLowerCase(), 'هل أنت متأكد من حذف ' + entity)}{' '}
    <strong><bdi>{name}</bdi></strong>{t('?', '؟')}<br />{detail}
  </p>
}

const subscribeToDialogBody = () => () => {}

export function CatalogDialog({ title, children, onClose, className, dirty, busy, footer }: {
  title: ReactNode; children: ReactNode; onClose: () => void; className?: string; dirty?: boolean; busy?: boolean;
  footer?: (dismiss: () => void) => ReactNode
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const id = useId()
  const t = useCatalogText()
  const locale = useAdminLocale()
  const body = useSyncExternalStore(subscribeToDialogBody, () => document.body, () => null)
  const [confirmDiscard, setConfirmDiscard] = useState(false)
  const [closing, setClosing] = useState(false)
  useEffect(() => {
    if (!closing) return
    void closeAnimatedDialog(dialog.current).then(onClose)
  }, [closing, onClose])
  function dismiss() {
    if (busy) return
    if (dirty) setConfirmDiscard(true)
    else setClosing(true)
  }
  useEffect(() => {
    const element = dialog.current
    if (element && !element.open) showAnimatedDialog(element)
    // Only dismiss starts an exit animation. Strict Mode replays this effect on mount.
  }, [body])
  return body ? createPortal(<dialog ref={dialog} data-motion-manual-cancel className={['admin-confirm-dialog', className].filter(Boolean).join(' ')} dir={locale === 'ar' ? 'rtl' : 'ltr'} aria-labelledby={id}
    onCancel={event => { event.preventDefault(); if (event.target === event.currentTarget) dismiss() }}
    onClick={event => { if (clickedDialogBackdrop(event)) dismiss() }}>
    <div className="stack">
      <div className="admin-dialog-heading"><h2 id={id}>{title}</h2><DialogClose label={t('Close', 'إغلاق')} onClick={dismiss} disabled={busy} /></div>
      {children}
      {footer && <footer className="admin-dialog-footer">{footer(dismiss)}</footer>}
    </div>
    {confirmDiscard && <ConfirmDialog initiallyOpen title={t('Discard unsaved changes?', 'هل تريد تجاهل التغييرات غير المحفوظة؟')}
      description={t('Your changes will be lost.', 'ستفقد التغييرات التي أجريتها.')} dir={locale === 'ar' ? 'rtl' : 'ltr'}
      cancelLabel={t('Keep editing', 'متابعة التحرير')} confirmLabel={t('Discard', 'تجاهل')}
      onDismiss={() => setConfirmDiscard(false)} onConfirm={() => setClosing(true)}>{() => null}</ConfirmDialog>}
  </dialog>, body) : null
}

export function CatalogDetails({ fields }: { fields: [string, ReactNode][] }) {
  return <dl className="admin-catalog-details">{fields.filter(([, value]) => value !== undefined && value !== null && value !== '').map(([label, value]) =>
    <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
}

export function CatalogActions({ kind, name, details, edit, remove, onDeleted, extra, detailsClassName, editLabel }: {
  kind: CatalogRecordKind; name: string; details: ReactNode; edit?: string | (() => void);
  remove?: () => void | Promise<void>; related?: ReactNode; onDeleted?: () => void; extra?: ReactNode; detailsClassName?: string; editLabel?: string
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
        title={t('Delete ' + entity, 'حذف ' + entity)}
        description={<AdminDeleteDescription entity={entity} name={name} detail={t(...deletionMessages[kind])} />}
        confirmLabel={t('Delete', 'حذف')} cancelLabel={t('Cancel', 'إلغاء')}
        dir={locale === 'ar' ? 'rtl' : 'ltr'} pendingLabel={t('Deleting…', 'جارٍ الحذف…')}
        className="admin-confirm-dialog--delete"
        errorMessage={error => error instanceof Error ? translateAdminError(locale, error.message) : t('Deletion failed.', 'تعذّر الحذف.')}
        onConfirm={async () => { await remove(); onDeleted?.() }} />}
      {extra}
    </AdminRowActions>
    {view && <CatalogDialog title={name} className={detailsClassName ?? 'admin-detail-dialog'} onClose={() => setView(false)}
      footer={edit ? () => typeof edit === 'string'
        ? <Link className="q-button q-button--primary" href={edit}>{editLabel ?? t('Edit', 'تعديل')}</Link>
        : <Button type="button" onClick={() => { setView(false); edit() }}>{editLabel ?? t('Edit', 'تعديل')}</Button> : undefined}>
      {details}
    </CatalogDialog>}
  </>
}

export function CatalogSection({ title, create, createLabel, children }: { title: string; create?: () => void; createLabel?: string; children: ReactNode }) {
  const t = useCatalogText()
  return <section className="panel stack">
    <div className="admin-page-heading"><h2>{title}</h2>
      {create && <IconAction icon="add" label={createLabel ?? t('Create', 'إنشاء')} text={createLabel ?? t('Create', 'إنشاء')} variant="primary" tooltip={false} onClick={create} />}
    </div>
    {children}
  </section>
}

export function CatalogTable<T>({ title, rows, identify, name, headers = [], cells, actions, filter, filters }: {
  title: string; rows: T[]; identify: (row: T) => string; name: (row: T) => ReactNode;
  headers?: string[]; cells?: (row: T) => ReactNode[]; actions: (row: T) => ReactNode; filter?: (row: T, query: string) => boolean; filters?: ReactNode
}) {
  const t = useCatalogText()
  const locale = useAdminLocale()
  const [query, setQuery] = useState('')
  const needle = query.trim().toLocaleLowerCase()
  const visible = filter && needle ? rows.filter(row => filter(row, needle)) : rows
  return <>
    {filter && <div className="admin-table-toolbar"><AdminTableSearch label={t('Search records', 'ابحث في السجلات')}
      placeholder={t('Search records', 'ابحث في السجلات')} value={query} onChange={setQuery} />{filters}
      <span className="admin-table-count" role="status">{new Intl.NumberFormat(locale).format(visible.length)}</span></div>}
    {visible.length ? <div className="panel scroll admin-table"><table>
      <caption>{title}</caption><thead><tr><th scope="col">{t('Name', 'الاسم')}</th>
        {headers.map(header => <th scope="col" key={header}>{header}</th>)}<th scope="col">{t('More', 'المزيد')}</th></tr></thead>
      <tbody>{visible.map(row => <tr key={identify(row)}><th scope="row">{name(row)}</th>
        {cells?.(row).map((cell, index) => <td key={index}>{cell}</td>)}<td>{actions(row)}</td>
      </tr>)}</tbody>
    </table></div> : <p role="status">{t('No matching records.', 'لا توجد سجلات مطابقة.')}</p>}
  </>
}
