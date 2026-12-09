# RentEquip 5.3 — qurilish texnikasi ijarasi platformasi

Ikki qism:

| Papka | Nima | Texnologiya |
|---|---|---|
| `frontend/` | Sayt va telefon ilovasi (PWA) | HTML, CSS, JavaScript (kutubxonasiz) |
| `backend/` | REST API | Node.js 20+, Express, PostgreSQL 14+ |

Backend saytni o'zi ko'rsatadi: **bitta buyruq — sayt va API bitta manzilda** (`http://localhost:4000`). Docker yoki alohida veb-server kerak emas.
Frontend backendsiz ham **demo rejimda** ishlaydi (namuna ma'lumotlar brauzerda saqlanadi).

---

## 1. Tez ishga tushirish (VS Code terminalida)

Kerak bo'ladi: **Node.js 20+** (nodejs.org) va **PostgreSQL 14+** (postgresql.org/download — o'rnatishda `postgres` foydalanuvchisiga parol bering).

```bash
# 1) PostgreSQL'da bo'sh baza yarating (bir marta)
psql -U postgres -c "CREATE DATABASE rentequip"

# 2) Sozlamalar fayli
cd backend
copy .env.example .env        # Mac/Linux: cp .env.example .env
#    .env ichida DATABASE_URL dagi parolni o'zingizniki bilan almashtiring

# 3) O'rnatish va namuna ma'lumotlar (bir marta)
npm install
npm run setup

# 4) Ishga tushirish
npm start
```
Brauzerda **http://localhost:4000** — sayt avtomatik API'ga ulangan holda ochiladi. To'xtatish: `Ctrl + C`.

Faqat dizaynni ko'rish (backend va bazasiz): loyiha papkasida `npm run demo` → http://localhost:8080

Serverga o'rnatish (Ubuntu, domen, HTTPS, zaxira): **DEPLOY.md**

### Demo hisoblar (parol: `Demo1234`)
| Rol | Login |
|---|---|
| Ijarachi (va egasi) | `ijarachi@demo.uz` |
| Uskuna egasi | `egasi@demo.uz` |
| Administrator | `admin@demo.uz` |

---

## 2. Frontend tuzilmasi

```
frontend/
  index.html            sahifa skeleti, bosh sahifa
  manifest.webmanifest  PWA: telefonga o'rnatish
  sw.js                 service worker: ilova qobig'ini keshlaydi
  icons/                ilova belgilari
  css/app.css           dizayn tizimi
  js/data.js            namuna ma'lumotlar (demo rejim)
  js/core.js            yordamchilar, holat, narx kalkulyatori, sana tanlagich, taymerlar
  js/api.js             backend mijozi
  js/auth.js            kirish, ro'yxatdan o'tish (rol + ma'lumotlar), parolni tiklash so'rovi, sessiya, profil rasmi, PWA
  js/map.js             haqiqiy xarita (Leaflet + OpenStreetMap), manzil qidirish, masofa
  js/config.js          backend manzili va xarita plitkalari sozlamasi
  js/views-public.js    bosh sahifa, katalog, uskuna, kalkulyator, solishtirish, so'rovlar
  js/views-order.js     bron, savat, buyurtma (holat, kuzatish, dalolatnoma, shartnoma, chat), xabarlar
  js/views-cab.js       egasi / ijarachi / admin kabinetlari
  js/views-role.js      rollar bo'yicha bosh sahifa, sozlamalar, yo'riqnoma, ilova haqida, menyular
  js/app.js             marshrutlar, ruxsatlar, amallar
```

**Har bir rol uchun:** Bosh sahifa (bugungi vazifalar), Dashboard, Hisobotlar (davr bo'yicha), Sozlamalar, Yo'riqnoma, Ilova haqida, Bildirishnomalar, Profil (rasm bilan).
**Telefonda pastki 5 ta bo'lim:**
- Mehmon: Bosh · Katalog · So'rov · Yordam · Kirish
- Ijarachi: Bosh · Katalog · Buyurtma · Xabarlar · Profil
- Egasi: Bosh · Park · Buyurtma · Xabarlar · Profil
- Admin: Bosh · Odamlar · Moderatsiya · Moliya · Sozlama

**Ilova sifatida o'rnatish (PWA):** sayt **https** manzilda bo'lishi shart (localhost ham bo'ladi). Android/Chrome — «Ilovani o'rnatish», iPhone/Safari — «Ulashish → Bosh ekranga qo'shish». Faylni kompyuterdan to'g'ridan-to'g'ri ochganda o'rnatish ishlamaydi.

---

## 3. Algoritmlar (backend va frontendda bir xil)

### To'lov — platforma orqali o'tmaydi
```
egasi tasdiqlaydi ─▶ awaiting_payment ─(ijarachi: usul tanlab «To'ladim»)─▶ payment_review
payment_review ─(egasi: «Pul keldi»)─▶ paid ─▶ yetkazish ─▶ topshirish ...
payment_review ─(egasi: «Pul kelmadi» + sabab)─▶ awaiting_payment (ijarachi qayta qayd etadi yoki nizo ochadi)
```
- **To'lov dalili:** karta/bank o'tkazmasida chek rasmi majburiy (`payments.proof_url`); egasi uni ko'rib tasdiqlaydi yoki rad etadi.
- **To'lov nizosi:** egasi rad etsa, ijarachi dalil bilan nizo ochadi (`/dispute-payment`). Ega 24 soat (admin sozlamasi `payReviewH`) javob bermasa, ijarachi `/escalate-payment` qiladi yoki fon vazifasi o'zi nizoga o'tkazadi. Admin «Nizolar» sahifasida chek va izohni ko'rib tasdiqlaydi/rad etadi (`/resolve-payment`, sabab majburiy).
- Sug'urta, tral hamkori va E-IMZO olib tashlangan: ijarachi buyurtmada «roziman» belgilaydi (`agree`), ega qabul qilganda kelishuv ikki tomonlama qayd bo'ladi.
- Usullar: naqd pul, karta orqali o'tkazma, bank o'tkazmasi. Egasi o'z rekvizitlarini Sozlamalar → «To'lov qabul qilish» bo'limida kiritadi; ijarachiga faqat buyurtma tasdiqlangach ko'rinadi.
- Summa bir martada: ijara + garov. Uzaytirilsa — qo'shimcha summa xuddi shu tartibda tasdiqlanadi.
- Garov va bekor qilishdagi qaytarishni egasi o'zi qaytaradi; platforma muddat va summani ko'rsatadi.
- Har bir qayd etilgan to'lov (tasdiqlangan va rad etilgan) tarixda qoladi — nizoda dalil bo'ladi.
- Platforma xizmat haqi standart bo'yicha 0% (admin sozlamasida o'zgartiriladi).

### Har bir hisobning o'z ma'lumotlari
Namuna buyurtmalar, bildirishnomalar va hisobotlar faqat `*@demo.uz` hisoblarida ko'rinadi. Yangi ro'yxatdan o'tgan foydalanuvchi bo'sh kabinetdan boshlaydi; uning buyurtmalari, uskunalari va to'lov rekvizitlari alohida saqlanadi.

### Narx kalkulyatori — `backend/src/domain/pricing.js`
```
ijara      = kunbay: kun × kunlik narx       | soatbay: soat × soatlik narx | oylik: oy × (kunlik × 30 × 0.8)
chegirma   = 7+ kun → 10%, 30+ kun → 20% (faqat kunbay)
aksiya     = egasi yoqqan «bo'sh kunlar» foizi, ijara 7 kun ichida boshlansa
operator   = smena soni × operator narxi (soatbayda 8 soat = 1 smena)
yetkazish  = max(minimal, km × km narxi) | tral hamkori: max(1 500 000, km × 45 000)
sug'urta   = (ijara − chegirma − aksiya) × 3% yoki 6%
xizmat haqi= (yuqoridagilar yig'indisi) × fee% (standart 0)
JAMI       = yig'indi + xizmat haqi
garov      = uskuna garovi; sug'urta tanlansa 50% kam
egasiga to'lanadi = JAMI + garov
```
Har bir qator alohida yaxlitlanadi. Minimal muddat, o'tib ketgan sana, teskari oraliq, o'zi olib ketib bo'lmaydigan uskuna va noto'g'ri promokod — xato sifatida qaytadi. Foizlar admin sozlamalaridan olinadi.

### Ikki marta bron qilishning oldini olish
`blocks` jadvalida `EXCLUDE USING gist (equipment_id WITH =, period WITH &&)` cheklovi bor. Bitta uskunaga kesishgan ikki sana oralig'ini **ma'lumotlar bazasining o'zi** yozdirmaydi. Shuning uchun bir vaqtda kelgan ikki so'rovdan faqat bittasi o'tadi, ikkinchisi `409` oladi (test bilan tekshirilgan).

### Buyurtma holatlari — `backend/src/domain/orderMachine.js`
```
pending ──accept──▶ awaiting_payment ──pay──▶ paid ──ship──▶ delivering ──handover──▶ active ──start_return──▶ returning
   │ reject/cancel/expire        │ cancel           │ cancel                                │ extend, pay_rest        │ return_act
   ▼                             ▼                  ▼                                                                ├─ release_deposit ─▶ completed
rejected / cancelled                                                                                                 ├─ claim ─▶ accept_claim ─▶ completed
                                                                                                                     └─ dispute ─▶ disputed ─resolve(admin)─▶ completed
```
Har bir amal uchun kim bajara olishi belgilangan (ijarachi, egasi, admin yoki tizim). Ruxsat etilmagan amal `400` yoki `403` qaytaradi.

### Muddatlar va qoidalar (admin sozlamalaridan)
| Qoida | Standart | Qayerda |
|---|---|---|
| Egasining javob berish muddati | 24 soat | fon vazifasi buyurtmani avtomatik bekor qiladi va sanalarni bo'shatadi |
| To'lovgacha sanalarni band qilish | 30 daqiqa | `POST /equipment/:id/hold`; muddati o'tgani o'chiriladi |
| Bepul bekor qilish | 48 soat | kam qolsa `min(to'langan, bir kunlik narx)` ushlanadi |
| Garov qaytarish | 3 ish kuni | shanba va yakshanba hisoblanmaydi |
| Baho qoldirish | 14 kun | yakunlangandan keyin, har tomon bir marta |
| Noto'g'ri parol | 5 marta → 15 daqiqa blok | kirish |
| Parol | kamida 8 belgi, harf va raqam | ro'yxatdan o'tish |

### Boshqa qoidalar
- Topshirishdan oldin to'lov **to'liq** bo'lishi va egasi uni tasdiqlagan bo'lishi shart.
- Dalolatnomani o'zgartirib yoki o'chirib bo'lmaydi: bazadagi trigger buni taqiqlaydi, har bir dalolatnomaga xesh beriladi.
- Zarar da'vosi garovdan oshmaydi.
- Kontaktlar (telefon, manzil) buyurtma tasdiqlanguncha ikkinchi tomonga ko'rinmaydi.
- Faol buyurtmasi bor uskunani o'chirib bo'lmaydi, faqat «Faol emas» qilinadi.
- Uskuna narxi o'zgarsa, oldingi buyurtmalar narxi o'zgarmaydi: har bir buyurtma o'z narx hisobini saqlaydi.
- Reytingi 4 dan past (kamida 3 ta baho) foydalanuvchi avtomatik «nazorat»ga tushadi.
- Ro'yxatdan o'tish ikki qadam: rol (ijarachi yoki egasi) va asosiy ma'lumotlar (ism, telefon, email, parol, kompaniya nomi — ixtiyoriy). Hisob darhol yaratiladi.
- Parolni tiklash: foydalanuvchi so'rov yuboradi → adminlarga saytda bildirishnoma keladi → admin «Foydalanuvchilar» bo'limida vaqtinchalik parol beradi.
- Barcha bildirishnomalar faqat saytning o'zida (qo'ng'iroqcha va «Bildirishnomalar» sahifasi). SMS va Telegram ishlatilmaydi.

---

## 4. API (asosiy manzillar)

Avtorizatsiya: `Authorization: Bearer <token>`. Faol rolni almashtirish: `X-Role: renter|owner|admin`.

| Usul | Manzil | Kim | Vazifa |
|---|---|---|---|
| GET | `/api/health` | hamma | holat |
| POST | `/api/auth/register` | hamma | ro'yxatdan o'tish (rol + ma'lumotlar) |
| POST | `/api/auth/login` | hamma | kirish (bloklash bilan) |
| GET/PATCH | `/api/auth/me` | kirgan | profil |
| POST | `/api/auth/me/password`, `/me/roles` | kirgan | parolni almashtirish, egasi rolini qo'shish |
| POST | `/api/auth/password/request` | hamma | parolni tiklash so'rovi (adminga bildirishnoma) |
| POST | `/api/admin/users/:id/temp-password` | admin | vaqtinchalik parol berish |
| GET | `/api/categories` | hamma | toifalar va texnik maydonlar |
| GET | `/api/equipment` | hamma | katalog, filtrlar (`q, category, sub, type, city, from, to, priceType, priceMin/Max, operator, delivery, insured, ratingMin, yearMin, capMin, powMin, sort, page`); `format=frontend` |
| GET | `/api/equipment/:id`, `/:id/calendar` | hamma | uskuna, bandlik |
| POST | `/api/equipment/:id/quote` | hamma | narx hisob-kitobi |
| POST | `/api/equipment/:id/hold` | ijarachi | 30 daqiqalik bron |
| POST/PATCH/DELETE | `/api/equipment`, `/:id`, `/:id/status` | egasi | e'lon boshqaruvi |
| POST/DELETE | `/api/equipment/:id/blocks` | egasi | kunlarni qo'lda yopish va ochish |
| POST | `/api/equipment/:id/moderate` | admin | tasdiqlash yoki rad etish (sabab bilan) |
| POST | `/api/orders` | ijarachi | buyurtma |
| GET | `/api/orders`, `/:id` | ishtirokchi | ro'yxat, tafsilot (tarix, to'lovlar, dalolatnoma, shartnoma) |
| POST | `/api/orders/:id/{accept,reject,cancel,pay,confirm-payment,reject-payment,ship,handover,extend,start-return,return-act,release-deposit,claim,accept-claim,dispute,resolve,sign}` | | holat amallari |
| GET/POST | `/api/orders/:id/messages` | ishtirokchi | chat |
| POST | `/api/orders/:id/review` | ishtirokchi | baho |
| GET/POST | `/api/requests`, `/:id/offers`, `/:id/close` | | so'rovlar va takliflar |
| GET/POST | `/api/notifications`, `/read` | kirgan | bildirishnomalar |
| GET/PUT | `/api/users/me/pay-info` | egasi | to'lov qabul qilish usullari va rekvizitlar |
| POST | `/api/users/me/avatar`, `/uploads` | kirgan | profil rasmi, fayllar (JPG/PNG/WEBP, 8 MB) |
| GET | `/api/reports/{owner,renter,admin}?days=30` | | hisobotlar |
| GET/PATCH | `/api/admin/users`, `/moderation`, `/disputes`, `/payments`, `/audit` | admin | boshqaruv |
| GET/PUT | `/api/admin/settings` | admin | platforma sozlamalari (chegaralar bilan tekshiriladi) |

Xatolar har doim `{ "error": "o'zbekcha matn" }` ko'rinishida qaytadi.

---

## 5. Testlar
```bash
cd backend
npm run test:unit                                          # 13 ta algoritm testi (baza shart emas)
TEST_DATABASE_URL=postgres://postgres:PAROL@localhost:5432/rentequip_test npm test   # + 10 ta integratsion test
```
Integratsion testlar test bazasini har safar qaytadan yaratadi va quyidagilarni tekshiradi:
- to'liq ijara jarayoni: tasdiq, to'lov, yetkazish, topshirish, uzaytirish, qaytarish, da'vo, nizo, admin qarori, baho;
- bir vaqtda kelgan ikki bron;
- noto'g'ri parol bilan bloklash; ro'yxatdan o'tish va parolni tiklash;
- bekor qilishda qaytariladigan summa;
- egasi javob bermaganda avtomatik bekor qilish;
- admin sozlamalarining algoritmlarga ta'siri;
- kontaktlarning yashirinligi va begona foydalanuvchiga ruxsat yo'qligi.

---

## 6. Simulyatsiya qilingan qismlar (ishga tushirishdan oldin ulash kerak)
- **To'lov:** platforma orqali o'tmaydi — ijarachi egasiga to'g'ridan-to'g'ri to'laydi, egasi saytda tasdiqlaydi. To'lov provayderi ulash shart emas.
- **Didox:** frontendda simulyatsiya qilingan.
- **Xarita:** OpenStreetMap'ning bepul plitkalari. Katta trafikda o'z plitka xizmatingizni `frontend/js/config.js` dagi `RENTEQUIP_TILES` orqali ulang (va backend `.env` da `TILE_HOSTS`).
- **Frontendning demo rejimi:** API ga ulanganda kirish, ro'yxatdan o'tish, katalog va profil rasmi serverdan ishlaydi. `frontend/js/live.js` butun saytni (buyurtma, to'lov, nizo, chat, bildirishnoma, e'lon, admin) serverga ulaydi va har 9 soniyada yangilab turadi. Sinov uchun `RENTEQUIP_API` bo'sh qolsa — demo rejim.
- **Rasmlar** AI yordamida yaratilgan namunalar. Narx, egalar va sharhlar ham namuna.
- **Shartnoma matni va huquqiy sahifalar** — shablon, yurist tasdiqlashi kerak.

## 7. Production uchun eslatma
- `JWT_SECRET` ni uzun tasodifiy qator qiling, `CORS_ORIGINS` ga faqat o'z domeningizni yozing.
- HTTPS ishlating (DEPLOY.md: nginx + certbot) — PWA va xavfsizlik uchun shart.
- `uploads/` papkasini doimiy diskda yoki S3/MinIO da saqlang.
- Bir nechta API serveri ishlasa, `rateLimit` ni Redis ga o'tkazing. Fon vazifalari `SKIP LOCKED` bilan xavfsiz ishlaydi.
- Ma'lumotlar bazasining kunlik zaxira nusxasini sozlang (`pg_dump`).
