'use client'

import { useState, useRef, useEffect, type FormEvent } from "react"
import { AlertCircle, Check, CheckCircle2, ChevronDown, Clipboard, Eye, EyeOff, FolderOpen, FileSearch, LoaderCircle, LockKeyhole, LogOut, RefreshCw, ScanLine, Search, Send, ShieldCheck, Trash2 } from "lucide-react"
import { categories, games, reasons, statuses, printable, type Item, type Game, type Scan, type Report, type Status } from "@/lib/report"
import {collect, getPicker, selectFiles, scan, type Selection} from '@/lib/scanner'

import {server} from './settings'
import {withCancel,type FolderDrop} from '@/lib/drop'

type Busy = {busy:(x:boolean)=>void}
class RequestError extends Error {
  code:number
  constructor(message:string,code:number){super(message);this.code=code}
}
async function request<T>(action:string, fields:object={}):Promise<T> {
  if(server && action!=='submit')throw new Error('Ouvre le portail gérant.')
  const res=await fetch(server+'/api/verifications',{credentials:server?'omit':'same-origin',referrerPolicy:'no-referrer',redirect:'error',method:'POST',headers:{'Content-Type':'application/json','X-Anges':'1'},body:JSON.stringify({action,...fields}),cache:'no-store',signal:AbortSignal.timeout(20000)})
  if(!res.headers.get('content-type')?.includes('application/json')) throw new RequestError('Le serveur ne répond pas. Réessaie dans un instant.',403)
  const data=await res.json() as T & {error:string}
  if(!res.ok) throw new RequestError(data.error,res.status)
  return data
}
const errorText=(e:unknown)=>e instanceof RequestError?e.message:'Connexion interrompue. Vérifie ta connexion et réessaie.'
const count=(n:number,s:string)=>n.toLocaleString('fr-FR')+' '+s+(n>1?'s':'')
const date=(n:number)=>new Date(n).toLocaleString('fr-FR',{dateStyle:'short',timeStyle:'short'})
function ErrorBox({error}:{error:string}){
  return error?<div role="alert" className="error"><AlertCircle size={17}/>{error}</div>:null
}
function Summary({data}:{data:Scan}){
  return <div className="summary">
    {games.map(game=>{
      const s=data.stats.find(st=>st.game===game)
      return <div className="stat" key={game}><strong>{game}</strong>{s?<div>{count(s.files,'fichier')} · {count(s.read,'configuration')}<br/>{count(s.archives,'archive')} · {count(s.skipped,'lecture')} impossible{s.skipped>1?'s':''}{s.omitted?<><br/>{count(s.omitted,'élément')} exclu{s.omitted>1?'s':''}</>:null}</div>:<span className="warn">Dossier non fourni</span>}</div>
    })}
    <h3 className={data.count?'warn':''}>{data.count?count(data.count,'indice')+' à examiner':'Aucun indice relevé'}</h3>
    {data.findings.length>0&&<div className="findings" tabIndex={0}>{data.findings.map((f,i)=>
      <div key={i}><strong>{categories[f.category]} · {f.game}</strong><code>{f.name}</code><span>{reasons[f.reason]}</span></div>)}
      {data.count>data.findings.length&&<p>Seuls les {data.findings.length} premiers indices sont détaillés.</p>}</div>}
    <p className="muted">Les archives et les exécutables sont contrôlés par nom uniquement. Ces indices ne prouvent ni la triche ni l’intégrité du jeu.</p>
  </div>
}

const locations=[
  ['Rockstar · Legacy','C:\\Program Files\\Rockstar Games\\Grand Theft Auto V Legacy'],
  ['Rockstar · Enhanced','C:\\Program Files\\Rockstar Games\\Grand Theft Auto V Enhanced'],
  ['Rockstar · GTA V','C:\\Program Files\\Rockstar Games\\Grand Theft Auto V'],
  ['Steam · Legacy','C:\\Program Files (x86)\\Steam\\steamapps\\common\\Grand Theft Auto V'],
  ['Steam · Enhanced','C:\\Program Files (x86)\\Steam\\steamapps\\common\\Grand Theft Auto V Enhanced'],
  ['Epic Games · Legacy','C:\\Program Files\\Epic Games\\GTAV'],
  ['Epic Games · Enhanced','C:\\Program Files\\Epic Games\\GTAVEnhanced']
] as const
const fiveLocation='%LOCALAPPDATA%\\FiveM\\FiveM.app'
function FolderBox({game,selected,choose,onFiles}:{game:Game,selected?:Selection,choose:(game:Game)=>void,onFiles:(game:Game,files:File[])=>void}){
  const [launcher,setLauncher]=useState(0)
  const [copy,setCopy]=useState<'manual'|'copied'|null>(null)
  const path=game==='FiveM'?fiveLocation:locations[launcher][1]
  async function copyPath(){
    try{await navigator.clipboard.writeText(path);setCopy('copied')}
    catch{setCopy('manual')}
  }
  return <div className={'dropBox'+(selected?' picked':'')} data-game={game}>
    <button className="folderChoose" type="button" onClick={()=>choose(game)} aria-label={(selected?'Changer le dossier ':'Choisir le dossier ')+game}>
      <span className="folderMark">{selected?<CheckCircle2 size={24}/>:<FolderOpen size={24}/>}</span>
      <span className="folderName"><b>{game}</b><small>{selected?count(selected.files.length,'fichier')+' à analyser':'Glisse le dossier ici'}</small></span>
      <strong>{selected?'Changer':'Choisir'}</strong>
    </button>
    <input id={game==='FiveM'?'five-files':'gta-files'} hidden type="file" aria-label={'Dossier '+game} multiple {...{webkitdirectory:''}} onChange={e=>{onFiles(game,Array.from(e.target.files??[]));e.target.value=''}}/>
    {!selected&&<>
      <div className="pathRow">
        {game==='FiveM'?<span>FiveM.app</span>:<div className="whereSelect">
          <select aria-label="Installation GTA V" value={launcher} onChange={e=>{setLauncher(Number(e.target.value));setCopy(null)}}>
            {locations.map(([l],i)=><option key={l} value={i}>{l}</option>)}
          </select><ChevronDown size={15}/>
        </div>}
        <button type="button" onClick={copyPath} aria-label={'Copier le chemin '+game}>
          {copy==='copied'?<Check size={15}/>:<Clipboard size={15}/>}{copy==='copied'?'Chemin copié':'Copier le chemin'}
        </button>
      </div>
      {copy&&<div className="copyHow" role="status">
        <code>{path}</code>
        {copy==='manual'?'Copie le chemin ci-dessus. ':''}Clique sur « Choisir ». Dans la fenêtre Windows, fais <b>Ctrl + L</b>, <b>Ctrl + V</b> puis <b>Entrée</b>. Valide avec « Sélectionner un dossier ».
      </div>}
    </>}
  </div>
}

export function PlayerFlow({busy,close,dropped}:Busy&{close:()=>void,dropped:FolderDrop|null}){
  const [player,setPlayer]=useState(''),[discord,setDiscord]=useState('')
  const [report,setReport]=useState<Scan>(),[code,setCode]=useState('')
  const [error,setError]=useState(''),[copied,setCopied]=useState(false)
  const [consent,setConsent]=useState(false),[saving,setSaving]=useState(false)
  const [selected,setSelected]=useState<Selection[]>([])
  const [progress,setProgress]=useState<number|null>(null)
  const [opening,setOpening]=useState<string|null>(null),[found,setFound]=useState(0)
  const [compat,setCompat]=useState(false)
  const cancel=useRef<AbortController|null>(null)
  const consumed=useRef<FolderDrop|null>(null)
  useEffect(()=>()=>cancel.current?.abort(),[])
  function stop(){
    cancel.current?.abort()
    cancel.current=null
    setOpening(null);setProgress(null)
  }
  function newTask(){
    cancel.current?.abort()
    const c=new AbortController()
    cancel.current=c
    setFound(0);setError('');setConsent(false)
    return c
  }
  async function analyse(items:Selection[]){
    const controller=newTask()
    setOpening(null);setProgress(0)
    try{
      const data=await withCancel(scan(items,n=>{if(!controller.signal.aborted)setProgress(n)},controller.signal),controller.signal)
      if(!controller.signal.aborted)setReport(data)
    }catch{if(!controller.signal.aborted)setError('Analyse interrompue. Vérifie que les dossiers sont accessibles.')}
    finally{if(cancel.current===controller){cancel.current=null;setProgress(null)}}
  }
  function accept(items:Selection[]){
    const next=[...selected.filter(s=>!items.some(item=>item.game===s.game)),...items]
    setError('');setSelected(next)
    if(next.length===2)void analyse(next)
  }
  async function readSelection(target:Game|'auto',pending:FolderDrop['content'],fromPicker=false){
    const c=newTask()
    const signal=c.signal
    setOpening(fromPicker?'Choix du dossier':'Lecture du dépôt')
    let timer:ReturnType<typeof setTimeout>
    const guard=()=>{
      clearTimeout(timer)
      timer=setTimeout(()=>{
        if(signal.aborted||cancel.current!==c)return
        stop();setCompat(true)
        setError('La lecture ne répond plus. Réessaie avec « Choisir » dans le sélecteur classique ou glisse le dossier ici.')
      },25000)
    }
    if(!fromPicker)guard()
    try{
      const {roots,problem}=await withCancel(pending,signal)
      if(problem)throw Error(problem)
      const items:Selection[]=[]
      for(const root of roots){
        signal.throwIfAborted()
        setFound(0);setOpening(target==='auto'?'Lecture du dossier':'Lecture de '+target)
        guard()
        const item=await withCancel(collect(target,root,n=>{if(!signal.aborted){guard();setFound(n)}},signal),signal)
        if(items.some(s=>s.game===item.game))throw Error('Les deux dossiers correspondent au même jeu. Dépose un dossier FiveM et un dossier GTA V.')
        items.push(item)
      }
      signal.throwIfAborted()
      accept(items)
    }catch(e){
      if(signal.aborted||e instanceof DOMException&&e.name==='AbortError')return
      if(e instanceof DOMException||e instanceof TypeError){
        setCompat(true);setError('La lecture directe a été refusée. Réessaie avec « Choisir » dans le sélecteur classique.')
      }else setError(e instanceof Error?e.message:'Impossible de lire ce dossier.')
    }finally{
      clearTimeout(timer!)
      if(cancel.current===c){cancel.current=null;setOpening(null)}
    }
  }
  useEffect(()=>{
    if(!dropped||consumed.current===dropped)return
    consumed.current=dropped
    void readSelection(dropped.target,dropped.content)
  },[dropped])
  function choose(game:Game){
    setError('')
    const picker=getPicker()
    if(compat||!picker){
      document.getElementById(game==='FiveM'?'five-files':'gta-files')?.click()
      return
    }
    try{
      const pending=picker.call(window,{id:game==='FiveM'?'anges-fivem':'anges-gta',mode:'read'}).then(root=>({roots:[root]}))
      void readSelection(game,pending,true)
    }catch{setCompat(true);setError('Réessaie avec « Choisir » dans le sélecteur classique.')}
  }
  function classic(game:Game,files:File[]){
    if(!files.length)return
    try{accept([selectFiles(game,files)])}
    catch(e){setError(e instanceof Error?e.message:'Dossier invalide.')}
  }
  async function submit(event:FormEvent){
    event.preventDefault()
    if(player.trim().length<2||printable(player)!==player.trim()||(discord.trim()&&printable(discord)!==discord.trim()))return setError('Vérifie ton pseudo et ton Discord. Évite les barres obliques et les deux-points.')
    if(!consent||!report||saving)return
    busy(true);setSaving(true);setError('')
    try{
      const res=await request<{id:string}>('submit',{player:player.trim(),discord:discord.trim(),report,consent})
      setCode(res.id);setReport(undefined);setSelected([])
    }catch(e){setError(errorText(e))}
    finally{busy(false);setSaving(false)}
  }
  if(code)return <div className="centered">
    <CheckCircle2 className="success" size={47}/>
    <h2 id="modal-heading">Rapport envoyé</h2>
    <p>Transmets cette référence à ton gérant pour qu’il retrouve ta vérification.</p>
    <button className="copy" onClick={async()=>{try{await navigator.clipboard.writeText(code);setCopied(true)}catch{setError('Copie manuellement la référence affichée.')}}}>{code} {copied?<Check size={18}/>:<Clipboard size={18}/>}</button>
    {copied&&<p role="status">Référence copiée</p>}
    <ErrorBox error={error}/><button className="primary full" onClick={close}>Terminer</button>
  </div>

  if(progress!==null||opening)return <div className="centered">
    <FileSearch size={42} className="orange"/><h2 id="modal-heading">{opening||'Analyse locale'}</h2>
    <progress max={100} value={progress??undefined}/><p aria-live="polite">{opening==='Choix du dossier'?'Sélectionne le dossier dans la fenêtre Windows.':opening?found?count(found,'fichier')+' repéré'+(found>1?'s':''):'Recherche des fichiers du jeu…':progress+' % des fichiers parcourus'}</p>
    <button className="secondary full" onClick={stop}>Annuler</button>
    {opening&&<button className="pickerMode" onClick={()=>{stop();setCompat(true)}}>Ça bloque ? Utiliser le sélecteur classique</button>}
  </div>
  if(report)return <>
    <div className="eyebrow">Aperçu avant envoi</div><h2 id="modal-heading">Ton rapport</h2>
    <Summary data={report}/>
    <form onSubmit={submit}>
      <div className="pair">
        <label>Pseudo en jeu<input required minLength={2} maxLength={40} placeholder="Ton pseudo" value={player} onChange={e=>setPlayer(e.target.value)}/></label>
        <label>Discord <small>(facultatif)</small><input maxLength={40} placeholder="@pseudo ou ID" value={discord} onChange={e=>setDiscord(e.target.value)}/></label>
      </div>
      <label className="consent"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/>J’autorise l’envoi de ce rapport aux gérants des Anges. Il sera consultable pendant 30 jours.</label>
      <ErrorBox error={error}/>
      <div className="controls"><button type="button" className="secondary" disabled={saving} onClick={()=>{setReport(undefined);setError('')}}>Retour</button>
      <button className="primary" disabled={!consent||saving}>{saving?<LoaderCircle className="spin"/>:<Send size={18}/>}Envoyer le rapport</button></div>
    </form>
  </>
  return <>
    <div className="eyebrow">Espace joueur</div><h2 id="modal-heading">Se faire vérifier</h2>
    <p>Glisse les deux dossiers depuis l’Explorateur Windows ou clique sur « Choisir ». L’analyse démarre automatiquement.</p>
    <div data-accept-drop className="folderRows">{(['FiveM','GTA V'] as Game[]).map(game=>
      <FolderBox game={game} key={game} selected={selected.find(s=>s.game===game)} choose={choose} onFiles={classic}/>
    )}</div>
    <ErrorBox error={error}/>
    {!selected.length&&<p className="muted quickGuide">Pour les trouver, clique sur « Copier le chemin » puis « Choisir ». Colle le chemin dans la fenêtre Windows.</p>}
    <div className="notice"><ShieldCheck size={19}/>Lecture locale uniquement. Tu valides le rapport avant son envoi.</div>
    {selected.length>0&&<button className={selected.length===2?'primary full':'secondary full'} onClick={()=>analyse(selected)}><ScanLine size={19}/>{selected.length===2?'Relancer l’analyse':'Analyser uniquement '+selected[0].game}</button>}
    {typeof window!=='undefined'&&getPicker()&&<button className="pickerMode" onClick={()=>{setCompat(!compat);setError('')}}>{compat?'Revenir à la lecture directe':'Utiliser le sélecteur classique'}</button>}
    {(compat||typeof window!=='undefined'&&!getPicker())&&<p className="muted">Le sélecteur classique peut afficher « Importer ». Seul ton navigateur reçoit les fichiers pour les analyser sur place.</p>}
  </>
}
type List={items:Item[],more:boolean}
export function Manager({dashboard,busy}:Busy&{dashboard:(show:boolean)=>void}){
  const [password,setPassword]=useState(''),[visible,setVisible]=useState(false)
  const [mode,setMode]=useState<'wait'|'login'|'list'|'detail'>('wait')
  const [working,setWorking]=useState(false),[error,setError]=useState(''),[saved,setSaved]=useState(false)
  const [q,setQ]=useState(''),[filter,setFilter]=useState(''),[page,setPage]=useState(0),[list,setList]=useState<List>({items:[],more:false})
  const [entry,setEntry]=useState<Report>(),[confirm,setConfirm]=useState(false)
  const alive=useRef(true)
  function loginForm(){
    setMode('login');setList({items:[],more:false});setEntry(undefined);setPassword('');setVisible(false);setQ('');setFilter('');setPage(0);dashboard(false)
  }
  async function run(task:()=>Promise<void>, mutation=false){
    if(working)return
    if(mutation)busy(true)
    setWorking(true);setError('');setSaved(false)
    try{await task()}
    catch(e){
      if(!alive.current)return
      if(e instanceof RequestError&&e.code===401)loginForm()
      if(mode==='wait')setMode('login')
      if(mode!=='wait'||!(e instanceof RequestError&&e.code===401))setError(errorText(e))
    }finally{setWorking(false);if(mutation)busy(false)}
  }
  async function load(next=0,status=filter,query=q){
    const data=await request<List>('list',{page:next,q:query,status})
    if(!alive.current)return
    if(next>0&&!data.items.length)return load(0,status,query)
    setList(data);setFilter(status);setPage(next);setMode('list');dashboard(true);setEntry(undefined);setConfirm(false)
  }
  useEffect(()=>{
    alive.current=true
    void run(()=>load())
    return ()=>{alive.current=false}
  },[])
  if(mode==='wait')return <h2 id="modal-heading" className="loading"><LoaderCircle className="spin"/>Connexion…</h2>
  if(mode==='login')return <>
    <div className="eyebrow">Accès réservé</div><h2 id="modal-heading">Espace gérant</h2>
    <p>Utilise le mot de passe de l’équipe pour consulter les rapports des joueurs.</p>
    <form onSubmit={e=>{e.preventDefault();void run(async()=>{await request('login',{password:password.trim()});setPassword('');try{await load(0,'','')}catch(e){if(e instanceof RequestError&&e.code===401)throw new RequestError('Mot de passe accepté. Le navigateur n’a pas conservé la session. Autorise les cookies de ce site puis reconnecte-toi.',403);throw e}},true)}}>
      <label>Mot de passe<div className="inputIcon"><input type={visible?'text':'password'} required autoCapitalize="none" spellCheck={false} autoCorrect="off" maxLength={256} placeholder="Mot de passe gérant" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)}/>
      <button className="iconBtn" type="button" aria-label={visible?'Masquer':'Afficher'} onClick={()=>setVisible(!visible)}>{visible?<EyeOff size={19}/>:<Eye size={19}/>}</button></div></label>
      <ErrorBox error={error}/>
      <button className="primary full" disabled={working}>{working?<LoaderCircle className="spin"/>:<LockKeyhole size={18}/>}Se connecter</button>
    </form>
  </>
  if(mode==='detail'&&entry){
    const edit=(patch:Partial<Report>)=>{setEntry({...entry,...patch});setSaved(false)}
    return <>
      <div className="eyebrow">{entry.id}</div><h2 id="modal-heading" className="break">{entry.player}</h2>
      <p className="userLine">{entry.discord?'Discord · '+entry.discord+'  /  ':''}{date(entry.created)}</p>
      <Summary data={entry.report}/>
      <p className="notice">Rapport fourni par le joueur. Confirme son identité et contrôle les indices avec lui avant toute décision.</p>
      <label>Décision<div className="select"><select disabled={working} value={entry.status} onChange={e=>edit({status:e.target.value as Status})}>
        {Object.entries(statuses).map(([v,t])=><option key={v} value={v}>{t}</option>)}</select><ChevronDown/></div></label>
      <label>Note interne<textarea maxLength={1000} disabled={working} value={entry.note} placeholder="Détails pour l’équipe de gestion…" onChange={e=>edit({note:e.target.value})}/></label>
      {entry.reviewed&&<p className="muted">Dernière mise à jour le {date(entry.reviewed)}</p>}
      <ErrorBox error={error}/>
      {confirm?<div className="confirm"><strong>Supprimer définitivement ce rapport ?</strong>
        <div className="controls"><button className="secondary" disabled={working} onClick={()=>setConfirm(false)}>Annuler</button><button className="danger" disabled={working} onClick={()=>run(async()=>{await request('delete',{id:entry.id});await load(page)},true)}>Supprimer</button></div></div>:
        <div className="controls"><button className="secondary" disabled={working} onClick={()=>run(()=>load(page))}>Rapports</button>
          <button className="iconBtn remove" aria-label="Supprimer ce rapport" disabled={working} onClick={()=>setConfirm(true)}><Trash2 size={19}/></button>
          <button className="primary" disabled={working} onClick={()=>run(async()=>{
            const {id,note,status,reviewed}=entry
            setEntry(await request<Report>('review',{id,note,status,reviewed}));setSaved(true)
          },true)}>{saved&&<Check size={18}/>}{saved?'Enregistré':'Enregistrer'}</button>
        </div>}
    </>
  }
  return <>
    <div className="eyebrow">Espace gérant</div>
    <h2 id="modal-heading">Rapports des joueurs</h2>
    <form className="toolbar" onSubmit={e=>{e.preventDefault();void run(()=>load(0))}}>
      <div className="inputIcon"><input aria-label="Rechercher" type="search" maxLength={50} placeholder="Pseudo, Discord, référence…" value={q} onChange={e=>setQ(e.target.value)}/><button className="iconBtn" disabled={working} aria-label="Rechercher"><Search size={18}/></button></div>
      <div className="select"><select disabled={working} aria-label="Statut" value={filter} onChange={e=>{const f=e.target.value;void run(()=>load(0,f))}}>
        <option value="">Tous les rapports</option><option value="flags">Avec indices</option>
        {Object.entries(statuses).map(([v,t])=><option key={v} value={v}>{t}</option>)}
      </select><ChevronDown/></div>
      <button type="button" className="secondary" disabled={working} aria-label="Actualiser" onClick={()=>run(()=>load(page))}><RefreshCw size={17} className={working?'spin':''}/></button>
    </form>
    <ErrorBox error={error}/>
    {!list.items.length?<div className="empty"><FileSearch size={32}/><h3>{q||filter?'Aucun résultat':'Aucun rapport reçu'}</h3>
      <p>{q||filter?'Essaie une autre recherche ou modifie le filtre.':'Les vérifications envoyées par les joueurs apparaîtront ici.'}</p>
      {(q||filter)&&<button className="help" onClick={()=>{setQ('');void run(()=>load(0,'',''))}}>Effacer les filtres</button>}
    </div>:<div className="reportList">{list.items.map(item=><button disabled={working} key={item.id} onClick={()=>run(async()=>{
      setEntry(await request<Report>('detail',{id:item.id}));setMode('detail')
    })}>
      <span><b>{item.player}</b><small>{item.id} · {date(item.created)}</small></span>
      <span className={item.count?'warn':''}>{count(item.count,'indice')}</span>
      <span className={'tag '+item.status}>{statuses[item.status]}</span>
    </button>)}</div>}
    {(page>0||list.more)&&<div className="row pagination"><button disabled={working||!page} onClick={()=>run(()=>load(page-1))}>Précédent</button><span>Page {page+1}</span><button disabled={working||!list.more} onClick={()=>run(()=>load(page+1))}>Suivant</button></div>}
    <div className="row footActions"><small>Historique sur 30 jours</small><button className="help" disabled={working} onClick={()=>run(async()=>{await request('logout');loginForm()},true)}><LogOut size={16}/>Déconnexion</button></div>
  </>
}
