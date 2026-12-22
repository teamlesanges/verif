import { maxFindings, printable, type Game, type Scan, type Category, type Finding, type Stat } from './report'

export type LocalFile = {name:string, webkitRelativePath:string, size?:number, text?:()=>Promise<string>, open?:()=>Promise<File>}
export type Selection = { game: Game, files: LocalFile[], omitted?: number }
const names: [Category, RegExp][] = [
  ['spread', /balles?droites?|straightbullets?|nospread|zerospread|perfectaccuracy/],
  ['bush', /nobush|removebush|bushremov|novegetation|noplants|nograss|nofoliage|notrees/],
  ['range', /norange|infiniterange|unlimitedrange|longrangehack|rangeboost|nodamagefalloff/],
  ['recoil', /norecoil|zerorecoil|antirecoil|sansrecul|norecul/],
  ['vision', /wallhack|playeresp|espbox|fullbright|nightvisionhack|nofog/],
  ['aim', /aimbot|silentaim|triggerbot|aimlock|magicbullet/],
  ['damage', /damagemultiplier|damageboost|oneshotkill|infinitedamage/],
  ['plugin', /modmenu|menyoo|simpletrainer|scripthookv|openivasi|redengine|luaexecutor/],
]
const pathOf = (file: LocalFile) => (file.webkitRelativePath || file.name).replaceAll('\\','/').replace(/^[^/]+\//,'')
const normalize = (s:string) => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '')
export function checkFolder(game:Game, files:LocalFile[]) {
  if (!files.length) return 'Le dossier est vide ou inaccessible.'
  if (files.length > 500000) return 'Trop de fichiers. Sélectionne uniquement le dossier du jeu.'
  const isRoot = game==='GTA V' ? /^(gta5(_enhanced)?|playgtav|gtavlauncher)\.exe$/i
    : /^(?:fivem\.exe|(?:(?:fivem(?:\.app|(?: -)? application data))\/)?(?:citizenfx\.ini|citizenfx\.core\.dll|fivem(?:_b\d+)?_(?:gta|game)process\.exe|citizen\/(?:common|platform|scripting|resources)\/.+))$/i
  if (!files.some(f=>isRoot.test(pathOf(f)))) return game==='GTA V'
    ? 'Dossier GTA V non reconnu. Choisis celui qui contient GTA5.exe ou GTA5_Enhanced.exe.'
    : 'Dossier FiveM non reconnu. Choisis FiveM ou FiveM.app, le dossier qui contient CitizenFX.ini.'
  return ''
}

type RecordMatch = (cat:Category, reason:Finding['reason'])=>void
function inspectText(text:string, match:RecordMatch) {
  const clean = text.replace(/<!--[\s\S]*?(?:-->|$)/g,'').replace(/^[ \t]*(?:--|#|;|\/\/).*$/gm,'')
  const settings = /<\s*(AccuracySpread|RecoilShakeAmplitude|RecoilAccuracyMax|WeaponRange|DamageMultiplier)\s+value\s*=\s*['"](-?\d+(?:\.\d+)?)['"]/gi
  for (const tag of clean.matchAll(settings)) {
    const key = tag[1].toLowerCase(), n = Number(tag[2])
    if (key==='accuracyspread' && n===0) match('spread','spread')
    if (key==='weaponrange' && (n===0 || n>2000)) match('range','range')
    if (key.startsWith('recoil') && n===0) match('recoil','recoil')
    if (key==='damagemultiplier' && n>1) match('damage','damage')
  }
  const enabled = /(?:^|[\s{,."<'])([a-z][a-z_\-0-9]{1,48})["']?\s*(?:value\s*)?[:=]\s*["']?(?:true|on|1(?:\.0+)?)(?=[\s,}"'/;>]|$)/gim
  for (const entry of clean.matchAll(enabled)) {
    const flag = normalize(entry[1])
    for (const [cat,test] of names) if(test.test(flag)) match(cat,'config')
  }
}

// Only short configuration and script files are opened. Never run or upload their contents.
export async function scan(selections: Selection[], progress: (n:number)=>void, signal:AbortSignal):Promise<Scan> {
  const total = selections.reduce((sum,s)=>sum+s.files.length,0)
  if (!total) throw Error('Choisis au moins un dossier.')
  const result:Scan = { stats:[], findings:[], count:0 }
  let done=0, bytes=0, attempts=0
  for(const {game,files,omitted} of selections) {
    const problem=checkFolder(game,files)
    if(problem) throw Error(problem)
    const stat:Stat={game,files:files.length,read:0,skipped:0,archives:0}
    if(omitted)stat.omitted=omitted
    result.stats.push(stat)
    for (const f of files) {
      signal.throwIfAborted()
      const path=pathOf(f).toLowerCase(), name=f.name.toLowerCase()
      const seen = new Set<Category>()
      const match:RecordMatch=(category,reason)=>{
        if(seen.has(category)) return
        seen.add(category)
        result.count++
        if(result.findings.length < maxFindings) result.findings.push({game,name:printable(f.name),category,reason})
      }
      const compact=normalize(path)
      const weapon=/^weapons?[\w.-]*\.meta$/.test(name)
      const modFolder=/(^|\/)(mods|plugins|scripts)\//.test(path)
      if (/\.(rpf|zip|7z|rar|oiv)$/.test(name)) stat.archives++
      const foliage=/(bush|shrub|grass|tree|vegetation)/.test(name) && /\.(ydr|ytd|yft|ymap|ytyp|ybn)$/.test(name)
      const config=/\.(meta|xml|cfg|ini|lua|json)$/i.test(name) && !/(^|\/)(logs?|crashes|cache|server-cache(-priv)?|nui-storage|browser|profiles?|storage)\//.test(path)
      if(config||foliage){
        try {
          const file=f.open?await f.open():f
          signal.throwIfAborted()
          if(foliage && file.size===0) match('bush','foliage')
          if(config){
            const size=file.size??Infinity
            if(size>4*1024*1024 || bytes+size>64*1024*1024 || attempts>=3000 || !file.text) stat.skipped++
            else {
              attempts++;bytes+=size
              const data=await file.text()
              if (data.includes('\u0000')) stat.skipped++
              else { inspectText(data,match); stat.read++ }
            }
          }
        } catch {signal.throwIfAborted();stat.skipped++}
      }
      for(const [category, pattern] of names) if(pattern.test(compact)) match(category,'name')
      if(/\.asi$/.test(name)||/^(dinput8|scripthookv|opencamera|reshade64)\.dll$/.test(path) || (modFolder&&name.endsWith('.dll'))) match('plugin','plugin')
      else if(weapon) match('plugin','weapon')
      else if(modFolder && /\.(rpf|oiv|ydr|ymap|ytd|yft|ytyp|ybn|lua|cs|meta|xml|fx)$/.test(name)) match('plugin','mods')
      if(++done%400===0 || done===total) {
        progress(Math.round(100*done/total))
        await new Promise(resolve=>setTimeout(resolve,0))
      }
    }
  }
  signal.throwIfAborted()
  return result
}

export const excluded = /^(cache|server-cache(-priv)?|nui-storage|browser|storage|profiles?|crashes|logs?|screenshots|dumps|game-storage|cef_cache)$/i
export function selectFiles(game:Game, files:File[]):Selection{
  const filtered=files.filter(f=>!pathOf(f).split('/').slice(0,-1).some(part=>excluded.test(part)))
  const problem=checkFolder(game,filtered)
  if(problem)throw Error(problem)
  return {game,files:filtered,omitted:files.length-filtered.length}
}
export type Directory = {kind:'directory',name:string,values:()=>AsyncIterable<Directory|{kind:'file',name:string,getFile:()=>Promise<File>}>}
export type Picker = (options:{id:string,mode:'read'})=>Promise<Directory>
export function getPicker(): Picker|undefined {
  return (window as Window & {showDirectoryPicker?:Picker}).showDirectoryPicker
}

// Retain only file handles and relative names until the local scan needs a text file.
export async function collect(target:Game|'auto', root:Directory, update:(n:number)=>void, signal:AbortSignal):Promise<Selection> {
  let game:Game=target==='auto'?'FiveM':target
  const files:LocalFile[]=[]
  let omitted=0
  const queue=[{dir:root,path:'root/'}]
  while(queue.length){
    signal.throwIfAborted()
    const {dir,path}=queue.pop()!
    try{
      for await(const entry of dir.values()){
        signal.throwIfAborted()
        if(entry.kind==='directory'){
          if(excluded.test(entry.name))omitted++
          else queue.push({dir:entry,path:path+entry.name+'/'})
        } else {
          files.push({name:entry.name,webkitRelativePath:path+entry.name,open:()=>entry.getFile()})
          if(files.length>500000)throw new RangeError('Le dossier contient trop de fichiers. Sélectionne uniquement le jeu.')
          if(files.length===1||files.length%100===0)update(files.length)
        }
      }
    }catch(error){
      if(dir===root||signal.aborted||error instanceof RangeError)throw error
      omitted++
    }
    update(files.length)
    if(dir===root){
      if(target==='auto'&&!checkFolder('GTA V',files))game='GTA V'
      const recognized=!checkFolder(game,files)
      const possibleApp=game==='FiveM'&&queue.some(({dir})=>/^(fiveM(\.app|(?: -)? application data)|citizen)$/i.test(dir.name))
      if(!recognized&&!possibleApp)throw Error(target==='auto'?'Dossier non reconnu. Dépose le dossier FiveM, FiveM.app ou celui qui contient GTA5.exe.':game==='FiveM'?'Choisis FiveM ou FiveM.app. Ne sélectionne pas le dossier « data » ou « plugins ».':'Choisis le dossier de GTA V qui contient GTA5.exe ou GTA5_Enhanced.exe.')
    }
  }
  const problem=checkFolder(game,files)
  if(problem)throw Error(problem)
  return {game,files,omitted}
}
