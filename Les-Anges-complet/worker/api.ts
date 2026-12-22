import { env } from 'cloudflare:workers'
import { z } from 'zod'
import { and, desc, eq, lt, gt, like, or, sql } from 'drizzle-orm'
import { getDb } from '@/db'
import { reports, sessions, limits } from '@/db/schema'
import { statuses, pageSize } from '@/lib/report'
import { label,schema } from '@/lib/validation'

const input = z.object({
  player:label.refine(v=>v.length<=40&&v.length>=2),
  discord:z.union([z.literal(''), label.refine(v=>v.length<=40)]),
  consent:z.literal(true),
  report:schema
})
const json=(data:unknown,status=200,cookie?:string)=>Response.json(data,{status,headers:{
  'Cache-Control':'private, no-store', 'X-Content-Type-Options':'nosniff',
  ...(cookie?{'Set-Cookie':cookie}:{})
}})
const fail=(error:string,status=400)=>json({error},status)
const encode = (s:string)=>new TextEncoder().encode(s)
async function hash(value:string) {
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',encode(value))), b=>b.toString(16).padStart(2,'0')).join('')
}
async function matches(a:string,b:string) {
  const x = await hash(a), y = await hash(b)
  let diff=0
  for(let i=0;i<64;i++) diff |= x.charCodeAt(i)^y.charCodeAt(i)
  return diff===0
}
const uuid=()=>crypto.randomUUID().replaceAll('-','')
const recordId=/^LA-[A-F0-9]{12}$/
const ttl=7200
const retention=30*24*3600*1000
// Only report submissions from the team's public GitHub Pages site are accepted.
const playerOrigin='https://romainpirenne583-cloud.github.io'
const corsHeaders={
  'Access-Control-Allow-Origin':playerOrigin,
  'Access-Control-Allow-Methods':'POST',
  'Access-Control-Allow-Headers':'Content-Type, X-Anges',
  'Access-Control-Max-Age':'600',
  'Vary':'Origin'
}
export function OPTIONS(request:Request){
  if(request.headers.get('origin')!==playerOrigin || request.headers.get('access-control-request-method')!=='POST')
    return new Response(null,{status:403})
  return new Response(null,{status:204,headers:corsHeaders})
}
export async function POST(request:Request){
  const fromPages=request.headers.get('origin')===playerOrigin
  const result=await handle(request,fromPages)
  if(fromPages) for(const [key,value] of Object.entries(corsHeaders)) result.headers.set(key,value)
  return result
}
async function handle(request:Request,fromPages:boolean) {
  const h=request.headers, now=Date.now()
  if((!fromPages && h.get('sec-fetch-site')==='cross-site') || h.get('x-anges')!=='1' || !h.get('content-type')?.startsWith('application/json')) return fail('Requête refusée.',403)
  if(Number(h.get('content-length'))>60000) return fail('Rapport trop volumineux.',413)
  let body
  try{
    const raw=await request.text()
    if(raw.length>60000) return fail('Rapport trop volumineux.',413)
    body=JSON.parse(raw)
    if(!body || typeof body.action!=='string') return fail('Requête invalide.')
  }catch{return fail('Format invalide.')}
  try {
    const db=getDb()
    const {action}=body
    if(fromPages && action!=='submit')return fail('Action réservée au portail gérant.',403)
    const secret=env.MANAGER_PASSWORD
    const identity=h.get('cf-connecting-ip')||'shared'
    const secure = !['localhost','127.0.0.1'].includes(new URL(request.url).hostname)
    const cookie=(value:string)=> 'la_staff='+value+'; Path=/; HttpOnly; SameSite=Lax; Max-Age='+(value?ttl:0)+(secure?'; Secure':'')
    const token=h.get('cookie')?.match(/(?:^|;\s*)la_staff=([0-9a-f]{64})(?:;|$)/)?.[1]
    const sessionId=(value:string)=>hash(value+'|'+identity+'|'+secret)
    if(action==='logout') {
      if(token) await db.delete(sessions).where(eq(sessions.id,await sessionId(token)))
      return json({ok:true},200,cookie(''))
    }
    if(!secret) return fail('Accès temporairement indisponible. Le gérant doit configurer le serveur.',503)
    if (action==='login'||action==='submit'){
      const key=await hash(action+'|'+identity+'|'+secret)
      const expires=now+10*60*1000
      const [limit]=await db.insert(limits).values({key,expires,hits:1}).onConflictDoUpdate({target:limits.key,set:{
        hits:sql`CASE WHEN ${limits.expires} <= ${now} THEN 1 ELSE ${limits.hits}+1 END`,
        expires:sql`CASE WHEN ${limits.expires} <= ${now} THEN ${expires} ELSE ${limits.expires} END`
      }}).returning()
      if (limit.hits > (action==='login'?8:15)) return fail('Trop de tentatives. Réessaie dans quelques minutes.',429)
      await db.batch([db.delete(limits).where(lt(limits.expires,now)),db.delete(sessions).where(lt(sessions.expires,now)),db.delete(reports).where(lt(reports.created,now-retention))])
      if(action==='login'){
        if(typeof body.password!=='string'||body.password.length>256||!await matches(body.password.trim(),secret)) return fail('Mot de passe incorrect.',401)
        const value=uuid()+uuid()
        await db.batch([db.insert(sessions).values({id:await sessionId(value),expires:now+ttl*1000}),db.delete(limits).where(eq(limits.key,key))])
        return json({ok:true},200,cookie(value))
      }
      const parsed=input.safeParse(body)
      if(!parsed.success) return fail('Rapport incomplet. Vérifie ton pseudo et les dossiers choisis.')
      const {player,discord,report}=parsed.data
      const id='LA-'+uuid().slice(0,12).toUpperCase()
      await db.insert(reports).values({id,player,discord,created:now,report:JSON.stringify(report),count:report.count})
      return json({id},201)
    }
    if(!token || !(await db.select().from(sessions).where(and(eq(sessions.id,await sessionId(token)),gt(sessions.expires,now))).get())) return fail('Connecte-toi pour accéder aux rapports.',401)
    const recent=gt(reports.created,now-retention)
    if(action==='list'){
      const q=typeof body.q==='string'?body.q.trim().replace(/[%_]/g,'').slice(0,50):''
      const pattern='%'+q+'%'
      const filter=and(recent,q?or(like(reports.player,pattern),like(reports.discord,pattern),like(reports.id,pattern)):undefined,
        Object.hasOwn(statuses,body.status)?eq(reports.status,body.status):undefined,
        body.status==='flags'?gt(reports.count,0):undefined)
      const page=Number.isInteger(body.page)&&body.page>=0&&body.page<100000?body.page:0
      const rows=await db.select({id:reports.id,player:reports.player,discord:reports.discord,created:reports.created,count:reports.count,status:reports.status})
        .from(reports).where(filter).orderBy(desc(reports.created)).limit(pageSize+1).offset(page*pageSize)
      return json({items:rows.slice(0,pageSize),more:rows.length>pageSize})
    }
    if(typeof body.id!=='string'||!recordId.test(body.id))return fail('Référence invalide.')
    const filter=and(eq(reports.id,body.id),recent)
    if(action==='delete'){
      await db.delete(reports).where(filter)
      return json({ok:true})
    }
    if(action==='review'){
      if(typeof body.status!=='string'||!Object.hasOwn(statuses,body.status)||typeof body.note!=='string'||body.note.length>1000)return fail('Décision ou note invalide.')
      const changed=await db.update(reports).set({status:body.status,note:body.note.trim(),reviewed:now})
        .where(and(filter,sql`${reports.reviewed} is ${typeof body.reviewed==='number'?body.reviewed:null}`)).returning({id:reports.id})
      if(!changed.length)return fail('Ce rapport a changé. Rouvre-le avant de le modifier.',409)
    }else if(action!=='detail')return fail('Action inconnue.')
    const row=await db.select().from(reports).where(filter).get()
    return row?json({...row,report:JSON.parse(row.report)}):fail('Rapport introuvable ou expiré.',404)
  } catch {
    return fail('Service indisponible. Réessaie dans un instant.',503)
  }
}
