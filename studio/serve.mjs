import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {build} from 'esbuild'
import {fileURLToPath} from 'node:url'
import {validate} from './world.js'

const root = new URL('../',import.meta.url)
export async function serve(draft) {
  const bundle = await build({entryPoints:[fileURLToPath(new URL('studio/map.js',root))],bundle:true,write:false})
  const host = '127.0.0.1:8276'
  const server = createServer(async (req,res)=>{
    res.setHeader('Cache-Control','no-store')
    try {
      if (req.headers.host!==host) throw Error('Local requests only')
      const path = new URL(req.url,'http://'+host).pathname
      if (req.method==='POST' && path==='/preview' && req.headers.origin==='http://'+host &&
          req.headers['content-type']==='application/x-www-form-urlencoded') {
        let body=''
        req.setEncoding('utf8')
        for await (const chunk of req) {
          body+=chunk
          if (body.length>1000000) throw Error('Map too large')
        }
        draft=validate(JSON.parse(new URLSearchParams(body).get('map')))
        res.writeHead(303,{Location:'/?seq1'})
        return res.end('OK')
      }
      if (req.method!=='GET') throw Error('Invalid request')
      const file = path==='/'?'index.html':path.slice(1)
      if (!/^(index\.html|studio\/(map\.html|map\.js|style\.css)|src\/village\/(story|varnholde)\.json|content\/scenes\/[\w-]+\.json|assets\/[\w/-]+\.(json|webp))$/.test(file)) {
        res.writeHead(404)
        return res.end()
      }
      const data = file==='studio/map.js'?bundle.outputFiles[0].contents:
        file==='src/village/varnholde.json'?JSON.stringify(draft):await readFile(new URL(file,root))
      res.setHeader('Content-Type',({js:'text/javascript',html:'text/html',css:'text/css',json:'application/json',webp:'image/webp'})[file.split('.').pop()]+'; charset=utf-8')
      res.end(data)
    } catch (e) { res.writeHead(400,{'Content-Type':'text/plain'}); res.end(e.message) }
  })
  server.once('error',error=>{
    console.error(error.code==='EADDRINUSE' ? 'Port 8276 is busy. Stop the existing server before starting another.' : error.message)
    process.exitCode=1
  })
  server.listen(8276,'127.0.0.1',()=>console.log('http://'+host+'/studio/map.html'))
}
