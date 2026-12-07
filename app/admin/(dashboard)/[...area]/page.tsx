import { notFound } from 'next/navigation'
import { IconAction } from '@/components/store/icons'
import { AdminCatalog } from '@/components/admin/catalog'
import { adminAreas, type AdminArea } from '@/config/admin-areas'
import { adminCatalog, adminProduct, categoryAssignments, listBrands, taxonomy } from '@/server/modules/catalog/service'
import { requireAdmin } from '@/server/modules/auth/admin-page'
import { wellness } from '@/lib/catalog/rules'
import { CatalogError } from '@/server/shared/errors'
import { cookies } from 'next/headers'
import { adminCopy, type AdminLocale } from '@/components/admin/copy'
import { localized } from '@/lib/catalog/rules'

export default async function AdminAreaPage({ params, searchParams }: {
  params: Promise<{ area: string[] }>; searchParams: Promise<{ template?: string | string[] }>;
}) {
  const actor = await requireAdmin()
  const segments = (await params).area
  const [key, slug, extra] = segments
  const isNew = key === 'products' && slug === 'create' && extra === 'new' && segments.length === 3
  if (!Object.hasOwn(adminAreas, key) || (extra && !isNew) || (slug && key !== 'products' && key !== 'verification')) notFound()
  const area = key as AdminArea
  if (area === 'attributes' && actor.role !== 'owner') notFound()
  const isEditor = area === 'products' && Boolean(slug)
  const isVerification = area === 'verification' && Boolean(slug)
  const template = isNew ? (await searchParams).template : undefined
  const [items, assignments, brands, tree, entry] = await Promise.all([
    !slug && (area === 'products' || area === 'inventory' || area === 'verification') ? adminCatalog() : [],
    isEditor || area === 'attributes' ? categoryAssignments() : {},
    area === 'brands' || isEditor ? listBrands() : [],
    area === 'departments' || area === 'categories' || (area === 'products' && !slug) ? taxonomy() : [],
    slug && !isNew ? adminProduct(slug).catch((error: unknown) => {
      if (error instanceof CatalogError && error.status === 404) notFound()
      throw error
    }) : undefined,
  ])
  if (isVerification && (!entry || !wellness(entry.product))) notFound()
  const locale: AdminLocale = (await cookies()).get('qawam.admin.locale')?.value === 'ar' ? 'ar' : 'en'
  const copy = adminCopy[locale].routes
  const title = copy[area]
  const description = copy[`${area}Description` as keyof typeof copy]
  const heading = isEditor || isVerification ? localized(entry?.product.title, locale) || (isNew ? copy.newProduct : title) : title
  return <div className="stack">
    {slug && <IconAction icon="chevron-left" href={'/admin/' + area} label={`${copy.back} ${title}`} text={title}
      tooltip={false} variant="quiet" className="admin-back icon-action--previous" />}
    <div className="admin-page-heading"><div><h1>{heading}</h1>
      {!slug && <p>{description}</p>}</div>
      {area === 'products' && !slug && <IconAction icon="add" label={copy.newProduct} text={copy.newProduct} tooltip={false}
        variant="primary" href="/admin/products/create/new" />}
    </div>
    <AdminCatalog key={area + ':' + (slug ?? '')} initial={items} assignments={assignments} brands={brands} tree={tree} role={actor.role}
      area={isEditor ? 'editor' : isVerification ? 'evidence' : area} initialEntry={entry} isNew={isNew}
      template={typeof template === 'string' ? template : undefined} />
  </div>
}
