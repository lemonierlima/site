import { CaseDetail } from '../../component/Portfolio'
import { caseSlugs } from '../../lib/portfolio'
export function getStaticPaths({ locales }) {
  return { paths: locales.flatMap(locale=>caseSlugs.map(slug=>({params:{slug},locale}))), fallback:false }
}
export function getStaticProps({params}) { return { props:{slug:params.slug} } }
export default function Case({slug}) { return <CaseDetail slug={slug}/> }
