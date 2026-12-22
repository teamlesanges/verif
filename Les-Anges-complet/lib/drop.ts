import type {Directory} from './scanner'
import type {Game} from './report'

type HandleItem = DataTransferItem & {
  getAsFileSystemHandle?:()=>Promise<Directory|{kind:'file'}|null>
}
export type FolderDrop = {target:Game|'auto', content:Promise<{roots:Directory[],problem?:string}>}
const wrongFile='Dépose le dossier complet depuis l’Explorateur Windows. Un fichier ou un raccourci seul ne suffit pas.'
const usePicker='Ce navigateur ne donne pas accès au dossier déposé. Clique sur « Choisir » ou utilise le sélecteur classique.'

// Chromium returns legacy directory entries in batches. The final batch is empty.
function asFolder(dir: FileSystemDirectoryEntry): Directory {
  return {
    kind:'directory', name:dir.name,
    async *values(){
      const reader=dir.createReader()
      for(;;){
        const batch=await new Promise<FileSystemEntry[]>((resolve,reject)=>reader.readEntries(resolve,reject))
        if(!batch.length)return
        for(const entry of batch) {
          if(entry.isDirectory)yield asFolder(entry as FileSystemDirectoryEntry)
          else if(entry.isFile)yield {
            kind:'file' as const,name:entry.name,
            getFile:()=>new Promise<File>((resolve,reject)=>(entry as FileSystemFileEntry).file(resolve,reject))
          }
        }
      }
    },
  }
}
async function fromItem(item:HandleItem):Promise<Directory>{
  // Capture both references synchronously. Access to DataTransfer expires after drop.
  let legacy:FileSystemEntry|null=null
  try {legacy=item.webkitGetAsEntry?.()}catch{}
  let handle
  try {handle=await item.getAsFileSystemHandle?.()}catch{}
  if(handle?.kind==='directory')return handle
  if(legacy?.isDirectory)return asFolder(legacy as FileSystemDirectoryEntry)
  throw new Error(handle?.kind==='file'||legacy?.isFile?wrongFile:usePicker)
}
export function captureDrop(data:DataTransfer,target:Game|'auto'):FolderDrop {
  const items=Array.from(data.items||[]).filter(item=>item.kind==='file')
  const bad=(problem:string)=>({target,content:Promise.resolve({roots:[] as Directory[],problem})})
  if(items.length>2)return bad('Dépose seulement les dossiers FiveM et GTA V, pas les fichiers qu’ils contiennent.')
  if(!items.length)return bad('Dépose un dossier depuis l’Explorateur Windows ou clique sur « Choisir ». Une adresse seule ne donne pas accès au jeu.')
  const content=Promise.all(items.map(fromItem)).then(roots=>({roots})).catch((error:Error)=>({roots:[],problem:error.message||usePicker}))
  return {target:items.length===2?'auto':target,content}
}
export function dragCandidate(data:DataTransfer|null){
  return !!data && Array.from(data.types).some(type=>type==='Files'||type==='text/uri-list')
}

export function withCancel<T>(promise:Promise<T>,signal:AbortSignal):Promise<T>{
  return new Promise((resolve,reject)=>{
    const aborted=()=>reject(signal.reason)
    if(signal.aborted){aborted();return}
    signal.addEventListener('abort',aborted,{once:true})
    promise.then(resolve,reject).finally(()=>signal.removeEventListener('abort',aborted))
  })
}
