import {useState} from 'react'
import report from '../labs/document-intelligence/report.json'

export default function InvoicePanel({pt}){
  const [i,choose]=useState(1)
  const {fields:f,confidence,flags,lines}=report.records[i]
  const money=n=>n==null?'—':(n/100).toLocaleString(pt?'pt-BR':'en-US',{style:'currency',currency:'BRL'})
  const expected=f.TAX==null?null:f.SUBTOTAL+f.TAX
  const labels=pt?['Correta','Total divergente','Imposto ausente']:['Valid','Total mismatch','Missing tax']
  const s=report.summary
  return <section className="panel ledger" style={{minWidth:0}}>
    <p className="eyebrow">Document Intelligence · Tesseract OCR</p>
    <h2>{pt?'Esta fatura precisa de revisão?':'Does this invoice need review?'}</h2>
    <p>{pt?'Explore três leituras gravadas do laboratório.':'Explore three recorded lab examples.'}</p>
    <div className="ledger-tabs">{labels.map((name,n)=><button type="button" key={n} aria-pressed={i===n} onClick={()=>choose(n)}>{name}</button>)}</div>
    <div aria-live="polite">
      <div style={{background:'#f6f2e8',color:'#142133',padding:'20px',borderRadius:8,fontFamily:'monospace'}}>
        <div style={{display:'flex',justifyContent:'space-between',gap:10,flexWrap:'wrap'}}><b>#{f.INVOICE}</b><small>{pt?'FATURA SINTÉTICA':'SYNTHETIC INVOICE'}</small></div>
        {['SUBTOTAL','TAX','TOTAL'].map((k,j)=><div key={k} style={{display:'flex',justifyContent:'space-between',borderTop:j===2?'1px dashed #627080':'none',paddingTop:12}}><span>{pt?['Subtotal','Imposto','Total'][j]:k}</span><b>{money(f[k])}</b></div>)}
      </div>
      <p>{pt?'Menor pontuação do OCR':'Lowest OCR score'} · {confidence}/100</p>
      <strong>{flags.length?(pt?'Revisão humana':'Human review'):(pt?'Valores conferidos':'Amounts match')}</strong>
      <p>{expected==null?(pt?'Sem o imposto, a soma fica em aberto.':'Tax is missing, so the total cannot be verified.'):pt?'Soma esperada de '+money(expected)+'. Diferença de '+money(f.TOTAL-expected)+'.':'Expected '+money(expected)+'. Difference '+money(f.TOTAL-expected)+'.'}</p>
      <details><summary style={{cursor:'pointer'}}>{pt?'Texto reconhecido':'OCR output'}</summary><pre>{lines.join('\n')}</pre></details>
    </div>
    <p className="fine-print">{pt? s.count+' imagens sintéticas de um único modelo. '+s.matched+' conferidas e '+(s.count-s.matched)+' encaminhadas para revisão. A simulação de custos abaixo é independente deste teste.':s.count+' synthetic images from one template. '+s.matched+' matched and '+(s.count-s.matched)+' routed for review. The cost model below is independent of this test.'}</p>
    <a className="text-link" href="https://github.com/lemonierlima/site/tree/feat/document-intelligence/labs/document-intelligence">{pt?'Ver código e resultados':'View code and results'} ↗</a>
    <div style={{borderTop:'1px solid #78899b66',marginTop:32,paddingTop:24}}>
      <p className="eyebrow">SQL Server 2022 · Performance tuning</p>
      <h2>{pt?'Como buscar 50 pendências em um milhão de registros?':'How do you find 50 pending invoices in a million rows?'}</h2>
      <p>{pt?'Ampliei as 30 leituras de OCR para simular uma fila de 20 empresas. Medi o custo de buscar as 50 primeiras pendências de uma empresa em um dia.':'I expanded 30 OCR results into a synthetic queue for 20 companies and measured the cost of fetching one company’s first 50 pending items for a day.'}</p>
      <strong>{pt?'Leituras lógicas na tabela de faturas':'Logical reads on the invoice table'}</strong>
      {[27059,3].map((n,k)=><div key={k} style={{marginTop:16}}>
        <div style={{display:'flex',justifyContent:'space-between',gap:10}}>
          <span>{pt?['Antes','Com índice filtrado'][k]:['Before','With filtered index'][k]}</span>
          <b>{n.toLocaleString(pt?'pt-BR':'en-US')}</b>
        </div>
        <div style={{height:10,background:'#8597af30',borderRadius:6,marginTop:6}}>
          <div style={{height:'100%',width:(100*n/27059)+'%',minWidth:2,background:k?'#16b597':'#7996c0',borderRadius:6}}/>
        </div>
      </div>)}
      <p>{pt?'As mesmas 50 faturas nas duas consultas. A medição conta acessos a páginas de dados, sem medir o tempo de resposta.':'Both queries returned the same 50 invoices. This measures page accesses, not response time.'}</p>
      <details><summary style={{cursor:'pointer'}}>{pt?'Por que o índice funciona?':'Why does the index work?'}</summary>
        <pre style={{overflowX:'auto',fontSize:13}}>{'CREATE INDEX IX_Pending\nON dbo.Inbox (tenant, received, id)\nINCLUDE (invoice, amount)\nWHERE pending = 1;'}</pre>
        <p>{pt?'O índice mantém apenas pendências, na ordem de leitura por empresa. Ele inclui os valores exibidos na fila. Ao concluir cada revisão, o banco também precisa remover a entrada do índice.':'Only pending rows enter the index, ordered by company and arrival. It covers the displayed values. Closing each review also requires removing its index entry.'}</p>
      </details>
      <a className="text-link" href="https://github.com/lemonierlima/site/actions/runs/50805109244/job/156788753311">{pt?'Conferir execução no GitHub':'Inspect the GitHub run'} ↗</a>
    </div>
  </section>
}
