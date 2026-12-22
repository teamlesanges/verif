import {OPTIONS, POST} from './api'
import {initialize} from '../db'

export default {
  async fetch(request,env){
    const path=new URL(request.url).pathname
    if(path==='/api/verifications'){
      if(request.method==='OPTIONS')return OPTIONS(request)
      if(request.method!=='POST')return new Response(null,{status:405,headers:{Allow:'OPTIONS, POST'}})
      await initialize()
      return POST(request)
    }
    const asset=await env.ASSETS.fetch(request)
    const result=new Response(asset.body,asset)
    result.headers.set('X-Content-Type-Options','nosniff')
    result.headers.set('X-Frame-Options','DENY')
    result.headers.set('Referrer-Policy','no-referrer')
    result.headers.set('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'; form-action 'self'")
    return result
  },
  async scheduled(_event,env){
    await initialize()
    const now=Date.now()
    await env.DB.batch([
      env.DB.prepare('DELETE FROM manager_sessions WHERE expires <= ?').bind(now),
      env.DB.prepare('DELETE FROM limits WHERE expires <= ?').bind(now),
      env.DB.prepare('DELETE FROM reports WHERE created <= ?').bind(now-30*86400000),
    ])
  }
} satisfies ExportedHandler<Cloudflare.Env>
