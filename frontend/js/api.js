/* ---------- API mijozi ----------
   Backend manzili berilmasa sayt demo rejimda (brauzerdagi namuna ma'lumotlar) ishlaydi.
   Ulash: index.html da <script>window.RENTEQUIP_API="https://api.sizning-domen.uz"</script>
   yoki «Ilova haqida» sahifasidagi «Backend ulanishi» maydoni orqali. */
const API={
 base:(window.RENTEQUIP_API||(()=>{try{return localStorage.getItem("re-api")||""}catch(e){return ""}})()).replace(/\/$/,""),
 token:(()=>{try{return localStorage.getItem("re-token")||""}catch(e){return ""}})(),
 on(){return !!this.base},
 setBase(u){this.base=(u||"").replace(/\/$/,"");try{u?localStorage.setItem("re-api",this.base):localStorage.removeItem("re-api")}catch(e){}},
 setToken(t){this.token=t||"";try{t?localStorage.setItem("re-token",t):localStorage.removeItem("re-token")}catch(e){}},
 async req(method,path,body,isForm){
  const h={};if(!isForm)h["Content-Type"]="application/json";if(this.token)h.Authorization="Bearer "+this.token;if(typeof S!=="undefined"&&S.role)h["X-Role"]=S.role;
  let r;try{r=await fetch(this.base+path,{method,headers:h,body:body?(isForm?body:JSON.stringify(body)):undefined})}catch(e){throw new Error("Server bilan aloqa yo'q")}
  const j=await r.json().catch(()=>({}));if(r.status===401&&this.token&&path!=="/api/auth/login"){this.setToken("")}
  if(!r.ok)throw Object.assign(new Error(j.error||("Xato "+r.status)),{status:r.status,data:j});return j},
 health(){return this.req("GET","/api/health")},
 login(identifier,password){return this.req("POST","/api/auth/login",{identifier,password})},
 register(d){return this.req("POST","/api/auth/register",d)},
 passwordRequest(identifier){return this.req("POST","/api/auth/password/request",{identifier})},
 tempPassword(id){return this.req("POST",`/api/admin/users/${id}/temp-password`)},
 me(){return this.req("GET","/api/auth/me")},
 equipment(q){return this.req("GET","/api/equipment"+(q?"?"+new URLSearchParams(q):""))},
 quote(id,c){return this.req("POST",`/api/equipment/${id}/quote`,c)},
 createOrder(b){return this.req("POST","/api/orders",b)},
 orders(){return this.req("GET","/api/orders")},
 orderAction(id,action,b){return this.req("POST",`/api/orders/${id}/${action}`,b||{})},
 uploadAvatar(file){const f=new FormData();f.append("avatar",file);return this.req("POST","/api/users/me/avatar",f,true)}
};
/* API rejimida katalogni serverdan olish: backend /api/equipment?format=frontend shu frontend kutgan shaklda qaytaradi */
async function syncFromApi(){if(!API.on())return false;try{const r=await API.equipment({format:"frontend"});if(Array.isArray(r.items)&&r.items.length){ITEMS.length=0;r.items.forEach(x=>{if(x.owner){let k=OWN.findIndex(o=>o.n===x.owner.n);if(k<0){OWN.push(x.owner);k=OWN.length-1}x.o=k}ITEMS.push(x)});return true}}catch(e){console.warn("API:",e.message)}return false}
