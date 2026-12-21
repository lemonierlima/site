import Link from 'next/link'
import { PageHead } from '../component/Layout'
import { useContent, CaseCard, MetricVisual, ProfileCard, ContactBanner } from '../component/Portfolio'
import { site, routes } from '../lib/portfolio'

export default function Home() {
  const t=useContent(), h=t.home
  const pt=t.lang==='pt-BR'
  return <>
    <PageHead title={t.role} description={h.intro}/>
    <section className="hero shell">
      <div className="hero-copy">
        <div className="hero-status"><span className="status-dot"/>{h.location}</div>
        <p className="eyebrow"><span className="notranslate" translate="no">{site.name}</span> · {t.role}</p>
        <h1>{pt?<>Engenharia que transforma <span>complexidade em resultados.</span></>:<>Engineering that turns <span>complexity into results.</span></>}</h1>
        <p className="hero-intro">{h.intro}</p>
        <div className="hero-actions"><Link className="button primary" href="/engineering">{h.primary} <span aria-hidden="true" className="arrow-icon"></span></Link><a className="button secondary" href={site.linkedin}>{h.secondary} <span aria-hidden="true" className="arrow-icon"></span></a></div>
        <div className="hero-credentials"><div><b>16+</b><span>{pt?'Anos de experiência':'Years of experience'}</span></div><span className="credential-divider"/><div><b>CAIXA</b><span>{pt?'Serviços financeiros':'Financial services'}</span></div><span className="credential-divider"/><div><b className="notranslate" translate="no">UnB</b><span>{pt?'Mestrado em Economia':'Master’s in Economics'}</span><span className="notranslate" translate="no">{pt?'Universidade de Brasília':'University of Brasília'}</span></div></div>
      </div>
      <div className="proof-panel">
        <div className="proof-head"><span className="terminal-mark" aria-hidden="true"><i/><i/><i/></span><span>{h.proof}</span></div>
        <MetricVisual t={t} index={0}/>
        <div className="mini-metrics">
          {[1,2].map(i=><Link href={'/cases/'+t.cases[i].slug} className="mini-metric" key={i}><b>{t.cases[i].metric}</b><span>{t.cases[i].detail}</span><span className="mini-arrow arrow-icon" aria-hidden="true"></span></Link>)}
        </div>
        <Link className="text-link proof-link" href="/cases">{t.labels.seeAll} <span aria-hidden="true" className="arrow-icon"></span></Link>
      </div>
    </section>
    <section className="shell section expertise-section" id="expertise">
      <div className="section-header"><h2>{h.expertise}</h2><p>{h.expertiseIntro}</p></div>
      <div className="expertise-grid">{routes.map(id=><ProfileCard key={id} t={t} id={id}/>)}</div>
    </section>
    <section className="experience-section">
      <div className="shell experience-inner">
        <div className="experience-heading"><p className="eyebrow">{t.labels.career}</p><h2>{h.about}</h2></div>
        <div><p>{h.aboutIntro}</p><Link className="text-link" href="/about">{h.aboutLink} <span aria-hidden="true" className="arrow-icon"></span></Link></div>
      </div>
    </section>
    <section className="shell section">
      <div className="section-header"><h2>{h.caseTitle}</h2><p>{h.caseIntro}</p></div>
      <div className="case-grid">{t.cases.map((c,i)=><CaseCard key={c.slug} t={t} index={i}/>)}</div>
      <p className="fine-print">{t.labels.disclaimer}</p>
    </section>
    <ContactBanner t={t}/>
  </>
}
