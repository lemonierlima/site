import { ResumePage } from '../../component/Portfolio'
import { routes } from '../../lib/portfolio'
export function getStaticPaths({locales}) { return {paths:locales.flatMap(locale=>routes.map(id=>({params:{id},locale}))),fallback:false} }
export function getStaticProps({params}) { return {props:{id:params.id}} }
export default function Resume({id}) { return <ResumePage id={id}/> }
