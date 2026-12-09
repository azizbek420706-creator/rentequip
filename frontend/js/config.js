/* RentEquip sozlamasi.
   ""                     — backendsiz demo rejim (ma'lumotlar brauzerda saqlanadi)
   Backend saytni o'zi ko'rsatganda (npm start → http://localhost:4000) bu qiymat avtomatik location.origin bo'ladi.
   "https://api.sayt.uz"  — backend alohida domenda bo'lsa */
window.RENTEQUIP_API = "";

/* Ishlab chiqishda: index.html?api=http://localhost:4000 — backendga ulaydi, ?api= — demo rejimga qaytaradi */
(function(){var m=location.search.match(/[?&]api=([^&]*)/);if(!m)return;try{var v=decodeURIComponent(m[1]);v?localStorage.setItem("re-api",v):localStorage.removeItem("re-api")}catch(e){}})();

/* Xarita plitkalari (ixtiyoriy). Bo'sh qolsa OpenStreetMap ishlatiladi.
   window.RENTEQUIP_TILES = "https://tile.openstreetmap.org/{z}/{x}/{y}.png"; */
