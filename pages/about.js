import Link from 'next/link'
import { PageHead } from '../component/Layout'
import { PageIntro, ContactBanner, useContent } from '../component/Portfolio'
export default function About() {
  const t=useContent(), a=t.about
  return <><PageHead title={a.title} description={a.summary}/><PageIntro eyebrow={t.role} title={a.title} description={a.summary}/><section className="shell profile-grid"><article className="panel article"><h2>{t.labels.career}</h2><h3>{a.career}</h3><p className="fine-print">{a.dates}</p><p>{a.description}</p><p>{a.intro}</p><Link href="/cases" className="text-link">{t.labels.seeAll}</Link></article><aside className="panel"><img className="about-avatar" src="/images/photo1649723204.jpeg" alt={t.lang==='en'?'Original illustrated avatar of Lemonier Lima':'Avatar ilustrado original de Lemonier Lima'} width="88" height="88"/><h2>{t.labels.education}</h2><p className="notranslate" translate="no">{a.education}</p><h2 className="subheading">{t.labels.languages}</h2><p>{a.languages}</p></aside></section><ContactBanner t={t}/></>
}
