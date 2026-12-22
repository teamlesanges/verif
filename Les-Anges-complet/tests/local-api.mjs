import assert from "node:assert/strict"
import fs from 'node:fs'
import {scan} from '../lib/scanner.ts'

const password=fs.readFileSync('.dev.vars','utf8').trim().split('=')[1]
const url='http://127.0.0.1:8787/api/verifications'
let cookie=''
async function call(action,params={},expected=200,session=cookie){
  const res=await fetch(url,{method:'POST',headers:{'X-Anges':'1',...action==='submit'?{origin:'https://romainpirenne583-cloud.github.io','sec-fetch-site':'cross-site'}:{},'Content-Type':'application/json',cookie:session},body:JSON.stringify({action,...params})})
  const data=await res.json()
  assert.equal(res.status,expected,action+' '+(data.error||res.status))
  console.log(action,res.status)
  if(action==='login'&&res.ok){
    const value=res.headers.get("set-cookie")
    assert.match(value,/HttpOnly/)
    cookie=value.split(';')[0]
  }
  return data
}
const files=[new File([''],'GTA5.exe'),new File(['<AccuracySpread value="0.0"/>'],'weapons.meta'),new File([''],'nobush.rpf')]
const report=await scan([{game:'GTA V',files}],()=>{},new AbortController().signal)
assert.equal(report.count,3)
const packet={player:'Test ' + crypto.randomUUID().slice(-8),discord:'@test',report,consent:true}
await call('list',{},401)
await call('submit',{...packet,consent:false},400)
const {id}=await call('submit',packet,201)
await call('detail',{id},401)
await call('review',{id,status:'approved',note:''},401)
await call('delete',{id},401)
await call('login',{password:'invalid-test-password'},401)
await call('login',{password:' '+password+'  '})
const {items}=await call('list',{q:packet.player,status:'flags'})
assert.equal(items.length,1)
assert.equal(items[0].id,id)
const data=await call('detail',{id})
assert.deepEqual(data.report,report)
assert.equal(data.status,'pending')
const review={id,status:'followup',note:'Contrôle de test',reviewed:null}
await call('review',review)
await call('review',review,409)
const detail=await call('detail',{id})
assert.equal(detail.status,'followup')
assert.equal(detail.note,review.note)
await call('delete',{id})
await call('detail',{id},404)
await call('logout')
await call('list',{},401)
console.log('All local API checks passed')
