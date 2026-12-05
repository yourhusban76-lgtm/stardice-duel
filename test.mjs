import {create,move,view} from './engine.mjs';
import assert from 'node:assert/strict';
import cards from './cards.json' with {type:'json'};
for(let z=0;z<100;z++){
let s=create('a',false);s.keys[1]='b';
for(let g=1;g<=3;g++){
assert.equal(s.game,g);assert.equal(new Set(s.pool).size,15);
let els=s.pool.map(x=>cards[x].e);assert(new Set(els).size>=5&&els.every(e=>els.filter(x=>x===e).length<=4));
for(let k=0;k<18;k++){
let v=view(s,0);if(k===12)assert.equal(v.pool.length,78);
assert.throws(()=>move(s,1-v.turn,v.pool[0]));move(s,v.turn,v.pool[0])}
assert.equal(new Set(s.heroes.flat()).size,6);
for(let j=0;j<36;j++){
let a=view(s,0),b=view(s,1);assert.equal(a.pool.length,12-j%12);let next=b.pool.slice(1);
move(s,0,a.pool[0]);assert.deepEqual(view(s,1),b);move(s,1,b.pool[0]);if(next.length)assert.deepEqual(view(s,0).pool,next)
}
for(let i of [0,1]){assert.equal(s.hands[i].length,36);move(s,i,[0,1,2,3,4,5]);assert.equal(s.hands[i].length,30)}
let w=g%2;move(s,1,w);move(s,0,w)
}assert.equal(s.stage,6)
}console.log('100 full BO3 tests passed');
if(process.argv[2]){
let ids=[crypto.randomUUID(),crypto.randomUUID(),crypto.randomUUID()],code;
async function post(i,op,x,rev,status=200){let r=await fetch(process.argv[2]+'/room',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({op,token:ids[i],code,rev,x})});let v=await r.json();assert.equal(r.status,status,JSON.stringify(v).slice(0,140));return v}
code=(await post(0,'new')).code;let v=await post(1,'join');await post(2,'join',null,0,403);
for(let k=0;k<18;k++)v=await post(v.turn,'move',v.pool[0],v.rev);
for(let k=0;k<36;k++){let [a,b]=await Promise.all([post(0,'poll'),post(1,'poll')]);let r=await post(0,'move',a.pool[0],a.rev);v=await post(1,'move',b.pool[0],r.rev)}
for(let i of [0,1])v=await post(i,'move',[0,1,2,3,4,5],v.rev);
assert.equal(v.hand.length,30);assert.equal(v.stage,5);v=await post(1,'move',1,v.rev);v=await post(0,'move',1,v.rev);assert.equal(v.game,2);console.log('HTTP two-player round passed')
}
