import { useState } from 'react'
import sample from '../labs/ledger-api/server/sample.json'

export default function LedgerPanel({pt}){
  const [clients,select]=useState(24)
  const [scan,index]=sample.phases.filter(row=>row.clients===clients)
  const fmt=n=>n.toLocaleString(pt?'pt-BR':'en-US')
  return <section className="panel ledger">
    <p className="eyebrow">NestJS · PostgreSQL {sample.postgres}</p>
    <h2>{pt?'Extratos sob carga':'Account statements under load'}</h2>
    <p>{pt?'250 mil lançamentos sintéticos, 8 conexões e 400 consultas por cenário. Selecione o número de clientes simultâneos.':'250,000 synthetic entries, 8 connections and 400 queries per scenario. Select concurrent clients.'}</p>
    <div className="ledger-tabs">{[1,8,24].map(n=><button type="button" key={n} aria-pressed={n===clients} onClick={()=>select(n)}>{n} {pt?'cliente':'client'}{n===1?'':'s'}</button>)}</div>
    <div aria-live="polite">
      <strong>{fmt(Math.round((1-index.p95/scan.p95)*1000)/10)}% {pt?'menos latência no p95':'lower p95 latency'}</strong>
      {[scan,index].map(r=><div className="latency-bar" key={String(r.indexed)}>
        <div className="bar-label"><span>{r.indexed?(pt?'Com índice':'Indexed'):(pt?'Sem índice composto':'Baseline')}</span><b>{fmt(r.p95)} ms</b></div>
        <div className="bar-track"><div className={r.indexed?'bar-fill':'bar-fill old'} style={{width:r.p95/scan.p95*100+'%'}}/></div>
      </div>)}
      <p>{fmt(scan.rps)} → {fmt(index.rps)} {pt?'requisições/s':'requests/s'}</p>
    </div>
    <p className="fine-print">{pt?'Execução local gravada. Respostas idênticas nas seis condições. O resultado profissional acima é independente.':'Recorded local run. Matching responses in all six conditions. The professional outcome above is separate.'}</p>
    <a className="text-link" href="https://github.com/lemonierlima/site/tree/feat/professional-portfolio-2026/labs/ledger-api/server">{pt?'Ver código, testes e planos de execução':'View code, tests and execution plans'} ↗</a>
  </section>
}
