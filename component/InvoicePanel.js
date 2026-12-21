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
  </section>
}
