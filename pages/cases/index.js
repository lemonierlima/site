import { PageHead } from '../../component/Layout'
import { PageIntro, CaseCard, ContactBanner, useContent } from '../../component/Portfolio'
export default function Cases() {
  const t=useContent()
  return <><PageHead title={t.nav.cases} description={t.home.caseIntro}/><PageIntro eyebrow={t.home.proof} title={t.home.caseTitle} description={t.home.caseIntro}/><section className="shell section"><div className="case-grid">{t.cases.map((c,i)=><CaseCard t={t} index={i} key={c.slug}/>)}</div><p className="fine-print">{t.labels.disclaimer}</p></section><ContactBanner t={t}/></>
}
