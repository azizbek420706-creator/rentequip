/* ---------- server rejimi ----------
   Backend manzili (config.js yoki ?api=) berilganda sayt barcha ma'lumotni serverdan oladi va
   har bir amalni server orqali bajaradi: buyurtma, to'lov, chek, nizo, dalolatnoma, chat, bildirishnoma.
   Backend berilmasa — demo rejim (brauzer ichida), ya'ni bu fayl hech narsani o'zgartirmaydi. */
const LIVE={
 on:()=>typeof API!=="undefined"&&API.on()&&!!API.token&&!!S.user,
 api:()=>typeof API!=="undefined"&&API.on(),
 sig:"",det:{},busy:false,rn:0,chatAt:0,loaded:false
};
const ST_IDX={pending:1,awaiting_payment:3,payment_review:3,paid:4,delivering:5,active:6,returning:7,completed:8,rejected:"rej",cancelled:"can",disputed:"disp"};
const PM_ST={review:"rev",succeeded:"ok",rejected:"rej",disputed:"disp"};
const EQ_ST={"Faol":"active","Ta'mirda":"repair","Faol emas":"inactive","Tekshiruvda":"review","Qoralama":"draft"};
const msOf=t=>t?new Date(t).getTime():0;
const isoOf=t=>String(t||"").slice(0,10);
const myId=()=>S.user&&S.user.id;

/* ---------- ma'lumotlarni frontend shakliga o'tkazish ---------- */
function liveOwnerKey(x){
 if(x.ownerId&&x.ownerId===myId()){const k=ME.owner;OWN[k]=OWN[k]||Object.assign({},x.owner,{n:myName()});return k}
 let k=OWN.findIndex(o=>o.n===x.owner.n);if(k<0){OWN.push(x.owner);k=OWN.length-1}return k}
function liveAddItem(x){if(!x||IT(x.id))return;x.o=liveOwnerKey(x);if(x.photo)x.img=x.img||"exc";ITEMS.push(x)}
function liveSetItem(x){const i=ITEMS.findIndex(y=>y.id===x.id);x.o=liveOwnerKey(x);if(i<0)ITEMS.push(x);else ITEMS[i]=x}
async function liveLoadItems(){
 const all=[];let page=1,total=1;
 while(all.length<total&&page<=10){const r=await API.equipment({format:"frontend",limit:100,page});total=r.total||0;all.push(...(r.items||[]));if(!(r.items||[]).length)break;page++}
 let mine=[];if(API.token&&S.user&&S.role!=="renter"){try{mine=(await API.req("GET","/api/equipment/mine")).items||[]}catch(e){}}
 ITEMS.length=0;Object.keys(OWN).forEach(k=>{if(isNaN(+k))delete OWN[k]});OWN.length=0;
 all.forEach(liveAddItem);mine.forEach(x=>{const i=ITEMS.findIndex(y=>y.id===x.id);x.o=liveOwnerKey(x);if(i<0)ITEMS.push(x);else ITEMS[i]=x});
 if(typeof geoFill==="function")geoFill()}
async function liveEnsureItem(id){if(IT(id))return;try{const r=await API.req("GET","/api/equipment/"+id);if(r.front)liveAddItem(r.front)}catch(e){}}
async function liveRefreshItem(id){try{const r=await API.req("GET","/api/equipment/"+id);if(r.front){const it=IT(id);if(it){it.b=r.front.b;it.r=r.front.r;it.rv=r.front.rv;it.st=r.front.st}else liveAddItem(r.front)}}catch(e){}}

function liveMapOrder(o,d){
 const old=OR(o.id),pr=o.pricing||{},nid=o.id;
 const c={mode:o.mode,start:isoOf(o.start_date),end:isoOf(o.end_date),months:o.mode==="month"?Math.max(1,Math.round((off(isoOf(o.end_date))-off(isoOf(o.start_date))+1)/30)):1,
  t1:(o.start_time||"08:00").slice(0,5),t2:(o.end_time||"18:00").slice(0,5),operator:!!o.operator,opId:0,delivery:o.delivery_type==="owner",dtype:o.delivery_type==="owner"?"owner":"self",km:o.delivery_km||0,addr:o.address||"",ins:"none",promo:""};
 const ord={id:nid,it:o.equipment_id,st:ST_IDX[o.status],c,total:+o.total,dep:+o.deposit,paid:+o.paid,depPaid:!!o.deposit_paid,
  addr:o.address||"—",proj:o.project||"—",win:o.delivery_window||"09:00–12:00",renter:o.renter_name||"",ownerName:o.owner_name||"",renterId:o.renter_id,ownerId:o.owner_id,
  dl:msOf(o.reply_deadline),trk:msOf(o.updated_at)||Date.now(),created:msOf(o.created_at),refundAt:o.refund_at?msOf(o.refund_at):0,op:0,unread:0,inv:"",
  chat:old?old.chat:[],act:{},rev:false,claim:null,payReq:null,pays:[],hist:[],sign:{r:null,o:null},payDisp:o.pay_dispute||null,phone:"",plat:0,plng:0,_upd:o.updated_at,_full:!!d};
 if(o.claim_status){const m={pending:"Kutilmoqda",accepted:"Ushlandi",disputed:"Nizoda",resolved:"Ushlandi"};ord.claim={amt:+o.claim_amount||0,why:o.claim_reason||"",st:m[o.claim_status]||"Kutilmoqda"}}
 if(o.status==="disputed"&&!ord.claim)ord.claim={amt:0,why:"",st:"Nizoda"};
 if(d){
  ord.pays=(d.payments||[]).filter(p=>p.kind==="payment"||p.kind==="extra").map(p=>({id:p.id,amt:+p.amount,m:p.method||"cash",st:PM_ST[p.status]||"rev",at:msOf(p.created_at),note:p.note||"",proof:p.proof_url||""}));
  const rv=ord.pays.filter(p=>p.st==="rev").slice(-1)[0];ord.payReq=rv||null;
  ord.hist=(d.history||[]).map(h=>({s:h.note&&h.note!==h.status?(typeof ST_IDX[h.status]==="number"?STS[ST_IDX[h.status]]+" — "+h.note:h.note):(typeof ST_IDX[h.status]==="number"?STS[ST_IDX[h.status]]:SPEC[ST_IDX[h.status]]||h.status),t:new Date(h.at)}));
  (d.acts||[]).forEach(a=>{ord.act[a.kind==="handover"?"h":"r"]={mh:a.moto_hours,fuel:a.fuel||"—",def:a.defects||"",n:(a.photos||[]).length,photos:a.photos||[],locked:true,hash:a.hash}});
  ord.rev=!!d.reviewed;
  ord.sign={r:d.contract&&d.contract.signed_renter_at?dmy(isoOf(d.contract.signed_renter_at))+", "+tm(new Date(d.contract.signed_renter_at)):(o.agreed_at?dmy(isoOf(o.agreed_at))+", "+tm(new Date(o.agreed_at)):null),o:d.contract&&d.contract.signed_owner_at?dmy(isoOf(d.contract.signed_owner_at))+", "+tm(new Date(d.contract.signed_owner_at)):null};
  const other=(d.people||[]).find(p=>p.id!==myId());ord.phone=other&&other.phone||"";
  if(d.ownerPayInfo)LIVE.payInfo=Object.assign(LIVE.payInfo||{},{[String(o.owner_id)]:d.ownerPayInfo});
  ord.actor=d.actor}
 else{ord.sign={r:o.agreed_at?dmy(isoOf(o.agreed_at))+", "+tm(new Date(o.agreed_at)):null,o:null};ord.hist=old?old.hist:[{s:STS[1],t:new Date(o.created_at)}]}
 return ord}
const orderSig=l=>l.id+":"+l.status+":"+l.updated_at+":"+l.paid+":"+(l.pay_dispute?1:0);
async function liveLoadOrders(full){
 const r=await API.orders(),items=r.items||[],sig=items.map(orderSig).join("|");
 const changed=full||sig!==LIVE.sig;LIVE.sig=sig;
 if(!changed)return false;
 const detFor=items.filter(o=>!LIVE.det[o.id]||LIVE.det[o.id]._upd!==o.updated_at).slice(0,120);
 const dets=await Promise.all(detFor.map(o=>API.req("GET","/api/orders/"+o.id).then(d=>[o.id,d]).catch(()=>null)));
 dets.filter(Boolean).forEach(([id,d])=>{LIVE.det[id]=Object.assign({},d,{_upd:(items.find(x=>x.id===id)||{}).updated_at})});
 await Promise.all([...new Set(items.map(o=>o.equipment_id))].map(liveEnsureItem));
 const keep={};ORD.forEach(o=>{keep[o.id]=o});
 ORD.length=0;
 items.forEach(l=>{const d=LIVE.det[l.id];const m=liveMapOrder(l,d);ORD.push(m)});
 ORD.forEach(o=>{const it=IT(o.it);if(it)it.b=it.b.filter(b=>b[3]!==o.id)});
 return true}
async function liveLoadNotifs(){
 const r=await API.req("GET","/api/notifications");
 const link=l=>{if(!l)return"";const p=String(l).split("/");if(p[0]==="order")return p[2]==="chat"?`order-${p[1]}-chat`:`order-${p[1]}`;if(p[0]==="equipment")return"item-"+p[1];if(p[0]==="request")return"request";return""};
 const list=(r.items||[]).map(n=>({id:n.id,t:n.title,b:n.body||"",u:n.read?0:1,h:link(n.link),_srv:!n.read}));
 const sg=JSON.stringify(list.map(n=>n.id+":"+n.u)),ch=sg!==LIVE.nsig;LIVE.nsig=sg;
 const local=NOTIF.filter(n=>n.id).reduce((m,n)=>(m[n.id]=n.u,m),{});
 list.forEach(n=>{if(local[n.id]===0)n.u=0});
 fillArr(NOTIF,list);updBell();return ch}
async function liveLoadReq(){
 try{const r=await API.req("GET","/api/requests");const mine=S.role==="renter"?1:0;
  const rows=(r.items||[]).map(x=>({id:x.id,cat:x.category_id,t:x.body,from:Math.max(0,off(isoOf(x.start_date))),days:x.days,addr:x.address,bud:x.budget||0,mine,uid:x.renter_id,
   offers:(x.offers||[]).map(o=>({it:o.equipmentId,p:o.priceDay,note:o.note||"",ago:dmy(isoOf(o.createdAt))}))}));
  REQ.length=0;REQ.push(...rows)}catch(e){}}
async function liveLoadMod(){
 if(S.role!=="admin")return;
 try{const r=await API.req("GET","/api/admin/moderation");PEND.length=0;r.items.forEach(x=>PEND.push({n:x.name,o:x.owner,cat:catN(x.category_id),d:dmy(isoOf(x.created_at)),id:x.id}))}catch(e){}
}
async function liveLoadOwnerPay(){
 if(S.role==="renter")return;
 try{const r=await API.req("GET","/api/users/me/pay-info");const p=r.payInfo||{};if(p&&(p.cash!==undefined||p.card||p.bank))LS.set(payKey(ME.owner),Object.assign({cash:true,card:"",cardName:"",bank:""},p))}catch(e){}}
async function liveLoadSettings(){try{const r=await API.req("GET","/api/settings/public");Object.assign(S.set,r.settings||{})}catch(e){}}
async function liveChat(id){
 const o=OR(id);if(!o||!LIVE.on())return;
 try{const r=await API.req("GET",`/api/orders/${id}/messages`);const prev=o.chat.length;
  o.chat=(r.items||[]).map(m=>({me:m.sender_id===myId()?1:0,t:m.body,d:new Date(m.created_at),url:m.attachment_url||""}));
  return o.chat.length!==prev}catch(e){return false}}

/* ---------- to'liq yuklash / yangilash ---------- */
async function liveFull(){
 if(!LIVE.api())return false;
 LIVE.busy=true;
 try{
  await liveLoadSettings();
  await liveLoadItems();
  if(LIVE.on()){
   await Promise.all([liveLoadOrders(true),liveLoadNotifs(),liveLoadReq(),liveLoadMod(),liveLoadOwnerPay()]);
   LIVE.loaded=true}
  else{ORD.length=0;NOTIF.length=0;REQ.length=0}
  return true}
 catch(e){console.warn("live:",e.message);return false}
 finally{LIVE.busy=false}}
async function liveInit(){
 if(!LIVE.api())return syncFromApi();
 const ok=await liveFull();
 if(ok&&LIVE.on()){const x=route();if(x.name==="order"&&x.args[1]==="chat")liveChat(x.args[0]).then(()=>rerender())}
 return ok}
const LIVE_PAGES=/^#(orders|order|owner|renter|admin|messages|notifications|cabinet|request)/;
async function liveRefresh(force){
 if(!LIVE.on()||LIVE.busy||document.hidden&&!force)return;
 LIVE.busy=true;
 try{
  const [co,cn]=await Promise.all([liveLoadOrders(!!force),liveLoadNotifs()]);
  let cc=false;const x=route();
  if(x.name==="order"&&x.args[1]==="chat")cc=!!(await liveChat(x.args[0]));
  if(x.name==="messages"){const o=OR(S.msgSel)||myOrders()[0];if(o)cc=!!(await liveChat(o.id))}
  if(S.role==="admin")await liveLoadMod();
  if(co||cn||cc||force){
   const a=document.activeElement,typing=a&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)&&!(a.classList&&a.classList.contains("dpi"))&&(a.type==="file"||a.value);
   const modal=$("#modal").classList.contains("on");
   if(force||(!typing&&!modal&&LIVE_PAGES.test(location.hash)))rerender();else updBell()}}
 catch(e){console.warn("live:",e.message)}
 finally{LIVE.busy=false}}
setInterval(()=>liveRefresh(false),9000);
document.addEventListener("visibilitychange",()=>{if(!document.hidden)liveRefresh(true)});
/* o'qilgan bildirishnomalarni serverga yuborish */
setInterval(()=>{if(!LIVE.on())return;const ids=NOTIF.filter(n=>n.id&&!n.u&&n._srv).map(n=>n.id);if(!ids.length)return;NOTIF.forEach(n=>{if(ids.includes(n.id))n._srv=false});API.req("POST","/api/notifications/read",{ids}).catch(()=>{})},2500);
window.addEventListener("hashchange",()=>{if(!LIVE.on())return;const x=route();
 if(x.name==="item"||x.name==="booking"||x.name==="calculator"){const id=x.name==="booking"?(S.book&&S.book.id):x.args[0];if(id)liveRefreshItem(+id).then(()=>{if(["item","booking","calculator"].includes(route().name))rerender()})}
 if(x.name==="order"){const o=OR(x.args[0]);if(o&&x.args[1]==="chat")liveChat(o.id).then(()=>rerender())}
 if(x.name==="messages"){const o=OR(S.msgSel)||myOrders()[0];if(o)liveChat(o.id).then(()=>rerender())}});

/* ---------- kirish / chiqish ---------- */
{const _signIn=signIn,_signOut=signOut;
 signIn=function(u,r){_signIn(u,r);if(LIVE.api()){ME.renter=myName();ME.owner="u:"+u.id;LIVE.sig="";LIVE.det={};liveFull().then(()=>rerender())}};
 signOut=function(){_signOut();if(LIVE.api()){LIVE.sig="";LIVE.det={};LIVE.loaded=false;ORD.length=0;NOTIF.length=0;REQ.length=0;liveFull().then(()=>rerender())}}}
isDemoU=()=>LIVE.api()?false:(!S.user||DEMO_USERS.some(d=>d.id===S.user.id));
{const _apply=applyWS;applyWS=function(){if(LIVE.api()){const u=S.user;if(u){ME.renter=myName();ME.owner="u:"+u.id}else{ME.renter="";ME.owner=-1}fillArr(HIST_OWN,[0,0,0,0,0]);fillArr(HIST_REN,[0,0,0,0,0]);if(u)fillArr(STAFF,[{n:u.name,r:"Rahbar (siz)",book:1,pay:1,act:1}]);REV.length=0;updBell();return}_apply()}}
{const _clear=clearWS;clearWS=function(){if(LIVE.api())return;_clear()}}
{const _persist=persistWS;persistWS=function(){if(LIVE.api())return;_persist()}}
myOrders=function(){if(LIVE.api())return ORD.slice();return S.role==="admin"?ORD:S.role==="owner"?ORD.filter(o=>IT(o.it).o===ME.owner):ORD.filter(o=>o.renter===ME.renter)};
/* to'lov usullari: server rejimida egasi ma'lumoti buyurtma bilan keladi */
{const _opi=ownerPayInfo;ownerPayInfo=function(oid){
 if(LIVE.api()){if(oid===undefined||oid===ME.owner)return LS.get(payKey(ME.owner),{cash:true,card:"",cardName:"",bank:""});
  const o=ORD.find(x=>IT(x.it)&&IT(x.it).o===oid&&LIVE.payInfo&&LIVE.payInfo[String(x.ownerId)]);const p=o&&LIVE.payInfo[String(o.ownerId)];return Object.assign({cash:true,card:"",cardName:"",bank:""},p||{})}
 return _opi(oid)}}

/* ---------- amallar ---------- */
const errToast=e=>toast(e&&e.message||"Xatolik");
async function liveDo(id,path,body,ok,after){
 try{const r=await API.orderAction(id,path,body);LIVE.det[id]=null;await liveRefresh(true);if(ok)toast(typeof ok==="function"?ok(r):ok);if(after)after(r)}
 catch(e){errToast(e);liveRefresh(true)}}
async function liveUpload(files){
 const fs=[...files].filter(f=>f&&f.size);if(!fs.length)return [];
 const fd=new FormData();fs.forEach(f=>fd.append("files",f));
 const r=await API.req("POST","/api/users/uploads",fd,true);return r.urls||[]}
function liveWrap(map){for(const k of Object.keys(map)){const orig=ACT[k];ACT[k]=(b,id,v,e)=>LIVE.on()?map[k](b,id,v,e):(orig?orig(b,id,v,e):undefined)}}
function liveWrapForms(map){for(const k of Object.keys(map)){const orig=FORMS[k];FORMS[k]=(f,d)=>LIVE.on()?map[k](f,d):(orig?orig(f,d):undefined)}}
const reasonModal=(title,hint,act,id,ph)=>openM(`<h2>${title}</h2><p class="mute sm">${hint}</p><textarea id="rsn" rows="3" placeholder="${ph||"Sababni yozing"}"></textarea><div class="row" style="margin-top:12px"><button class="btn e" data-act="${act}" data-id="${id}">Yuborish</button><button class="btn l" data-act="close">Bekor</button></div>`);

/* ---------- demo rejim: yangi to'lov amallari ---------- */
Object.assign(FORMS,{paysend:(function(orig){return (f,d)=>{const o=OR(+f.dataset.id);if(!o)return;const amt=dueOf(o);if(amt<=0){toast("To'lanadigan summa yo'q");return}
 const m=d.m||"cash",file=d.proof&&d.proof.size?d.proof:null;if(m!=="cash"&&!file){toast("Karta yoki bank o'tkazmasi uchun chek suratini yuklang");return}
 o.payReq={amt,m,note:(d.note||"").trim(),st:"rev",at:Date.now(),proof:file?URL.createObjectURL(file):""};o.pays.push(o.payReq);o.hist.push({s:`To'lov qayd etildi: ${PAYM[m]}, ${fmt(amt)}`,t:new Date()});
 notify(`#${o.id}: ijarachi to'lov qildi`,`${PAYM[m]} · ${fmt(amt)} — pul kelganini tasdiqlang`,"order-"+o.id);persistWS();toast("Ijaraga beruvchiga yuborildi — u pul kelganini tasdiqlaydi");rerender()}})(FORMS.paysend)});
(function(){const demo=(k,fn)=>{ACT[k]=fn};
 /* ega «pul kelmadi» desa: ijarachi nizo ochishi mumkin */
 demo("pay-disp",(b,id)=>reasonModal("Administratorga murojaat","Pulni o'tkazganingizni va nima bo'lganini yozing. Administrator chek va ega javobini ko'rib chiqadi.","pay-disp-ok",id,"Masalan: 9-dekabr 14:20 da Humo kartadan o'tkazdim, chek ilova qilingan"));
 demo("pay-disp-ok",(b,id)=>{const o=OR(id),note=($("#rsn").value||"").trim();if(note.length<5){toast("Nima bo'lganini yozing (kamida 5 belgi)");return}const l=lastRej(o);if(!l){toast("Nizo ochish uchun ega avval to'lovni rad etgan bo'lishi kerak");return}
  l.st="disp";o.payDisp={at:Date.now(),by:"renter",note};o.hist.push({s:"To'lov nizosi ochildi: "+note,t:new Date()});closeM();notify(`To'lov nizosi #${o.id}`,note,"order-"+o.id);persistWS();toast("Administratorga yuborildi — qaror chiqishi bilan xabar beramiz");rerender()});
 demo("pay-esc",(b,id)=>{const o=OR(id);if(!o.payReq)return;o.payDisp={at:Date.now(),by:"renter",note:`Ega ${Math.floor(payHours(o))} soat javob bermadi`};o.hist.push({s:"Ega javob bermadi — administratorga uzatildi",t:new Date()});persistWS();toast("Administratorga yuborildi");rerender()});
 demo("pay-res",(b,id,v)=>{const o=OR(id),note=(($("#prn")||{}).value||"").trim();if(note.length<3){toast("Qaror sababini yozing");return}if(!o.payDisp)return;
  const p=o.pays.filter(x=>x.st==="disp"||x.st==="rev").slice(-1)[0]||o.pays.slice(-1)[0];
  if(v==="confirm"){if(p)p.st="ok";o.paid=o.total;o.depPaid=true;o.payReq=null;o.payDisp=null;if(o.st===3)setStatus(o,4,"administrator tasdiqladi: "+note);else notify(`#${o.id}: to'lov tasdiqlandi`,note);toast("To'lov tasdiqlandi — buyurtma davom etadi")}
  else{if(p)p.st="rej";o.payReq=null;o.payDisp=null;o.hist.push({s:"Administrator to'lovni tasdiqlamadi — "+note,t:new Date()});notify(`#${o.id}: to'lov tasdiqlanmadi`,note,"order-"+o.id);toast("To'lov rad etildi — ijarachiga xabar ketdi")}
  persistWS();rerender()})})();

liveWrap({
 accept:(b,id)=>liveDo(id,"accept",{},"Tasdiqlandi. Shartnoma tuzildi, ijarachiga to'lov uchun xabar ketdi"),
 "reject-ok":(b,id)=>{const reason=$("#rr").value+($("#rrt").value.trim()?": "+$("#rrt").value.trim():"");closeM();liveDo(id,"reject",{reason},"Buyurtma rad etildi, sanalar bo'shatildi")},
 "cancel-ok":(b,id)=>{closeM();liveDo(id,"cancel",{},"Buyurtma bekor qilindi, sanalar bo'shatildi")},
 "pay-conf":(b,id)=>liveDo(id,"confirm-payment",{},"To'lov tasdiqlandi — ijarachiga xabar ketdi"),
 "pay-rej-ok":(b,id)=>{const reason=$("#prr").value+($("#prt").value.trim()?": "+$("#prt").value.trim():"");closeM();liveDo(id,"reject-payment",{reason},"Ijarachiga xabar ketdi")},
 "pay-disp":(b,id)=>reasonModal("Administratorga murojaat","Pulni o'tkazganingizni va nima bo'lganini yozing. Administrator chek va ega javobini ko'rib chiqadi.","pay-disp-ok",id,"Masalan: 9-dekabr 14:20 da Humo kartadan o'tkazdim, chek ilova qilingan"),
 "pay-disp-ok":(b,id)=>{const note=$("#rsn").value.trim();closeM();liveDo(id,"dispute-payment",{note},"Administratorga yuborildi — qaror chiqishi bilan xabar beramiz")},
 "pay-esc":(b,id)=>liveDo(id,"escalate-payment",{},"Administratorga yuborildi"),
 "pay-res":(b,id,v)=>{const note=($("#prn")||{}).value||"";liveDo(id,"resolve-payment",{decision:v,note},v==="confirm"?"To'lov tasdiqlandi — buyurtma davom etadi":"To'lov rad etildi — ijarachiga xabar ketdi")},
 ship:(b,id)=>liveDo(id,"ship",{},"Yetkazish boshlandi — ijarachiga xabar ketdi"),
 extend:(b,id)=>liveDo(id,"extend",{days:1},r=>`Ijara uzaytirildi, qo'shimcha ${fmt(r.added||0)}`),
 ret:(b,id)=>liveDo(id,"start-return",{},"Qaytarish boshlandi — dalolatnomani to'ldiring",()=>{location.hash=`#order-${id}-dalolatnoma`}),
 "dep-ok":(b,id)=>liveDo(id,"release-deposit",{},`Garovni ${S.set.refundD} ish kuni ichida ijarachiga qaytaring`),
 "claim-send":(b,id)=>{const amount=+$("#ca").value||0,reason=$("#cw").value.trim();closeM();liveDo(id,"claim",{amount,reason},"Da'vo yuborildi — ijarachi javobi kutilmoqda")},
 "claim-ok":(b,id)=>liveDo(id,"accept-claim",{},"Qaror qabul qilindi, qolgan garov ish kunlarida qaytadi"),
 dispute:(b,id)=>reasonModal("Nizo ochish","Administrator dalolatnomalar, foto va chat asosida qaror chiqaradi.","dispute-ok",id,"Nima uchun rozi emassiz?"),
 "dispute-ok":(b,id)=>{const reason=$("#rsn").value.trim();closeM();liveDo(id,"dispute",{reason},"Nizo ochildi — administrator ko'rib chiqadi")},
 "disp-dec":(b,id)=>{const w=+$(`[data-disp="${id}"]`).value;liveDo(id,"resolve",{withhold:w},"Qaror chiqarildi, ikkala tomonga xabar ketdi")},
 review:(b,id)=>{const gs=$$(".stars");if(gs.some(s=>!s.dataset.s)){toast("Har bir mezonga yulduz qo'ying");return}const v=gs.map(s=>+s.dataset.s),stars=Math.round(v.reduce((a,c)=>a+c,0)/v.length);const scores={};v.forEach((x,i)=>scores["m"+i]=x);liveDo(id,"review",{stars,scores,body:($("#revt")||{}).value||""},"Baho yuborildi")},
 submit:async()=>{if(!$("#agree").checked){toast("Shartlarga rozilikni belgilang");return}const it=IT(S.book.id),c=getCalc(it),r=compute(it,c);if(r.err.length){toast(r.err[0]);S.step=1;render();return}
  try{const b=S.book;const o=await API.createOrder(liveBody(it,c,b));S.book=null;await liveRefresh(true);toast("Buyurtma yuborildi. Egasi "+S.set.replyH+" soat ichida javob beradi");location.hash="#order-"+o.order.id}catch(e){errToast(e);await liveRefreshItem(it.id);rerender()}},
 block:async(b,id,v)=>{const it=IT(id),o=+v,s=dayState(it,o),iso=ds(addD(T0,o));
  try{if(s==="f")await API.req("POST",`/api/equipment/${id}/blocks`,{from:iso,to:iso});
   else if(s==="m"){const cal=await API.req("GET",`/api/equipment/${id}/calendar?from=${iso}&to=${iso}`);const bl=(cal.blocks||[]).find(x=>x.kind==="manual");if(bl)await API.req("DELETE",`/api/equipment/${id}/blocks/${bl.id}`)}
   else{toast(`Bu kunda buyurtma bor (#${dayOrder(it,o)}) — uni yopib bo'lmaydi`);return}
   await liveRefreshItem(id);rerender()}catch(e){errToast(e)}},
 promo:async(b,id)=>{const it=IT(id),np=it.promo?0:15;try{await API.req("PATCH","/api/equipment/"+id,{promo_pct:np});it.promo=np;toast(np?"Bo'sh kunlarga −15% aksiya yoqildi — katalogda belgi chiqadi":"Aksiya o'chirildi");rerender()}catch(e){errToast(e)}},
 "price-tip":async(b,id,v)=>{const it=IT(id),np=Math.round(it.pd*+v/10000)*10000;try{await API.req("PATCH","/api/equipment/"+id,{price_day:np});it.pd=np;toast(`Yangi narx: ${fmt(np)} / kun. Tasdiqlangan buyurtmalar narxi o'zgarmaydi`);rerender()}catch(e){errToast(e)}},
 "item-del-ok":async(b,id)=>{try{await API.req("DELETE","/api/equipment/"+id);const i=ITEMS.findIndex(x=>x.id===+id);if(i>=0)ITEMS.splice(i,1);closeM();toast("E'lon o'chirildi");rerender()}catch(e){closeM();errToast(e)}},
 "mod-ok":async(b,id,v)=>{const p=PEND[+v];if(!p)return;try{await API.req("POST",`/api/equipment/${p.id}/moderate`,{decision:"approve"});await liveLoadItems();await liveLoadMod();toast("E'lon «Faol» holatiga o'tdi");rerender()}catch(e){errToast(e)}},
 "mod-no-ok":async(b,id,v)=>{const p=PEND[+v];if(!p)return;const reason=($("#mr").value||"").trim();if(!reason){toast("Rad etish sababini yozing");return}try{await API.req("POST",`/api/equipment/${p.id}/moderate`,{decision:"reject",reason});closeM();await liveLoadItems();await liveLoadMod();toast("Egasiga sabab bilan xabar ketdi");rerender()}catch(e){errToast(e)}},
 setrole:(b,id,v)=>{if(!S.user.roles.includes(v)){toast("Bu rol hisobingizda yo'q");return}S.role=v;persistSession();save();closeM();toast(RN[v]+" rejimi");liveFull().then(()=>{location.hash=homeOf(v);rerender()})}
});
{const orig=ACT["demo-login"];ACT["demo-login"]=async(b,id,v,e)=>{if(!LIVE.api())return orig(b,id,v,e);const u=DEMO_USERS.find(x=>x.id===v);try{const r=await API.login(u.email,"Demo1234");API.setToken(r.token);signIn(Object.assign({},r.user,{role:r.user.roles[0]}),true);toast(`${RN[S.role]} sifatida kirdingiz`);afterLogin()}catch(err){errToast(err)}}}
function liveBody(it,c,b){
 return {equipmentId:it.id,mode:c.mode,start:c.start,end:calcEnd(c),months:c.mode==="month"?+c.months||1:undefined,startTime:c.mode==="hour"?c.t1:undefined,endTime:c.mode==="hour"?c.t2:undefined,
  operator:!!c.operator,delivery:c.delivery?"owner":"self",km:+c.km||0,address:b.addr||c.addr||"",project:b.proj||"",window:b.win||"09:00–12:00",agree:true}}
liveWrapForms({
 cartf:async(f,d)=>{let n=0;for(const x of S.cart.slice()){const it=IT(x.id),c=Object.assign(defCalc(it),x.c);if(compute(it,c).err.length){toast(`${it.n}: sanalarda xato`);return}
   try{await API.createOrder(liveBody(it,c,{proj:d.proj,addr:d.addr}));n++;S.cart=S.cart.filter(y=>y!==x)}catch(e){toast(`${it.n}: ${e.message}`);break}}
  save();await liveRefresh(true);if(n){toast(`${n} ta buyurtma yuborildi — «${d.proj}» loyihasi`);location.hash="#renter-orders"}},
 paysend:async(f,d)=>{const o=OR(+f.dataset.id);if(!o)return;const m=d.m||"cash",file=d.proof&&d.proof.size?d.proof:null;
  if(m!=="cash"&&!file){toast("Karta yoki bank o'tkazmasi uchun chek suratini yuklang");return}
  try{let proof;if(file){if(!/^image\//.test(file.type)){toast("Chek rasm (JPG, PNG) bo'lsin");return}proof=(await liveUpload([file]))[0]}
   await API.orderAction(o.id,"pay",{method:m,note:(d.note||"").trim(),proof});await liveRefresh(true);toast("Ijaraga beruvchiga yuborildi — u pul kelganini tasdiqlaydi")}catch(e){errToast(e)}},
 act:async(f,d)=>{const o=OR(f.dataset.id),k=f.dataset.k,inp=f.querySelector("input[data-ph]"),files=inp?[...inp.files].filter(x=>x.size):[];
  if(files.length<1){toast("Kamida bitta foto biriktiring");return}if(files.some(x=>!/^image\//.test(x.type))){toast("Dalolatnomaga faqat rasm (JPG, PNG) yuklanadi");return}
  if(k==="h"&&o.paid<o.total){toast("Topshirishdan oldin to'lov to'liq bo'lishi kerak");return}
  try{const photos=await liveUpload(files);await API.orderAction(o.id,k==="h"?"handover":"return-act",{motoHours:d.mh,fuel:d.fuel,defects:d.def||"",photos,signedOwner:true,signedRenter:true});delete S.act[o.id+k];save();await liveRefresh(true);
   toast(k==="h"?"Topshirildi — ijara boshlandi":"Qaytarish dalolatnomasi imzolandi — egasi garov bo'yicha qaror beradi");location.hash="#order-"+o.id}catch(e){errToast(e)}},
 chat:async(f,d)=>{const txt=(d.msg||"").trim();if(!txt)return;const o=OR(f.dataset.id);try{await API.req("POST",`/api/orders/${o.id}/messages`,{body:txt});await liveChat(o.id);rerender()}catch(e){errToast(e)}},
 reqf:async(f,d)=>{try{await API.req("POST","/api/requests",{categoryId:d.cat,body:d.t,startDate:d.from||ds(T0),days:+d.days||1,address:d.addr,budget:+d.bud||0});await liveLoadReq();toast("So'rov joylandi — mos egalarga xabar yuborildi");render()}catch(e){errToast(e)}},
 offer:async(f,d)=>{try{await API.req("POST",`/api/requests/${f.dataset.id}/offers`,{equipmentId:+d.it,priceDay:+d.p,note:d.note||""});await liveLoadReq();toast("Taklifingiz ijarachiga yuborildi");render()}catch(e){errToast(e)}},
 addf:async(f,d)=>{const id=f.dataset.id,inp=$("#addph"),files=inp?[...inp.files].filter(x=>x.size):[];
  if(!id&&files.length<3){toast("Kamida 3 ta rasm yuklang");return}
  const catSub=(CATS.find(c=>c.id===d.cat)||CATS[0]);const specs={};const sch=SCHEMA[d.cat]||[];sch.forEach((nm,k)=>{if(d["sp"+k])specs[nm]=d["sp"+k]});
  const body={name:d.n,category_id:d.cat,sub:d.sub||catSub.sub[0].n,brand:d.brand,model:d.model,year:+d.y,condition:d.cond,city:d.city,area:d.area||"",price_day:+d.pd,price_hour:+d.ph||0,min_days:+d.minD||1,deposit:+d.dep||0,
   operator_price:+d.op||0,operator_required:d.opmode==="req",operator_included:d.opmode==="in",delivery_per_km:+d.del||0,delivery_min:+d.delMin||0,self_pickup:!!d.self,insured:!!d.ins,specs};
  try{if(files.length){const urls=await liveUpload(files);body.photos=urls}
   if(id){await API.req("PATCH","/api/equipment/"+id,body);toast("Saqlandi. Yangi narx faqat yangi buyurtmalarga — tasdiqlanganlar o'zgarmaydi")}
   else{await API.req("POST","/api/equipment",body);toast("E'lon «Tekshiruvda» holatiga o'tdi — administrator tasdiqlagach faol bo'ladi")}
   await liveLoadItems();await liveLoadMod();location.hash="#owner-fleet"}catch(e){errToast(e)}}
});
/* to'lov usullari: server rejimida pul bo'yicha ma'lumot serverda saqlanadi (api.js dagi payinf shuni qiladi) */
document.addEventListener("change",e=>{const t=e.target;if(!LIVE.on())return;
 if(t.dataset&&t.dataset.st){const it=IT(t.dataset.st),ns=t.value,code=EQ_ST[ns];if(!code)return;API.req("PATCH",`/api/equipment/${it.id}/status`,{status:code}).then(()=>liveRefreshItem(it.id)).catch(err=>{toast(err.message);liveLoadItems().then(()=>rerender())})}
 if(t.name==="proof"&&t.files&&t.files[0]){const p=$("#proofprev");if(p&&t.files[0].type.startsWith("image/"))p.innerHTML=`<img src="${URL.createObjectURL(t.files[0])}" alt="Chek">`}
 if(t.dataset&&t.dataset.att&&t.files[0]){e.stopPropagation();const o=OR(t.dataset.att),f=t.files[0];liveUpload([f]).then(u=>API.req("POST",`/api/orders/${o.id}/messages`,{body:"Fayl: "+f.name,attachment:u[0]})).then(()=>liveChat(o.id)).then(()=>rerender()).catch(errToast)}},true);
/* sozlamalar (administrator) serverga yoziladi */
document.addEventListener("input",e=>{const t=e.target;if(!LIVE.on()||S.role!=="admin"||!t.dataset||!t.dataset.s)return;clearTimeout(t._lt);t._lt=setTimeout(()=>API.req("PUT","/api/admin/settings",{[t.dataset.s]:+t.value}).catch(errToast),800)});

/* ---------- chek suratini ko'rsatish (demo rejimida ham ishlaydi) ---------- */
document.addEventListener("change",e=>{const t=e.target;if(t.name==="proof"&&t.files&&t.files[0]&&!LIVE.on()){const p=$("#proofprev");if(p&&t.files[0].type.startsWith("image/"))p.innerHTML=`<img src="${URL.createObjectURL(t.files[0])}" alt="Chek">`}});


if(!LIVE.api()){const f=document.querySelector("footer p.fsm");if(f)f.textContent+=" Demo rejim: ma'lumotlar faqat shu brauzerda saqlanadi."}
