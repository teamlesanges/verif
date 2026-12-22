import {z} from 'zod'
import {categories,reasons,maxFindings,printable} from './report'

const game = z.enum(['GTA V','FiveM'])
const number = z.number().int().min(0).max(500000)
export const label = z.string().trim().min(1).max(100).refine(v=>printable(v)===v)
export const schema=z.object({
    stats:z.array(z.object({game,files:number.min(1),read:number,skipped:number,archives:number,omitted:number.optional()})
      .refine(v=>v.read+v.skipped+v.archives<=v.files)).min(1).max(2),
    count:z.number().int().min(0).max(8000000),
    findings:z.array(z.object({game,name:label,category:z.string().refine(c=>Object.hasOwn(categories,c)),reason:z.string().refine(c=>Object.hasOwn(reasons,c))})).max(maxFindings)
  }).refine(r=> new Set(r.stats.map(s=>s.game)).size===r.stats.length
    && r.findings.length===Math.min(r.count,maxFindings) && r.count<=r.stats.reduce((n,s)=>n+s.files,0)*8
    && r.findings.every(f=>r.stats.some(s=>s.game===f.game)))
