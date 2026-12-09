/* ---------- utils ---------- */
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const grp=n=>Math.round(n).toLocaleString("ru-RU").replace(/[  ,]/g," ");
const fmt=n=>grp(n)+" so'm";
const fmtS=n=>Math.abs(n)>=1e9?(Math.round(n/1e8)/10+" mlrd").replace(".",","):Math.abs(n)>=1e6?(Math.round(n/1e5)/10+" mln").replace(".",","):Math.round(n/1e3)+" ming";
const T0=new Date();T0.setHours(0,0,0,0);
const addD=(d,n)=>{const x=new Date(d);x.setDate(x.getDate()+n);return x};
const ds=d=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
const pdt=s=>new Date(s+"T00:00");
const off=s=>Math.round((pdt(s)-T0)/864e5);
const dmy=s=>{if(!s)return "";const d=pdt(s);return String(d.getDate()).padStart(2,"0")+"."+String(d.getMonth()+1).padStart(2,"0")+"."+d.getFullYear()};
const MON=["yan","fev","mar","apr","may","iyun","iyul","avg","sen","okt","noy","dek"];
const MONF=["Yanvar","Fevral","Mart","Aprel","May","Iyun","Iyul","Avgust","Sentabr","Oktabr","Noyabr","Dekabr"];
const WD=["Ya","Du","Se","Ch","Pa","Ju","Sh"];
const hd=d=>d.getDate()+" "+MON[d.getMonth()];
const hds=s=>hd(pdt(s));
const tm=d=>String(d.getHours()).padStart(2,"0")+":"+String(d.getMinutes()).padStart(2,"0");
const fmtT=ms=>{const s=Math.max(0,Math.floor(ms/1000)),h=Math.floor(s/3600),m=Math.floor(s%3600/60),x=s%60;return (h?h+" soat ":"")+String(m).padStart(2,"0")+":"+String(x).padStart(2,"0")};
const workDays=(d,n)=>{let x=new Date(d),k=0;while(k<n){x=addD(x,1);const w=x.getDay();if(w!==0&&w!==6)k++}return x};
const IT=id=>ITEMS.find(x=>x.id===+id);
const OR=id=>ORD.find(x=>x.id===+id);
const catN=id=>(CATS.find(c=>c.id===id)||{}).n||"";
const pic=(it,cls)=>`<img class="${cls||""}" src="${it.photo||`img/${it.img}.jpg`}" alt="${esc(it.n)}" loading="lazy" decoding="async">`;
const val=el=>el?(el.dataset.v!==undefined?el.dataset.v:el.value):"";
const IC={dl:'<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>',phone:'<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/>',eye:'<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',eyeoff:'<path d="M3 3l18 18M10.6 5.1A10.7 10.7 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4.2M6.6 6.6A17 17 0 0 0 2 12s3.6 7 10 7a10 10 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',search:'<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',home:'<path d="M3 11 12 4l9 7v9H3z"/>',map:'<path d="m9 4-6 2v14l6-2 6 2 6-2V4l-6 2z"/><path d="M9 4v14M15 6v14"/>',plus:'<path d="M12 5v14M5 12h14"/>',doc:'<path d="M14 3H6v18h12V7z"/><path d="M14 3v4h4"/>',chat:'<path d="M4 5h16v11H8l-4 4z"/>',bell:'<path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10 21h4"/>',user:'<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>',users:'<circle cx="9" cy="8" r="3.5"/><path d="M2 20c.8-3.5 3.5-5 7-5s6.2 1.5 7 5M16 4.5a3.5 3.5 0 0 1 0 7M18 15c2 .6 3.4 2.2 4 5"/>',chart:'<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',cog:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',shield:'<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z"/>',card:'<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18"/>',cal:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',check:'<path d="M20 6 9 17l-5-5"/>',heart:'<path d="M12 21s-8-5.3-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.7-8 11-8 11z"/>',cart:'<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l3 12h11l2-8H6"/>',truck:'<path d="M2 6h12v10H2zM14 9h4l4 4v3h-8"/><circle cx="6" cy="18" r="2"/><circle cx="18" cy="18" r="2"/>',star:'<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',filter:'<path d="M3 5h18l-7 8v6l-4 2v-8z"/>',box:'<path d="M3 7l9-4 9 4v10l-9 4-9-4z"/><path d="M3 7l9 4 9-4M12 11v10"/>',wrench:'<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z"/>',flag:'<path d="M4 21V4h12l-2 4 2 4H4"/>',log:'<path d="M4 4h16v16H4zM8 8h8M8 12h8M8 16h5"/>',lock:'<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',qr:'<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><path d="M14 14h3v3h-3zM18 18h3v3h-3z"/>',send:'<path d="m22 2-11 11M22 2l-7 20-4-9-9-4z"/>',upload:'<path d="M12 16V4M7 9l5-5 5 5M4 20h16"/>',pen:'<path d="M12 20h9M16.5 3.5a2.1 2.1 0 1 1 3 3L7 19l-4 1 1-4z"/>',layers:'<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5"/>',tag:'<path d="M20 12 12 20l-9-9V3h8z"/><circle cx="7.5" cy="7.5" r="1.5"/>',help:'<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 0 1 5 0c0 2-2.5 2-2.5 4M12 17h.01"/>',moon:'<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',menu:'<path d="M3 6h18M3 12h18M3 18h18"/>',grid:'<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',calc:'<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 12h2M14 12h2M8 16h2M14 16h2"/>',x:'<path d="M18 6 6 18M6 6l12 12"/>',alert:'<path d="M12 3 2 21h20z"/><path d="M12 10v4M12 18h.01"/>',money:'<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="3"/>',bldg:'<path d="M4 21V5l8-2v18M12 21h8V9l-8-2M8 8h.01M8 12h.01M8 16h.01M16 12h.01M16 16h.01"/>',idc:'<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="11" r="2"/><path d="M6 16c.5-1.5 1.6-2 3-2s2.5.5 3 2M14 10h4M14 13h3"/>'};
const ic=(n,s)=>`<svg width="${s||18}" height="${s||18}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[n]||""}</svg>`;

const RCPT=(n)=>"data:image/svg+xml;utf8,"+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="240" height="320" viewBox="0 0 240 320"><rect width="240" height="320" fill="#f6f6f4"/><rect x="20" y="20" width="200" height="280" rx="10" fill="#fff" stroke="#d8d8d2"/><rect x="40" y="44" width="90" height="10" rx="3" fill="#2b2f36"/><rect x="40" y="70" width="160" height="6" rx="3" fill="#c9c9c2"/><rect x="40" y="86" width="140" height="6" rx="3" fill="#c9c9c2"/><rect x="40" y="130" width="70" height="8" rx="3" fill="#ff5a1f"/><rect x="40" y="150" width="160" height="22" rx="4" fill="#eee"/><text x="46" y="166" font-family="sans-serif" font-size="13" fill="#222">${n||"To'lov cheki"}</text><circle cx="168" cy="250" r="22" fill="none" stroke="#2e9e5b" stroke-width="3"/><path d="M158 250l8 8 14-16" fill="none" stroke="#2e9e5b" stroke-width="3"/></svg>`);
/* ---------- state ---------- */
const DEF_F=()=>({q:"",cat:"",sub:"",type:"",city:"",from:"",to:"",pt:"day",pmin:"",pmax:"",op:false,del:false,ins:false,r4:false,radius:"",year:"",cap:"",pow:"",sort:"pop"});
const S={role:"renter",lang:"uz",fav:new Set([1,7]),cmp:[],view:"list",mapMode:"tash",f:DEF_F(),set:{fee:0,prepay:30,insB:3,insE:6,depCut:50,promo:0,credit:0,replyH:24,payReviewH:24,holdM:30,freeH:48,refundD:3,reviewD:14,maxFails:5,lockM:15,minPw:8,maint:false,backupAt:0},calc:{},book:null,step:1,saved:[],recent:[],cart:[],adm:"ov",oTab:"all",fails:0,lock:0,gcal:false,job:"dig",size:"m",calV:"week",calD:0,calItem:0,period:30,msgSel:0,myid:false,tgLinked:false,corpUsed:12400000,act:{}};
try{const d=JSON.parse(localStorage.getItem("rentequip-v3")||"{}");if(d.fav)S.fav=new Set(d.fav);["saved","recent","cart","act","lang"].forEach(k=>{if(d[k]!==undefined)S[k]=d[k]});if(d.theme)document.documentElement.dataset.theme=d.theme}catch(e){}
const save=()=>{try{localStorage.setItem("rentequip-v3",JSON.stringify({fav:[...S.fav],role:S.role,saved:S.saved,recent:S.recent,cart:S.cart,act:S.act,lang:S.lang,theme:document.documentElement.dataset.theme||""}))}catch(e){}};

/* ---------- calendar blocks ---------- */
const dayState=(it,o)=>{for(const b of it.b){if(o>=b[0]&&o<b[0]+b[1])return b[2]}return "f"};
const dayOrder=(it,o)=>{for(const b of it.b){if(o>=b[0]&&o<b[0]+b[1])return b[3]}return 0};
const rangeFree=(it,a,b,ignore)=>{for(let o=a;o<=b;o++){for(const x of it.b){if(x[3]&&x[3]===ignore)continue;if(o>=x[0]&&o<x[0]+x[1])return false}}return true};
const addBlock=(it,s,l,t,oid)=>it.b.push([s,l,t,oid||0]);
const setBlocks=(oid,t)=>ITEMS.forEach(it=>it.b.forEach(b=>{if(b[3]===oid)b[2]=t}));
const dropBlocks=oid=>ITEMS.forEach(it=>{it.b=it.b.filter(b=>b[3]!==oid)});

/* ---------- pricing ---------- */
function defCalc(it){let s=1;while(s<60&&!rangeFree(it,s,s+Math.max(3,it.minD-1)))s++;if(s>=60)s=1;const len=Math.max(4,it.minD);return {mode:it.minD>=30?"month":"day",start:ds(addD(T0,s)),end:ds(addD(T0,s+len-1)),months:1,t1:"08:00",t2:"18:00",operator:!!it.opReq,opId:it.ops[0]||0,delivery:!!(it.del||it.delMin)&&!it.opIn,dtype:it.self?"owner":"owner",km:12,addr:"",ins:"none",promo:""}}
const getCalc=it=>S.calc[it.id]||(S.calc[it.id]=defCalc(it));
function calcEnd(c){return c.mode==="month"?ds(addD(pdt(c.start),(+c.months||1)*30-1)):c.end}
function compute(it,c,ignore){
 const err=[];let rent=0,units="",days=1,disc=0,discP=0,hours=0;
 const end=calcEnd(c),a=off(c.start),b=off(end);
 if(c.mode==="hour"){if(!it.ph||!it.minH)err.push("Bu uskuna soatbay berilmaydi");const st=new Date(c.start+"T"+(c.t1||"08:00")),en=new Date(end+"T"+(c.t2||"18:00"));hours=Math.ceil((en-st)/36e5);if(hours<1)hours=1;if(it.minH&&hours<it.minH)err.push(`Minimal ijara — ${it.minH} soat`);rent=hours*(it.ph||0);units=hours+" soat × "+fmt(it.ph||0);days=Math.max(1,Math.ceil(hours/24))}
 else if(c.mode==="month"){const m=Math.max(1,+c.months||1);days=m*30;rent=it.pd*30*.8*m;units=m+" oy × "+fmt(it.pd*30*.8)}
 else{days=b-a+1;if(days<it.minD)err.push(`Minimal ijara — ${it.minD} kun`);days=Math.max(1,days);rent=days*it.pd;units=days+" kun × "+fmt(it.pd);discP=days>=30?20:days>=7?10:0;disc=rent*discP/100}
 if(b<a)err.push("Tugash sanasi boshlanishdan oldin bo'lishi mumkin emas");
 let net=rent-disc;const pr=it.promo&&a<=7&&c.mode!=="month"?net*it.promo/100:0;net-=pr;
 const shifts=c.mode==="hour"?Math.ceil(hours/8):days;
 const opr=(c.operator&&it.op&&!it.opIn)?shifts*it.op:0;
 let dlv=0;if(c.delivery&&!it.opIn){dlv=it.del?Math.max(it.delMin,(+c.km||0)*it.del):it.delMin}
 const ins=0;
 const promoOk=false,promoBad=false;
 const promo=promoOk?net*S.set.promo/100:0;
 const sub=net+opr+dlv+ins-promo,fee=sub*S.set.fee/100,total=sub+fee;
 const dep=it.dep,pre=total*S.set.prepay/100;
 const free=b>=a&&rangeFree(it,a,b,ignore);if(!free&&b>=a)err.push("Tanlangan sanalarda uskuna band — kalendardan bo'sh kunlarni tanlang");
 return {rent,units,days,disc,discP,pr,opr,dlv,ins,promo,promoOk,promoBad,fee,total,dep,pre,first:pre+dep,free,err,end,a,b}}

/* ---------- orders ---------- */
const PAYM={cash:"Naqd pul",card:"Karta orqali o'tkazma",bank:"Bank o'tkazmasi"};
const dueOf=o=>Math.max(0,o.total-o.paid)+(o.depPaid?0:o.dep);

const ORD=[];
function mkOrder(o){const it=IT(o.it);const c=Object.assign(defCalc(it),{mode:"day",start:ds(addD(T0,o.from)),end:ds(addD(T0,o.from+o.days-1)),delivery:!it.opIn},o.c||{});const r=compute(it,c,o.id);const now=Date.now();
 const n=typeof o.st==="number"?o.st:1,hist=[];for(let i=0;i<=n;i++)hist.push({s:STS[i],t:new Date(now-(n-i)*5.5*36e5)});if(typeof o.st!=="number")hist.push({s:SPEC[o.st],t:new Date(now-36e5)});
 const paid=n>=4?r.total:0;
 const ord=Object.assign({c,total:r.total,dep:r.dep,paid,depPaid:n>=4,pays:n>=4?[{amt:r.total+r.dep,m:o.id%3===0?"cash":o.id%3===1?"card":"bank",st:"ok",at:now-(n-3)*5.5*36e5}]:[],payReq:null,addr:"Toshkent, Yashnobod t., Parkent ko'chasi 112",proj:"Yashnobod Residence — 3-blok",win:"09:00–12:00",renter:ME.renter,hist,chat:[{me:0,t:"Assalomu alaykum! Texnika tayyor, ertaga 9:00 da chiqamiz.",d:new Date(now-2*36e5)},{me:1,t:"Rahmat. Darvoza Parkent ko'chasi tomonda, prorab Shuhrat aka kutib oladi.",d:new Date(now-1.8*36e5)}],dl:now+17*36e5,trk:now-50000,act:{},rev:false,claim:null,sign:n>=2?{r:hd(new Date(now-3*864e5)),o:hd(new Date(now-3*864e5))}:{r:hd(new Date(now-36e5)),o:null},inv:n>=4?"Qabul qilindi":"",op:c.opId,unread:0,created:now-n*5.5*36e5},o);
 delete ord.from;delete ord.days;ord.c=c;ORD.push(ord);
 if(typeof o.st==="number"&&o.st>=1&&o.st<8)addBlock(it,o.from,o.days,o.st===1?"p":"r",o.id)}
mkOrder({id:1049,it:5,st:1,from:2,days:2,renter:"Nodir Toshpo'latov",proj:"Hovli tekislash",dl:Date.now()+180000,chat:[]});
mkOrder({id:1047,it:12,st:1,from:3,days:30,renter:"Asia Build Group MChJ",proj:"Chilonzor Plaza, 2-navbat",c:{mode:"month",months:1}});
mkOrder({id:1042,it:1,st:5,from:0,days:5,full:1,unread:1});
mkOrder({id:1039,it:4,st:6,from:-2,days:6,proj:"Sergeli — yo'l qurilishi",full:1});
mkOrder({id:1035,it:5,st:3,from:5,days:4});
mkOrder({id:1037,it:12,st:3,from:36,days:5,renter:"Asia Build Group MChJ",proj:"Chilonzor Plaza, 3-navbat"});
mkOrder({id:1031,it:9,st:8,from:-12,days:3,proj:"Ofis ta'miri, Mirobod",full:1});
mkOrder({id:1028,it:11,st:"can",from:-6,days:2});
mkOrder({id:1024,it:13,st:"disp",from:-9,days:1,proj:"Chilonzor Plaza poydevori",full:1});
mkOrder({id:1020,it:1,st:8,from:-20,days:6,renter:"Asia Build Group MChJ",proj:"Chilonzor Plaza poydevori",full:1,rev:true});
mkOrder({id:1018,it:5,st:7,from:-6,days:5,renter:"Mega Stroy Servis",proj:"Ombor qurilishi",full:1,act:{h:{mh:"5 380",fuel:"To'liq",def:"",n:4,locked:true,hash:"7F3A91C2"}}});
mkOrder({id:1012,it:11,st:6,from:-3,days:7,renter:"Shahzod Mirzayev",proj:"Xususiy uy poydevori",full:1});
{const o=ORD.find(x=>x.id===1037);o.payReq={amt:dueOf(o),m:"card",note:"Humo •••• 7710, bugun 10:42",st:"rev",at:Date.now()-2*36e5};o.pays.push(o.payReq);o.hist.push({s:"To'lov qayd etildi: Karta orqali o'tkazma",t:new Date(Date.now()-2*36e5)})}
mkOrder({id:1041,it:7,st:3,from:12,days:2,renter:"Mega Stroy Servis",proj:"Ombor qurilishi, 2-bosqich"});
{const o=ORD.find(x=>x.id===1041),d=dueOf(o);const t=Date.now()-30*36e5;o.pays.push({amt:d,m:"card",st:"disp",at:t,note:"Humo •••• 7710 · Rad: Kartaga tushmadi",proof:RCPT("Humo "+d)});o.payDisp={at:Date.now()-5*36e5,by:"renter",note:"Pul 9-dekabr 10:40 da o'tkazilgan, chek biriktirilgan"};o.hist.push({s:"To'lov qayd etildi: Karta orqali o'tkazma",t:new Date(t)},{s:"To'lov tasdiqlanmadi — Kartaga tushmadi",t:new Date(t+4*36e5)},{s:"To'lov nizosi ochildi",t:new Date(Date.now()-5*36e5)})}
{const o=ORD.find(x=>x.id===1037);if(o&&o.payReq){o.payReq.proof=RCPT("Humo 7710")}}
ORD.find(o=>o.id===1024).claim={amt:6000000,why:"Strela gidravlikasidan moy oqishi",st:"Nizoda"};
let myOrders=()=>S.role==="admin"?ORD:S.role==="owner"?ORD.filter(o=>IT(o.it).o===ME.owner):ORD.filter(o=>o.renter===ME.renter);
const stName=o=>o.payReq&&o.st===3?"To'lov tasdig'i kutilmoqda":typeof o.st==="number"?STS[o.st]:SPEC[o.st];
const stCls=o=>typeof o.st!=="number"?(o.st==="disp"?"wa":"er"):o.st===8?"ok":o.st===1||o.st===3?"wa":"in";
function setStatus(o,s,note){o.st=s;o.hist.push({s:(typeof s==="number"?STS[s]:SPEC[s])+(note?` — ${note}`:""),t:new Date()});if(s===5)o.trk=Date.now();
 if(s===2||s===3||s===4||s===5||s===6)setBlocks(o.id,"r");if(s==="rej"||s==="can")dropBlocks(o.id);if(s===8)dropBlocks(o.id);
 const it=IT(o.it);notify(`#${o.id}: ${typeof s==="number"?STS[s]:SPEC[s]}`,`${it.n} — xabar ijarachi va egasiga yuborildi`)}

/* ---------- requests ---------- */
const REQ=[{id:301,cat:"exc",t:"Poydevor qazish uchun ekskavator, kovsh 1 m³ atrofida",from:3,days:5,addr:"Toshkent, Sergeli t.",bud:2800000,mine:1,offers:[{it:1,p:2750000,note:"Operator bilan, yetkazish 12 km ichida bepul",ago:"12 daq oldin"},{it:11,p:1400000,note:"Tor joylar uchun mini ekskavator",ago:"40 daq oldin"}]},{id:298,cat:"lift",t:"25 t avtokran, 2 kunlik montaj ishlari",from:6,days:2,addr:"Toshkent, Yunusobod t.",bud:7000000,mine:0,offers:[]},{id:296,cat:"exc",t:"Frontal yuklagich, qum tashish, 3 kun",from:4,days:3,addr:"Toshkent, Bektemir t.",bud:1900000,mine:0,offers:[]},{id:295,cat:"conc",t:"Beton nasosi 36 m, 1 kun, 80 m³ quyish",from:4,days:1,addr:"Toshkent, Chilonzor t.",bud:4000000,mine:1,offers:[{it:13,p:3900000,note:"Operator bilan",ago:"2 soat oldin"}]}];

/* ---------- notifications ---------- */
const NOTIF=[{t:"Yangi buyurtma keldi",b:"#1047 · Minora kran · javob uchun 17 soat",u:1,h:"order-1047"},{t:"Yetkazish boshlandi",b:"#1042 · Ekskavator CAT 320D2 yo'lda",u:1,h:"order-1042"},{t:"Ijara tugashiga 1 kun qoldi",b:"#1039 · Samosval Shacman X3000",u:1,h:"order-1039"},{t:"Hujjat muddati tugayapti",b:"Minora kran — sug'urta polisiga 12 kun qoldi",u:0,h:"owner-fleet"},{t:"Yangi sharh",b:"Shahzod M. sizga 5 yulduz qo'ydi",u:0,h:"owner-reviews"}];
function notify(t,b,h){NOTIF.unshift({t,b,u:1,h:h||""});updBell()}
function updBell(){if(!S.user){return}const n=NOTIF.filter(x=>x.u).length,c=$("#bellc");if(c){c.textContent=n;c.hidden=!n}const m=ORD.reduce((s,o)=>s+(o.unread||0),0),mc=$("#msgc");if(mc){mc.textContent=m;mc.hidden=!m}}

/* ---------- overlays ---------- */
let tt=0;function toast(m){const t=$("#toast");t.textContent=m;t.classList.add("on");clearTimeout(tt);tt=setTimeout(()=>t.classList.remove("on"),2800)}
let lastFocus=null;
function openM(h){lastFocus=document.activeElement;$("#mbody").innerHTML=h;$("#modal").classList.add("on");tr($("#mbody"));setTimeout(()=>{const f=$("#mbody input,#mbody select,#mbody textarea,#mbody button");if(f)f.focus()},20)}
function closeM(){$("#modal").classList.remove("on");if(lastFocus&&lastFocus.focus)lastFocus.focus()}

/* ---------- date picker (kk.oo.yyyy) ---------- */
const dpIn=(attrs,iso,minIso)=>`<span class="dpw"><input class="dpi" readonly inputmode="none" ${attrs} data-v="${iso||""}" data-min="${minIso||""}" value="${dmy(iso)}" placeholder="kk.oo.yyyy"></span>`;
let dpEl=null,dpM=null;
function dpOpen(inp){dpClose();dpEl=inp;const v=val(inp)||ds(T0);dpM=pdt(v);dpM.setDate(1);dpDraw()}
function dpDraw(){if(!dpEl)return;let p=dpEl.parentElement.querySelector(".dp");if(!p){p=document.createElement("div");p.className="dp";p.setAttribute("role","dialog");dpEl.parentElement.appendChild(p)}
 const y=dpM.getFullYear(),m=dpM.getMonth(),first=(new Date(y,m,1).getDay()+6)%7,n=new Date(y,m+1,0).getDate(),sel=val(dpEl),mn=dpEl.dataset.min;
 let g=["Du","Se","Ch","Pa","Ju","Sh","Ya"].map(d=>`<span>${d}</span>`).join("")+"<i></i>".repeat(first);
 for(let d=1;d<=n;d++){const iso=ds(new Date(y,m,d));g+=`<button type="button" data-dp="${iso}" class="${iso===ds(T0)?"t":""} ${iso===sel?"s":""}" ${mn&&iso<mn?"disabled":""}>${d}</button>`}
 p.innerHTML=`<div class="dh"><button type="button" data-dpn="-1" aria-label="Oldingi oy">‹</button>${MONF[m]} ${y}<button type="button" data-dpn="1" aria-label="Keyingi oy">›</button></div><div class="dg">${g}</div>`;
 const r=p.getBoundingClientRect();if(r.right>window.innerWidth-8){p.style.left="auto";p.style.right="0"}}
function dpClose(){$$(".dp").forEach(x=>x.remove());dpEl=null}
function dpSet(iso){const el=dpEl;el.dataset.v=iso;el.value=dmy(iso);dpClose();el.dispatchEvent(new Event("input",{bubbles:true}));el.focus()}

/* ---------- i18n (RU) ---------- */
const RU={"Katalog":"Каталог","Xaritada":"На карте","So'rov qoldirish":"Оставить заявку","Buyurtmalar":"Заказы","Sug'urta":"Страхование","Kabinet":"Кабинет","Solishtirish":"Сравнение","Xabarlar":"Сообщения","Kalkulyator":"Калькулятор","Yordam":"Помощь","Kirish":"Войти","Ro'yxatdan o'tish":"Регистрация","Nima kerak?":"Что нужно?","Qayerda":"Где","Boshlanish":"Начало","Tugash":"Конец","Texnika topish":"Найти технику","Toifalar":"Категории","Mashhur texnika":"Популярная техника","Yaqin atrofda":"Рядом с вами","Hammasini ko'rish":"Смотреть все","Bron qilish":"Забронировать","Savatga qo'shish":"В корзину","Savat":"Корзина","Ijara kalkulyatori":"Калькулятор аренды","Kunbay":"Посуточно","Soatbay":"Почасово","Oylik":"Помесячно","Operator bilan":"С оператором","Yetkazib berish":"Доставка","Sug'urtasiz":"Без страховки","Promokod":"Промокод","Jami to'lov":"Итого к оплате","Garov summasi":"Сумма залога","Filtrlar":"Фильтры","Toifa":"Категория","Kichik toifa":"Подкатегория","Turi":"Тип","Hudud":"Регион","Saralash":"Сортировка","Mashhurlik":"Популярность","Arzonroq":"Дешевле","Qimmatroq":"Дороже","Yaqinroq":"Ближе","Reyting":"Рейтинг","Yangi qo'shilgan":"Новые","Ro'yxat":"Список","Xarita":"Карта","Filtrlarni tozalash":"Сбросить фильтры","Tavsif":"Описание","Texnik tavsif":"Характеристики","Tariflar va garov":"Тарифы и залог","Bandlik kalendari":"Календарь занятости","Egasi":"Владелец","Sharhlar":"Отзывы","Joylashuv":"Расположение","Xizmat tarixi":"История обслуживания","Operatorlar":"Операторы","Bosh panel":"Обзор","Mening uskunalarim":"Моя техника","Uskuna qo'shish":"Добавить технику","Hisobotlar":"Отчёты","Profil va sozlamalar":"Профиль и настройки","Saqlanganlar":"Избранное","To'lovlar":"Платежи","Mening so'rovlarim":"Мои заявки","Foydalanuvchilar":"Пользователи","Moderatsiya":"Модерация","Moliya":"Финансы","Nizolar":"Споры","Toifalar va maydonlar":"Категории и поля","Jurnal":"Журнал","Umumiy":"Общее","Tasdiqlash":"Подтвердить","Rad etish":"Отклонить","Saqlash":"Сохранить","Bekor qilish":"Отменить","Yuborish":"Отправить","Holat":"Статус","Holat tarixi":"История статусов","Tafsilotlar":"Детали","Shartnoma":"Договор","Dalolatnoma":"Акт","Kuzatish":"Отслеживание","Yangi":"Новый","Tasdiq kutilmoqda":"Ожидает подтверждения","Tasdiqlandi":"Подтверждён","To'lov kutilmoqda":"Ожидает оплаты","To'landi":"Оплачен","Yetkazilmoqda":"Доставляется","Topshirildi (ijarada)":"Передан (в аренде)","Qaytarilmoqda":"Возвращается","Yakunlandi":"Завершён","Rad etildi":"Отклонён","Bekor qilindi":"Отменён","Nizoda":"В споре","Bugun bo'sh":"Свободна сегодня","Band":"Занята","Sevimlilarga saqlash":"В избранное","Ko'p beriladigan savollar":"Частые вопросы","Ijarachilar uchun":"Арендаторам","Egalar uchun":"Владельцам","Barcha hududlar":"Все регионы","Barchasi":"Все","Faol":"Активна","Qoralama":"Черновик","Tekshiruvda":"На проверке","Ijarada":"В аренде","Ta'mirda":"В ремонте","Faol emas":"Неактивна","Tahrirlash":"Редактировать","Ruxsat yo'q":"Нет доступа","Telefon":"Телефон","Parol":"Пароль","Email":"Email","Ism-familiya":"Имя и фамилия","Rol":"Роль","Ijarachi":"Арендатор","Uskuna egasi":"Владелец техники","Administrator":"Администратор","Kun":"День","Hafta":"Неделя","Oy":"Месяц","Bugun":"Сегодня","Davr":"Период","Daromad":"Доход","Yuklanish":"Загрузка","Bitim xavfsizligi":"Безопасность сделки","Davom etish":"Продолжить","Orqaga":"Назад","Buyurtmani yuborish":"Отправить заказ","Uzaytirish":"Продлить","Nizo ochish":"Открыть спор","Bo'sh":"Свободно","Bron":"Бронь","Yopilgan / ta'mir":"Закрыто / ремонт","Yordam markazi":"Центр помощи","Aloqa":"Контакты","Hujjatlar":"Документы","Xodimlar":"Сотрудники","Bildirishnomalar":"Уведомления","Kompaniya":"Компания","Shaxsiy ma'lumot":"Личные данные","Tasdiqlash (verifikatsiya)":"Верификация"};
let trBusy=false;
function tr(root){if(S.lang!=="ru"||trBusy)return;trBusy=true;const w=document.createTreeWalker(root||document.body,NodeFilter.SHOW_TEXT);let n;while(n=w.nextNode()){const t=n.nodeValue.trim();if(t&&RU[t])n.nodeValue=n.nodeValue.replace(t,RU[t])}
 (root||document.body).querySelectorAll("[placeholder]").forEach(e=>{const p=e.getAttribute("placeholder");if(RU[p])e.setAttribute("placeholder",RU[p])});trBusy=false}

/* ---------- events ---------- */
const ACT={},FORMS={};
document.addEventListener("click",e=>{
 const dpb=e.target.closest("[data-dp]");if(dpb){dpSet(dpb.dataset.dp);return}
 const dpn=e.target.closest("[data-dpn]");if(dpn){dpM.setMonth(dpM.getMonth()+ +dpn.dataset.dpn);dpDraw();return}
 const dpi=e.target.closest(".dpi");if(dpi){dpOpen(dpi);return}
 if(!e.target.closest(".dp"))dpClose();
 const mod=e.target.closest("#modal");if(mod&&e.target===mod){closeM();return}
 if(!e.target.closest("#bell"))$("#drop").classList.remove("on");
 const b=e.target.closest("[data-act]");if(!b)return;const a=b.dataset.act;
 if(b.type==="checkbox"&&!b.dataset.click)return;
 if(ACT[a]){if(b.tagName==="A"&&b.getAttribute("href")==="#")e.preventDefault();ACT[a](b,b.dataset.id,b.dataset.v,e)}
});
document.addEventListener("keydown",e=>{if(e.key==="Escape"){if(dpEl){dpClose();return}closeM();$("#drop").classList.remove("on");const fl=$("#filters");if(fl)fl.classList.remove("open");$("#supw").classList.remove("on")}
 if((e.key==="Enter"||e.key===" ")&&e.target.classList.contains("dpi")){e.preventDefault();dpOpen(e.target)}});
document.addEventListener("submit",e=>{const f=e.target;e.preventDefault();const d=Object.fromEntries(new FormData(f));f.querySelectorAll(".dpi[name]").forEach(x=>d[x.name]=val(x));const k=f.id||f.dataset.form;if(FORMS[k])FORMS[k](f,d)});

/* ---------- ticker: timers, auto-cancel, hold expiry ---------- */
function tick(){const now=Date.now();
 $$("[data-deadline]").forEach(el=>{const ms=+el.dataset.deadline-now;el.textContent=ms<=0?"muddat tugadi":fmtT(ms)});
 let changed=false;
 ORD.forEach(o=>{if(o.st===1&&o.dl<=now&&!(window.LIVE&&LIVE.on())){setStatus(o,"can","egasi 24 soat ichida javob bermadi");changed=true;toast(`#${o.id} avtomatik bekor qilindi: egasi o'z vaqtida javob bermadi`)}});
 if(S.book&&S.book.hold&&S.book.hold<=now&&location.hash==="#booking"){S.book.hold=0;S.step=1;changed=true;toast("30 daqiqalik bron vaqti tugadi — sanalar bo'shatildi, narxni qayta tekshiring")}
 if(changed&&typeof render==="function")rerender()}
setInterval(tick,1000);
window.addEventListener("online",()=>{$("#offline").hidden=true;toast("Internet tiklandi — qoralamalar sinxronlandi")});
window.addEventListener("offline",()=>{$("#offline").hidden=false});

/* jadval kataklariga mobil sarlavha (data-l) qo'yish */
new MutationObserver(()=>{for(const c of document.querySelectorAll('.stack td:not([data-l])')){let i=0,p=c;while(p=p.previousElementSibling)i+=p.colSpan;const t=c.closest('table');c.dataset.l=t&&t.rows[0]&&t.rows[0].cells[i]?t.rows[0].cells[i].textContent:''}}).observe(document,{childList:true,subtree:true})
