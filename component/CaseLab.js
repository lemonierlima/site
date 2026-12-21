import { useState } from 'react'

const english = [
  { title:'See how latency compounds', lead:'Change the number of sequential API calls to examine the cumulative wait at the reported before and after reference times.', value:'Sequential requests', before:'Before · 5 s/request', after:'After · 0.5 s/request', benefit:'Illustrative time saved', note:'Sequential model only: no concurrency, network overhead or load effects. The after value uses 500 ms as a conservative reference, not a measured benchmark.', impact:'Faster response', business:'Less waiting in workflows that depend on an API.', decision:'Diagnose bottlenecks before adding capacity.'},
  { title:'Explore an integration failure', lead:'Choose a scenario to see how a conceptual message-based integration can isolate failures and protect the workflow.', value:'Delivery scenario', options:['Normal delivery','Transient failure','Persistent failure'], source:'Source system', queue:'Message broker', consumer:'Consumer service', destination:'Target system', retry:'Retry queue', dead:'Dead-letter queue', statuses:['Delivered','Recovered after retry','Isolated for review'], explanations:['The consumer processes the message and the target receives it.','A bounded retry can recover from a temporary failure without requiring the source to resend.','After bounded retries, the message is isolated for investigation rather than retried indefinitely.'], note:'Conceptual example of reliable messaging; not the actual architecture or a count of systems shown.', impact:'Integration at scale', business:'Clearer boundaries and failure isolation between dependent systems.', decision:'Design for recovery, observability and explicit contracts.'},
  { title:'Model the economics of automation', lead:'Adjust a hypothetical monthly operating cost and see the effect of the reported reduction reference.', value:'Hypothetical baseline / month (USD)', before:'Baseline cost', after:'Modeled cost', benefit:'Modeled monthly savings', note:'Uses a fixed 60% reduction as an illustration. USD amounts are hypothetical, not disclosed project costs or a forecast. Model and review costs must be assessed in a real implementation.', impact:'Operational efficiency', business:'Potential to redirect document-processing effort to higher-value tasks.', decision:'Evaluate quality, cost and human validation together.'},
]
const portuguese = [
  { title:'Veja como a latência se acumula', lead:'Altere o número de chamadas sequenciais de API para visualizar a espera acumulada com os tempos de referência antes e depois.', value:'Requisições sequenciais', before:'Antes · 5 s/requisição', after:'Depois · 0,5 s/requisição', benefit:'Tempo poupado no modelo', note:'Modelo sequencial: sem concorrência, overhead de rede ou efeitos de carga. O valor posterior usa 500 ms como referência conservadora, não um benchmark medido.', impact:'Agilidade nas respostas', business:'Menos espera em fluxos que dependem de APIs.', decision:'Diagnosticar gargalos antes de ampliar capacidade.'},
  { title:'Explore uma falha de integração', lead:'Escolha um cenário para visualizar como uma integração conceitual por mensagens pode isolar falhas e proteger o fluxo.', value:'Cenário de entrega', options:['Entrega normal','Falha transitória','Falha persistente'], source:'Sistema de origem', queue:'Mensageria', consumer:'Serviço consumidor', destination:'Sistema de destino', retry:'Fila de retentativas', dead:'Fila de falhas (DLQ)', statuses:['Entregue','Recuperado após retentativa','Isolado para análise'], explanations:['O consumidor processa a mensagem e o destino a recebe.','Retentativas limitadas podem recuperar uma falha temporária sem exigir reenvio pelo sistema de origem.','Após retentativas limitadas, a mensagem é isolada para investigação, evitando novas tentativas indefinidas.'], note:'Exemplo conceitual de mensageria confiável; não é a arquitetura real nem representa a quantidade de sistemas envolvidos.', impact:'Integração em escala', business:'Limites mais claros e isolamento de falhas entre sistemas dependentes.', decision:'Projetar para recuperação, observabilidade e contratos explícitos.'},
  { title:'Modele a economia da automação', lead:'Ajuste um custo operacional mensal hipotético e veja o efeito da referência de redução informada.', value:'Custo mensal hipotético (USD)', before:'Custo inicial', after:'Custo simulado', benefit:'Economia mensal simulada', note:'Usa uma redução fixa de 60% como ilustração. Os valores em dólares são hipotéticos, não custos divulgados do projeto nem previsão. Custos de modelo e revisão exigem avaliação em uma implementação real.', impact:'Eficiência operacional', business:'Potencial de redirecionar esforços de análise documental a atividades de maior valor.', decision:'Avaliar qualidade, custo e validação humana em conjunto.'},
]

export function caseInsight(t,index) {return (t.lang==='en'?english:portuguese)[index]}

export function CaseGraphic({t,index}) {
  const pt=t.lang==='pt-BR'
  if(index===0)return <div className="case-graphic latency-graphic" role="img" aria-label={pt?'Tempo antes: aproximadamente 5 segundos. Depois: menos de 0,5 segundo.':'Before: approximately 5 seconds. After: less than 0.5 seconds.'}>
    <div className="graphic-row"><span>{t.labels.before}</span><b>~5 s</b></div><div className="graphic-track"><i className="before-fill" style={{width:'100%'}}/></div>
    <div className="graphic-row"><span>{t.labels.after}</span><b>{pt?'<0,5 s':'<0.5 s'}</b></div><div className="graphic-track"><i style={{width:'10%'}}/></div>
  </div>
  if(index===1)return <div className="case-graphic mesh-graphic" role="img" aria-label={pt?'Visual conceitual: múltiplos sistemas conectados por integrações':'Conceptual visual: multiple systems connected by integrations'}>
    <div className="mesh-column">{[0,1,2].map(i=><i key={i}/>)}</div><div className="mesh-links"><i/><i/><i/></div><div className="mesh-core"><span>API</span><i/></div><div className="mesh-links reverse"><i/><i/><i/></div><div className="mesh-column">{[0,1,2].map(i=><i key={i}/>)}</div>
  </div>
  return <div className="case-graphic cost-graphic" role="img" aria-label={pt?'Custo relativo: 40% permanece, cerca de 60% reduzido.':'Relative cost: 40% remains, about 60% reduced.'}><div className="cost-split"><div className="remaining" style={{width:'40%'}}>40%</div><div className="saved" style={{width:'60%'}}>~60%</div></div><div className="cost-legend"><span><i/>{pt?'Custo restante':'Remaining cost'}</span><span><i/>{pt?'Redução':'Reduction'}</span></div></div>
}
function Comparison({t,copy,before,after,format,amount}) {
  return <div className="comparison-results" aria-live="polite">
    <div className="model-bars"><div className="graphic-row"><span>{copy.before}</span><strong>{format(before)}</strong></div><div className="graphic-track"><i className="before-fill" style={{width:'100%'}}/></div><div className="graphic-row"><span>{copy.after}</span><strong>{format(after)}</strong></div><div className="graphic-track"><i style={{width:100*after/before+'%'}}/></div></div>
    <div className="model-benefit"><span>{copy.benefit}</span><strong data-testid="model-result">{format(amount)}</strong><span>{t.lang==='en'?'Illustrative calculation':'Cálculo ilustrativo'}</span></div>
  </div>
}
function NumberModel({t,index,copy}) {
  const latency=index===0, pt=t.lang==='pt-BR', [value,setValue]=useState(latency?20:10000)
  const format=n=>latency?new Intl.NumberFormat(t.lang,{maximumFractionDigits:1}).format(n)+' s':new Intl.NumberFormat(t.lang,{style:'currency',currency:'USD',maximumFractionDigits:0}).format(n)
  const before=latency?value*5:value, after=latency?value*.5:value*.4
  const min=latency?1:1000,max=latency?100:50000,step=latency?1:1000
  return <><div className="model-input"><label htmlFor="model-range">{copy.value}</label><output htmlFor="model-range">{latency?value:format(value)}</output><input id="model-range" type="range" min={min} max={max} step={step} value={value} onChange={e=>setValue(Number(e.target.value))}/><div className="range-limits"><span>{latency?min:format(min)}</span><span>{latency?max:format(max)}</span></div></div><Comparison t={t} copy={copy} before={before} after={after} amount={before-after} format={format}/></>
}
function IntegrationModel({copy,t}) {
  const [scenario,setScenario]=useState(0)
  const [amount,setAmount]=useState(10000)
  const pt=t.lang==='pt-BR'
  const money=n=>n.toLocaleString(t.lang,{style:'currency',currency:'BRL',maximumFractionDigits:0})
  return <>
    <div className="model-input"><label htmlFor="transfer">{pt?'Transferência simulada':'Simulated transfer'}</label><output>{money(amount)}</output><input id="transfer" type="range" min="100" max="20000" step="100" value={amount} onChange={e=>setAmount(Number(e.target.value))}/></div>
    <fieldset className="scenario-chooser"><legend>{copy.value}</legend><div>{copy.options.map((name,i)=><label key={name} className={scenario===i?'selected':''}><input type="radio" name="delivery-scenario" value={i} checked={scenario===i} onChange={()=>setScenario(i)}/><span>{name}</span></label>)}</div></fieldset>
    <div className={'flow-diagram scenario-'+scenario}>
      <div className="flow-main">{[copy.source,copy.queue,copy.consumer,copy.destination].map((n,i)=><div className={'flow-step '+(i===3&&scenario===2?'inactive':'')} key={n}><span className="node-indicator" aria-hidden="true"/>{n}</div>)}</div>
      <div className="flow-branches"><div className={'flow-branch '+(scenario!==0?'active':'')}><span className="node-indicator" aria-hidden="true"/>{copy.retry}</div><div className={'flow-branch '+(scenario===2?'active failure':'')}><span className="node-indicator" aria-hidden="true"/>{copy.dead}</div></div>
    </div>
    <div className={'scenario-result scenario-'+scenario} role="status"><strong data-testid="model-result">{copy.statuses[scenario]}</strong><p>{copy.explanations[scenario]}</p>
      <p style={{marginTop:12}}>{t.lang==='en'?'Expected in Integration Hub':'Resultado esperado no Integration Hub'}</p>
      <strong>{t.lang==='en'?['1 attempt · 1 posting','2 attempts · 1 posting','3 attempts · 0 postings · DLQ'][scenario]:['1 tentativa · 1 lançamento','2 tentativas · 1 lançamento','3 tentativas · 0 lançamentos · DLQ'][scenario]}</strong></div>
    <section className="model-benefit" style={{marginTop:16}}>
      <span>{pt?'Conciliação após a reserva':'Reconciliation after reservation'}</span>
      {[[pt?'Origem':'Source',-amount],[scenario===2?(pt?'Estorno na origem':'Refund to source'):(pt?'Crédito no destino':'Destination credit'),amount],[pt?'Diferença':'Difference',0]].map(([name,n])=><div key={name} className="graphic-row"><span>{name}</span><b>{money(n)}</b></div>)}
      <span>{scenario===2?(pt?'O estorno libera a reserva após três rejeições.':'Three rejections trigger a refund.'):(pt?'Dez confirmações repetidas geram um único crédito.':'Ten duplicate submissions yield a single credit.')}</span>
    </section>
  </>
}
export default function CaseLab({t,index}) {
  const copy=caseInsight(t,index)
  return <section className="case-lab" aria-labelledby="lab-title">
    <div className="lab-heading"><p className="eyebrow">{t.lang==='en'?'Interactive concept model':'Modelo conceitual interativo'}</p><h2 id="lab-title">{copy.title}</h2><p>{copy.lead}</p></div>
    {index===1?<IntegrationModel key={t.lang} t={t} copy={copy}/>:<NumberModel key={index} t={t} index={index} copy={copy}/>}
    <p className="lab-note">{copy.note}</p>
  </section>
}
