/* ---------- auth: kirish, ro'yxatdan o'tish, sessiya, avatar, PWA ---------- */
const DEMO_USERS=[
 {id:"u-renter",email:"ijarachi@demo.uz",phone:"+998901112233",pw:"Demo1234",roles:["renter","owner"],role:"renter",name:"Aziz Karimov",co:"Baraka Qurilish MChJ"},
 {id:"u-owner",email:"egasi@demo.uz",phone:"+998902223344",pw:"Demo1234",roles:["owner"],role:"owner",name:"Sardor Tursunov",co:"Sergeli Texnopark MChJ"},
 {id:"u-admin",email:"admin@demo.uz",phone:"+998903334455",pw:"Demo1234",roles:["admin"],role:"admin",name:"Dilnoza Rahimova",co:"RentEquip"}];
const LS={get:(k,d)=>{try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}},set:(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}},del:k=>{try{localStorage.removeItem(k)}catch(e){}}};
/* demo xesh: faqat brauzerdagi prototip uchun. Backendda bcrypt ishlatiladi */
const hashPw=s=>{let h=2166136261;for(const c of "re4:"+s){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}return (h>>>0).toString(16)};
const normPhone=p=>{const d=String(p||"").replace(/\D/g,"");if(d.length===9)return "+998"+d;if(d.length===12&&d.startsWith("998"))return "+"+d;return ""};
const normId=x=>{x=String(x||"").trim().toLowerCase();return x.includes("@")?x:normPhone(x)};
const allUsers=()=>[...DEMO_USERS,...LS.get("re-users",[])];
const findUser=idf=>{const k=normId(idf);return k?allUsers().find(u=>u.email.toLowerCase()===k||u.phone===k):null};
const checkPw=(u,pw)=>u.pw?u.pw===pw:u.ph===hashPw(pw);
const initials=n=>String(n||"?").split(/\s+/).map(w=>w[0]).slice(0,2).join("").toUpperCase();
function avatarHtml(u){u=u||S.user;if(!u)return ic("user",18);return u.avatar?`<img src="${u.avatar}" alt="">`:esc(initials(u.name))}
function pwScore(p){let s=0;if(p.length>=S.set.minPw)s++;if(p.length>=12)s++;if(/[a-z]/.test(p)&&/[A-Z]/.test(p))s++;if(/\d/.test(p))s++;if(/[^A-Za-z0-9]/.test(p))s++;return Math.min(4,s)}
const PWL=[["Juda zaif","var(--er)"],["Zaif","var(--er)"],["O'rtacha","#E89B00"],["Yaxshi","var(--ok)"],["Kuchli","var(--ok)"]];

function signIn(u,remember){if(typeof clearWS==="function")clearWS();S.user={id:u.id,name:u.name,email:u.email,phone:u.phone,roles:u.roles.slice(),co:u.co,avatar:LS.get("re-av-"+u.id,null)};S.role=u.role&&u.roles.includes(u.role)?u.role:u.roles[0];
 const sess={user:S.user,role:S.role,at:Date.now()};if(remember!==false)LS.set("re-session",sess);else{LS.del("re-session");try{sessionStorage.setItem("re-session",JSON.stringify(sess))}catch(e){}}save();if(typeof applyWS==="function")applyWS()}
function persistSession(){const sess={user:S.user,role:S.role,at:Date.now()};if(LS.get("re-session",null))LS.set("re-session",sess);else try{sessionStorage.setItem("re-session",JSON.stringify(sess))}catch(e){}}
function signOut(){if(typeof clearWS==="function")clearWS();S.user=null;S.role="renter";LS.del("re-session");try{sessionStorage.removeItem("re-session")}catch(e){}if(typeof API!=="undefined")API.setToken("");save();if(typeof applyWS==="function")applyWS()}
(function restore(){let s=LS.get("re-session",null);if(!s)try{s=JSON.parse(sessionStorage.getItem("re-session")||"null")}catch(e){}if(s&&s.user){S.user=s.user;S.user.avatar=LS.get("re-av-"+s.user.id,null);S.role=s.user.roles.includes(s.role)?s.role:s.user.roles[0]}else{S.user=null;S.role="renter"}})();
const homeOf=r=>"#"+({renter:"renter",owner:"owner",admin:"admin"}[r]||"home");
function afterLogin(){const n=S.next;S.next=null;location.hash=n&&n!=="#login"&&n!=="#register"?n:homeOf(S.role)}

/* ---------- pages ---------- */
const authSide=(t,lines)=>`<div class="auth-v"><img src="img/tower.jpg" alt=""><div><h2>${t}</h2><ul style="padding-left:18px">${lines.map(l=>`<li>${l}</li>`).join("")}</ul></div></div>`;
function vLogin(){const idf=S.loginId||"";const lk=(S.locks||{})[normId(idf)];const locked=lk&&lk.until>Date.now();
 return `<div class="auth"><div class="auth-f"><div><h1 style="font-size:34px">Kirish</h1><p class="mute">Hisobingiz yo'qmi? <a href="#register">Ro'yxatdan o'ting</a></p>${S.next?`<div class="info sm" style="margin-bottom:12px">Bu bo'limni ko'rish uchun hisobingizga kiring.</div>`:""}
 <form id="logf" class="grid" style="gap:12px" novalidate><label>Telefon yoki email<input name="u" required value="${esc(idf)}" autocomplete="username" placeholder="+998 90 123 45 67 yoki email"></label>
 <label class="pw">Parol<input name="pw" type="password" required autocomplete="current-password"><button type="button" data-act="pwshow" aria-label="Parolni ko'rsatish">${ic("eye",16)}</button></label>
 <div class="row sp"><label class="ck"><input type="checkbox" name="rem" checked> Eslab qolish</label><a href="#forgot" class="sm">Parolni unutdingizmi?</a></div>
 <div id="logerr">${locked?`<div class="warn">Hisob vaqtincha bloklangan. Qolgan vaqt: <b data-deadline="${lk.until}"></b></div>`:""}</div>
 <button class="btn o" ${locked?"disabled":""}>Kirish</button></form>
 <div class="demo" style="margin-top:18px"><b class="sm">Demo hisoblar (parol: Demo1234)</b>${DEMO_USERS.map(u=>`<button data-act="demo-login" data-v="${u.id}"><span><b>${RN[u.role]}</b><br><span class="mute xs">${u.email} · ${esc(u.name)}</span></span>${ic("send",15)}</button>`).join("")}</div>
 <p class="mute xs" style="margin-top:14px">Ketma-ket ${S.set.maxFails} marta noto'g'ri parol kiritilsa, hisob ${S.set.lockM} daqiqaga bloklanadi.</p></div></div>
 ${authSide("Bitta hisob — ijara uchun hamma narsa",["Har bir rol uchun alohida bosh sahifa va kabinet","Buyurtmalar, shartnoma, dalolatnoma va to'lovlar bir joyda","Telefonda ilova kabi o'rnatiladi"])}</div>`}
function vRegister(){const R=S.reg||(S.reg={step:1,role:"renter",d:{}});const d=R.d;
 const steps=["Rol","Ma'lumotlar"];let body="";
 if(R.step===1)body=`<div class="sm" style="font-weight:600;color:var(--mute);margin-bottom:6px">Platformadan qanday foydalanasiz?</div><div class="opt" style="grid-template-columns:repeat(2,minmax(0,1fr))"><label><input type="radio" name="rrole" value="renter" ${R.role==="renter"?"checked":""} data-reg="role"><span>Ijarachi<br><small>Texnika ijaraga olaman</small></span></label><label><input type="radio" name="rrole" value="owner" ${R.role==="owner"?"checked":""} data-reg="role"><span>Uskuna egasi<br><small>Texnikamni ijaraga beraman</small></span></label></div>
 <p class="mute xs">Keyinroq profilda ikkinchi rolni ham qo'shishingiz mumkin.</p><button class="btn o full" data-act="reg-next" style="margin-top:6px">Davom etish</button>`;
 else if(R.step===2)body=`<form id="regf" class="grid" style="gap:12px" novalidate><label>Ism-familiya<input name="n" required value="${esc(d.n||"")}" autocomplete="name"></label><div class="fr2"><label>Telefon<input name="tel" value="${esc(d.tel||"+998 ")}" inputmode="tel" required autocomplete="tel"></label><label>Email<input name="em" type="email" value="${esc(d.em||"")}" required autocomplete="email"></label></div>
 <label class="pw">Parol<input name="pw" type="password" required autocomplete="new-password" data-pwm="1"><button type="button" data-act="pwshow" aria-label="Parolni ko'rsatish">${ic("eye",16)}</button></label><div><div class="pwm"><i id="pwbar" style="width:0"></i></div><small class="mute" id="pwtxt">Kamida ${S.set.minPw} belgi, harf va raqam</small></div>
 <label>Parolni takrorlang<input name="pw2" type="password" required autocomplete="new-password"></label>
 <label>Kompaniya nomi <span class="mute xs">(ixtiyoriy)</span><input name="co" value="${esc(d.co||"")}" autocomplete="organization" placeholder="Masalan: Baraka Qurilish MChJ"></label>
 <label class="ck"><input type="checkbox" name="agree"> <span><a href="#terms" target="_blank">Foydalanish shartlari</a> va <a href="#privacy" target="_blank">maxfiylik siyosati</a>ga roziman</span></label><div id="regerr"></div>
 <div class="row sp"><button type="button" class="btn l" data-act="reg-back">Orqaga</button><button class="btn o">Hisob yaratish</button></div></form>`;
 return `<div class="auth"><div class="auth-f"><div><h1 style="font-size:34px">Ro'yxatdan o'tish</h1><p class="mute">Hisobingiz bormi? <a href="#login">Kirish</a></p><div class="stepper">${steps.map((s,i)=>`<div class="${i+1===R.step?"on":i+1<R.step?"done":""}">${i+1}. ${s}</div>`).join("")}</div>${body}</div></div>
 ${authSide(R.role==="owner"?"Texnikangiz ishlab tursin":"Kerakli texnika — bir necha daqiqada",R.role==="owner"?["E'lon, kalendar va narxni o'zingiz boshqarasiz","Ijarachi sizga to'g'ridan-to'g'ri to'laydi — vositachisiz","Hisobotlar va narx tavsiyasi"]:["Faqat bo'sh texnika, oldindan aniq narx","Bir nechta texnika bitta loyiha savatida","Garov 3 ish kunida qaytadi"])}</div>`}
function vForgot(){const F=S.fg||{};
 return `<div class="auth"><div class="auth-f"><div><h1 style="font-size:34px">Parolni tiklash</h1><p class="mute"><a href="#login">Kirishga qaytish</a></p>
 ${F.sent?`<div class="ok" style="padding:14px;border-radius:10px">So'rovingiz administratorga yuborildi. Administrator siz bilan telefon orqali bog'lanib, vaqtinchalik parol beradi. Kirgandan keyin parolni <b>Sozlamalar → Xavfsizlik</b> bo'limida almashtiring.</div><a class="btn l full" href="#login" style="margin-top:12px">Kirish sahifasiga</a>`:
 `<form id="fgf1" class="grid" style="gap:12px"><p class="mute sm" style="margin:0">Hisobingizdagi telefon yoki emailni yozing. So'rov administratorga boradi va u sizga vaqtinchalik parol beradi.</p><label>Telefon yoki email<input name="u" required value="${esc(F.u||"")}"></label><div id="fgerr"></div><button class="btn o">So'rov yuborish</button></form>`}
 </div></div>${authSide("Hisobingizga qaytamiz",["So'rov administratorga saytning o'zida keladi","Vaqtinchalik parolni administrator beradi","Kirgach parolni o'zingiz almashtirasiz"])}</div>`}

/* ---------- validation (backenddagi bilan bir xil qoidalar) ---------- */
function validateReg(d){const er=[];if((d.n||"").trim().length<3)er.push("Ism-familiyani to'liq kiriting");if(!normPhone(d.tel))er.push("Telefon +998 XX XXX XX XX ko'rinishida bo'lsin");if(!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(d.em||""))er.push("Email noto'g'ri");
 const p=d.pw||"";if(p.length<S.set.minPw||!/[A-Za-z]/.test(p)||!/\d/.test(p))er.push(`Parol kamida ${S.set.minPw} belgi, harf va raqamdan iborat bo'lsin`);if(p!==d.pw2)er.push("Parollar mos emas");
 if(findUser(d.em))er.push("Bu email bilan hisob mavjud — kiring yoki parolni tiklang");if(normPhone(d.tel)&&findUser(d.tel))er.push("Bu telefon bilan hisob mavjud");
 if(!d.agree)er.push("Shartlarga rozilikni belgilang");return er}

Object.assign(FORMS,{
 logf:async(f,d)=>{S.loginId=d.u;const k=normId(d.u);S.locks=S.locks||{};const lk=S.locks[k]||(S.locks[k]={n:0,until:0});if(lk.until>Date.now())return;
  if(typeof API!=="undefined"&&API.on()){try{const r=await API.login(d.u,d.pw);API.setToken(r.token);signIn(Object.assign({},r.user,{role:r.user.roles[0]}),!!d.rem);toast("Xush kelibsiz, "+r.user.name);afterLogin()}catch(e){$("#logerr").innerHTML=`<div class="warn">${esc(e.message)}</div>`}return}
  const u=findUser(d.u);if(u&&checkPw(u,d.pw)){lk.n=0;signIn(u,!!d.rem);toast("Xush kelibsiz, "+u.name.split(" ")[0]+"!");afterLogin();return}
  lk.n++;if(lk.n>=S.set.maxFails){lk.until=Date.now()+S.set.lockM*6e4;lk.n=0;rerender();return}
  $("#logerr").innerHTML=`<div class="warn">Login yoki parol noto'g'ri. Yana ${S.set.maxFails-lk.n} ta urinish qoldi.</div>`},
 regf:async(f,d)=>{const R=S.reg;Object.assign(R.d,d);const er=validateReg(d);if(er.length){$("#regerr").innerHTML=`<div class="warn">${er.map(esc).join("<br>")}</div>`;$("#regerr").scrollIntoView({block:"center"});return}
  const co=(d.co||"").trim();
  if(typeof API!=="undefined"&&API.on()){try{const r=await API.register({name:d.n.trim(),email:d.em.trim(),phone:d.tel,password:d.pw,role:R.role,company:co||null});API.setToken(r.token);S.reg=null;signIn(Object.assign({},r.user,{role:R.role}),true);toast("Hisob yaratildi");location.hash=homeOf(R.role)}catch(e){$("#regerr").innerHTML=`<div class="warn">${esc(e.message)}</div>`}return}
  const u={id:"u-"+Date.now().toString(36),email:d.em.trim().toLowerCase(),phone:normPhone(d.tel),ph:hashPw(d.pw),roles:[R.role],role:R.role,name:d.n.trim(),co:co||d.n.trim(),type:co?"co":"pp",created:Date.now()};
  const L=LS.get("re-users",[]);L.push(u);LS.set("re-users",L);S.reg=null;signIn(u,true);notify("Xush kelibsiz!","Hisob yaratildi. Profilingizni to'ldirib, rasm qo'yishingiz mumkin","profil");toast("Hisob yaratildi");location.hash=homeOf(S.role)},
 fgf1:async(f,d)=>{S.fg={u:d.u};
  if(typeof API!=="undefined"&&API.on()){try{await API.passwordRequest(d.u)}catch(e){$("#fgerr").innerHTML=`<div class="warn">${esc(e.message)}</div>`;return}}
  else{const u=findUser(d.u);const L=LS.get("re-preq",[]);L.push({u:d.u,name:u?u.name:"",at:Date.now()});LS.set("re-preq",L)}
  S.fg.sent=true;render()}
});
Object.assign(ACT,{
 "demo-login":(b,id,v)=>{const u=DEMO_USERS.find(x=>x.id===v);signIn(u,true);toast(`${RN[u.role]} sifatida kirdingiz`);afterLogin()},
 pwshow:b=>{const i=b.parentElement.querySelector("input"),sh=i.type==="password";i.type=sh?"text":"password";b.innerHTML=ic(sh?"eyeoff":"eye",16);b.setAttribute("aria-label",sh?"Parolni yashirish":"Parolni ko'rsatish")},
 "reg-next":()=>{S.reg.step=2;render()},"reg-back":()=>{S.reg.step=Math.max(1,S.reg.step-1);render()},
 "reg-role":(b,id,v)=>{S.reg={step:1,role:v,d:{}};location.hash="#register"},
 signout:()=>{signOut();toast("Hisobdan chiqdingiz");location.hash="#home";render()},
 um:()=>{$("#um").classList.toggle("on")},
 avdel:()=>{LS.del("re-av-"+S.user.id);S.user.avatar=null;persistSession();toast("Rasm o'chirildi");render()},
 install:async()=>{if(S.deferredPrompt){S.deferredPrompt.prompt();const r=await S.deferredPrompt.userChoice;S.deferredPrompt=null;toast(r.outcome==="accepted"?"Ilova o'rnatildi":"O'rnatish bekor qilindi");$("#instb").hidden=true;return}
  const ios=/iphone|ipad|ipod/i.test(navigator.userAgent);openM(`<h2>Ilovani o'rnatish</h2>${ios?`<ol><li>Saytni <b>Safari</b>da oching</li><li>Pastdagi <b>Ulashish</b> tugmasini bosing</li><li><b>«Bosh ekranga qo'shish»</b>ni tanlang</li></ol>`:`<ol><li>Saytni <b>Chrome</b> yoki <b>Edge</b>da oching</li><li>Manzil satridagi o'rnatish belgisini yoki menyu (⋮) → <b>«Ilovani o'rnatish»</b>ni bosing</li><li>Bosh ekranda RentEquip belgisi paydo bo'ladi</li></ol>`}<div class="info sm">O'rnatish uchun sayt https orqali ochilgan bo'lishi kerak. Faylni kompyuterdan to'g'ridan-to'g'ri ochganda o'rnatish ishlamaydi.</div>`)},
 "instb-x":()=>{$("#instb").hidden=true;LS.set("re-instb",1)}
});
document.addEventListener("input",e=>{const t=e.target;
 if(t.dataset.pwm){const s=pwScore(t.value),b=$("#pwbar"),x=$("#pwtxt");if(b){b.style.width=(t.value?(s+1)*20:0)+"%";b.style.background=PWL[s][1]}if(x)x.textContent=t.value?PWL[s][0]:`Kamida ${S.set.minPw} belgi, harf va raqam`}
 if(t.dataset.reg){S.reg[t.dataset.reg]=t.value;if(t.dataset.reg==="role")rerender()}
});
document.addEventListener("change",e=>{const t=e.target;if(t.id==="avin"&&t.files[0]){const f=t.files[0];if(!f.type.startsWith("image/")){toast("Faqat rasm fayli");return}if(f.size>8*1024*1024){toast("Rasm 8 MB dan oshmasin");return}
 const img=new Image();img.onload=()=>{const c=document.createElement("canvas"),z=256;c.width=c.height=z;const k=Math.min(img.width,img.height);c.getContext("2d").drawImage(img,(img.width-k)/2,(img.height-k)/2,k,k,0,0,z,z);const url=c.toDataURL("image/jpeg",.85);LS.set("re-av-"+S.user.id,url);S.user.avatar=url;persistSession();URL.revokeObjectURL(img.src);if(typeof API!=="undefined"&&API.on())API.uploadAvatar(f).catch(()=>{});toast("Profil rasmi yangilandi");render()};img.onerror=()=>toast("Rasmni o'qib bo'lmadi");img.src=URL.createObjectURL(f)}});

/* ---------- PWA ---------- */
window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();S.deferredPrompt=e;if(matchMedia("(max-width:760px)").matches&&!LS.get("re-instb",0))$("#instb").hidden=false});
window.addEventListener("appinstalled",()=>{$("#instb").hidden=true;toast("RentEquip bosh ekranga qo'shildi")});
if("serviceWorker" in navigator&&/^https?:$/.test(location.protocol))window.addEventListener("load",()=>navigator.serviceWorker.register("sw.js").catch(()=>{}));
const isStandalone=()=>matchMedia("(display-mode: standalone)").matches||navigator.standalone===true;
