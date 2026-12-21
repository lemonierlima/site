import Link from 'next/link'
import { PageHead } from '../component/Layout'
import { PageIntro, useContent } from '../component/Portfolio'
import { site,routes } from '../lib/portfolio'
export default function Contact(){
  const t=useContent(), c=t.contact
  return <><PageHead title={t.nav.contact} description={c.intro}/><PageIntro eyebrow={t.labels.availability} title={c.title} description={c.intro}/><section className="shell contact-grid">
    <a href={site.linkedin} className="contact-card"><div className="contact-icon">in</div><div><h2>{c.linkedin}</h2><p>{c.linkedinNote}</p></div><span aria-hidden="true" className="arrow-icon"></span></a>
    <a href={site.github} className="contact-card"><div className="contact-icon">GH</div><div><h2>{c.github}</h2><p>{c.githubNote}</p></div><span aria-hidden="true" className="arrow-icon"></span></a>
  </section><section className="shell section contact-profiles"><h2>{t.labels.skillsHeading}</h2><div className="tag-row">{routes.map(id=><Link className="skill-tag" key={id} href={'/'+id}>{t.profiles[id].title}</Link>)}</div><p className="fine-print">{c.noForm}</p></section></>
}
