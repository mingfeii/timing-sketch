import './build.mjs';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
const root=resolve('dist'); const port=Number(process.env.PORT||5173);
createServer(async(req,res)=>{try { const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname); const file=resolve(root,'.'+(pathname==='/'?'/index.html':pathname)); if(!file.startsWith(root+sep)){res.writeHead(403).end();return;} const data=await readFile(file);res.setHeader('Content-Type',({'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8'})[extname(file)]||'application/octet-stream');res.setHeader('Cache-Control','no-store');res.end(data);}catch{res.writeHead(404).end('Not found');}}).listen(port,'127.0.0.1',()=>console.log('TimingSketch running at http://127.0.0.1:'+port));

