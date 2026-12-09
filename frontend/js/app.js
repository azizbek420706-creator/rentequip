/* ---------- routing ---------- */
const ACL={owner:["owner","admin"],add:["owner","admin"],edit:["owner","admin"],renter:["renter"],admin:["admin"],booking:["renter"]};
const RN={renter:"Ijarachi",owner:"Uskuna egasi",admin:"Administrator"};
const nf=()=>`<div class="wrap page denied"><h1>Sahifa topilmadi</h1><a class="btn o" href="#home">Bosh sahifa</a></div>`;
const denied=need=>`<div class="wrap page denied"><div class="lockic">${ic("lock",30)}</div><h1>Ruxsat yo'q</h1><p class="mute">Bu sahifa faqat «${need.map(r=>RN[r]).join("» yoki «")}» roli uchun. Siz hozir «${RN[S.role]}» rolidasiz.</p><div class="row" style="justify-content:center">${need.map(r=>`<button class="btn o" data-act="setrole" data-v="${r}">${RN[r]} sifatida davom etish</button>`).join("")}</div></div>`;
const VIEWS={forgot:()=>vForgot(),guide:()=>vGuide(),about:()=>vAbout(),notifications:()=>vNotifications(),terms:()=>vTerms(),privacy:()=>vPrivacy(),catalog:()=>{S.view="list";return vCatalog()},map:()=>{S.view="map";return vCatalog()},item:a=>vItem(a[0]),calculator:a=>vCalculator(a[0]),compare:vCompare,request:vRequest,login:vLogin,register:vRegister,help:vHelp,lp:a=>vLanding(a[0],a[1]),booking:vBooking,cart:vCart,orders:vOrders,order:a=>vOrder(a[0],a[1]),messages:vMessages,
 owner:a=>({dash:vOwner,settings:vSettings,fleet:vFleet,calendar:vCalendarPage,orders:vOwnerOrders,pay:vPay,reviews:vOwnerReviews,reports:vOwnerReports}[a[0]]||vOwnerHome)(),add:()=>vAdd(),edit:a=>vAdd(a[0]),
 renter:a=>({dash:vRenter,settings:vSettings,orders:vRenterOrders,saved:vSaved,pay:vPay,reports:vRenterReports}[a[0]]||vRenterHome)(),
 admin:a=>({dash:vAdmin,settings:vAdminSettings,users:vUsers,mod:vMod,orders:vAdminOrders,fin:vFin,disp:vDisp,rev:vAdmRev,cats:vCats,reports:vAdmReports,log:vLog}[a[0]]||vAdminHome)(),profil:()=>vProfile()};
const PUBLIC=new Set(["home","catalog","map","item","calculator","compare","request","login","register","forgot","help","lp","guide","about","terms","privacy","cart"]);
let raf=0,curRoute="";
function route(){const h=(location.hash||"#home").slice(1);const p=h.split("-");let name=p[0]||"home";const args=p.slice(1);if(name==="cabinet")name=S.user?({owner:"owner",admin:"admin"}[S.role]||"renter"):"login";return {name,args,h}}
function render(){if(typeof persistWS==="function")persistWS();cancelAnimationFrame(raf);dpClose();let {name,args,h}=route();if(!S.user&&!PUBLIC.has(name)){S.next="#"+h;name="login";args=[]}if(S.user&&(name==="login"||name==="register")&&!S.next){location.replace(homeOf(S.role));return}if(h!==curRoute&&!h.startsWith("edit")&&h!=="add")S.addCat=null;curRoute=h;
 const home=name==="home";$("#v-home").hidden=!home;$("#app").hidden=home;$("#nav").classList.remove("open");renderChrome(name==="login"&&h!=="login"?"login":h);$("#maintb").hidden=!(S.set.maint&&S.role!=="admin");


 if(home){drawRecent();window.scrollTo(0,0);tr();return}
 let html;if(ACL[name]&&!ACL[name].includes(S.role))html=denied(ACL[name]);else html=(VIEWS[name]||nf)(args);
 $("#app").innerHTML=html;after(name,args);tr($("#app"))}
function rerender(){const y=window.scrollY,ae=document.activeElement,aid=ae&&ae.id;render();window.scrollTo(0,y);if(aid){const e=document.getElementById(aid);if(e&&e.focus&&(e.tagName==="INPUT")){e.focus();try{e.setSelectionRange(e.value.length,e.value.length)}catch(x){}}}}
function after(name,args){
 try{upgradeMaps($("#app"))}catch(e){}
 if(name==="catalog"||name==="map")renderRes();
 if(name==="item"||name==="calculator"){const el=$("#calc");if(el)renderOut(IT(el.dataset.id))}
 if(name==="booking"&&S.step===1&&S.book)renderOut(IT(S.book.id));
 if(name==="order"){const o=OR(args[0]);if(o&&o.st===5)trackAnim(o);$$("[data-qr]").forEach(drawQR);const c=$("#chat");if(c)c.scrollTop=c.scrollHeight}
 if(name==="messages"){const c=$("#chat");if(c)c.scrollTop=c.scrollHeight}}
function trackAnim(o){const p=$("#trk"),t=$("#truck");const L=p?p.getTotalLength():0;const step=()=>{const k=Math.min(1,(Date.now()-o.trk)/150000);if(p&&t){const pt=p.getPointAtLength(L*k);t.setAttribute("transform",`translate(${pt.x} ${pt.y})`)}trackMove(k);const txt=k>=1?"Yetib keldi":Math.ceil((1-k)*35)+" daqiqa ("+tm(new Date(Date.now()+(1-k)*35*6e4))+")";["#eta","#eta2"].forEach(s=>{const e=$(s);if(e)e.textContent=txt});if(k<1)raf=requestAnimationFrame(step)};step()}
function drawQR(el){el.innerHTML="";try{if(window.QRCode){new QRCode(el,{text:el.dataset.qr,width:134,height:134,correctLevel:QRCode.CorrectLevel.M});return}}catch(e){}el.innerHTML=`<div class="mute xs" style="display:grid;place-items:center;height:100%;text-align:center">${ic("qr",40)}<br>${esc(el.dataset.qr)}</div>`}
function updCmp(){const on=S.cmp.length>0&&!location.hash.startsWith("#compare");$("#cbar").classList.toggle("on",on);$("#cbt").textContent=`${S.cmp.length} ta uskuna tanlandi (maks. 4)`;const cc=$("#cartc");if(cc&&cc.classList.contains("cnt")){cc.textContent=S.cart.length;cc.hidden=!S.cart.length}}

/* ---------- actions ---------- */
const needRenter=()=>{if(!S.user){S.next=location.hash;toast("Davom etish uchun hisobingizga kiring");location.hash="#login";return true}if(S.role!=="renter"){if(S.user.roles.includes("renter")){openM(`<h2>Ijarachi rejimiga o'tasizmi?</h2><p class="mute">Bron qilish va savat ijarachi rejimida ishlaydi.</p><button class="btn o" data-act="setrole" data-v="renter">Ijarachi rejimiga o'tish</button>`);return true}openM(`<h2>Bu amal ijarachilar uchun</h2><p class="mute">Siz «${RN[S.role]}» sifatida kirgansiz. Texnika ijaraga olish uchun ijarachi hisobi bilan kiring.</p><a class="btn o" href="#login" data-act="signout">Boshqa hisob bilan kirish</a>`);return true}if(false){openM(`<h2>Bu amal ijarachi uchun</h2><p class="mute">Siz hozir «${RN[S.role]}» rolidasiz. Bron qilish va savat ijarachi rolida ishlaydi.</p><button class="btn o" data-act="setrole" data-v="renter">Ijarachi roliga o'tish</button>`);return true}return false};
Object.assign(ACT,{
 close:()=>closeM(),toast:(b,id,v)=>toast(v),
 theme:()=>{const r=document.documentElement,dark=r.dataset.theme?r.dataset.theme==="dark":matchMedia("(prefers-color-scheme: dark)").matches;r.dataset.theme=dark?"light":"dark";save()},
 fav:(b,id)=>{id=+id;S.fav.has(id)?S.fav.delete(id):S.fav.add(id);save();toast(S.fav.has(id)?"Saqlanganlarga qo'shildi":"Saqlanganlardan olindi");if(location.hash.startsWith("#item")||location.hash.startsWith("#renter"))rerender();else $$(`[data-act=fav][data-id="${id}"]`).forEach(x=>{x.classList.toggle("on",S.fav.has(id));x.innerHTML=S.fav.has(id)?ic("heart").replace('fill="none"','fill="currentColor"'):ic("heart")})},
 cmp:(b,id)=>{id=+id;if(b.checked){if(S.cmp.length>=4){b.checked=false;toast("Bir vaqtda 4 tagacha uskunani solishtirish mumkin");return}if(!S.cmp.includes(id))S.cmp.push(id)}else S.cmp=S.cmp.filter(x=>x!==id);$$(`[data-act=cmp][data-id="${id}"]`).forEach(x=>x.checked=S.cmp.includes(id));updCmp()},
 "cmp-clear":()=>{S.cmp=[];updCmp();if(location.hash==="#compare")render();else $$("[data-act=cmp]").forEach(x=>x.checked=false)},
 "cmp-rm":(b,id)=>{S.cmp=S.cmp.filter(x=>x!==+id);render()},
 kit:(b,id,v)=>{S.cmp=KITS[+v].ids.slice();location.hash="#compare"},
 "kit-cart":(b,id,v)=>{if(needRenter())return;KITS[+v].ids.forEach(i=>{if(!S.cart.some(x=>x.id===i)){const it=IT(i);S.cart.push({id:i,c:Object.assign({},getCalc(it))})}});save();updCmp();toast(`«${KITS[+v].n}» to'plami savatga qo'shildi`);},
 "cart-add":(b,id)=>{if(needRenter())return;id=+id;const it=IT(id);const c=Object.assign({},getCalc(it));const ex=S.cart.find(x=>x.id===id);if(ex)ex.c=c;else S.cart.push({id,c});save();updCmp();toast(`${it.n} savatga qo'shildi — jami ${S.cart.length} ta`)},
 "cart-rm":(b,id,v)=>{S.cart.splice(+v,1);save();render()},
 "cart-edit":(b,id,v)=>{const x=S.cart[+v];S.calc[x.id]=Object.assign({},x.c);location.hash="#item-"+x.id;toast("Sanalarni o'zgartirib, «Savatga» tugmasini qayta bosing")},
 gocat:(b,id,v)=>{S.f=Object.assign(DEF_F(),{cat:v});if(location.hash==="#catalog")render()},
 quick:(b,id,v)=>{$("#hq").value=v;$("#hsearch").requestSubmit()},
 job:(b,id,v)=>{S.job=v;drawHelper()},size:(b,id,v)=>{S.size=v;drawHelper()},
 view:(b,id,v)=>{S.view=v;const want=v==="map"?"#map":"#catalog";if(location.hash!==want)location.hash=want;else rerender()},pt:(b,id,v)=>{S.f.pt=v;$$("[data-act=pt]").forEach(x=>x.classList.toggle("on",x.dataset.v===v));renderRes()},
 filters:()=>$("#filters").classList.toggle("open"),
 reset:()=>{S.f=DEF_F();render()},
 unf:(b,id,v)=>{if(v==="from"){S.f.from="";S.f.to=""}else if(v==="cat"){S.f.cat="";S.f.sub="";S.f.type=""}else if(v==="sub"){S.f.sub="";S.f.type=""}else S.f[v]=typeof S.f[v]==="boolean"?false:"";rerender()},
 savesearch:()=>{const f=S.f;const parts=[catN(f.cat),f.sub,f.type,f.city,f.from&&f.to?dmy(f.from)+"–"+dmy(f.to):"",f.q].filter(Boolean);S.saved.push({label:parts.join(", ")||"Barcha uskunalar",f:Object.assign({},f)});save();toast("Saqlandi. Yangi mos uskuna chiqsa, sayt, SMS va Telegram orqali xabar beramiz");rerender()},
 loadsearch:(b,id,v)=>{S.f=Object.assign(DEF_F(),S.saved[+v].f);if(location.hash==="#catalog")render()},
 delsearch:(b,id,v)=>{S.saved.splice(+v,1);save();rerender()},
 pin:(b,id)=>{const m=b.closest(".map");m.querySelectorAll(".pin").forEach(p=>p.classList.toggle("on",p===b));const it=IT(id);const mc=m.querySelector(".mcard");mc.innerHTML=`${pic(it,"thm")}<div style="min-width:0"><a href="#item-${it.id}"><b>${esc(it.n)}</b></a><div class="mute xs">${esc(it.area)} · ★ ${it.r}</div><b class="num">${fmt(it.pd)}</b><span class="mute xs"> / kun</span></div>`;mc.classList.add("on")},
 mapmode:(b,id,v)=>{S.mapMode=v;if(location.hash==="#home"||!location.hash){initHome()}else rerender()},
 mode:(b,id,v)=>{const it=IT($("#calc").dataset.id),c=getCalc(it);c.mode=v;if(v==="hour")c.end=c.start;else if(v==="day"&&off(c.end)-off(c.start)+1<it.minD)c.end=ds(addD(pdt(c.start),Math.max(3,it.minD-1)));refreshCalc()},
 book:(b,id)=>{if(needRenter())return;S.book={id:+id};S.step=1;location.hash="#booking"},
 share:(b,id)=>{const it=IT(id),r=compute(it,getCalc(it));const txt=`RentEquip · ${it.n}\n${r.units}\nJami: ${fmt(r.total)}\nGarov: ${fmt(r.dep)}\nEgasiga to'lanadi: ${fmt(r.total+r.dep)}`;navigator.clipboard.writeText(txt).then(()=>toast("Hisob-kitob nusxalandi — messenjerga joylashingiz mumkin"),()=>toast("Nusxalab bo'lmadi"))},
 pdf:(b,id,v)=>toast(`Prototip: haqiqiy saytda ${v==="xlsx"?"Excel":"PDF"} fayl yuklab olinadi`),
 zoom:(b)=>openM(`<img src="${b.getAttribute("src")}" alt="" style="width:100%;border-radius:8px">`),
 step:(b,id,v)=>{S.step=+v;if(+v===3&&S.book&&!S.book.hold)S.book.hold=Date.now()+S.set.holdM*6e4;render()},
 submit:()=>{if(!$("#agree").checked){toast("Shartlarga rozilikni belgilang");return}const it=IT(S.book.id),c=getCalc(it),r=compute(it,c);if(r.err.length){toast(r.err[0]);S.step=1;render();return}const nid=createOrder(it,c,S.book);S.book=null;toast("Buyurtma yuborildi. Egasi 24 soat ichida javob beradi");location.hash="#order-"+nid},
 otab:(b,id,v)=>{S.oTab=v;rerender()},
 accept:(b,id)=>{const o=OR(id),it=IT(o.it);if(!rangeFree(it,off(o.c.start),off(o.c.end),o.id)){toast("Bu sanalarda boshqa buyurtma bor — avval kalendarni tekshiring");return}o.sign.o=hd(new Date())+", "+tm(new Date());setStatus(o,2);setStatus(o,3);logA(`#${o.id} tasdiqlandi`);toast("Tasdiqlandi. Shartnoma tuzildi, ijarachiga to'lov uchun xabar ketdi");rerender()},
 reject:(b,id)=>openM(`<h2>Rad etish sababi</h2><p class="mute">Sabab ijarachiga ko'rsatiladi, sanalar kalendarda bo'shaydi.</p><select id="rr"><option>Bu sanalarda texnika band</option><option>Texnika ta'mirda</option><option>Manzil juda uzoq</option><option>Boshqa sabab</option></select><textarea id="rrt" rows="3" style="margin-top:10px" placeholder="Qo'shimcha izoh"></textarea><button class="btn e" style="margin-top:12px" data-act="reject-ok" data-id="${id}">Rad etish</button>`),
 "reject-ok":(b,id)=>{const o=OR(id);setStatus(o,"rej",$("#rr").value);closeM();toast("Buyurtma rad etildi, sanalar bo'shatildi");rerender()},
 cancel:(b,id)=>{const o=OR(id),r=refundFor(o);openM(`<h2>Buyurtmani bekor qilasizmi?</h2>${o.paid?`<table><tbody><tr><td>To'langan</td><td class="n">${fmt(o.paid)}</td></tr><tr><td>Ijaragacha</td><td class="n">${Math.max(0,Math.round(r.h))} soat</td></tr><tr><td>Ushlab qolinadi</td><td class="n">${fmt(r.keep)}</td></tr><tr><td><b>Ijaraga beruvchi qaytaradi</b></td><td class="n"><b>${fmt(r.back)}</b>${o.depPaid?` + garov ${fmt(o.dep)}`:""}</td></tr></tbody></table><p class="mute sm">${r.keep?"Ijaraga 48 soatdan kam qolgani uchun bir kunlik narx ushlab qolinadi.":"Ijaraga 48 soatdan ko'p qolgan — to'liq qaytariladi."}</p>`:`<p class="mute">To'lov qilinmagan — hech narsa ushlanmaydi.</p>`}<div class="row"><button class="btn e" data-act="cancel-ok" data-id="${id}">Ha, bekor qilish</button><button class="btn l" data-act="close">Yo'q</button></div>`)},
 "cancel-ok":(b,id)=>{const o=OR(id),r=refundFor(o);setStatus(o,"can",o.paid?`ijaraga beruvchi ${fmt(r.back+(o.depPaid?o.dep:0))} qaytaradi`:(S.role==="owner"?"ijaraga beruvchi tomonidan":"ijarachi tomonidan"));o.refund=r.back;closeM();toast("Bekor qilindi, sanalar bo'shatildi");rerender()},
 "pay-conf":(b,id)=>{const o=OR(id),p=o.payReq;if(!p)return;p.st="ok";o.paid=o.total;o.depPaid=true;o.payReq=null;if(o.st===3)setStatus(o,4,`${PAYM[p.m]}, ${fmt(p.amt)} — ijaraga beruvchi tasdiqladi`);else notify(`#${o.id}: qo'shimcha to'lov tasdiqlandi`,fmt(p.amt));persistWS();toast("To'lov tasdiqlandi — ijarachiga xabar ketdi");rerender()},
 "pay-rej":(b,id)=>openM(`<h2>Pul kelmadimi?</h2><p class="mute">Sabab ijarachiga ko'rsatiladi va u qayta to'lov qilib qayd etadi.</p><select id="prr"><option>Pul hisobimga tushmadi</option><option>Summa to'liq emas</option><option>Naqd pul hali berilmagan</option><option>Boshqa sabab</option></select><textarea id="prt" rows="2" style="margin-top:8px" placeholder="Qo'shimcha izoh (ixtiyoriy)"></textarea><div class="row" style="margin-top:12px"><button class="btn e" data-act="pay-rej-ok" data-id="${id}">Rad etish</button><button class="btn l" data-act="close">Bekor</button></div>`),
 "pay-rej-ok":(b,id)=>{const o=OR(id),p=o.payReq;if(!p)return;const why=$("#prr").value+($("#prt").value.trim()?": "+$("#prt").value.trim():"");p.st="rej";p.note=(p.note?p.note+" · ":"")+"Rad: "+why;o.payReq=null;closeM();o.hist.push({s:"To'lov tasdiqlanmadi — "+why,t:new Date()});notify(`#${o.id}: to'lov tasdiqlanmadi`,why,"order-"+o.id);persistWS();toast("Ijarachiga xabar ketdi");rerender()},
 "stab-pay":()=>{S.stab="pay"},
 ship:(b,id)=>{setStatus(OR(id),5);toast("Yetkazish boshlandi — ijarachiga xabar ketdi");rerender()},
 extend:(b,id)=>{const o=OR(id),it=IT(o.it),nx=off(o.c.end)+1;if(!rangeFree(it,nx,nx,o.id)){toast("Keyingi kun band — uzaytirib bo'lmaydi");return}const c=Object.assign({},o.c,{mode:"day",end:ds(addD(pdt(o.c.end),1))});const r=compute(it,c,o.id);const add=r.total-o.total;o.c=c;o.total=r.total;ITEMS.forEach(i=>i.b.forEach(x=>{if(x[3]===o.id)x[1]++}));o.hist.push({s:`Uzaytirildi: ${dmy(c.end)} gacha (+${fmt(add)})`,t:new Date()});toast(`Ijara ${dmy(c.end)} gacha uzaytirildi, qo'shimcha ${fmt(add)}`);rerender()},
 ret:(b,id)=>{setStatus(OR(id),7);toast("Qaytarish boshlandi — dalolatnomani to'ldiring");location.hash=`#order-${id}-dalolatnoma`},
 "dep-ok":(b,id)=>{const o=OR(id);o.refundAt=+workDays(new Date(),S.set.refundD);setStatus(o,8,"garov to'liq qaytariladi");toast(`Garovni ${S.set.refundD} ish kuni ichida ijarachiga qaytaring`);rerender()},
 claim:(b,id)=>{const o=OR(id);openM(`<h2>Zarar da'vosi</h2><p class="mute sm">Qaytarish dalolatnomasidagi foto va nuqsonlarga asoslaning. Ijarachi rozi bo'lmasa, nizo administratorga o'tadi.</p><label>Summa (garovdan, maks. ${fmt(o.dep)})<input type="number" id="ca" max="${o.dep}" value="${Math.round(o.dep/3)}"></label><label style="margin-top:10px">Sabab<textarea id="cw" rows="3" placeholder="Masalan: kovsh tishi singan, dalolatnomada 3-foto"></textarea></label><button class="btn e" style="margin-top:12px" data-act="claim-send" data-id="${id}">Da'vo yuborish</button>`)},
 "claim-send":(b,id)=>{const o=OR(id),a=Math.min(o.dep,Math.max(0,+$("#ca").value||0));o.claim={amt:a,why:$("#cw").value||"Ko'rsatilmagan",st:"Kutilmoqda"};o.hist.push({s:`Zarar da'vosi: ${fmt(a)}`,t:new Date()});closeM();notify(`#${o.id}: zarar da'vosi`,`${fmt(a)} — ijarachi javobi kutilmoqda`);rerender()},
 "claim-ok":(b,id)=>{const o=OR(id);o.claim.st="Ushlandi";o.refundAt=+workDays(new Date(),S.set.refundD);setStatus(o,8,`garovdan ${fmt(o.claim.amt)} ushlandi`);toast("Qaror qabul qilindi, qolgan garov 3 ish kunida qaytadi");rerender()},
 dispute:(b,id)=>{const o=OR(id);if(o.claim)o.claim.st="Nizoda";setStatus(o,"disp");toast("Nizo ochildi — administrator ko'rib chiqadi");rerender()},
 star:(b,id,v)=>{const g=b.parentElement;g.querySelectorAll("button").forEach(x=>x.classList.toggle("on",+x.dataset.v<=+v));g.dataset.s=v},
 review:(b,id)=>{if($$(".stars").some(s=>!s.dataset.s)){toast("Har bir mezonga yulduz qo'ying");return}OR(id).rev=true;toast("Baho yuborildi");rerender()},
 block:(b,id,v)=>{const it=IT(id),o=+v,s=dayState(it,o);if(s==="f")addBlock(it,o,1,"m",0);else if(s==="m")it.b=it.b.filter(x=>!(x[0]===o&&x[1]===1&&x[2]==="m"));else{toast(`Bu kunda buyurtma bor (#${dayOrder(it,o)}) — uni yopib bo'lmaydi`);return}rerender()},
 gcal:()=>{S.gcal=!S.gcal;toast(S.gcal?"Google Calendar bilan sinxronlash yoqildi":"Sinxronlash o'chirildi");rerender()},
 calv:(b,id,v)=>{S.calV=v;rerender()},cald:(b,id,v)=>{const step=S.calV==="day"?1:S.calV==="week"?7:30;S.calD=+v===0?0:Math.max(0,S.calD+ +v*step);rerender()},
 period:(b,id,v)=>{S.period=+v;rerender()},
 promo:(b,id)=>{const it=IT(id);it.promo=it.promo?0:15;toast(it.promo?"Bo'sh kunlarga −15% aksiya yoqildi — katalogda belgi chiqadi":"Aksiya o'chirildi");rerender()},
 "price-tip":(b,id,v)=>{const it=IT(id);it.pd=Math.round(it.pd*+v/10000)*10000;toast(`Yangi narx: ${fmt(it.pd)} / kun. Tasdiqlangan buyurtmalar narxi o'zgarmaydi`);rerender()},
 "item-del":(b,id)=>{const it=IT(id);if(activeOrders(it).length){toast("Faol buyurtma bor — o'chirib bo'lmaydi. Holatni «Faol emas» qiling");return}openM(`<h2>E'lonni o'chirasizmi?</h2><p class="mute">«${esc(it.n)}» butunlay o'chiriladi. Buni qaytarib bo'lmaydi.</p><div class="row"><button class="btn e" data-act="item-del-ok" data-id="${id}">O'chirish</button><button class="btn l" data-act="close">Bekor qilish</button></div>`)},
 "item-del-ok":(b,id)=>{const i=ITEMS.findIndex(x=>x.id===+id);ITEMS[i].st="O'chirilgan";ITEMS[i].o=-1;closeM();logA("E'lon o'chirildi: "+ITEMS[i].n);toast("E'lon o'chirildi");rerender()},
 setrole:(b,id,v)=>{if(!S.user){location.hash="#login";return}if(!S.user.roles.includes(v)){toast("Bu rol hisobingizda yo'q");return}S.role=v;persistSession();save();closeM();toast(RN[v]+" rejimi");location.hash=homeOf(v)},
 "go-owner":(b,id,v,e)=>{if(!S.user){if(e)e.preventDefault();S.reg={step:1,role:"owner",type:"co",d:{}};location.hash="#register";return}if(S.role!=="owner"&&S.user.roles.includes("owner")){S.role="owner";persistSession()}},
 "go-add":(b,id,v,e)=>{if(e)e.preventDefault();if(!S.user){S.next="#add";S.reg={step:1,role:"owner",type:"co",d:{}};location.hash="#register";toast("Texnika joylash uchun egasi sifatida ro'yxatdan o'ting");return}if(S.role==="admin"){location.hash="#add";return}if(!S.user.roles.includes("owner")){openM(`<h2>Egasi rolini qo'shasizmi?</h2><p class="mute">Kompaniyangiz texnika ijaraga olishi va berishi mumkin. Rol profilga qo'shiladi.</p><button class="btn o" data-act="addowner">Egasi rolini qo'shish</button>`);return}S.role="owner";persistSession();location.hash="#add"},
 "myid-ok":()=>{S.myid=true;closeM();toast("Shaxs MyID orqali tasdiqlandi");rerender()},
 forgot:()=>{closeM();location.hash="#forgot"},
 regtype:(b,id,v)=>{$$("[data-act=regtype]").forEach(x=>x.classList.toggle("on",x===b));$("#regco").hidden=v!=="co";$("#regpp").hidden=v==="co"},
 "offer-ok":(b,id,v)=>{if(needRenter())return;const r=REQ.find(x=>x.id===+id),o=r.offers[+v],it=IT(o.it);S.calc[it.id]=Object.assign(defCalc(it),{start:ds(addD(T0,r.from)),end:ds(addD(T0,r.from+r.days-1)),addr:r.addr});S.book={id:it.id,proj:r.t,addr:r.addr};S.step=1;toast("Taklif tanlandi — bronni yakunlang");location.hash="#booking"},
 msgsel:(b,id)=>{S.msgSel=+id;rerender()},
 qrok:(b,id,v)=>{const k=id+v;S.act[k]=Object.assign(S.act[k]||{},{qr:1});save();toast("QR kod skanerlandi — dalolatnoma texnikaga bog'landi");rerender()},
 support:()=>{$("#supw").classList.toggle("on");if($("#supw").classList.contains("on"))$("#supin").focus()},
 supq:(b,id,v)=>supSay(v),
 "u-ver":(b,id,v)=>{const u=USERS[+v];if(u.id&&API.on()){API.req("PATCH","/api/admin/users/"+u.id,{verified:true,status:"active"}).then(()=>{S.usersAt=0;toast("Tasdiqlandi");rerender()}).catch(e=>toast(e.message));return}u.v=1;u.st="Faol";logA(`${u.n}: hujjatlar tasdiqlandi`);toast("Tasdiqlandi");rerender()},
 "u-block":(b,id,v)=>{const u=USERS[+v];if(u.id&&API.on()){API.req("PATCH","/api/admin/users/"+u.id,{status:u.st==="Bloklangan"?"active":"blocked"}).then(()=>{S.usersAt=0;toast("Saqlandi");rerender()}).catch(e=>toast(e.message));return}u.st=u.st==="Bloklangan"?"Faol":"Bloklangan";logA(`${u.n}: ${u.st==="Bloklangan"?"bloklandi":"blokdan chiqarildi"}`);toast(u.st==="Bloklangan"?"Bloklandi":"Blokdan chiqarildi");rerender()},
 "mod-ok":(b,id,v)=>{const pi=PEND[+v].id&&IT(PEND[+v].id);if(pi)pi.st="Faol";logA(`«${PEND[+v].n}» tasdiqlandi`);PEND.splice(+v,1);toast("E'lon «Faol» holatiga o'tdi");rerender()},
 "mod-no":(b,id,v)=>openM(`<h2>Rad etish sababi</h2><textarea id="mr" rows="3" placeholder="Masalan: rasmlar sifatsiz, texnik pasport yo'q"></textarea><button class="btn e" style="margin-top:12px" data-act="mod-no-ok" data-v="${v}">Rad etish</button>`),
 "mod-no-ok":(b,id,v)=>{const pi=PEND[+v].id&&IT(PEND[+v].id);if(pi)pi.st="Rad etildi";logA(`«${PEND[+v].n}» rad etildi: ${$("#mr").value||"sababsiz"}`);PEND.splice(+v,1);closeM();toast("Egasiga sabab bilan xabar ketdi");rerender()},
 "disp-dec":(b,id)=>{const o=OR(id),a=+$(`[data-disp="${id}"]`).value;o.claim=Object.assign(o.claim||{why:""},{amt:a,st:a?"Ushlandi":"Rad etildi"});o.refundAt=+workDays(new Date(),S.set.refundD);setStatus(o,8,`nizo hal qilindi: ${a?fmt(a)+" ushlandi":"garov to'liq qaytarildi"}`);logA(`Nizo #${id}: ${a?fmt(a)+" ushlab qolindi":"garov qaytarildi"}`);toast("Qaror chiqarildi, ikkala tomonga xabar ketdi");rerender()},
 "rev-h":(b,id,v)=>{REV[+v].h=!REV[+v].h;rerender()},
 "sch-rm":(b,id,v)=>{SCHEMA[id].splice(+v,1);logA(`${catN(id)}: maydon o'chirildi`);rerender()}
});

/* ---------- inputs ---------- */
document.addEventListener("input",e=>{const t=e.target;
 if(t.id==="hfrom"){const to=$("#hto");if(!val(to)||val(to)<val(t)){to.dataset.v=ds(addD(pdt(val(t)),3));to.value=dmy(to.dataset.v)}to.dataset.min=val(t);return}
 if(t.dataset.f){const k=t.dataset.f;S.f[k]=t.type==="checkbox"?t.checked:val(t);if(k==="from"&&S.f.to&&S.f.to<S.f.from){S.f.to=ds(addD(pdt(S.f.from),3));rerender();return}if(k==="to"&&S.f.from&&S.f.to<S.f.from){S.f.from=S.f.to;rerender();return}if(k==="cat"){S.f.sub="";S.f.type="";rerender();return}if(k==="sub"){S.f.type="";rerender();return}renderRes();return}
 if(t.dataset.c){const el=$("#calc"),it=IT(el.dataset.id),c=getCalc(it),k=t.dataset.c;
  if(k==="dtype"){c.delivery=t.value!=="self";c.dtype=t.value;refreshCalc();return}
  c[k]=t.type==="checkbox"?t.checked:val(t);
  if(k==="start"&&c.end<c.start){c.end=ds(addD(pdt(c.start),Math.max(0,it.minD-1)));refreshCalc();return}
  if(k==="operator"){refreshCalc();return}renderOut(it);return}
 if(t.dataset.s){S.set[t.dataset.s]=Math.max(0,Math.min(100,+t.value||0));clearTimeout(t._t);t._t=setTimeout(()=>{logA(`Sozlama ${t.dataset.s} = ${S.set[t.dataset.s]}%`);toast("Saqlandi — kalkulyator yangilandi")},700);return}
 if(t.dataset.disp){$("#dv"+t.dataset.disp).textContent=fmt(+t.value);return}
 if(t.id==="edays"||t.id==="ecat"){drawEarn();return}
 if(t.id==="helpq"){S.helpQ=t.value;rerender();return}
 if(t.id==="uq"){S.uq=t.value;rerender();return}
 const fd=t.closest("form[data-draft]");if(fd){const k=fd.dataset.draft;const d=Object.fromEntries(new FormData(fd));S.act[k]=Object.assign(S.act[k]||{},{mh:d.mh,fuel:d.fuel,def:d.def});save()}
});
document.addEventListener("change",e=>{const t=e.target;
 if(t.id==="cpcat"){const f=ITEMS.find(i=>i.cat===t.value);location.hash="#calculator-"+f.id;return}
 if(t.id==="cpit"){location.hash="#calculator-"+t.value;return}
 if(t.id==="calitem"){S.calItem=+t.value;rerender();return}
 if(t.id==="uf"){S.uf=t.value;rerender();return}
 if(t.id==="tf"){S.tf=t.value;rerender();return}
 if(t.id==="addcat"){S.addCat=t.value;rerender();return}
 if(t.id==="plang"){setLang(t.value);return}
 if(t.dataset.st){const it=IT(t.dataset.st),ns=t.value;if(ns==="Faol emas"&&activeOrders(it).filter(o=>o.st>=4).length){toast("Diqqat: faol buyurtmalar yakunlanguncha ular saqlanadi; yangi bron yopildi")}it.st=ns;logA(`${it.n}: holat «${ns}»`);toast(`Holat: ${ns}`);return}
 if(t.dataset.urole){USERS[+t.dataset.urole].role=t.value;logA(`${USERS[+t.dataset.urole].n}: rol «${t.value}»`);toast("Rol saqlandi");return}
 if(t.dataset.clm){CLM[+t.dataset.clm].st=t.value;toast("Ariza holati yangilandi");return}
 if(t.dataset.perm){STAFF[+t.dataset.perm].p[t.dataset.k]=t.checked?1:0;toast("Ruxsat saqlandi");return}
 if(t.dataset.ph){const p=$("#ph"+t.dataset.ph);const fs=[...t.files];p.innerHTML=fs.filter(f=>f.type.startsWith("image")).slice(0,12).map(f=>`<img src="${URL.createObjectURL(f)}" alt="">`).join("");p.dataset.n=fs.length;const rp=$("#rphprev");if(rp&&fs[0]&&fs[0].type.startsWith("image"))rp.src=URL.createObjectURL(fs[0]);return}
 if(t.id==="addph"){const p=$("#addprev");p.innerHTML=[...t.files].slice(0,12).map(f=>`<img src="${URL.createObjectURL(f)}" alt="">`).join("");p.dataset.n=t.files.length;return}
 if(t.dataset.att&&t.files[0]){const o=OR(t.dataset.att);o.chat.push({me:1,t:"Fayl: "+t.files[0].name,d:new Date()});rerender();return}
 if(t.dataset.upl){toast("Hujjat yuklandi — administrator tekshiradi");return}
});

/* ---------- forms ---------- */
Object.assign(FORMS,{
 hsearch:()=>{S.f=Object.assign(DEF_F(),{q:$("#hq").value.trim(),city:$("#hcity").value,from:val($("#hfrom")),to:val($("#hto"))});S.view="list";if(location.hash==="#catalog")render();else location.hash="#catalog"},
 bf:(f,d)=>{Object.assign(S.book,d);S.step=3;S.book.hold=Date.now()+S.set.holdM*6e4;render()},
 cartf:(f,d)=>{const ids=[];for(const x of S.cart){const it=IT(x.id),c=Object.assign(defCalc(it),x.c);if(compute(it,c).err.length){toast(`${it.n}: sanalarda xato`);return}ids.push(createOrder(it,c,{proj:d.proj,addr:d.addr}))}S.cart=[];save();toast(`${ids.length} ta buyurtma yuborildi — «${d.proj}» loyihasi`);location.hash="#renter-orders"},
 reqf:(f,d)=>{REQ.unshift({id:Math.max(...REQ.map(r=>r.id))+1,cat:d.cat,t:d.t,from:Math.max(0,off(d.from||ds(T0))),days:+d.days||1,addr:d.addr,bud:+d.bud||0,mine:1,uid:S.user?S.user.id:null,offers:[]});persistWS();toast("So'rov joylandi — mos egalarga xabar yuborildi");render()},
 offer:(f,d)=>{const r=REQ.find(x=>x.id===+f.dataset.id);r.offers.push({it:+d.it,p:+d.p,note:d.note||"Yangi taklif",ago:"hozirgina"});notify(`So'rov #${r.id}: yangi taklif`,fmt(+d.p)+" / kun");toast("Taklifingiz ijarachiga yuborildi");render()},
 chat:(f,d)=>{const txt=(d.msg||"").trim();if(!txt)return;const o=OR(f.dataset.id);o.chat.push({me:1,t:txt,d:new Date()});rerender();setTimeout(()=>{o.chat.push({me:0,t:"Qabul qildim, rahmat.",d:new Date()});if(location.hash.includes(o.id)||location.hash==="#messages")rerender()},1400)},
 act:(f,d)=>{const o=OR(f.dataset.id),k=f.dataset.k,n=+(($("#ph"+o.id+k)||{}).dataset||{}).n||0;if(n<1){toast("Kamida bitta foto yoki video biriktiring");return}if(k==="h"&&o.paid<o.total){toast("Topshirishdan oldin to'lov to'liq bo'lishi kerak");return}o.act[k]={mh:d.mh,fuel:d.fuel,def:d.def,n,locked:true,hash:Math.random().toString(16).slice(2,10).toUpperCase()};delete S.act[o.id+k];save();if(k==="h"){setStatus(o,6,"topshirish dalolatnomasi imzolandi");toast("Topshirildi — to'lov egasiga o'tkazildi")}else{o.hist.push({s:"Qaytarish dalolatnomasi imzolandi",t:new Date()});toast("Qaytarish dalolatnomasi imzolandi — egasi garov bo'yicha qaror beradi")}location.hash="#order-"+o.id},
 addf:(f,d)=>{const id=f.dataset.id;if(!id&&+(($("#addprev")||{}).dataset||{}).n<3){toast("Kamida 3 ta rasm yuklang");return}
  if(id){const it=IT(id),old=it.pd;Object.assign(it,{n:d.n,brand:d.brand,model:d.model,y:+d.y,cond:d.cond,pd:+d.pd||it.pd,ph:+d.ph||0,dep:+d.dep||it.dep,minD:+d.minD||1,city:d.city||it.city,area:d.area||"",op:+d.op||0,opReq:d.opmode==="req"?1:0,opIn:d.opmode==="in"?1:0,del:+d.del||0,delMin:+d.delMin||0,self:d.self?1:0,ins:d.ins?1:0});logA("Tahrirlandi: "+it.n);toast(old!==it.pd?"Saqlandi. Yangi narx faqat yangi buyurtmalarga — tasdiqlanganlar o'zgarmaydi":"Saqlandi");location.hash="#owner-fleet";return}
  const tpl=ITEMS.find(x=>x.cat===d.cat)||ITEMS[0],nid=Math.max(...ITEMS.map(x=>x.id))+1;
  const ni=Object.assign(JSON.parse(JSON.stringify(tpl)),{id:nid,n:d.n,brand:d.brand||"",model:d.model||"",y:+d.y||new Date().getFullYear(),cond:d.cond||"Yaxshi",cat:d.cat,sub:d.sub||tpl.sub,pd:+d.pd||tpl.pd,ph:+d.ph||0,dep:+d.dep||tpl.dep,minD:+d.minD||1,o:ME.owner,r:0,rv:0,rent:0,b:[],promo:0,st:"Tekshiruvda",added:0,svc:[],city:d.city||"Toshkent",area:d.area||"",op:+d.op||0,opReq:d.opmode==="req"?1:0,opIn:d.opmode==="in"?1:0,del:+d.del||0,delMin:+d.delMin||0,self:d.self?1:0,ins:d.ins?1:0});
  ITEMS.push(ni);PEND.unshift({n:d.n,o:OWN[ME.owner]?OWN[ME.owner].n:"",cat:catN(d.cat),d:"hozirgina",id:nid});persistWS();toast("E'lon «Tekshiruvda» holatiga o'tdi — administrator tasdiqlagach faol bo'ladi");location.hash="#owner-fleet"},
 clmf:(f,d)=>{CLM.unshift({id:"S-"+(209+CLM.length),o:+d.o,t:d.t,st:"Ko'rib chiqilmoqda",d:hd(new Date())});toast("Ariza qabul qilindi");render()},
 sch:(f,d)=>{SCHEMA[f.dataset.id].push(d.f);logA(`${catN(f.dataset.id)}: «${d.f}» maydoni qo'shildi`);rerender()},
 staff:(f,d)=>{STAFF.push({n:d.n,r:d.r,p:{book:1,pay:0,act:1}});rerender()},
});

/* ---------- support widget ---------- */
const SUP=[{me:0,t:"Assalomu alaykum! RentEquip yordam xizmati. Qanday yordam bera olamiz?",d:new Date()}];
function supSay(q){SUP.push({me:1,t:q,d:new Date()});const all=FAQ_HELP.flatMap(g=>g[1]);const hit=all.find(([a,b])=>(a+" "+b).toLowerCase().split(/\s+/).some(w=>w.length>4&&q.toLowerCase().includes(w.slice(0,5))));SUP.push({me:0,t:hit?hit[1]:"Savolingizni operatorga uzatdim — 5 daqiqa ichida javob beradi.",d:new Date()});drawSup()}
function drawSup(){$("#supchat").innerHTML=SUP.map(m=>`<div class="msg ${m.me?"me":""}">${esc(m.t)}<small>${tm(m.d)}</small></div>`).join("");$("#supchat").scrollTop=1e6}
$("#supf").addEventListener("submit",e=>{e.preventDefault();e.stopPropagation();const i=$("#supin");if(i.value.trim()){supSay(i.value.trim());i.value=""}},true);

/* ---------- header ---------- */
function setLang(l){S.lang=l;save();document.documentElement.lang=l;$("#lang").value=l;if(l==="uz"){location.reload();return}tr();render();toast("Русский: интерфейс переведён")}
$("#lang").value=S.lang;$("#lang").addEventListener("change",e=>setLang(e.target.value));
$("#theme").addEventListener("click",ACT.theme);
$("#burger").addEventListener("click",()=>$("#nav").classList.toggle("open"));
document.addEventListener("click",e=>{const pm=e.target.closest("#pickmap");if(pm&&!pm.classList.contains("lmap")&&!e.target.closest(".pin")){const r=pm.getBoundingClientRect();const x=Math.round((e.clientX-r.left)/r.width*100),y=Math.round((e.clientY-r.top)/r.height*100);const p=$("#pickpin");p.style.left=x+"%";p.style.top=y+"%";if(S.book&&location.hash==="#booking"){S.book.px=x;S.book.py=y;const it=IT(S.book.id),c=getCalc(it);c.km=Math.max(2,Math.round(Math.hypot(x-(it.x||50),(y-(it.yy||50))*.64)*.7));toast(`Masofa: ${c.km} km — yetkazish narxi qayta hisoblandi`)}else toast("Joylashuv belgilandi")}});
if(!navigator.onLine)$("#offline").hidden=false;
initHome();drawSup();window.addEventListener("hashchange",render);render();applyWS();setTimeout(()=>liveInit().then(ok=>{if(ok){geoFill();initHome();render()}}),0);setTimeout(()=>{if(matchMedia("(max-width:760px)").matches&&!isStandalone()&&!LS.get("re-instb",0)&&/^https?:$/.test(location.protocol))$("#instb").hidden=false},6000);if(S.lang==="ru"){document.documentElement.lang="ru";tr()}
/* v5: kalkulyator rejimi va tez muddat tugmalari */
Object.assign(ACT,{
 calcadv:()=>{S.calcAdv=!S.calcAdv;refreshCalc()},
 cpreset:(b,id,v)=>{const el=$("#calc");if(!el)return;const it=IT(el.dataset.id),c=getCalc(it),n=+v;let s=1;while(s<60&&!rangeFree(it,s,s+Math.max(n,1)-1))s++;
  if(n>=30){c.mode="month";c.months=1;c.start=ds(addD(T0,s))}else{c.mode=it.minD>=30?"month":"day";c.start=ds(addD(T0,s));c.end=ds(addD(T0,s+n-1))}refreshCalc();
  $$(".qpresets button").forEach(x=>x.classList.toggle("on",x.dataset.v===v));if(s>1)toast(`Eng yaqin bo'sh sana: ${dmy(ds(addD(T0,s)))}`)}
});

Object.assign(ACT,{nftg:(b,id,v)=>{S.notif=S.notif||{};const on=!(S.notif[v]!==undefined?S.notif[v]:true);S.notif[v]=on;b.classList.toggle("on",on);b.setAttribute("aria-pressed",on);save()}});
/* v5: parolni tiklash — administrator vaqtinchalik parol beradi */
const tmpPw=()=>{const a="ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz";let p="";for(let i=0;i<6;i++)p+=a[Math.floor(Math.random()*a.length)];return p+(10+Math.floor(Math.random()*90))};
function showTmpPw(name,pw){openM(`<h2>Vaqtinchalik parol</h2><p><b>${esc(name)}</b> uchun yangi parol:</p><div class="csum" style="text-align:center"><div class="big2 num" style="letter-spacing:.06em">${esc(pw)}</div></div><p class="mute sm">Parolni foydalanuvchiga telefon orqali ayting. U kirgandan keyin Sozlamalar → Xavfsizlik bo'limida almashtiradi. Bu oyna yopilgach parol qayta ko'rsatilmaydi.</p><button class="btn o full" data-act="close">Tushunarli</button>`)}
Object.assign(ACT,{
 "u-tmppw":async(b,id,v)=>{const u=USERS[+v];if(u.id&&API.on()){try{const r=await API.tempPassword(u.id);showTmpPw(u.n,r.password)}catch(e){toast(e.message)}return}showTmpPw(u.n,tmpPw());logA("Vaqtinchalik parol berildi: "+u.n)},
 "preq-ok":(b,id,v)=>{const R=LS.get("re-preq",[]),r=R[+v];if(!r)return;const pw=tmpPw();const L=LS.get("re-users",[]);const u=L.find(x=>x.email===normId(r.u)||x.phone===normId(r.u));if(u){u.ph=hashPw(pw);LS.set("re-users",L)}R.splice(+v,1);LS.set("re-preq",R);rerender();showTmpPw(r.name||r.u,pw)}
});

Object.assign(FORMS,{paysend:(f,d)=>{const o=OR(+f.dataset.id);if(!o)return;const amt=dueOf(o);if(amt<=0){toast("To'lanadigan summa yo'q");return}
 o.payReq={amt,m:d.m||"cash",note:(d.note||"").trim(),st:"rev",at:Date.now()};o.pays.push(o.payReq);o.hist.push({s:`To'lov qayd etildi: ${PAYM[o.payReq.m]}, ${fmt(amt)}`,t:new Date()});
 notify(`#${o.id}: ijarachi to'lov qildi`,`${PAYM[o.payReq.m]} · ${fmt(amt)} — pul kelganini tasdiqlang`,"order-"+o.id);persistWS();toast("Ijaraga beruvchiga yuborildi — u pul kelganini tasdiqlaydi");rerender()}});
/* v5.1: ijaraga beruvchining to'lov qabul qilish usullari */
Object.assign(FORMS,{payinf:async(f,d)=>{const p={cash:!!d.cash,card:(d.card||"").trim(),cardName:(d.cardName||"").trim(),bank:(d.bank||"").trim()};
 if(!p.cash&&!p.card&&!p.bank){$("#payerr").innerHTML=`<div class="warn">Kamida bitta to'lov usulini belgilang</div>`;return}
 if(p.card&&p.card.replace(/\s/g,"").length!==16){$("#payerr").innerHTML=`<div class="warn">Karta raqami 16 ta raqamdan iborat bo'lsin</div>`;return}
 if(p.card)p.card=p.card.replace(/\D/g,"").replace(/(\d{4})(?=\d)/g,"$1 ");
 if(API.on()&&API.token){try{await API.req("PUT","/api/users/me/pay-info",p)}catch(e){$("#payerr").innerHTML=`<div class="warn">${esc(e.message)}</div>`;return}}
 LS.set(payKey(ME.owner),p);toast("To'lov usullari saqlandi");rerender()}});
