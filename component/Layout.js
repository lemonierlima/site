import Head from 'next/head'
import Link from 'next/link'
import { useRouter } from 'next/router'
import { getContent, site } from '../lib/portfolio'

export function PageHead({ title, description }) {
  const router = useRouter()
  const path = (router.asPath || '/').split(/[?#]/)[0]
  const canonical = site.url + (router.locale === 'pt-BR' ? '/pt-BR' : '') + (path === '/' ? '' : path)
  const english = site.url + (path === '/' ? '' : path)
  const portuguese = site.url + '/pt-BR' + (path === '/' ? '' : path)
  const pageTitle = title ? title + ' | ' + site.name : site.name + ' | Senior Software Engineer'
  return <Head>
    <title>{pageTitle}</title>
    <meta name="description" content={description} />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="theme-color" content="#101a2b" />
    <link rel="icon" href="/images/favicon.ico" />
    <link rel="canonical" href={canonical} />
    <link rel="alternate" hrefLang="en" href={english} />
    <link rel="alternate" hrefLang="pt-BR" href={portuguese} />
    <link rel="alternate" hrefLang="x-default" href={english} />
    <meta property="og:type" content="website" />
    <meta property="og:title" content={pageTitle} />
    <meta property="og:description" content={description} />
    <meta property="og:url" content={canonical} />
    <meta property="og:image" content={site.url + '/images/photo1649723204.jpeg'} />
    <meta name="twitter:card" content="summary" />
  </Head>
}

export default function Layout({ children }) {
  const router = useRouter(), t = getContent(router.locale)
  const nav = ['engineering','architecture','data-ai','cases','about']
  const current = router.asPath.split(/[?#]/)[0]
  return <>
    <a className="skip-link" href="#main">{t.lang === 'en' ? 'Skip to content' : 'Ir para o conteúdo'}</a>
    <header className="header">
      <div className="shell header-inner">
        <Link href="/" className="brand notranslate" translate="no" aria-label={site.name + ' — ' + t.labels.home}>
          <img src="/images/photo1649723204.jpeg" alt="" width="38" height="38" />
          <span>{site.name}</span>
        </Link>
        <nav aria-label={t.lang === 'en' ? 'Main navigation' : 'Navegação principal'} className="navigation">
          {nav.map(key=><Link href={'/'+key} key={key} aria-current={current === '/'+key || current.startsWith('/'+key+'/') ? 'page' : undefined}>{t.nav[key]}</Link>)}
        </nav>
        <div className="header-actions">
          <div className="language-switch" aria-label={t.labels.language}>
            <Link aria-current={router.locale === 'en' ? 'page' : undefined} href={router.asPath} locale="en" lang="en">EN</Link>
            <Link aria-current={router.locale === 'pt-BR' ? 'page' : undefined} href={router.asPath} locale="pt-BR" lang="pt-BR">PT</Link>
          </div>
          <Link href="/contact" className="button small primary">{t.nav.contact} <span aria-hidden="true" className="arrow-icon"></span></Link>
        </div>
      </div>
    </header>
    <main id="main">{children}</main>
    <footer className="footer">
      <div className="shell footer-inner">
        <div><Link href="/" className="footer-name notranslate" translate="no">{site.name}</Link><p>{t.labels.footer}</p></div>
        <div className="footer-links"><a href={site.linkedin}>LinkedIn</a><a href={site.github}>GitHub</a><Link href="/contact">{t.nav.contact}</Link></div>
        <p className="footer-copy notranslate" translate="no">© {new Date().getFullYear()} {site.name}</p>
      </div>
    </footer>
  </>
}
