// Node 24+, no npm dependencies. Use an HTTPS reverse proxy for remote play.
import {createServer} from 'node:http';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {api} from './engine.mjs';
const file=p=>readFileSync(new URL(p,import.meta.url));
const sql=new DatabaseSync('rooms.sqlite');sql.exec('CREATE TABLE IF NOT EXISTS rooms(code TEXT PRIMARY KEY,state TEXT,rev INTEGER,expires INTEGER)');
const db={prepare(q){const st=sql.prepare(q);return {bind(...values){return {first:()=>st.get(...values),run:()=>({meta:st.run(...values)})}}}}};
createServer(async(req,res)=>{
try{
let path=new URL(req.url,'http://localhost').pathname;
if(path==='/room'&&req.method==='POST'){
 let data='';for await(let chunk of req){data+=chunk;if(data.length>1000){res.writeHead(413);return res.end()}}
 let r=await api(new Request('http://localhost/room',{method:'POST',body:data,headers:{'content-type':req.headers['content-type']||''}}),db);res.writeHead(r.status,Object.fromEntries(r.headers));return res.end(await r.text())
}
if(path==='/'){res.setHeader('Content-Type','text/html;charset=utf-8');return res.end('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>星骰牌局 · 七聖召喚</title><link rel="stylesheet" href="/board.css"><main id="game"></main><script src="/game.js"></script>')}
if(!/^\/(game\.js|board\.css|catalog\.json|art\/\d+\.webp)$/.test(path))throw Error();
let data=file('public'+path);res.writeHead(200,{'content-type':{js:'text/javascript',css:'text/css',webp:'image/webp',json:'application/json'}[path.split('.').pop()]});res.end(data)
}catch{res.writeHead(404);res.end()}
}).listen(Number(process.env.PORT||8789),'127.0.0.1',()=>console.log('Local http://127.0.0.1:'+(process.env.PORT||8789)))
