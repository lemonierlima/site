import InvoicePanel from './InvoicePanel'
import LedgerPanel from './LedgerPanel'
import Link from 'next/link'
import { useRouter } from 'next/router'
import { getContent, site, routes } from '../lib/portfolio'
import { PageHead } from './Layout'
import CaseLab, { CaseGraphic, caseInsight } from './CaseLab'

export function useContent() {
  const { locale } = useRouter()
  return getContent(locale)
}

export function MetricVisual({ t, index, compact = false }) {
  const c = t.cases[index]
  return <div className={'metric-visual' + (compact ? ' compact' : '')}>
    {index === 0 ? <>
      <div className="metric-top"><div><p>{c.detail}</p><strong>{c.metric}</strong></div><span className="metric-unit">{t.nav.engineering}</span></div>
      <div className="latency-bar"><div className="bar-label"><span>{t.labels.before}</span><b>{t.lang==='pt-BR'?'~5.000 ms':'~5,000 ms'}</b></div><div className="bar-track"><div className="bar-fill old" style={{width:'100%'}}/></div></div>
      <div className="latency-bar"><div className="bar-label"><span>{t.labels.after}</span><b>{'<500 ms'}</b></div><div className="bar-track"><div className="bar-fill" style={{width:'10%'}}/></div></div>
    </> : <>
      <div className="metric-top"><div><p>{c.detail}</p><strong>{c.metric}</strong></div><span className="metric-unit">{c.category}</span></div>
      <p className="result-note">{c.outcome}</p>
    </>}
  </div>
}
export function CaseCard({ t, index }) {
  const c = t.cases[index]
  return <article className="case-card">
    <div className="case-card-head"><p className="card-overline">{c.category}</p><span className="case-card-metric">{c.metric}</span><p className="case-card-detail">{c.detail}</p></div>
    <CaseGraphic t={t} index={index}/>
    <h3>{c.title}</h3>
    <p>{c.outcome}</p>
    <Link className="text-link" href={'/cases/'+c.slug}>{t.labels.details} <span aria-hidden="true" className="arrow-icon"></span></Link>
  </article>
}
export function ProfileCard({ t, id }) {
  const p=t.profiles[id]
  return <article className="expertise-card">
    <span className={'profile-icon '+id} aria-hidden="true">{id==='engineering' ? '</>' : id==='architecture' ? '⌘' : '✦'}</span>
    <h3>{p.title}</h3>
    <p>{p.short}</p>
    <div className="tag-row">{p.skills.slice(0,3).map(s=><span className="skill-tag" key={s}>{s}</span>)}</div>
    <Link className="text-link" href={'/'+id}>{t.home.expertiseLabel} <span aria-hidden="true" className="arrow-icon"></span></Link>
  </article>
}
export function ContactBanner({ t }) {
  return <section className="contact-banner shell">
    <div><h2>{t.home.contactTitle}</h2><p>{t.home.contactCopy}</p></div>
    <Link className="button primary" href="/contact">{t.home.contactLink} <span aria-hidden="true" className="arrow-icon"></span></Link>
  </section>
}
export function PageIntro({title,description,eyebrow}) {
  return <section className="shell page-intro"><p className="eyebrow">{eyebrow}</p><h1>{title}</h1><p className="lead">{description}</p></section>
}
export function ProfilePage({ id }) {
  const t=useContent(),p=t.profiles[id], c=t.cases.find(x=>x.slug===p.case)
  return <>
    <PageHead title={p.target} description={p.summary}/>
    <PageIntro title={p.title} description={p.summary} eyebrow={p.target}/>
    <section className="shell profile-grid">
      <div className="panel">
        <h2>{t.lang==='en'?'Areas of focus':'Áreas de atuação'}</h2>
        <ul className="check-list">{p.focus.map(item=><li key={item}>{item}</li>)}</ul>
        <h2 className="subheading">{t.labels.approach}</h2>
        <ol className="principles">{p.approach.map(item=><li key={item}>{item}</li>)}</ol>
      </div>
      <aside className="panel skills-panel">
        <h2>{t.labels.skills}</h2>
        <div className="tag-row">{p.skills.map(s=><span className="skill-tag" key={s}>{s}</span>)}</div>
        <Link className="button primary full" href={'/resume/'+id}>{t.labels.viewResume} <span aria-hidden="true" className="arrow-icon"></span></Link>
      </aside>
    </section>
    <section className="shell section"><div className="section-header"><h2>{t.labels.results}</h2></div>
      <div className={'case-grid '+(p.metrics.length===1?'single':'two')}>{p.metrics.map(i=><CaseCard key={i} t={t} index={i}/>)}</div>
      <p className="fine-print">{t.labels.disclaimer}</p>
    </section>
    <ContactBanner t={t}/>
  </>
}
export function CaseDetail({ slug }) {
  const t=useContent(), index=t.cases.findIndex(c=>c.slug===slug), c=t.cases[index]
  if(!c)return null
  const insight=caseInsight(t,index), pt=t.lang==='pt-BR'
  return <>
    <PageHead title={c.title} description={c.outcome}/>
    <section className="shell case-hero">
      <div className="case-hero-copy">
        <Link className="text-link back" href="/cases">{t.labels.back}</Link>
        <p className="eyebrow">{c.category}</p><h1>{c.title}</h1><p className="lead">{c.outcome}</p>
        <a className="button primary" href="#interactive-case">{pt?'Experimentar demonstração':'Try the interactive demo'} <span aria-hidden="true" className="arrow-icon"/></a>
      </div>
      <div className="case-hero-result">
        <p className="card-overline">{t.labels.outcome}</p>
        <strong>{c.metric}</strong><h2>{c.detail}</h2>
        <CaseGraphic t={t} index={index}/>
        <p>{c.interpretation}</p>
      </div>
    </section>
    <section className="shell case-strategy">
      <div><h2>{pt?'Valor para o negócio':'Business value'}</h2><p>{insight.business}</p></div>
      <div><h2>{pt?'Decisão técnica relevante':'Relevant engineering decision'}</h2><p>{insight.decision}</p></div>
    </section>
    <div className="shell case-workspace" id="interactive-case">
      <div style={{minWidth:0}}>
        {index===0 && <LedgerPanel pt={pt}/>}
        {index===1 && <section className="panel ledger">
          <p className="eyebrow">Integration Hub · NestJS · RabbitMQ</p>
          <h2>{pt?'Dez confirmações do mesmo pagamento. Quantos lançamentos?':'Ten confirmations for one payment. How many postings?'}</h2>
          <p>{pt?'O laboratório envia dez requisições simultâneas por cenário. O PostgreSQL guarda o histórico de cada tentativa e impede que a mesma liquidação gere dois lançamentos.':'The lab sends ten concurrent requests per scenario. PostgreSQL records each attempt and prevents duplicate postings for the same settlement.'}</p>
          <p>{pt?'Se o crédito ocorrer e a resposta se perder, o serviço consulta o recibo na nova tentativa. Uma rejeição definitiva aciona o estorno.':'If the reply is lost after credit, the receiver checks its receipt on retry. A final rejection triggers a refund.'}</p><a className="text-link" href="https://github.com/lemonierlima/site/tree/feat/integration-hub/labs/integration-hub">{pt?'Ver arquitetura, código e testes':'Explore architecture, code and tests'} ↗</a>
        </section>}
        {index===2 && <InvoicePanel pt={pt}/>}
        <CaseLab t={t} index={index}/>
      </div>
      <aside className="case-story">
        <div><h2>{t.labels.context}</h2><p>{c.context}</p></div>
        <div><h2>{t.labels.contribution}</h2><p>{c.contribution}</p></div>
        <div><h2>{t.labels.principles}</h2><ul className="check-list">{c.principles.map(p=><li key={p}>{p}</li>)}</ul></div>
        <Link className="text-link" href={'/'+routes[index]}>{t.profiles[routes[index]].title} <span aria-hidden="true" className="arrow-icon"/></Link>
      </aside>
    </div>
    <section className="shell case-more">
      <p className="fine-print">{t.labels.disclaimer}</p>
      <div className="section-header"><h2>{pt?'Explore outros resultados':'Explore other results'}</h2></div>
      <div className="case-grid two">{t.cases.map((item,i)=>i!==index&&<CaseCard key={item.slug} t={t} index={i}/>)}</div>
    </section>
    <ContactBanner t={t}/>
  </>
}

export function ResumePage({ id }) {
  const t=useContent(), p=t.profiles[id], pt=t.lang==='pt-BR'
  return <>
    <PageHead title={p.target+' — '+t.labels.resume} description={p.summary}/>
    <div className="shell resume-toolbar"><Link href={'/'+id} className="text-link">{p.title}</Link><button className="button primary" type="button" onClick={()=>window.print()}>{t.labels.print} </button></div>
    <article className="shell resume">
      <header><h1 className="notranslate" translate="no">{site.name}</h1><p className="resume-title">{p.target}</p><p>Brasília, {pt?'Brasil':'Brazil'} · {t.labels.availability}</p><div className="resume-links"><a href={site.linkedin}>linkedin.com/in/lemonierlima</a> · <a href={site.github}>github.com/lemonierlima</a> · <a href={site.url}>lemonier.com.br</a></div></header>
      <h2>{pt?'Resumo profissional':'Professional summary'}</h2><p>{pt?'Mais de 16 anos de experiência profissional em tecnologia.':'16+ years of professional experience in technology.'} {p.summary}</p>
      <h2>{t.labels.skills}</h2><p>{p.skills.join(' · ')}</p>
      <h2>{t.labels.career}</h2><h3>Caixa Econômica Federal · Senior Software Engineer</h3><p className="resume-date">{t.about.dates}</p><ul>{p.experience.map(x=><li key={x}>{x}</li>)}</ul>
      <h2>{t.labels.results}</h2><ul>{p.metrics.map(i=><li key={i}>{t.cases[i].title}: {t.cases[i].outcome}</li>)}</ul>
      <p className="resume-note">{pt?'Resultados de iniciativas profissionais com participação direta, divulgados de forma anonimizada.':'Results from professional initiatives with direct participation; shared in anonymized form.'}</p>
      <h2>{t.labels.education}</h2><p className="notranslate" translate="no">{t.about.education}</p>
      <h2>{t.labels.languages}</h2><p>{t.about.languages}</p>
    </article>
  </>
}
