import {defineConfig,loadEnv} from 'vite'
import {fileURLToPath} from 'node:url'

export default defineConfig(({mode})=>({
  plugins:[{name:'report-origin',transformIndexHtml(html:string){
    const url=mode==='pages'?loadEnv(mode,process.cwd()).VITE_REPORT_SERVER:''
    if(mode==='pages' && (!url || !url.startsWith('https://') || new URL(url).origin!==url)){
      throw new Error('Dans .env.pages.local, indique VITE_REPORT_SERVER=https://ton-serveur sans barre finale.')
    }
    return html.replace('__REPORT_SERVER__',url)
  }}],
  resolve: {alias: {'@':fileURLToPath(new URL('.',import.meta.url))}},
  base:mode==='pages'?'/les-anges/':'/',
  build: {outDir:mode==='pages'?'dist/pages':'dist/worker',emptyOutDir:true},
}))
