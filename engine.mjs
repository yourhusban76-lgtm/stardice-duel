import cards from './cards.json' with {type:'json'};
const shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const sets=Array.from({length:7},(_,i)=>Object.values(cards).filter(c=>c.k===i));
const order=[[0,1,1,0,0,1],[1,0,0,1,1,0],[1,0,0,1,1,0]];
function round(s){
 let pool=[],els={};
 do{pool=shuffle(sets[0]).slice(0,15);els={};for(let c of pool)els[c.e]=(els[c.e]||0)+1}while(Object.keys(els).length<5||Math.max(...Object.values(els))>4);
 Object.assign(s,{pool:pool.map(c=>c.id),bans:[],heroes:[[],[]],stage:0,n:0,hands:[[],[]],wait:[null,null],packs:[],votes:[null,null],history:[]})
}
export function create(token,bot){
 let s={keys:[token,bot?'bot':null],bot,blue:Math.random()<.5?0:1,score:[0,0],game:1};round(s);if(bot)auto(s);return s
}
function turn(s){return s.stage<3?s.blue^order[s.stage][s.n]:-1}
function act(s,i,x){
 let p=s.stage,h=s.hands[i];
 if(p<3){
 if(turn(s)!==i||!s.pool.includes(x))throw Error();
 s.pool.splice(s.pool.indexOf(x),1);s.history.push([i,x]);(p===1?s.heroes[i]:s.bans).push(x);
 if(++s.n===6){
 s.stage++;s.n=0;s.history=[];
 if(p===1)s.pool=shuffle([0,14,18,18,10,16,2].flatMap((n,k)=>k?shuffle(k===6?sets[k]:sets[k].concat(sets[k])).slice(0,n).map(c=>c.id):[]));
 if(p===2){let a=shuffle(s.pool);s.packs=Array.from({length:6},(_,j)=>a.slice(j*12,j*12+12));s.pool=[]}
 }
 }else if(p===3){
 if(s.wait[i]!==null||!s.packs[i].includes(x))throw Error();
 s.wait[i]=x;
 if(s.wait.every(v=>v!==null)){
 for(let j of [0,1]){let a=s.packs[j];s.hands[j].push(a.splice(a.indexOf(s.wait[j]),1)[0])}
 s.wait=[null,null];if(!s.packs[0].length)s.packs.splice(0,2);else [s.packs[0],s.packs[1]]=[s.packs[1],s.packs[0]];
 if(++s.n===36){s.stage=4;s.n=0}
 }
 }else if(p===4){
 if(s.wait[i]!==null||!Array.isArray(x)||x.length!==6||new Set(x).size!==6||x.some(y=>!Number.isInteger(y)||y<0||y>=36))throw Error();
 s.hands[i]=h.filter((_,j)=>!x.includes(j));s.wait[i]=true;
 if(s.wait.every(Boolean)){s.stage=5;s.wait=[null,null]}
 }else if(p===5){
 if(x!==0&&x!==1)throw Error();s.votes[i]=x;if(s.bot)s.votes[1]=x;
 if(s.votes[0]===s.votes[1]){if(++s.score[x]===2)s.stage=6;else{s.game++;s.blue^=1;round(s)}}
 }else throw Error()
}
function auto(s){while(s.stage<3&&turn(s)===1)act(s,1,shuffle(s.pool)[0]);
 if(s.stage===3&&s.wait[1]===null)act(s,1,shuffle(s.packs[1])[0]);
 if(s.stage===4&&s.wait[1]===null)act(s,1,[30,31,32,33,34,35])}
export function move(s,i,x){if(!s.keys[1])throw Error();act(s,i,x);if(s.bot)auto(s)}
export function view(s,i){
 let {stage,n,blue,score,game,heroes,pool,history,votes,bot}=s;
 if(!s.keys[1])return {stage:-1,i,blue};
 return {stage,n,blue,score,game,heroes,history,votes,bot,i,turn:turn(s),locked:s.wait[i]!==null,hand:s.hands[i],pool:stage===3?s.packs[i]:pool}
}
export async function api(request,db){
 const out=(a,status=200)=>Response.json(a,{status,headers:{'Cache-Control':'no-store'}});
 try{
 if(request.method!=='POST'||!request.headers.get('content-type')?.startsWith('application/json'))return out({},405);
 let raw=await request.text();if(raw.length>1000)return out({},400);
 let {op,code,token,x,rev}=JSON.parse(raw),now=Date.now(),expiry=now+86400000;
 if(!/^[a-f0-9-]{36}$/.test(token)||typeof token!=='string')return out({},400);
 if(op==='new'||op==='bot'){
 code=crypto.randomUUID().slice(0,8).toUpperCase();let s=create(token,op==='bot');
 await db.prepare('DELETE FROM rooms WHERE expires < ?').bind(now).run();
 await db.prepare('INSERT INTO rooms VALUES(?,?,?,?)').bind(code,JSON.stringify(s),0,expiry).run();
 return out({code,rev:0,...view(s,0)})}
 if(typeof code!=='string'||!/^[A-F0-9]{8}$/.test(code))return out({},404);
 for(let tries=0;tries<4;tries++){
 let row=await db.prepare('SELECT * FROM rooms WHERE code=? AND expires>?').bind(code,now).first();
 if(!row)return out({},404);let s=JSON.parse(row.state),i=s.keys.indexOf(token),dirty=false;
 if(i<0&&op==='join'&&!s.keys[1]){i=1;s.keys[1]=token;dirty=true}
 if(i<0)return out({},403);
 if(op==='move'){
 if(rev!==row.rev)return out({code,rev:row.rev,...view(s,i)},409);
 try{move(s,i,x)}catch{return out({},422)}dirty=true}
 if(dirty){let a=await db.prepare('UPDATE rooms SET state=?,rev=rev+1,expires=? WHERE code=? AND rev=?').bind(JSON.stringify(s),expiry,code,row.rev).run();if(!a.meta.changes)continue}
 return out({code,rev:row.rev+Number(dirty),...view(s,i)})}
 return out({},409)
 }catch{return out({},500)}
}
