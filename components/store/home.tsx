import Image from 'next/image'
import Link from 'next/link'
import { pathFor, ui } from '@/lib/catalog/copy'
import { defaultVariant, inStock, localized, sale } from '@/lib/catalog/rules'
import type { Locale } from '@/lib/catalog/types'
import { listPublicBrands, storefrontCatalog, taxonomy } from '@/server/modules/catalog/service'
import { ProductCard } from './product-card'
import { StoreIcon } from './icons'
import { RecentlyViewed } from './recently-viewed'

const copy = {
  en: {
    hero: 'Care for every day', description: 'Beauty, personal care, and sports nutrition for your daily routine.',
    shop: 'Shop products', heroAlt: 'Wellness and personal care packaging on sunlit stone',
    departments: 'Shop by department', featured: 'Featured products', all: 'View all products',
  },
  ar: {
    hero: 'عناية لكل يوم', description: 'منتجات الجمال والعناية الشخصية والتغذية الرياضية لروتينك اليومي.',
    shop: 'تسوّق المنتجات', heroAlt: 'عبوات للعناية والعافية على حجر مضاء بأشعة الشمس',
    departments: 'تسوّق حسب القسم', featured: 'منتجات مختارة', all: 'عرض كل المنتجات',
  },
}

export async function Home({ locale }: { locale: Locale }) {
  const catalog = storefrontCatalog()
  const [tree, products, brands] = await Promise.all([taxonomy(), catalog, listPublicBrands(catalog)])
  const t = copy[locale]
  const departments = tree.filter(item => item.active && item.kind === 'department')
  const featured = products.filter(product => product.featured && !product.previewOnly)
    .sort((a, b) => a.sortOrder - b.sortOrder).slice(0, 4)
  const hasOffers = products.some(product => !product.previewOnly && product.variants.some(variant => sale(variant) && inStock(variant)))
  return <div className="home-stack">
    <section className="home-hero" aria-labelledby="home-title">
      <div className="hero-copy">
        <h1 id="home-title">{t.hero}</h1>
        <p>{t.description}</p>
        <div className="row hero-actions"><Link className="button hero-cta" href={pathFor(locale, '/products')}>{t.shop}</Link>
          {hasOffers && <Link className="offers-link" href={pathFor(locale, '/offers')}>
            {ui.offers[locale]} <StoreIcon name={locale === 'ar' ? 'chevron-left' : 'chevron-right'} />
          </Link>}</div>
      </div>
      <Image className="hero-image" src="/brand/qawam-editorial.webp" alt={t.heroAlt} width={1440} height={960}
        sizes="(max-width: 768px) 92vw, (max-width: 1440px) 49vw, 700px" preload />
    </section>
    <section aria-labelledby="departments" className="home-section">
      <h2 id="departments">{t.departments}</h2>
      <div className="department-grid">{departments.map(department => <Link className="department-tile" key={department.code}
        data-department={department.code} href={pathFor(locale, '/departments/' + department.code)}>
        <strong>{localized(department.label, locale)}</strong>
        <StoreIcon name={locale === 'ar' ? 'chevron-left' : 'chevron-right'} />
      </Link>)}</div>
    </section>
    {featured.length > 0 && <section className="home-section">
      <div className="section-heading"><h2>{t.featured}</h2><Link href={pathFor(locale, '/products')}>{t.all}</Link></div>
      <div className="product-grid">{featured.flatMap(product => {
        const variant = defaultVariant(product.variants)
        return variant ? [<ProductCard key={product.id} product={product} variant={variant} locale={locale} brand={brands.find(brand => brand.slug === product.brand)?.name} />] : []
      })}</div>
    </section>}
    <RecentlyViewed locale={locale} />
  </div>
}
