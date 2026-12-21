import {Injectable} from '@nestjs/common'
import {AsyncLocalStorage} from 'node:async_hooks'
import {ServerResponse, IncomingMessage} from 'node:http'
import {ROOT_CONTEXT, Span, SpanKind, SpanStatusCode, trace} from '@opentelemetry/api'
import {NodeTracerProvider, BatchSpanProcessor, AlwaysOnSampler} from '@opentelemetry/sdk-trace-node'
import {OTLPTraceExporter} from '@opentelemetry/exporter-trace-otlp-http'
import {Registry,Histogram} from 'prom-client'

@Injectable()
export class Telemetry {
  registry=new Registry()
  private duration=new Histogram({
    registers:[this.registry],name:'ledger_http_duration_seconds',
    help:'Completed statement requests, including database pool wait',
    labelNames:['status'],buckets:[.001,.005,.01,.025,.05,.1,.25,.5,1,5]
  })
  private parent=new AsyncLocalStorage<Span>()
  private provider=new NodeTracerProvider({sampler:new AlwaysOnSampler(),spanProcessors:
    process.env.OTEL_EXPORTER_OTLP_TRACES_ENDPOINT?
      [new BatchSpanProcessor(new OTLPTraceExporter({url:process.env.OTEL_EXPORTER_OTLP_TRACES_ENDPOINT}))]:[]})
  private tracer=this.provider.getTracer('ledger-api')
  async onModuleDestroy(){await this.provider.forceFlush();return this.provider.shutdown()}

  observe=(req:IncomingMessage,res:ServerResponse,next:()=>void)=>{
    if(req.method!=='GET'||req.url?.split('?')[0]!=='/v1/statement')return next()
    const end=this.duration.startTimer()
    const span=this.tracer.startSpan('GET /v1/statement',{kind:SpanKind.SERVER})
    res.setHeader('X-Trace-Id',span.spanContext().traceId)
    res.setHeader('Cache-Control','no-store')
    res.once('close',()=>{
      end({status:res.writableFinished?String(res.statusCode):'aborted'})
      span.setAttribute('http.response.status_code',res.statusCode)
      if(!res.writableFinished||res.statusCode>=500)span.setStatus({code:SpanStatusCode.ERROR})
      span.end()
    })
    this.parent.run(span,next)
  }
  async database<T>(work:()=>Promise<T>){
    const parent=this.parent.getStore()
    if(!parent)return work()
    const span=this.tracer.startSpan('SELECT ledger',{kind:SpanKind.CLIENT},
      trace.setSpan(ROOT_CONTEXT,parent))
    try{return await work()}
    catch(error){span.setStatus({code:SpanStatusCode.ERROR});throw error}
    finally{span.end()}
  }
}
