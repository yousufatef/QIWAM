import Image from 'next/image'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { pathFor } from '@/lib/catalog/copy'
import { defaultVariant, inStock, sale } from '@/lib/catalog/rules'
import type { Locale } from '@/lib/catalog/types'
import { listPublicBrands, storefrontCatalog, taxonomy } from '@/server/modules/catalog/service'
import { ProductCard } from './product-card'
import { DepartmentCarousel } from './department-carousel'
import { StoreIcon } from './icons'

const copy = {
  en: {
    heroEyebrow: 'QIWAM · CARE, WELLNESS & EVERYDAY LIFE',
    hero: 'Feel good in your own rhythm',
    description: 'Thoughtful essentials for skin, hair, personal care, active days, and everyday wellbeing.',
    shop: 'Discover the collection', heroAlt: 'A considered skincare ritual in warm natural light',
    categories: 'Shop by category',
    featured: 'Featured products', allProducts: 'View all products',
    offerTitle: 'Skincare, hair care & everyday wellbeing',
    offerDescription: 'Explore personal care, sports nutrition and health essentials.',
    offerCta: 'Explore current offers', discoverCta: 'Explore the collection',
  },
  ar: {
    heroEyebrow: 'قوام · العناية والعافية والحياة اليومية',
    hero: 'عِش يومك بإيقاعك',
    description: 'أساسيات مختارة للعناية بالبشرة والشعر، والعناية الشخصية، والنشاط، والعافية كل يوم.',
    shop: 'اكتشف المجموعة', heroAlt: 'طقوس عناية بالبشرة في ضوء طبيعي دافئ',
    categories: 'تسوّق حسب الفئة',
    featured: 'منتجات مختارة', allProducts: 'عرض كل المنتجات',
    offerTitle: 'العناية بالبشرة والشعر والعافية اليومية',
    offerDescription: 'اكتشف منتجات العناية الشخصية والتغذية الرياضية والصحة والعافية.',
    offerCta: 'اكتشف العروض الحالية', discoverCta: 'اكتشف المجموعة',
  },
}

function HomeSectionHeading({ id, title, children }: { id: string; title: string; children?: ReactNode }) {
  return <header className="home-section-heading">
    <h2 id={id}>{title}</h2>
    {children}
  </header>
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
  const offerProduct = products.find(product => !product.previewOnly && product.variants.some(variant => sale(variant) && inStock(variant)))
  const hasOffers = Boolean(offerProduct)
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
      <HomeSectionHeading id="home-categories-title" title={t.categories} />
      <DepartmentCarousel departments={departments} locale={locale} heading={t.categories} counts={departmentCounts} />
    </section>
    <section className="home-section home-section--offers" aria-labelledby="home-offers-title">
      <div className="home-offers">
        <div className="home-offers-visual">
          <Image src="/brand/qiwam-natural-care.webp"
            alt={locale === 'ar' ? 'منتجات عناية طبيعية مع أوراق نباتية ومناشف وزهرة بيضاء' : 'Natural care products with botanical leaves, towels, and a white flower'}
            width={2400} height={1600} sizes="(max-width: 768px) 100vw, 80vw" />
        </div>
        <div className="home-offers-copy">
          <h2 id="home-offers-title">{t.offerTitle}</h2>
          <p>{t.offerDescription}</p>
          <Link className="home-offers-cta" href={pathFor(locale, hasOffers ? '/offers' : '/products')}>
            {hasOffers ? t.offerCta : t.discoverCta}
          </Link>
        </div>
      </div>
    </section>
    {featured.length > 0 && <section className="home-section" aria-labelledby="home-featured-title">
      <HomeSectionHeading id="home-featured-title" title={t.featured}>
        <Link className="home-section-link" href={pathFor(locale, '/products')}>
          {t.allProducts}
          <StoreIcon name={locale === 'ar' ? 'chevron-left' : 'chevron-right'} />
        </Link>
      </HomeSectionHeading>
      <div className="product-grid">{featured.flatMap(product => {
        const variant = defaultVariant(product.variants)
        return variant ? [<ProductCard key={product.id} product={product} variant={variant} locale={locale} brand={brands.find(brand => brand.slug === product.brand)?.name} />] : []
      })}</div>
    </section>}
  </div>
}
