import Link from 'next/link'
import { PageHead } from '../component/Layout'
import { PageIntro,useContent } from '../component/Portfolio'
export default function NotFound(){const t=useContent(),pt=t.lang==='pt-BR';return <><PageHead title="404" description="Page not found"/><PageIntro eyebrow="404" title={pt?'Página não encontrada':'Page not found'} description={pt?'Explore o portfólio a partir da página inicial.':'Explore the portfolio from the homepage.'}/><div className="shell section"><Link href="/" className="button primary">{t.labels.home}</Link></div></>}
