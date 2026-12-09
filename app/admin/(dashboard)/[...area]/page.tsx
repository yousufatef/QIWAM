import { notFound } from 'next/navigation'
import { IconAction } from '@/components/store/icons'
import { AdminCatalog } from '@/components/admin/catalog'
import { adminAreas, type AdminArea } from '@/config/admin-areas'
import { categories } from '@/config/catalog'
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
  if (!Object.hasOwn(adminAreas, key)) notFound()
  const area = key as AdminArea
  const isNewProduct = area === 'products' && slug === 'create' && extra === 'new' && segments.length === 3
  const isNewBrand = area === 'brands' && slug === 'create' && extra === 'new' && segments.length === 3
  const isProductEditor = area === 'products' && Boolean(slug) && segments.length === 2
  const isVerification = area === 'verification' && Boolean(slug) && segments.length === 2
  const isTaxonomyEditor = (area === 'categories' || area === 'departments') && Boolean(slug) && segments.length === 2
  const isBrandEditor = area === 'brands' && Boolean(slug) && segments.length === 2
  const isAttributeEditor = area === 'attributes' && Boolean(slug) && segments.length === 2
  const known = segments.length === 1 || isNewProduct || isNewBrand || isProductEditor || isVerification || isTaxonomyEditor || isBrandEditor || isAttributeEditor
  if (!known) notFound()
  if (area === 'attributes' && actor.role !== 'owner') notFound()
  if (isAttributeEditor && (!Object.hasOwn(categories, slug) || categories[slug].optional.length === 0)) notFound()
  const isEditor = isProductEditor || isNewProduct
  const template = isNewProduct ? (await searchParams).template : undefined
  const [items, assignments, brands, tree, entry] = await Promise.all([
    !slug && (area === 'products' || area === 'inventory' || area === 'verification') ? adminCatalog() : [],
    isEditor || area === 'attributes' ? categoryAssignments() : {},
    area === 'brands' || isEditor ? listBrands() : [],
    area === 'departments' || area === 'categories' || area === 'attributes' || (area === 'products' && !slug) ? taxonomy() : [],
    (isProductEditor || isVerification) && slug ? adminProduct(slug).catch((error: unknown) => {
      if (error instanceof CatalogError && error.status === 404) notFound()
      throw error
    }) : undefined,
  ])
  if (isAttributeEditor && !tree.some(item => item.kind === 'category' && item.code === slug)) notFound()
  if (isVerification && (!entry || !wellness(entry.product))) notFound()
  const taxonomyRecord = isTaxonomyEditor ? tree.find(item => item.kind === (area === 'departments' ? 'department' : 'category') && item.code === slug) : undefined
  if (isTaxonomyEditor && !taxonomyRecord) notFound()
  const brandRecord = isBrandEditor ? brands.find(item => item.slug === slug) : undefined
  if (isBrandEditor && !brandRecord) notFound()
  const locale: AdminLocale = (await cookies()).get('qawam.admin.locale')?.value === 'ar' ? 'ar' : 'en'
  const copy = adminCopy[locale].routes
  const title = copy[area]
  const description = copy[`${area}Description` as keyof typeof copy]
  const formPage = Boolean(slug)
  const catalogArea = isEditor ? 'editor' : isVerification ? 'evidence' : isTaxonomyEditor ? 'taxonomy' : isNewBrand || isBrandEditor ? 'brand' : isAttributeEditor ? 'attribute' : area
  const heading = isEditor || isVerification ? localized(entry?.product.title, locale) || (isNewProduct ? copy.newProduct : title)
    : isTaxonomyEditor && taxonomyRecord ? localized(taxonomyRecord.label, locale) || title
    : isNewBrand ? copy.newBrand
    : isBrandEditor && brandRecord ? localized(brandRecord.name, locale) || title
    : isAttributeEditor ? categories[slug].label[locale]
    : title
  return <div className={formPage ? 'stack admin-fullscreen' : 'stack'}>
    {slug && <IconAction icon="chevron-left" href={'/admin/' + area} label={`${copy.back} ${title}`} text={title}
      tooltip={false} variant="quiet" className="admin-back icon-action--previous" />}
    <div className="admin-page-heading"><div><h1>{heading}</h1>
      {!slug && <p>{description}</p>}</div>
      {area === 'products' && !slug && <IconAction icon="add" label={copy.create} text={copy.create} tooltip={false}
        variant="primary" href="/admin/products/create/new" />}
      {area === 'brands' && !slug && <IconAction icon="add" label={copy.create} text={copy.create} tooltip={false}
        variant="primary" href="/admin/brands/create/new" />}
    </div>
    <AdminCatalog key={area + ':' + (slug ?? '') + ':' + (extra ?? '')} initial={items} assignments={assignments} brands={brands} tree={tree} role={actor.role}
      area={catalogArea} initialEntry={entry} isNew={isNewProduct} taxonomyRecord={taxonomyRecord} brandRecord={brandRecord}
      attributeCategory={isAttributeEditor ? slug : undefined}
      template={typeof template === 'string' ? template : undefined} />
  </div>
}
