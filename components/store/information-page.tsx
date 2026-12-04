import Link from 'next/link'
import { notFound } from 'next/navigation'
import {
  informationCopy as copy, policySlugs, storeInformation, supportSlugs, verifiedSupportDestinations, type StoreInformationSlug,
} from '@/config/store-information'
import { pathFor, storefrontLocale } from '@/lib/catalog/copy'
import { storeInformationMetadata } from '@/lib/catalog/store-information-metadata'
import type { Locale } from '@/lib/catalog/types'

type Props = { params: Promise<{ locale: string }> }

async function resolveLocale(params: Props['params']) {
  const locale = storefrontLocale((await params).locale)
  if (!locale) notFound()
  return locale
}

export function storeInformationRoute(information: StoreInformationSlug) {
  return {
    async generateMetadata({ params }: Props) {
      return storeInformationMetadata(await resolveLocale(params), information)
    },
    async Page({ params }: Props) {
      return <StoreInformationPage locale={await resolveLocale(params)} information={information} />
    },
  }
}

function StoreInformationPage({ locale, information }: { locale: Locale; information: StoreInformationSlug }) {
  const page = storeInformation[information]

  return <div className="store-information">
    <article className="stack">
      <header>
        <h1>{page.title[locale]}</h1>
        {page.section === 'policy' && <p className="muted">{page.summary[locale]}</p>}
      </header>
      {page.section === 'support' && <>
        <section className="panel" aria-labelledby="track-order-heading">
          <h2 id="track-order-heading">{copy.tracking[locale]}</h2>
          <p>{copy.trackingHint[locale]}</p>
          <Link className="button" href={pathFor(locale, '/track')}>{copy.tracking[locale]}</Link>
        </section>
        <section className="panel" aria-labelledby="contact-channels-heading">
          <h2 id="contact-channels-heading">{copy.channels[locale]}</h2>
          {verifiedSupportDestinations.length ? <ul>
            {verifiedSupportDestinations.map(({ href, label }) => <li key={href}><a href={href}>{label[locale]}</a></li>)}
          </ul> : <p className="muted">{copy.channelsPending[locale]}</p>}
        </section>
      </>}
    </article>
    <nav className="panel information-nav" aria-label={copy.help[locale]}>
      <ul>
        {[...supportSlugs, ...policySlugs].map(slug => <li key={slug}>
          <Link href={pathFor(locale, '/' + slug)} aria-current={slug === information ? 'page' : undefined}>
            {storeInformation[slug].title[locale]}
          </Link>
        </li>)}
      </ul>
    </nav>
  </div>
}
