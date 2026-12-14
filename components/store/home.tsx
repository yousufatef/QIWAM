import Image from 'next/image'
import Link from 'next/link'
import { pathFor } from '@/lib/catalog/copy'
import { eligibleOffers } from '@/lib/catalog/offers'
import { defaultVariant } from '@/lib/catalog/rules'
import type { Locale } from '@/lib/catalog/types'
import { listPublicBrands, storefrontCatalog, taxonomy } from '@/server/modules/catalog/service'
import { ProductCard } from './product-card'
import { DepartmentCarousel } from './department-carousel'
import { OffersSpotlight } from './offers-experience'

const copy = {
  en: {
    heroEyebrow: 'QIWAM · CARE, WELLNESS & EVERYDAY LIFE',
    hero: 'Feel good in your own rhythm',
    description: 'Thoughtful essentials for skin, hair, personal care, active days, and everyday wellbeing.',
    shop: 'Discover the collection', heroAlt: 'A considered skincare ritual in warm natural light',
    categories: 'Shop by category',
    featured: 'Featured products', allProducts: 'View all products',
    offerTitle: 'Thoughtful offers, chosen for you',
    offerDescription: 'Explore current price reductions across the Qiwam collection.',
    offerCta: 'Explore current offers', discoverCta: 'Explore the collection',
  },
  ar: {
    heroEyebrow: 'قوام · العناية والعافية والحياة اليومية',
    hero: 'عِش يومك بإيقاعك',
    description: 'أساسيات مختارة للعناية بالبشرة والشعر، والعناية الشخصية، والنشاط، والعافية كل يوم.',
    shop: 'اكتشف المجموعة', heroAlt: 'طقوس عناية بالبشرة في ضوء طبيعي دافئ',
    categories: 'تسوّق حسب الفئة',
    featured: 'منتجات مختارة', allProducts: 'عرض كل المنتجات',
    offerTitle: '\u0639\u0631\u0648\u0636 \u0645\u062e\u062a\u0627\u0631\u0629 \u0628\u0639\u0646\u0627\u064a\u0629',
    offerDescription: '\u0627\u0643\u062a\u0634\u0641 \u062a\u062e\u0641\u064a\u0636\u0627\u062a \u0627\u0644\u0623\u0633\u0639\u0627\u0631 \u0627\u0644\u062d\u0627\u0644\u064a\u0629 \u0639\u0644\u0649 \u0645\u062c\u0645\u0648\u0639\u0629 \u0642\u0648\u0627\u0645.',
    offerCta: '\u0627\u0643\u062a\u0634\u0641 \u0627\u0644\u0639\u0631\u0648\u0636 \u0627\u0644\u062d\u0627\u0644\u064a\u0629', discoverCta: '\u0627\u0643\u062a\u0634\u0641 \u0627\u0644\u0645\u062c\u0645\u0648\u0639\u0629',
  },
}

export async function Home({ locale }: { locale: Locale }) {
  const catalog = storefrontCatalog()
  const [tree, products, brands] = await Promise.all([taxonomy(), catalog, listPublicBrands(catalog)])
  const t = copy[locale]
  const departments = tree.filter(item => item.active && item.kind === 'department')
  const departmentCounts = Object.fromEntries(departments.map(({ code }) => [code,
    products.filter(product => !product.previewOnly && product.department === code).length]))
  const featured = products.filter(product => product.featured && !product.previewOnly)
    .sort((a, b) => a.sortOrder - b.sortOrder).slice(0, 4)
  const offers = eligibleOffers(products)
  return <div className="home-stack">
    <section className="home-hero" aria-labelledby="home-title">
      <div className="hero-copy">
        <span className="hero-eyebrow">{t.heroEyebrow}</span>
        <h1 id="home-title">{t.hero}</h1>
        <p>{t.description}</p>
        <div className="row hero-actions"><Link className="button hero-cta" href={pathFor(locale, '/products')}>{t.shop}</Link></div>
      </div>
      <Image className="hero-image" src="/brand/qawam-editorial.webp" alt={t.heroAlt} width={1440} height={960}
        sizes="(max-width: 768px) 92vw, (max-width: 1440px) 49vw, 700px" preload />
    </section>
    <section className="home-section" aria-labelledby="home-categories-title">
      <div className="section-heading">
        <h2 id="home-categories-title">{t.categories}</h2>
      </div>
      <DepartmentCarousel departments={departments} locale={locale} heading={t.categories} counts={departmentCounts} />
    </section>
    {offers.length > 0 ? <section className="home-section home-section--offers" aria-labelledby="home-offers-title">
      <div className="section-heading"><h2 id="home-offers-title">{t.offerTitle}</h2>
        <Link href={pathFor(locale, '/offers')}>{t.offerCta}</Link></div>
      <OffersSpotlight offers={offers.slice(0, 4)} locale={locale} />
    </section> : <section className="home-section home-section--offers" aria-labelledby="home-offers-title">
      <div className="section-heading"><h2 id="home-offers-title">{t.offerTitle}</h2></div>
      <p className="home-offers-unavailable">{t.offerDescription} <Link href={pathFor(locale, '/products')}>{t.discoverCta}</Link></p>
    </section>}
    {featured.length > 0 && <section className="home-section" aria-labelledby="home-featured-title">
      <div className="section-heading">
        <h2 id="home-featured-title">{t.featured}</h2>
        <Link href={pathFor(locale, '/products')}>{t.allProducts}</Link>
      </div>
      <div className="product-grid">{featured.flatMap(product => {
        const variant = defaultVariant(product.variants)
        return variant ? [<ProductCard key={product.id} product={product} variant={variant} locale={locale} brand={brands.find(brand => brand.slug === product.brand)?.name} />] : []
      })}</div>
    </section>}
  </div>
}
