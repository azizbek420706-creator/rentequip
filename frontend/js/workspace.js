/* ---------- har bir hisobning o'z ma'lumotlari ----------
   Namuna ma'lumotlar (buyurtmalar, bildirishnomalar, hisobotlar) faqat demo hisoblarga tegishli.
   Yangi ro'yxatdan o'tgan foydalanuvchi bo'sh kabinetdan boshlaydi; uning buyurtmalari,
   uskunalari va bildirishnomalari brauzerda alohida saqlanadi (backend ulanganda — serverda). */
let isDemoU=()=>!S.user||DEMO_USERS.some(d=>d.id===S.user.id);
const WS_SNAP={NOTIF:NOTIF.slice(),HO:HIST_OWN.slice(),HR:HIST_REN.slice(),STAFF:STAFF.slice(),REQ:REQ.map(r=>r.mine),REV:REV.slice()};
const fillArr=(a,b)=>{a.splice(0,a.length,...b)};
const wsKey=()=>"re-ws-"+S.user.id;
const myName=()=>S.user?(S.user.co||S.user.name):"";
function applyWS(){
 if(isDemoU()){ME.renter="Baraka Qurilish MChJ";ME.owner=0;fillArr(NOTIF,WS_SNAP.NOTIF);fillArr(HIST_OWN,WS_SNAP.HO);fillArr(HIST_REN,WS_SNAP.HR);fillArr(STAFF,WS_SNAP.STAFF);REQ.forEach((r,i)=>{r.mine=i<WS_SNAP.REQ.length?WS_SNAP.REQ[i]:(r.uid?0:r.mine)});updBell();return}
 const u=S.user;ME.renter=myName();ME.owner="u:"+u.id;
 OWN[ME.owner]=OWN[ME.owner]||{n:myName(),v:0,fast:0,r:0,c:0,since:new Date().getFullYear()};
 fillArr(HIST_OWN,[0,0,0,0,0]);fillArr(HIST_REN,[0,0,0,0,0]);
 fillArr(STAFF,[{n:u.name,r:"Rahbar (siz)",book:1,pay:1,act:1}]);
 REQ.forEach(r=>{r.mine=r.uid===u.id?1:0});
 const ws=LS.get(wsKey(),null);
 if(ws){
  (ws.items||[]).forEach(it=>{if(!IT(it.id))ITEMS.push(it)});
  (ws.orders||[]).forEach(o=>{if(OR(o.id))return;o.hist=(o.hist||[]).map(h=>({s:h.s,t:new Date(h.t)}));o.chat=(o.chat||[]).map(m=>Object.assign(m,{d:new Date(m.d)}));ORD.unshift(o);
   const it=IT(o.it);if(it&&typeof o.st==="number"&&o.st>=1&&o.st<8){const a=off(o.c.start),b=off(o.c.end);if(!it.b.some(x=>x.o===o.id))addBlock(it,a,b-a+1,o.st===1?"p":"r",o.id)}});
  (ws.reqs||[]).forEach(r=>{if(!REQ.some(x=>x.id===r.id))REQ.unshift(Object.assign(r,{mine:1}))});
  fillArr(NOTIF,ws.notif||[]);
 }else fillArr(NOTIF,[{t:"Xush kelibsiz!",b:"Hisobingiz yaratildi. Profilingizni to'ldiring va birinchi buyurtmani bering yoki texnikangizni joylang.",u:1,h:"profil"}]);
 updBell()}
let wsT=0;
function persistWS(){if(isDemoU())return;clearTimeout(wsT);wsT=setTimeout(()=>{if(isDemoU())return;const u=S.user;
 const mine=ORD.filter(o=>o.uid===u.id||(IT(o.it)&&IT(o.it).o===ME.owner));
 LS.set(wsKey(),{orders:mine,items:ITEMS.filter(i=>i.o===ME.owner),reqs:REQ.filter(r=>r.uid===u.id),notif:NOTIF.slice(0,60)})},150)}
/* chiqishda boshqa foydalanuvchining ma'lumotlarini xotiradan olib tashlash */
function clearWS(){const id=ME.owner;if(typeof id==="string"){for(let i=ITEMS.length-1;i>=0;i--)if(ITEMS[i].o===id)ITEMS.splice(i,1);for(let i=ORD.length-1;i>=0;i--)if(ORD[i].uid){const it=IT(ORD[i].it);if(it)it.b=it.b.filter(x=>x.o!==ORD[i].id);ORD.splice(i,1)}for(let i=REQ.length-1;i>=0;i--)if(REQ[i].uid)REQ.splice(i,1)}}
const myRevs=()=>isDemoU()?REV.filter(r=>r.to.startsWith("Sergeli")):REV.filter(r=>r.to===myName());
