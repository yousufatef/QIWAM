import { notFound } from 'next/navigation'
import { cookies } from 'next/headers'
import { IconAction } from '@/components/store/icons'
import { AdminCatalog } from '@/components/admin/catalog'
import { CatalogManagement } from '@/components/admin/catalog-management'
import { adminCopy, type AdminLocale } from '@/components/admin/copy'
import { adminAreas, type AdminArea } from '@/config/admin-areas'
import { neonDemoBrand, neonFixture } from '@/config/demo'
import { catalogContext } from '@/server/modules/catalog/definitions'
import { adminCatalog, adminProduct, listBrands, publicCatalog, taxonomy } from '@/server/modules/catalog/service'
import { requireAdmin } from '@/server/modules/auth/admin-page'
import { localized, wellness } from '@/lib/catalog/rules'
import { CatalogError } from '@/server/shared/errors'
import type { Image } from '@/lib/catalog/types'

export default async function AdminAreaPage({ params, searchParams }: {
  params: Promise<{ area: string[] }>; searchParams: Promise<{ template?: string | string[] }>;
}) {
  const actor = await requireAdmin()
  const segments = (await params).area
  const [key, code, extra] = segments
  if (!Object.hasOwn(adminAreas, key)) notFound()
  const area = key as AdminArea
  const creating = code === 'create' && extra === 'new' && segments.length === 3
  if (segments.length > 2 && !creating) notFound()
  const locale: AdminLocale = (await cookies()).get('qawam.admin.locale')?.value === 'ar' ? 'ar' : 'en'
  const copy = adminCopy[locale].routes
  const title = copy[area]
  const description = copy[`${area}Description` as keyof typeof copy]
  const [context, tree] = await Promise.all([catalogContext(), taxonomy()])
  if (area === 'departments' || area === 'categories' || area === 'brands' || area === 'attributes') {
    if (creating && actor.role !== 'owner') notFound()
    const rows = area === 'brands' ? (await listBrands()).map(brand => ({
      code: brand.slug, slug: brand.publicSlug, label: brand.name, intro: brand.description ?? undefined, country: brand.country ?? undefined,
      active: brand.active, image: brand.logoImage ?? (brand.logo ? { url: brand.logo, alt: brand.name } satisfies Image : undefined),
    })) : area === 'attributes' ? Object.entries(context.attributes).map(([code, definition]) => ({ code, label: definition.label, definition }))
      : tree.filter(row => row.kind === (area === 'categories' ? 'category' : 'department'))
    if (code && !creating && !rows.some(row => row.code === code)) notFound()
    return <CatalogManagement key={area + ':' + (code ?? '')} area={area} code={creating ? undefined : code}
      rows={rows} tree={tree} context={context} role={actor.role} creating={creating} title={title} />
  }

  if (area !== 'products' && area !== 'inventory' && area !== 'verification') notFound()
  if ((area !== 'products' && creating) || (area === 'inventory' && code)) notFound()
  const editor = area === 'products' && !!code
  const evidence = area === 'verification' && !!code
  const [items, brands, entry, visible, query] = await Promise.all([
    code ? [] : adminCatalog(),
    editor ? listBrands() : [],
    code && !creating ? adminProduct(code).catch((error: unknown) => {
      if (error instanceof CatalogError && error.status === 404) notFound()
      throw error
    }) : undefined,
    editor && !creating ? publicCatalog(code) : [],
    creating ? searchParams : undefined,
  ])
  if (evidence && (!entry || !wellness(entry.product, context))) notFound()
  const editorBrands = brands.filter(brand => entry?.product.demoFixture === neonFixture
    ? brand.slug === entry.product.brand
    : (brand.active || brand.slug === entry?.product.brand) && !neonDemoBrand(brand.slug))
  const heading = entry ? localized(entry.product.title, locale) || title : creating ? copy.newProduct : title
  const editorHeading = editor ? {
    title: heading, description, backHref: '/admin/' + area, backLabel: copy.back,
    cancelLabel: adminCopy[locale].shell.cancel,
  } : undefined
  return <div className={code ? 'stack admin-fullscreen' : 'stack'}>
    {evidence && <IconAction icon="chevron-left" href="/admin/verification" label={copy.back} text={copy.back} tooltip={false} />}
    {!editorHeading && <div className="admin-page-heading"><div><h1>{heading}</h1>{!code && <p>{description}</p>}</div>
      {area === 'products' && <IconAction icon="add" label={copy.create} text={copy.create} tooltip={false}
        variant="primary" href="/admin/products/create/new" />}
    </div>}
    <AdminCatalog key={area + ':' + (code ?? '')} initial={items} brands={editorBrands} tree={tree} role={actor.role}
      context={context} heading={editorHeading} area={editor ? 'editor' : evidence ? 'evidence' : area} initialEntry={entry}
      isNew={creating} storefrontVisible={visible.length > 0} template={typeof query?.template === 'string' ? query.template : undefined} />
  </div>
}
