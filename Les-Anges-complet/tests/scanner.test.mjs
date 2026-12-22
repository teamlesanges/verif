import assert from "node:assert/strict"
import test from "node:test"
import {scan,checkFolder,selectFiles,collect} from "../lib/scanner.ts"

function f(path,text=""){
  const file=new File([text],path.split("/").pop())
  Object.defineProperty(file,"webkitRelativePath",{value:"Root/"+path})
  return file
}
function run(files,game="GTA V"){
  return scan([{game,files}],()=>{},new AbortController().signal)
}
test("Dossiers de jeu obligatoires et distincts",()=>{
  assert.ok(checkFolder("GTA V",[f("FiveM.exe")]))
  assert.ok(checkFolder("FiveM",[f("Documents/FiveM.exe")]))
  assert.equal(checkFolder("GTA V",[f("GTA5_Enhanced.exe")]),"")
  assert.equal(checkFolder("FiveM",[f("FiveM.app/CitizenFX.ini")]),"")
})
test("Fichiers ordinaires, options inactives et données exclues",async()=>{
  const result=await run([f("FiveM.exe"),f("settings.ini","noRecoil=false\n# noBush=1"),f("logs/user.json","noRecoil=1"),f("data.rpf","noBush=1")],"FiveM")
  assert.deepEqual(result,{count:0,findings:[],stats:[{game:"FiveM",files:4,read:1,skipped:0,archives:1}]})
})
test("Indices nommés, paramètres, extensions et confidentialité",async()=>{
  const config='<AccuracySpread value="0.0" /><WeaponRange value="9999"/><RecoilShakeAmplitude value="0"/><DamageMultiplier value="3"/>'
  const result=await run([f("GTA5.exe"),f("settings.xml",config),f("perso/no_Bush/palm.ydr"),f("aim-lock.asi"),f("config.json",'{"wallhack":true,"private":"CONFIDENTIEL"}')])
  assert.deepEqual([...new Set(result.findings.map(m=>m.category))].sort(),["aim","bush","damage","plugin","range","recoil","spread","vision"])
  assert.doesNotMatch(JSON.stringify(result),/CONFIDENTIEL|perso|Amplitude/)
})
test("Balle droite, No Range et fichiers illisibles",async()=>{
  const file=f("settings.ini")
  file.text=async()=>{throw new Error()}
  const result=await run([f("GTA5.exe"),f("Balle droite.rpf"),f("No-range.rpf"),file])
  assert.equal(result.stats[0].skipped,1)
  assert.deepEqual(result.findings.map(m=>m.category),["spread","range"])
})
test("Limite des détails et annulation de la lecture",async()=>{
  const files=[f("GTA5.exe"),...Array.from({length:101},(_,i)=>f("mods/"+i+".rpf"))]
  const result=await run(files)
  assert.equal(result.count,101)
  assert.equal(result.findings.length,80)
  await assert.rejects(scan([{game:"GTA V",files}],()=>{},AbortSignal.abort()),{name:"AbortError"})
})
function fakeDir(name,items){
  return {kind:"directory",name,async *values(){yield*items}}
}
function entry(name,text=""){
  return {kind:"file",name,async getFile(){return f(name,text)}}
}
const runDir=(dir)=>collect("FiveM",dir,()=>{},new AbortController().signal)
test("Sélecteur direct avec FiveM.app et cache exclu",async()=>{
  for (const app of ["FiveM.app","FiveM Application Data","FiveM - Application Data"]){
    const game=fakeDir(app,[entry("CitizenFX.ini"),entry("NoBush.rpf"),fakeDir("cache",[entry("noRange.asi")])])
    const sel=await runDir(fakeDir("FiveM",[game]))
    assert.equal(sel.files.length,2)
    assert.equal(sel.omitted,1)
    const result=await scan([sel],()=>{},new AbortController().signal)
    assert.equal(result.count,1)
    assert.equal(result.findings[0].category,"bush")
    assert.equal(result.stats[0].read,1)
    assert.equal((await runDir(game)).files.length,2)
  }
})
test("Sélecteur classique et sous-dossiers de CitizenFX",()=>{
  const game=selectFiles('FiveM',[f('FiveM.app/citizen/common/data/settings.xml'),f('FiveM.app/data/cache/ignore.asi')])
  assert.equal(game.files.length,1)
  assert.equal(game.omitted,1)
  assert.throws(()=>selectFiles('FiveM',[f('GTA5.exe')]))
})
test("Lecture limitée aux configurations et aux métadonnées nécessaires",async()=>{
  let opened=false
  const root=fakeDir('FiveM',[{kind:'file',name:'FiveM.exe',getFile(){opened=true;throw Error()}},entry('settings.ini','No_Recoil=true')])
  const picked=await runDir(root)
  const report=await scan([picked],()=>{},new AbortController().signal)
  assert.equal(opened,false)
  assert.equal(report.findings[0].category,'recoil')
})
test("Refus des dossiers personnels avant de parcourir les sous-dossiers",async()=>{
  let touched=false
  await assert.rejects(runDir(fakeDir('Documents',[{kind:"directory",name:"Photos",async *values(){touched=true}}])))
  assert.equal(touched,false)
})
import { captureDrop,dragCandidate,withCancel } from '../lib/drop.ts'
const dropData=(...items)=>({types:['Files'],items})
test("Glisser les deux jeux hors des zones, détection et lecture", async()=>{
  const games=[fakeDir('FiveM.app',[entry('CitizenFX.ini'),entry('NoBush.rpf')]),fakeDir('GTAV',[entry('GTA5.exe'),entry('NoRange.rpf')])]
  let captures=0
  const items=games.map(dir=>({kind:'file',getAsFileSystemHandle(){captures++;return Promise.resolve(dir)}}))
  const d=dropData(...items)
  assert.ok(dragCandidate(d))
  const dropped=captureDrop(d,'FiveM')
  assert.equal(captures,2)
  assert.equal(dropped.target,'auto')
  const selections=await Promise.all((await dropped.content).roots.map(dir=>collect(dropped.target,dir,()=>{},new AbortController().signal)))
  const report=await scan(selections,()=>{},new AbortController().signal)
  assert.deepEqual(report.stats.map(s=>s.game),['FiveM','GTA V'])
  assert.deepEqual(report.findings.map(f=>f.category),['bush','range'])
})
test("Un lien local et un fichier isolé sont interceptés et expliqués",async()=>{
  const uri={types:['text/uri-list'],items:[{kind:'string'}]}
  assert.equal(dragCandidate(uri),true)
  assert.equal(dragCandidate({types:['text/plain']}),false)
  assert.match((await captureDrop(uri,'auto').content).problem,/adresse/)
  const notFolder={kind:'file',getAsFileSystemHandle:async()=>({kind:'file'})}
  assert.match((await captureDrop(dropData(notFolder),'auto').content).problem,/dossier complet/)
})
test("Compatibilité classique du dépôt et lecture de tous les lots",async()=>{
  const legacy=name=>({isFile:true,isDirectory:false,name,file:done=>done(f(name))})
  const batches=[Array.from({length:100},(_,i)=>legacy('model-'+i+'.ydr')),[legacy('CitizenFX.ini'),legacy('NoBush.rpf')],[]]
  const item={kind:'file',getAsFileSystemHandle:async()=>{throw Error('Unavailable')},webkitGetAsEntry:()=>({
    isDirectory:true,name:'FiveM.app',createReader:()=>({readEntries:done=>done(batches.shift())})
  })}
  const {roots}=await captureDrop(dropData(item),'FiveM').content
  const selection=await runDir(roots[0])
  assert.equal(selection.files.length,102)
  assert.equal(batches.length,0)
  assert.equal((await scan([selection],()=>{},new AbortController().signal)).findings[0].category,'bush')
})
test("Annulation immédiate quand un sélecteur ne répond plus",async()=>{
  const control=new AbortController()
  const pending=withCancel(new Promise(()=>{}),control.signal)
  control.abort()
  await assert.rejects(pending,{name:'AbortError'})
})
