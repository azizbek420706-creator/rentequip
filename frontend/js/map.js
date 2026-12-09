/* ---------- haqiqiy xarita: Leaflet + OpenStreetMap (CARTO plitkalari) ----------
   Xarita kutubxonasi yoki plitkalar yuklanmasa (internet yo'q, sayt cheklovi) — sxematik xarita qoladi. */
const GEO={"Sergeli t.":[41.2265,69.2192],"Yunusobod t.":[41.3640,69.2860],"Chirchiq":[41.4689,69.5822],"Yashnobod t.":[41.3005,69.3350],"Chilonzor t.":[41.2756,69.2034],"Olmazor t.":[41.3500,69.2150],"Mirobod t.":[41.2905,69.2750],"Samarqand sh.":[39.6542,66.9597],"Shayxontohur t.":[41.3200,69.2360],"Bektemir t.":[41.2090,69.3340],"Uchtepa t.":[41.2900,69.1700],"Mirzo Ulug'bek t.":[41.3350,69.3350],"Yakkasaroy t.":[41.2850,69.2550],"Andijon sh.":[40.7830,72.3440]};
const TASH=[41.3111,69.2797],UZB=[[37.18,55.99],[45.59,73.15]];
function geoFill(){ITEMS.forEach((i,k)=>{if(i.lat&&i.lng)return;const g=GEO[i.area]||[TASH[0],TASH[1]];const j=((i.id*37)%11-5)*0.0016;i.lat=g[0]+j;i.lng=g[1]-j})}
geoFill();
const hasL=()=>typeof L!=="undefined"&&L.map;
const isDark=()=>{const t=document.documentElement.dataset.theme;return t?t==="dark":matchMedia("(prefers-color-scheme: dark)").matches};
const LMAPS=new Map();let MAPFAIL=0;
const haversine=(a,b)=>{const R=6371,r=x=>x*Math.PI/180,dl=r(b[0]-a[0]),dn=r(b[1]-a[1]);const h=Math.sin(dl/2)**2+Math.cos(r(a[0]))*Math.cos(r(b[0]))*Math.sin(dn/2)**2;return 2*R*Math.asin(Math.sqrt(h))};
const roadKm=(a,b)=>Math.max(1,Math.round(haversine(a,b)*1.3));/* yo'l masofasi ≈ to'g'ri chiziq × 1,3 */
/* Plitkalar: OpenStreetMap (kalitsiz). Fayl sifatida ochilganda (file://) OSM Referer talab qilgani uchun Esri ko'cha xaritasi.
   O'z xizmatingiz bo'lsa: window.RENTEQUIP_TILES = "https://.../{z}/{x}/{y}.png" (config.js da) */
function tiles(){const own=window.RENTEQUIP_TILES;
 if(own)return L.tileLayer(own,{maxZoom:19,attribution:window.RENTEQUIP_TILES_ATTR||"&copy; OpenStreetMap"});
 if(location.protocol==="file:")return L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}",{maxZoom:19,attribution:'Tiles &copy; Esri, HERE, Garmin, &copy; OpenStreetMap'});
 return L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> mualliflari'})}
const pinIcon=(txt,cls)=>L.divIcon({className:"",html:`<span class="lpin ${cls||""}">${esc(txt)}</span>`,iconSize:null});
function cleanMaps(){for(const [el,m] of LMAPS){if(!document.body.contains(el)){try{m.remove()}catch(e){}LMAPS.delete(el)}}}
/** sxematik xarita elementlarini haqiqiy xaritaga almashtiradi */
function upgradeMaps(root){cleanMaps();if(!hasL()||MAPFAIL)return;(root||document).querySelectorAll("[data-lmap]:not(.lmap)").forEach(el=>{try{buildMap(el)}catch(e){console.warn("map",e)}})}
function buildMap(el){
 const kind=el.dataset.lmap,fallback=el.innerHTML,h=Math.max(el.getBoundingClientRect().height||0,kind==="list"?240:300);
 el.classList.add("lmap");el.style.height=h+"px";el.innerHTML="";
 const m=L.map(el,{zoomControl:true,attributionControl:true,scrollWheelZoom:kind!=="list"||el.closest(".mapcol")!=null});LMAPS.set(el,m);
 m.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>');const t=tiles().addTo(m);let ok=0,bad=0,gone=0;
 const back=()=>{if(gone||ok||!document.body.contains(el))return;gone=1;try{m.remove()}catch(e){}LMAPS.delete(el);el.classList.remove("lmap");el.style.height="";el.innerHTML=fallback+`<span class="mfb">Haqiqiy xarita yuklanmadi — sxema ko'rsatilmoqda</span>`;el.removeAttribute("data-lmap");MAPFAIL=1};
 t.on("tileload",()=>ok++);t.on("tileerror",()=>{bad++;if(bad>=3)back()});setTimeout(back,6000);
 if(kind==="list"){const ids=(el.dataset.ids||"").split(",").filter(Boolean).map(Number);const L0=ids.map(IT).filter(Boolean);const pts=[];
  L0.forEach(it=>{const mk=L.marker([it.lat,it.lng],{icon:pinIcon(fmtS(it.pd)),riseOnHover:true}).addTo(m);pts.push([it.lat,it.lng]);
   mk.bindPopup(`<div style="display:flex;gap:10px;align-items:center;min-width:230px"><img src="${pic(it).match(/src="([^"]+)"/)[1]}" alt="" style="width:76px;height:52px;object-fit:cover;border-radius:6px"><div><a href="#item-${it.id}"><b>${esc(it.n)}</b></a><div style="color:#626770;font-size:12.5px">${esc(it.area)} · ★ ${it.r}</div><b>${fmt(it.pd)}</b> <span style="color:#626770;font-size:12.5px">/ kun</span></div></div>`)});
  const mode=el.dataset.mode||S.mapMode;
  if(mode==="uz")m.fitBounds(UZB);else{const tp=pts.filter(p=>haversine(p,TASH)<60);if(tp.length>1)m.fitBounds(tp,{padding:[40,40],maxZoom:13});else if(tp.length===1)m.setView(tp[0],13);else m.setView(TASH,11)}
  const tg=L.control({position:"topright"});tg.onAdd=()=>{const d=L.DomUtil.create("div","seg");d.innerHTML=`<button data-mm="tash" class="${mode!=="uz"?"on":""}">Toshkent</button><button data-mm="uz" class="${mode==="uz"?"on":""}">O'zbekiston</button>`;L.DomEvent.disableClickPropagation(d);d.onclick=e=>{const b=e.target.closest("[data-mm]");if(!b)return;S.mapMode=b.dataset.mm;d.querySelectorAll("button").forEach(x=>x.classList.toggle("on",x===b));if(b.dataset.mm==="uz")m.fitBounds(UZB);else{const tp=pts.filter(p=>haversine(p,TASH)<60);tp.length>1?m.fitBounds(tp,{padding:[40,40],maxZoom:13}):m.setView(TASH,11)}};return d};tg.addTo(m)}
 else if(kind==="pick"){const base=[+el.dataset.lat||TASH[0],+el.dataset.lng||TASH[1]];const eqMk=el.dataset.eq?L.marker(base,{icon:pinIcon("Texnika","me")}).addTo(m):null;let mk=null;
  const start=el.dataset.plat?[+el.dataset.plat,+el.dataset.plng]:null;m.setView(start||base,12);
  const place=ll=>{if(mk)mk.setLatLng(ll);else mk=L.marker(ll,{icon:pinIcon(el.dataset.label||"Obyekt","on"),draggable:true}).addTo(m).on("dragend",e=>place(e.target.getLatLng()));onPick(el,[ll.lat??ll[0],ll.lng??ll[1]],base,!!eqMk)};
  if(start)place(L.latLng(start));m.on("click",e=>place(e.latlng));
  const sc=L.control({position:"topleft"});sc.onAdd=()=>{const d=L.DomUtil.create("form","msearch");d.innerHTML=`<input placeholder="Manzilni qidiring: Chilonzor 9-kvartal…" aria-label="Manzil qidiruvi"><button class="btn d s">Topish</button>`;L.DomEvent.disableClickPropagation(d);L.DomEvent.disableScrollPropagation(d);d.onsubmit=async e=>{e.preventDefault();e.stopPropagation();const qv=d.querySelector("input").value.trim();if(!qv)return;try{const r=await fetch("https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=uz&accept-language=uz&q="+encodeURIComponent(qv));const j=await r.json();if(!j[0]){toast("Manzil topilmadi — xaritani bosib belgilang");return}const ll=L.latLng(+j[0].lat,+j[0].lon);m.setView(ll,15);place(ll);toast(j[0].display_name.split(",").slice(0,3).join(","))}catch(x){toast("Qidiruv ishlamadi — xaritani bosib belgilang")}};return d};sc.addTo(m);
  setTimeout(()=>m.invalidateSize(),50)}
 else if(kind==="track"){const a=[+el.dataset.lat,+el.dataset.lng],b=[+el.dataset.tlat,+el.dataset.tlng];L.marker(b,{icon:pinIcon("Obyekt","me")}).addTo(m);L.polyline([a,b],{color:"#FF5A1F",weight:4,dashArray:"6 6"}).addTo(m);
  const tk=L.marker(a,{icon:pinIcon("Yo'lda","on")}).addTo(m);el._trk={tk,a,b};m.fitBounds([a,b],{padding:[50,50]})}
}
/* tanlangan nuqta bo'yicha masofa va manzil */
function onPick(el,ll,base,hasEq){const km=hasEq?roadKm(base,ll):0;
 if(S.book&&location.hash==="#booking"){S.book.plat=ll[0];S.book.plng=ll[1];const it=IT(S.book.id),c=getCalc(it);if(hasEq){c.km=km;toast(`Masofa ≈ ${km} km — yetkazish narxi qayta hisoblandi`)}}
 else if(el.dataset.lmap==="pick"&&!hasEq){S.addLL=ll;toast(`Joylashuv: ${ll[0].toFixed(4)}, ${ll[1].toFixed(4)}`)}}
/* kuzatish animatsiyasini xaritaga ham qo'llash */
function trackMove(k){const el=document.querySelector("[data-lmap=track]");if(el&&el._trk){const {tk,a,b}=el._trk;tk.setLatLng([a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k])}}
