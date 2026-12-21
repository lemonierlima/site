import io, os, hashlib, subprocess, json
from typing import Literal
from contextlib import asynccontextmanager
from fastapi import FastAPI, HTTPException, Request
from starlette.concurrency import run_in_threadpool
from pydantic import BaseModel, Field
import psycopg, httpx
from psycopg.types.json import Jsonb
from minio import Minio
from engine import read_image

bucket='invoices'
def db():
    return psycopg.connect(os.environ['DATABASE_URL'])

@asynccontextmanager
async def lifespan(app):
    global store
    store=Minio(os.getenv('S3_ENDPOINT','objects:5000'),region='us-east-1',access_key=os.environ['ACCESS'],secret_key=os.environ['SECRET'],secure=False)
    if not store.bucket_exists(bucket):
        store.make_bucket(bucket)
    with db() as c:
        c.execute("""CREATE TABLE IF NOT EXISTS docs(
          id text primary key, result jsonb not null, created timestamptz default now());
          CREATE TABLE IF NOT EXISTS decisions(
          id text primary key references docs, decision text, reason text, recorded timestamptz default now())""")
    yield

app=FastAPI(title='Invoice review lab',lifespan=lifespan)

def ingest(data):
    key=hashlib.sha256(data).hexdigest()
    with db() as c:
        old=c.execute('SELECT result FROM docs WHERE id=%s',(key,)).fetchone()
        if old:
            return dict(id=key,**old[0])
        try:
            result=read_image(data)
        except (ValueError,OSError,subprocess.SubprocessError):
            raise HTTPException(422,'Unreadable image')
        store.put_object(bucket,key,io.BytesIO(data),len(data))
        c.execute('INSERT INTO docs VALUES (%s,%s) ON CONFLICT DO NOTHING',(key,Jsonb(result)))
        return dict(id=key,**result)

@app.post('/invoices')
async def upload(request:Request):
    data=bytearray()
    async for chunk in request.stream():
        if len(data)+len(chunk)>2000000:
            raise HTTPException(413)
        data.extend(chunk)
    return await run_in_threadpool(ingest,bytes(data))

@app.get('/review')
def queue():
    with db() as c:
        return [dict(id=k,**r) for k,r in c.execute("""SELECT id,result FROM docs LEFT JOIN decisions USING(id)
          WHERE decision IS NULL AND result->>'route'='review' ORDER BY created LIMIT 100""")]

class Decision(BaseModel):
    decision:Literal['confirmed','rejected']
    reason:str=Field(min_length=3,max_length=300)

@app.post('/review/{key}')
def decide(key:str, item:Decision):
    with db() as c:
        saved=c.execute("""INSERT INTO decisions(id,decision,reason)
          SELECT id,%s,%s FROM docs WHERE id=%s AND result->>'route'='review'
          ON CONFLICT DO NOTHING RETURNING id""",(item.decision,item.reason,key)).fetchone()
        if not saved:
            raise HTTPException(409,'Not pending')
        return item

@app.get('/invoices/{key}')
def detail(key:str):
    with db() as c:
        row=c.execute("""SELECT result,decision,reason,recorded FROM docs LEFT JOIN decisions USING(id)
          WHERE id=%s""",(key,)).fetchone()
        if not row:
            raise HTTPException(404)
        return dict(**row[0],decision=row[1],reason=row[2],recorded=row[3])

@app.post('/explain/{key}')
def explain(key:str):
    flags=detail(key)['flags']
    model=os.getenv('OLLAMA_MODEL')
    if not model:
        raise HTTPException(503,'Optional local model disabled')
    try:
        reply=httpx.post('http://ollama:11434/api/generate',timeout=60,json={
          'model':model,'stream':False,'prompt':'Explain these invoice checks to a reviewer in one sentence. Do not infer any values. Flags: '+json.dumps(flags)})
        return {'advisory':reply.raise_for_status().json()['response']}
    except (httpx.HTTPError,ValueError,KeyError):
        raise HTTPException(503,'Model unavailable')
