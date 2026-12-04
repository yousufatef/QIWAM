import Image from 'next/image'
import Link from 'next/link'
import { categories } from '@/config/catalog'
import { pathFor } from '@/lib/catalog/copy'
import { defaultVariant, localized, sale } from '@/lib/catalog/rules'
import type { Locale } from '@/lib/catalog/types'
import { listBrands, storefrontCatalog, taxonomy } from '@/server/modules/catalog/service'
import { ProductCard } from './product-card'

const copy = {
  en: {
    hero: 'Wellness for the way you live.',
    description: 'Shop sports supplements, skincare, hair care and everyday essentials in one place.',
    shop: 'Explore the catalog', browse: 'Browse departments', heroAlt: 'Wellness and personal care packaging on sunlit stone',
    departments: 'Shop by department', categories: 'Featured categories', featured: 'Featured products', all: 'View all products',
    empty: 'Our product collection is being prepared. Explore the departments in the meantime.',
    offers: 'Find offers', offerBody: 'Explore current offers on available products.', brands: 'Shop by brand',
    trust: [['Know what you’re buying', 'See pack sizes and product details before choosing.'], ['Compare your options', 'View prices and relevant product details side by side.'], ['Shop in your language', 'Browse the whole store in Arabic or English.']],
  },
  ar: {
    hero: 'العافية على طريقتك.',
    description: 'تسوق المكملات الرياضية ومنتجات العناية بالبشرة والشعر واحتياجاتك اليومية في مكان واحد.',
    shop: 'تصفح الكتالوج', browse: 'تصفح الأقسام', heroAlt: 'عبوات للعناية والعافية على حجر مضاء بأشعة الشمس',
    departments: 'تسوق حسب القسم', categories: 'فئات مختارة', featured: 'منتجات مختارة', all: 'عرض كل المنتجات',
    empty: 'نعمل على تجهيز مجموعة المنتجات. يمكنك تصفح الأقسام في الوقت الحالي.',
    offers: 'تصفح العروض', offerBody: 'اكتشف العروض الحالية على المنتجات المتوفرة.', brands: 'تسوق حسب العلامة التجارية',
    trust: [['اعرف تفاصيل اختيارك', 'اطّلع على أحجام العبوات وتفاصيل المنتجات قبل الاختيار.'], ['قارن بين الخيارات', 'اعرض الأسعار والتفاصيل المهمة جنبًا إلى جنب.'], ['تسوق بلغتك', 'تصفح المتجر بالكامل بالعربية أو الإنجليزية.']],
  },
}

const departmentMarks: Record<string, string> = {
  'sports-supplements': '↗', skincare: '✧', 'hair-care': '≈', 'personal-care': '◒', 'health-wellness': '+',
}
const featuredCategories = ['protein-powders', 'facial-sunscreens', 'shampoo', 'body-cleansing', 'vitamins-multivitamins']

export async function Home({ locale }: { locale: Locale }) {
  const [tree, products, brands] = await Promise.all([taxonomy(), storefrontCatalog(), listBrands()])
  const t = copy[locale]
  const departments = tree.filter(item => item.active && item.kind === 'department')
  const visibleCategories = featuredCategories.flatMap(code => {
    const category = tree.find(item => item.active && item.kind === 'category' && item.code === code)
    return category && departments.some(department => department.code === categories[code]?.department) ? [category] : []
  })
  const featured = [...products].sort((a, b) => Number(b.featured) - Number(a.featured) || a.sortOrder - b.sortOrder).slice(0, 8)
  const visibleBrands = brands.filter(brand => products.some(product => product.brand === brand.slug))
  const hasOffers = products.some(product => product.variants.some(sale))
  return <div className="home-stack">
    <section className="home-hero" aria-labelledby="home-title">
      <div className="hero-copy">
        <h1 id="home-title">{t.hero}</h1>
        <p>{t.description}</p>
        <div className="row"><Link className="button hero-cta" href={pathFor(locale, '/products')}>{t.shop}</Link>
          <a href="#departments">{t.browse} <span aria-hidden="true">↓</span></a></div>
      </div>
      <Image className="hero-image" src="/brand/qawam-editorial.webp" alt={t.heroAlt} width={1440} height={960}
        sizes="(max-width: 700px) 90vw, 58vw" preload />
    </section>
    <section aria-labelledby="departments" className="home-section">
      <h2 id="departments">{t.departments}</h2>
      <div className="department-grid">{departments.map(department => <Link className="department-tile" key={department.code}
        data-department={department.code} href={pathFor(locale, '/departments/' + department.code)}>
        <span className="department-icon" aria-hidden="true">{departmentMarks[department.code] ?? '+'}</span>
        <strong>{localized(department.label, locale)}</strong>
        <span className="direction-arrow" aria-hidden="true">→</span>
      </Link>)}</div>
    </section>
    {visibleCategories.length > 0 && <section className="home-section">
      <h2>{t.categories}</h2>
      <div className="category-strip">{visibleCategories.map(category => <Link key={category.code} href={pathFor(locale, '/categories/' + category.code)}>
        {localized(category.label, locale)} <span className="direction-arrow" aria-hidden="true">→</span>
      </Link>)}</div>
    </section>}
    <section className="home-section">
      <div className="section-heading"><h2>{t.featured}</h2><Link href={pathFor(locale, '/products')}>{t.all}</Link></div>
      {featured.length ? <div className="product-grid">{featured.flatMap(product => {
        const variant = defaultVariant(product.variants)
        return variant ? [<ProductCard key={product.id} product={product} variant={variant} locale={locale} brand={brands.find(brand => brand.slug === product.brand)?.name} />] : []
      })}</div> : <div className="empty-state"><p>{t.empty}</p><Link className="button secondary" href="#departments">{t.browse}</Link></div>}
    </section>
    {hasOffers && <section className="offers-band">
      <div><h2>{t.offers}</h2><p>{t.offerBody}</p></div>
      <Link className="button" href={pathFor(locale, '/offers')}>{t.offers}</Link>
    </section>}
    {visibleBrands.length > 0 && <section className="home-section">
      <h2>{t.brands}</h2>
      <div className="category-strip">{visibleBrands.map(brand => <Link key={brand.slug} href={pathFor(locale, '/brands/' + brand.slug)}>{localized(brand.name, locale)}</Link>)}</div>
    </section>}
    <div className="trust-grid">{t.trust.map(([heading, detail]) => <section key={heading}><h3>{heading}</h3><p>{detail}</p></section>)}</div>
  </div>
}
