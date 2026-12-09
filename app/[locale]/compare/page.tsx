import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Button } from '@/components/shared/button'
import { first, type Query } from '@/components/store/catalog'
import { measure, money, pathFor, storefrontLocale, ui, variantLabel } from '@/lib/catalog/copy'
import { compareCatalog } from '@/lib/catalog/discovery'
import { inStock, localized, servingSize, servings } from '@/lib/catalog/rules'
import { listBrands, storefrontCatalog } from '@/server/modules/catalog/service'
import { QuickAdd } from '@/components/store/bag'
import { RestoreComparison } from '@/components/store/compare-controls'
import { CompareThumbnail } from '@/components/store/compare-thumbnail'

export const dynamic = 'force-dynamic'
export const metadata = { robots: { index: false, follow: true } }

export default async function ComparePage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<Query> }) {
  const locale = storefrontLocale((await params).locale)
  if (!locale) notFound()
  const query = await searchParams
  const [products, brands] = await Promise.all([storefrontCatalog(), listBrands()])
  const a = products.find(product => product.slug === first(query.a))
  const b = products.find(product => product.slug === first(query.b))
  const result = a && b && a.id !== b.id ? compareCatalog(a, b, locale, first(query.aSku), first(query.bSku)) : undefined
  const path = pathFor(locale, '/compare')
  const differences = first(query.diff) === '1'
  const anchorSku = a?.variants.find(variant => variant.sku === first(query.aSku))?.sku
  const leftChoice = locale === 'ar' ? 'المنتج الأول' : 'First product'
  const rightChoice = locale === 'ar' ? 'المنتج الثاني' : 'Second product'
  const winner = locale === 'ar' ? 'الخيار الأفضل' : 'Higher-ranked option'
  const swap = locale === 'ar' ? 'بدّل المنتجين' : 'Swap products'
  const dash = '—'
  const rows: Array<{ name: string; left: string; right: string; winner?: 'a' | 'b' | 'tie' | null }> = []
  if (result && a && b) {
    const { left, right } = result
    rows.push(
      { name: ui.brand[locale], left: localized(brands.find(brand => brand.slug === a.brand)?.name, locale) || dash, right: localized(brands.find(brand => brand.slug === b.brand)?.name, locale) || dash },
      { name: ui.pack[locale], left: measure(left.pack, locale), right: measure(right.pack, locale) },
      { name: ui.price[locale], left: money(left.price, locale), right: money(right.price, locale) },
      { name: ui.availability[locale], left: ui[inStock(left) ? 'inStock' : 'soldOut'][locale], right: ui[inStock(right) ? 'inStock' : 'soldOut'][locale] },
    )
    if (!result.limited && (servingSize(a, left) || servingSize(b, right))) rows.push(
      { name: ui.servingSize[locale], left: localized(servingSize(a, left), locale) || dash, right: localized(servingSize(b, right), locale) || dash },
      { name: ui.servings[locale], left: String(servings(a, left) ?? dash), right: String(servings(b, right) ?? dash) },
    )
    if (result.ppA !== undefined || result.ppB !== undefined) rows.push({
      name: ui.perServing[locale], left: result.ppA === undefined ? dash : money(result.ppA, locale),
      right: result.ppB === undefined ? dash : money(result.ppB, locale), winner: result.servingWinner,
    })
    result.rows.forEach(row => rows.push({
      name: row.label, left: row.a ? measure(row.a, locale) : dash, right: row.b ? measure(row.b, locale) : dash, winner: row.winner,
    }))
    result.properties.forEach(property => rows.push({ name: property.label, left: property.aValue || dash, right: property.bValue || dash }))
  }
  return <div className="stack">
    <h1>{ui.compare[locale]}</h1>
    <form className="panel controls" action={path} key={[a?.slug, b?.slug].join('/')}>
      {anchorSku && <input type="hidden" name="aSku" value={anchorSku} />}
      {([['a', a, leftChoice], ['b', b, rightChoice]] as const).map(([side, product, label]) => <label key={side}>{label}
        <select name={side} defaultValue={product?.slug ?? ''}>
          <option value="">{ui.choose[locale]}</option>
          {products.map(option => <option value={option.slug} key={option.id}>{localized(option.title, locale)}</option>)}
        </select></label>)}
      <Button type="submit">{ui.compare[locale]}</Button>
    </form>
    {!a || !b || !result ? <p>{ui.selectTwo[locale]}</p> : <>
      {!a.previewOnly && !b.previewOnly && <RestoreComparison a={a.slug} b={b.slug} />}
      {result.limited && <p role="status">{ui.limited[locale]}</p>}
      <form className="panel controls" action={path} key={[a.slug, b.slug, result.left.sku, result.right.sku, differences].join('/')}>
        <input type="hidden" name="a" value={a.slug} /><input type="hidden" name="b" value={b.slug} />
        {differences && <input type="hidden" name="diff" value="1" />}
        <label>{localized(a.title, locale)}<select name="aSku" defaultValue={result.left.sku}>{a.variants.map(v => <option value={v.sku} key={v.id}>{variantLabel(v, locale)}</option>)}</select></label>
        <label>{localized(b.title, locale)}<select name="bSku" defaultValue={result.right.sku}>{b.variants.map(v => <option value={v.sku} key={v.id}>{variantLabel(v, locale)}</option>)}</select></label>
        <Button type="submit">{ui.apply[locale]}</Button>
      </form>
      <div className="row"><Link href={path + '?' + new URLSearchParams({ a: a.slug, b: b.slug, aSku: result.left.sku, bSku: result.right.sku, diff: differences ? '0' : '1' })}>{ui[differences ? 'allRows' : 'differences'][locale]}</Link>
        <Link href={path + '?' + new URLSearchParams({ a: b.slug, b: a.slug, aSku: result.right.sku, bSku: result.left.sku, ...(differences ? { diff: '1' } : {}) })}>{swap}</Link></div>
      <div className="panel scroll compare-scroll" role="region" aria-label={ui.compare[locale]} tabIndex={0}><table className="compare-table"><thead><tr><th scope="col">{ui.compare[locale]}</th>
        {([{ product: a, variant: result.left }, { product: b, variant: result.right }]).map(({ product, variant }) =>
          <th scope="col" key={product.id}>
            <Link className="compare-identity" href={pathFor(locale, '/products/' + product.slug) + '?v=' + encodeURIComponent(variant.sku)}>
              <CompareThumbnail src={(variant.images[0] ?? product.images[0])?.url} />
              <span>{localized(product.title, locale)}</span>
            </Link>
          </th>)}
      </tr></thead><tbody>{rows.filter(row => !differences || row.left !== row.right).map((row, index) => <tr key={row.name + index}>
        <th scope="row">{row.name}</th><td className={row.winner === 'a' ? 'winner' : undefined}>{row.left}{row.winner === 'a' && <span className="visually-hidden"> {winner}</span>}</td>
        <td className={row.winner === 'b' ? 'winner' : undefined}>{row.right}{row.winner === 'b' && <span className="visually-hidden"> {winner}</span>}</td>
      </tr>)}</tbody></table></div>
      <div className="row">{([{ product: a, variant: result.left }, { product: b, variant: result.right }]).filter(({ variant }) => inStock(variant))
        .map(({ product, variant }) => <div className="panel" key={variant.id} role="group" aria-label={localized(product.title, locale)}>
          <p>{localized(product.title, locale)} · {variantLabel(variant, locale)}</p>
          <QuickAdd locale={locale} variantId={variant.id} price={variant.price} />
        </div>)}</div>
    </>}
  </div>
}
