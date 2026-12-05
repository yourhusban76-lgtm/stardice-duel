(()=>{
let lang=localStorage.lang||(/ja/i.test(navigator.language)?'ja':'zh'),C,S=null,busy=false,focus=-1,drop=[],filter='',openHand=false,last='',errtimer;
const $=id=>document.getElementById(id),root=$('game'),t=(a,b)=>lang==='ja'?b:a,token=localStorage.player||(localStorage.player=crypto.randomUUID()),art=id=>'/art/'+id+'.webp',name=id=>C[id].name[+(lang==='ja')],btn=(a,l,c='',dis=false)=>'<button class="'+c+'" data-a="'+a+'" '+(dis?'disabled':'')+'>'+l+'</button>',side=i=>i===S.blue?t('蓝方','青側'):t('红方','赤側'),color=i=>i===S.blue?'blue':'red',badge=i=>'<b class="'+color(i)+'">'+side(i)+'</b>',room=()=>new URL(location.href).searchParams.get('room')?.toUpperCase().replace(/[^0-9A-F]/g,'').slice(0,8)||'';
const types=()=>t(['主将','装备','支援','资源','料理','事件','秘传'],['キャラ','装備','支援','資源','料理','イベント','秘伝']);
function toast(x){clearTimeout(errtimer);$('toast').textContent=x;$('toast').hidden=false;errtimer=setTimeout(()=>$('toast').hidden=true,3500)}
async function call(op,x){
 if(busy)return;busy=true;
 let code=S?.code||$('code')?.value.trim().toUpperCase()||room(),rev=S?.rev;
 try{
 let r=await fetch('/room',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({op,code,token,x,rev}),signal:AbortSignal.timeout(12000)}),v=await r.json();
 if(r.status===409&&v.code&&op==='move'&&S.stage===v.stage&&S.n===v.n&&[3,4,5].includes(v.stage)&&!v.locked){S=v;busy=false;return call('move',x)}
 if(!r.ok&&!v.code){toast(r.status===403?t('房间已满','満室です'):r.status===404?t('房间不存在或已过期','ルームが見つかりません'):t('操作未完成，请刷新后重试','更新して再度お試しください'));return}
 if(S&&v.rev===S.rev&&op==='poll')return;
 if(!S||S.stage!==v.stage||S.n!==v.n||S.game!==v.game||op==='move'){focus=-1;filter='';drop=[];openHand=false;window.scrollTo(0,0)}
 S=v;history.replaceState(null,'','?room='+v.code);draw();
 }catch{toast(t('连接中断，请检查网络','接続を確認してください'))}finally{busy=false}
}
function tile(id,j,mode='pick'){
 let c=C[id],sel=mode==='pick'&&(j===focus||drop.includes(j));
 return '<button data-a="'+mode+':'+j+'" class="card '+(sel?'chosen ':'')+(drop.includes(j)&&mode==='pick'?'removed':'')+'"><img src="'+art(id)+'" alt=""><em>'+(!c.k?'♥ ':'◇ ')+c.cost+'</em><span>'+name(id)+'</span></button>'
}
function duelScene(){
 const hand = '<svg class="duel-hand" viewBox="0 0 48 30" aria-hidden="true"><path d="M2 26 14 23 25 13 31 11 37 5Q40 3 41 6L38 11 44 8Q47 7 46 11L40 16 44 16Q47 17 44 20L37 22 30 21 20 29 3 29"/><path d="m30 15 5 2 5-1"/></svg>';
 const player = side => `<span class="button-person ${side}"><span class="duel-sketch"><img src="/duel-line-sketch.jpg" alt="" draggable="false"></span>${hand}</span>`;
 return `<span class="button-duel" aria-hidden="true">
   ${player('timaeus')}
   ${player('sucrose')}
   <span class="button-table"></span>
   <span class="duel-deck"></span>
   <span class="duel-play left"></span>
   <span class="duel-play right"></span>
 </span>`;
}
function lobby(){
 const backdrop = '<div class="card-current" aria-hidden="true">' + Array.from({length: 30}, (_, i) => {
   const x = (i * 37) % 111 - 5;
   const duration = 24 + (i * 7) % 25;
   const size = 45 + (i * 29) % 80;
   const angle = (i * 19) % 77 - 38;
   return '<span style="--x:'+x+'%;--period:'+duration+'s;--delay:-'+(i*13%duration)+'s;--size:'+size+'px;--tilt:'+angle+'deg"></span>';
 }).join('') + '</div>';
 return backdrop+'<section class="lobby"><div class="intro"><div class="eyebrow">✦　GENIUS INVOKATION　 /　 BO3</div><h1>'+t('七圣召唤','七聖召喚')+'<br><i>'+t('双人轮抽','ドラフト')+'</i></h1><p>'+t('从 15 名主将开始，与好友交换卡包，组出你的 30 张牌。','15人のキャラから始め、パックを交換して30枚のデッキを組もう。')+'</p><div class="actions"><button class="gold create-room" data-a="new"><span class="button-label">'+t('创建双人房间','ルームを作成')+'</span>'+duelScene()+'</button><form id="enter"><input aria-label="Room code" id="code" maxlength="8" required pattern="[0-9a-fA-F]{8}" placeholder="'+t('输入 8 位房间码','8桁のルームID')+'" value="'+room()+'"><button class="join">'+t('加入房间','参加')+'</button></form>'+btn('bot',t('单人练习','一人で練習'),'link')+'</div></div><div class="fan"><div class="ring"></div>'+[1307,1407,1211].map((id,i)=>'<img class="face f'+i+'" src="'+art(id)+'" alt="'+name(id)+'">').join('')+'<strong>✧</strong></div></section><footer>'+t('非官方同人轮抽工具 · 实战在《原神》内进行 · 卡图 © HoYoverse','非公式ファンツール · 対戦は『原神』内で行います · 画像 © HoYoverse')+'</footer>'
}
function board(){
 let {code,i,blue,score,game,stage:p,n,heroes,history:log,hand,pool,turn,locked,bot,votes}=S;
 if(p===-1)return '<section class="wait"><div class="eyebrow">✦　'+t('等待好友加入','相手の参加を待っています')+'</div><h2>'+code+'</h2><p>'+t('把房间码或邀请链接发给好友。双方可分别选择语言。','ルームIDまたは招待リンクを共有してください。言語は各自で選べます。')+'</p>'+btn('invite',t('复制邀请链接','招待リンクをコピー'),'gold')+'</section>';
 let title=t(['禁用主将','选择主将','禁用行动牌','交换卡包','舍弃 6 张','牌组已就绪','比赛结束'],['キャラ禁止','キャラ選択','アクション禁止','パック交換','6枚を除外','デッキ完成','試合終了'])[p];
 let can=!locked&&(p>=3||turn===i),list=p===4?hand:pool;
 let info=p<3?(turn===i?t('轮到你了','あなたの番'):t('等待对手','相手の番'))+' · '+(n+1)+' / 6':p===3?t('第 ','ラウンド ')+(1+Math.floor(n/12))+' / 3　'+t('本包剩余 ','残り ')+pool.length+t(' 张',' 枚'):p===4?drop.length+' / 6':p===5?t('请在《原神》中对战，再由双方确认胜方。','『原神』で対戦後、両者で勝者を選択。'):badge(score.indexOf(2))+t(' 获胜',' の勝利');
 let html='<section class="board"><div class="meta"><span>'+t('第 ','第 ')+game+t(' 局',' 戦')+' ・ '+(bot?t('练习','練習'):code)+'</span><span>'+badge(blue)+'　'+score[blue]+' : '+score[1-blue]+'　'+badge(1-blue)+'</span><span>'+t('你是 ','あなたは ')+badge(i)+'</span></div><div class="top"><h2>'+title+'</h2><span>'+(locked?t('已锁定，等待对手','確定済み・相手を待っています'):info)+'</span></div>';
 if(p<3)html+='<div class="sequence">'+(p===0?[0,1,1,0,0,1]:[1,0,0,1,1,0]).map((v,j)=>'<span class="'+(j===n?'now':'')+'">'+badge(blue^v)+' '+(log[j]?name(log[j][1]):'◇')+'</span>').join('')+'</div>';
 if(p>=1)html+='<div class="teams">'+[i,1-i].map(a=>'<div>'+badge(a)+'　'+(heroes[a].map(name).join(' / ')||'—')+'</div>').join('')+'</div>';
 if(p>=5){
 html+='<div class="tools">'+btn('copy',t('复制牌表','リストをコピー'),'gold')+(p===5?[blue,1-blue].map(a=>btn('vote:'+a,side(a)+t('胜','の勝ち'),votes[i]===a?'picked':'')).join(''):btn('exit',t('返回大厅','ロビーへ')))+'</div>';
 if(p===5&&votes[i]!==null)html+='<p>'+ (votes[1-i]===null?t('已提交，等待对手确认','相手の確認待ち'):t('双方结果不一致，请重新选择','結果が一致しません。選び直してください'))+'</p>';
 return html+'<div class="grid">'+hand.map((id,j)=>tile(id,j,'hand')).join('')+'</div></section>'
 }
 if(p===2||p===4)html+='<div class="tools">'+['',1,2,3,4,5,6].map(k=>btn('filter:'+k,k?types()[k]:t('全部','すべて'),filter==k?'picked':'')).join('')+'</div>';
 if(p===3)html+='<div class="tools">'+btn('mine',t('已选牌','獲得カード')+' '+hand.length+' / 36')+'<span>'+t('同时暗选 1 张，双方确认后自动交换。','同時に1枚選び、両者の確定後に自動交換。')+'</span></div>';
 html+='<div class="grid '+(p===0||p===1?'heroes':'')+'">'+list.map((id,j)=>!filter||C[id].k==filter?tile(id,j):'').join('')+'</div>';
 let id=list[focus];
 html+='<div class="dock"><div>'+(id?'<b>'+name(id)+'</b>　'+types()[C[id].k]:t('点击卡牌查看详情','カードを選んで詳細を見る'))+'</div>'+(id?btn('detail',t('详情','詳細')):'')+(p===4?btn('drop',drop.includes(focus)?t('恢复','戻す'):t('舍弃','除外'),'',!can||!id||(!drop.includes(focus)&&drop.length===6)):'')+btn('confirm',locked?t('已锁定','確定済み'):p===4?t('确认牌组','デッキ確定'):p===0||p===2?t('确认禁用','禁止する'):t('确认选择','選択する'),'gold',!can||(p===4?drop.length!==6:!id))+'</div></section>';return html
}
function draw(){
 document.documentElement.lang=lang==='ja'?'ja':'zh-CN';
 root.innerHTML='<header><div class="brand"><span>✧</span> '+t('星骰牌局','星のダイス')+'</div><nav>'+btn('rules',t('玩法说明','ルール'))+btn('lang',t('日本語','中文'))+(S?btn('exit',t('大厅','ロビー')):'')+'</nav></header>'+(S?board():lobby())+'<dialog id="modal"></dialog><div id="toast" hidden></div>';
 if($('enter'))$('enter').onsubmit=e=>{e.preventDefault();call('join')}
}
function modal(s){let m=$('modal');m.innerHTML='<div class="close">'+btn('close','×')+'</div>'+s;if(!m.open)m.showModal()}
function detail(id){let c=C[id];modal('<div class="details"><img src="'+art(id)+'"><div><h2>'+name(id)+'</h2><p>'+types()[c.k]+'　'+(c.k?'◇ ':'♥ ')+c.cost+'</p><article></article></div></div>');$('modal').querySelector('article').textContent=c.desc[+(lang==='ja')]}
async function copy(s){try{await navigator.clipboard.writeText(s);toast(t('已复制','コピーしました'))}catch{modal('<textarea readonly></textarea>');$('modal').querySelector('textarea').value=s}}
root.onclick=e=>{
 let b=e.target.closest('[data-a]');if(!b)return;let [a,j]=b.dataset.a.split(':'),q=+j;
 if(a==='lang'){lang=localStorage.lang=lang==='ja'?'zh':'ja';draw()}
 if(a==='exit'){location.href=location.pathname}
 if(a==='rules')modal('<h2>'+t('双人轮抽 · 三局两胜','ドラフト · 2本先取')+'</h2>'+t(['随机亮出 15 名主将。蓝禁 1 → 红禁 2 → 蓝禁 2 → 红禁 1。','红选 1 → 蓝选 2 → 红选 2 → 蓝选 1。每人独占 3 名主将。','从 78 张行动牌中按红 1、蓝 2、红 2、蓝 1 禁牌。只移除选中的那一张。','剩余 72 张分成 6 包，每包 12 张。每轮两人各开一包，同时暗选 1 张后交换余包，直到选完。重复 3 轮。','每人从 36 张牌中舍弃 6 张，复制牌表，在《原神》同一服务器内组牌对战，回到房间登记胜方。','下一局双方换色，重新随机。练习模式由电脑随机选牌。房间在最后操作 24 小时后过期。'],['15人から青1・赤2・青2・赤1の順で禁止。','赤1・青2・赤2・青1の順で各3人を獲得。重複なし。','78枚から赤1・青2・赤2・青1の順で禁止。同名でも選んだ1枚だけ除外。','残り72枚を12枚ずつ6パックに分割。各自1パックから同時に1枚選び、残りを交換。空になるまで続け、計3ラウンド。','36枚から6枚を外し、リストをコピー。『原神』の同じサーバーで対戦し、ルームに戻って勝者を登録。','次の対戦は色を交換し再抽選。練習相手はランダムに選択。最終操作から24時間でルーム失効。']).map((x,i)=>'<p>'+(i+1)+'　'+x+'</p>').join('')+'<small>© HoYoverse · Yatta · @gi-tcg/static-data 0.17.4</small>');
 if(a==='close')$('modal').close();
 if(a==='new'||a==='bot')call(a);
 if(a==='invite')copy(location.href);
 if(a==='pick'){if(focus===q)detail((S.stage===4?S.hand:S.pool)[q]);else{focus=q;draw()}}
 if(a==='detail')detail((S.stage===4?S.hand:S.pool)[focus]);
 if(a==='filter'){filter=j;focus=-1;draw()}
 if(a==='drop'){drop=drop.includes(focus)?drop.filter(x=>x!==focus):[...drop,focus];draw()}
 if(a==='confirm')call('move',S.stage===4?drop:S.pool[focus]);
 if(a==='mine')modal('<h2>'+t('我的牌','獲得カード')+'</h2><div class="grid">'+S.hand.map((id,j)=>tile(id,j,'hand')).join('')+'</div>');
 if(a==='hand')detail(S.hand[q]);
 if(a==='vote')call('move',q);
 if(a==='copy')copy([S.heroes[S.i].map(name).join(' / '),...Array.from(new Set(S.hand)).map(x=>name(x)+' × '+S.hand.filter(y=>x===y).length)].join('\n'))
};
fetch('/catalog.json').then(r=>r.json()).then(c=>{C=c;draw();if(room()&&room().length===8)call('join');setInterval(()=>{if(S&&!S.bot&&S.stage<6&&!document.hidden)call('poll')},2000)}).catch(()=>root.textContent='加载失败，请刷新 / 再読み込みしてください');
})();
