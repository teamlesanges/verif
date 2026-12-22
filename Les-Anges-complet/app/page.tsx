'use client'

import {useEffect, useRef, useState, type ReactNode} from 'react'
import {LockKeyhole, ScanLine, CircleHelp, ChevronDown, Plus, X, Menu, Crosshair, Shrub,
  MoveHorizontal, ScanEye, Focus, Zap, Boxes, FolderOpen, FileSearch, Send, ShieldCheck, type LucideIcon} from 'lucide-react'
import {categories, type Category} from '@/lib/report'
import {PlayerFlow,Manager} from './flows'
import {server} from './settings'
import {captureDrop, dragCandidate, type FolderDrop} from '@/lib/drop'

const details: Record<Category, [LucideIcon, string,string]> = {
  spread: [Crosshair, 'Suppression de la dispersion', 'Recherche les fichiers associés aux balles droites et les configurations qui réduisent la dispersion à zéro. Certaines armes ont une précision élevée par défaut.'],
  bush: [Shrub,'Suppression de la végétation', 'Recherche les noms liés à la suppression de buissons, d’herbes ou d’arbres, les options activées et les ressources de végétation vides.'],
  range: [MoveHorizontal,'Modification de la portée', 'Repère les indices de portée illimitée et les valeurs de portée nulles ou supérieures à 2 000 unités dans les réglages lisibles. Ces valeurs doivent être comparées à celles de l’arme d’origine.'],
  recoil: [Focus,'Suppression du recul', 'Recherche les options de suppression du recul et les paramètres de recul à zéro. Un réglage peut être légitime selon le type d’arme.'],
  vision: [ScanEye,'Visibilité artificiellement accrue','Recherche des noms de mods et options liés à la vision à travers les murs, à l’éclairage forcé ou à la suppression du brouillard.'],
  aim: [ScanLine,'Assistance au ciblage','Recherche les noms et options de configuration liés au verrouillage de cible ou au tir automatique. Les processus en cours ne sont pas examinés.'],
  damage: [Zap,'Augmentation des dégâts','Repère les indices de dégâts amplifiés et les multiplicateurs supérieurs à 1. Une vérification des règles du serveur reste nécessaire.'],
  plugin: [Boxes,'Extensions et fichiers ajoutés','Signale notamment les plugins ASI, certains chargeurs, les fichiers de réglage des armes hors archive et les ressources placées dans les dossiers de mods. De nombreux plugins ont un usage légitime.'],
}
const faq = [
  ['Quels dossiers dois-je sélectionner ?',<>Sur le PC où tu joues, sélectionne le dossier GTA V qui contient <code>GTA5.exe</code> ou <code>GTA5_Enhanced.exe</code>, puis ton dossier FiveM. Tu peux choisir <code>FiveM</code>, <code>FiveM.app</code> ou <code>FiveM Application Data</code>. Le chemin habituel est <code>%localappdata%\FiveM</code>. Dans « Se faire vérifier », utilise « Copier le chemin » puis « Choisir ». Colle le chemin dans la fenêtre Windows avec Ctrl + L puis Ctrl + V et appuie sur Entrée. Évite la barre d’adresse du navigateur.</>],
  ['Quelles informations sont envoyées aux gérants ?',<>Tu peux relire ton rapport avant de l’envoyer. Il contient ton pseudo, ton identifiant Discord si tu le précises, les compteurs par jeu, les noms des fichiers signalés et les motifs. Les fichiers, leur contenu et leurs chemins complets restent sur ton appareil. Les rapports restent consultables pendant 30 jours. Un gérant peut les supprimer plus tôt.</>],
  ['Une détection signifie-t-elle que je triche ?',<>Non. Un mod graphique autorisé ou un réglage d’origine peut aussi déclencher un signalement. L’équipe examine chaque indice dans son contexte. Aucune sanction n’est automatique.</>],
  ['Quelles sont les limites de la vérification ?',<>Le site contrôle les noms de fichiers et lit certaines configurations META, XML, INI, CFG, JSON ou Lua dans les dossiers que tu choisis. Il exclut des caches et limite la lecture à 4 Mo par fichier, 3 000 fichiers et 64 Mo au total. Il ne voit ni la mémoire du jeu ni le contenu des archives RPF et exécutables. Un rapport sans indice ne garantit donc pas l’absence de triche.</>],
  ['Puis-je faire la vérification sur téléphone ?',<>Lance la vérification depuis le PC qui contient les fichiers de jeu. Utilise de préférence une version récente de Chrome ou Edge. Les gérants peuvent consulter les rapports sur téléphone.</>]
] as const
const steps = [
  [FolderOpen,'Choisis tes dossiers','Glisse les dossiers FiveM et GTA V sur le site ou clique sur « Choisir ». Pas de fichier à sélectionner un par un.'],
  [FileSearch,'Analyse automatique','Le navigateur vérifie les noms de fichiers et certains réglages de jeu. Tes fichiers restent sur ton PC.'],
  [Send,'Transmets le rapport','Relis les résultats, indique ton pseudo et confirme l’envoi. Partage la référence avec ton gérant pour qu’il retrouve ton rapport.']
] as const
const links = [['accueil','Accueil'],['detections','Détections'],['faq','FAQ']]
type View='player'|'manager'|'guide'|Category
function Brand(){
  return <a className="brand" href="#accueil" aria-label="Les Anges, accueil"><img src={import.meta.env.BASE_URL+'favicon.svg'} width="57" height="40" alt=""/>LES ANGES</a>
}
function Modal({close, children,wide}:{close:()=>void,children:ReactNode,wide:boolean}){
  const element=useRef<HTMLDialogElement>(null)
  useEffect(()=>{
    const dialog=element.current!
    dialog.showModal()
    document.body.style.overflow='hidden'
    return ()=>{dialog.close();document.body.style.overflow=''}
  },[])
  return <dialog ref={element} onCancel={e=>{e.preventDefault();close()}} className={wide?'wide':''} aria-labelledby="modal-heading"
    onClick={e=>{if(e.target===element.current)close()}}>
    <div className="dialogBody">
      <button className="iconBtn close" aria-label="Fermer" onClick={close}><X size={21}/></button>{children}
    </div>
  </dialog>
}
function Info({view,start}:{view:Category|'guide',start:()=>void}){
  const [Icon,summary,desc]=details[view==='guide'?'spread':view]
  return <><div className="eyebrow">{view==='guide'?'Guide joueur':'Fiche de détection'}</div>
    <h2 id="modal-heading">{view==='guide'?'Comment ça marche ?':categories[view]}</h2>
    {view==='guide'?<div className="steps">{steps.map(([Symbol,title,copy])=><div key={title} className="step">
      <span className="symbol"><Symbol size={23}/></span><div><h3>{title}</h3><p>{copy}</p></div>
    </div>)}</div>:<>
      <div className="detailHeading"><Icon size={28}/>{summary}</div>
      <p>{desc}</p><p className="notice">Un indice doit être examiné par un gérant. Aucun bannissement automatique.</p>
    </>}
    <button className="primary full" onClick={start}><ScanLine/>Se faire vérifier</button>
  </>
}
export default function Home(){
  const [view,setView]=useState<View|null>(null)
  useEffect(()=>{
    if(!server && window.location.hash==='#gerant'){
      setView('manager')
      window.history.replaceState(null,'','#accueil')
    }
  },[])
  const [all,setAll]=useState(false)
  const [menu,setMenu]=useState(false)
  const [active,setActive]=useState('accueil')
  const [busy,setBusy]=useState(false)
  const [dashboard,setDashboard]=useState(false)
  const [dropped,setDropped]=useState<FolderDrop|null>(null)
  useEffect(()=>{
    let active:Element|null=null
    let clearTimer:ReturnType<typeof setTimeout>
    const off=()=>{
      clearTimeout(clearTimer)
      active?.removeAttribute('data-over')
      active=null
      document.body.removeAttribute('data-dragging')
    }
    const over=(e:DragEvent)=>{
      if(!dragCandidate(e.dataTransfer))return
      e.preventDefault()
      const area=e.target instanceof Element?e.target.closest('[data-game]'):null
      const ready=!view||view==='player'&&!!document.querySelector('[data-accept-drop]')
      if(e.dataTransfer)e.dataTransfer.dropEffect=ready?'copy':'none'
      if(!ready)return
      if(active!==area){active?.removeAttribute('data-over');active=area}
      if(active)active.setAttribute('data-over','true')
      document.body.setAttribute('data-dragging',view?'player':'home')
      clearTimeout(clearTimer)
      clearTimer=setTimeout(off,380)
    }
    const drop=(e:DragEvent)=>{
      off()
      const data=e.dataTransfer
      if(!data||(!dragCandidate(data)&&!data.files.length&&!/^file:/i.test(data.getData('text/plain'))))return
      e.preventDefault()
      if(view&&!(view==='player'&&document.querySelector('[data-accept-drop]')))return
      const game=e.target instanceof Element?e.target.closest('[data-game]')?.getAttribute('data-game'):null
      setDropped(captureDrop(data,game==='FiveM'||game==='GTA V'?game:'auto'))
      setView('player');setMenu(false)
    }
    window.addEventListener('dragenter',over,true)
    window.addEventListener('dragover',over,true)
    window.addEventListener('dragend',off,true)
    window.addEventListener('drop',drop,true)
    return ()=>{
      off()
      window.removeEventListener('dragenter',over,true)
      window.removeEventListener('dragover',over,true)
      window.removeEventListener('dragend',off,true)
      window.removeEventListener('drop',drop,true)
    }
  },[view])
  function show(next:View|null){
    if(busy)return
    if(server && next==='manager'){
      window.open(server+'/#gerant','_blank','noopener,noreferrer')
      return
    }
    setMenu(false);setDashboard(false);setView(next);setDropped(null)
  }
  useEffect(()=>{
    const onScroll=()=>{
      let current='accueil'
      for(const id of ['detections','faq'])if((document.getElementById(id)?.getBoundingClientRect().top??1000)<160)current=id
      if(window.innerHeight+window.scrollY>=document.documentElement.scrollHeight-4)current='faq'
      setActive(current)
    }
    onScroll()
    window.addEventListener('scroll',onScroll,{passive:true})
    return ()=>window.removeEventListener('scroll',onScroll)
  },[])
  return <>
    <div className="dragHint" aria-hidden="true"><div><FolderOpen size={42}/>Dépose tes dossiers ici<span>FiveM, GTA V ou les deux</span></div></div>
    <header>
      <div className="wrap headerInside">
        <Brand/>
        <nav className={menu?'open':''} aria-label="Navigation principale">
          {links.map(([id,label])=><a href={'#'+id} key={id} onClick={()=>setMenu(false)} aria-current={active===id?'location':undefined}>{label}</a>)}
        </nav>
        <div className="headerBtns"><button className="staff" onClick={()=>show('manager')}><LockKeyhole size={17}/>Espace gérant</button>
        <button className="menu iconBtn" aria-expanded={menu} aria-label="Menu" onClick={()=>setMenu(!menu)}>{menu?<X/>:<Menu/>}</button></div>
      </div>
    </header>
    <main>
      <section id="accueil" className="hero">
        <img className="heroArt" alt="" src={import.meta.env.BASE_URL+'les-anges.webp'} fetchPriority="high"/>
        <div className="wrap intro">
          <div className="eyebrow">FiveM &amp; GTA V</div>
          <h1><span>Vérification</span><span>Anti-cheat</span></h1>
          <p>Analyse tes fichiers de jeu et transmets ton rapport aux gérants des Anges.</p>
          <div className="actions">
            <button className="primary" onClick={()=>show('player')}><ScanLine size={23} strokeWidth={2.25}/>Se faire vérifier</button>
            <button className="help" onClick={()=>show('guide')}><CircleHelp size={20}/>Comment ça marche ?</button>
          </div>
        </div>
      </section>
      <section className="wrap section" id="detections">
        <div className="sectionTop">
          <h2><i className="slashes" aria-hidden="true"/>Mods recherchés</h2>
          <button className="more" aria-expanded={all} onClick={()=>setAll(!all)}>{all?'Voir moins':'Tout voir'} <ChevronDown size={17}/></button>
        </div>
        <div className="grid">
          {(Object.keys(details) as Category[]).slice(0,all?8:4).map(k=>{
            const [Icon,caption]=details[k]
            return <button key={k} className="card" onClick={()=>show(k)}>
              <div className="row"><Icon className="orange" size={33} strokeWidth={1.8}/><Plus className="plus" size={19}/></div>
              <strong>{categories[k]}</strong><span>{caption}</span>
            </button>
          })}
        </div>
      </section>
      <section className="wrap section faq" id="faq">
        <div><h2><i className="slashes" aria-hidden="true"/>Questions fréquentes</h2>
          <button className="help" onClick={()=>show('guide')}><CircleHelp size={19}/>Comment ça marche ?</button></div>
        <div>{faq.map(([title,copy])=><details key={title} name="faq">
          <summary>{title}<Plus size={19}/></summary><p>{copy}</p>
        </details>)}</div>
      </section>
    </main>
    <footer><div className="wrap row"><Brand/><span>© Les Anges</span><button className="help" onClick={()=>show('manager')}><LockKeyhole size={16}/>Espace gérant</button></div></footer>
    {view&&<Modal close={()=>show(null)} wide={dashboard}>
      {view==='player'?<PlayerFlow dropped={dropped} busy={setBusy} close={()=>show(null)}/>:view==='manager'?(server?null:<Manager dashboard={setDashboard} busy={setBusy}/>):<Info view={view} start={()=>show('player')}/>}
    </Modal>}
  </>
}
