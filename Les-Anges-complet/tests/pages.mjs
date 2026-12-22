import assert from 'node:assert/strict'
const url='http://127.0.0.1:8787/api/verifications'
const origin='https://romainpirenne583-cloud.github.io'
const headers={origin,'X-Anges':'1','Content-Type':'application/json','Sec-Fetch-Site':'cross-site'}
const preflight={'Access-Control-Request-Method':'POST','Access-Control-Request-Headers':'content-type,x-anges'}
for (const allowed of [true,false]){
  const r=await fetch(url,{method:'OPTIONS',headers:{...preflight,origin:allowed?origin:'https://example.org'}})
  assert.equal(r.status,allowed?204:403)
  assert.equal(r.headers.get('access-control-allow-origin'),allowed?origin:null)
}
for (const action of ['list','login','review','delete','logout','detail','submit']){
  const r=await fetch(url,{method:'POST',headers,body:JSON.stringify({action})})
  assert.equal(r.status,action==='submit'?400:403)
  assert.equal(r.headers.get('access-control-allow-origin'),origin)
  assert.equal(r.headers.has('access-control-allow-credentials'),false)
}
console.log("Origine GitHub vérifiée, actions de gestion inaccessibles.")
