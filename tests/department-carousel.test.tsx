import { renderToStaticMarkup } from 'react-dom/server'
import type { AnchorHTMLAttributes, ImgHTMLAttributes } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { DepartmentCarousel, departmentAutoScrollOptions, departmentEmblaOptions } from '../components/store/department-carousel'
import type { TaxonomyRecord } from '../lib/catalog/types'

vi.mock('next/link', () => ({
  default: ({ href, children, ...props }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) =>
    <a href={href} {...props}>{children}</a>,
}))
vi.mock('next/image', () => ({
  default: (props: ImgHTMLAttributes<HTMLImageElement>) => <img {...props} />,
}))
vi.mock('@/lib/catalog/copy', () => import('../lib/catalog/copy'))
vi.mock('@/lib/catalog/rules', () => import('../lib/catalog/rules'))

const departments: TaxonomyRecord[] = [
  { code: 'skincare', kind: 'department', label: { en: 'Skin care', ar: 'العناية بالبشرة' }, sortOrder: 0, active: true },
  { code: 'hair-care', kind: 'department', label: { en: 'Hair care', ar: 'العناية بالشعر' }, sortOrder: 1, active: true },
]

describe('department carousel', () => {
  it('configures a looping Embla carousel with locale aware direction', () => {
    expect(departmentEmblaOptions('en')).toMatchObject({ direction: 'ltr', loop: true, slidesToScroll: 1 })
    expect(departmentEmblaOptions('ar')).toMatchObject({ direction: 'rtl', loop: true, slidesToScroll: 1 })
  })

  it('uses slow continuous forward auto scroll without autoplaying before preferences are checked', () => {
    expect(departmentAutoScrollOptions()).toMatchObject({
      direction: 'forward', speed: 0.8, playOnInit: false, stopOnInteraction: true,
    })
  })

  it('renders RTL direction and visual duplicate slides outside the accessible tab order', () => {
    const html = renderToStaticMarkup(
      <DepartmentCarousel departments={departments} locale="ar" heading="تسوّق حسب القسم" counts={{}} />,
    )

    expect(html).toContain('class="department-viewport"')
    expect(html).toContain('dir="rtl"')
    expect(html.match(/class="department-slide"/g)).toHaveLength(departments.length * 2)
    expect(html.match(/class="department-slide" aria-hidden="true"/g)).toHaveLength(departments.length)
    expect(html.match(/tabindex="-1"/g)).toHaveLength(departments.length)
    expect(html).toContain('aria-label="الأقسام السابقة"')
    expect(html).toContain('aria-label="الأقسام التالية"')
  })
})
