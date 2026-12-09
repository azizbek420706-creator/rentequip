# RentEquip — serverga o'rnatish (Docker'siz)

Dastur bitta Node.js jarayoni: u ham saytni, ham API'ni ko'rsatadi. Serverda kerak bo'ladi: **Node.js 20+**, **PostgreSQL**, **PM2** (dasturni doimiy ishlatish uchun) va ixtiyoriy ravishda **nginx** (domen va HTTPS uchun).

Yo'riqnoma Ubuntu 22.04 yoki 24.04 VPS uchun (kamida 1 GB RAM).

## 1. Kerakli dasturlarni o'rnatish
```bash
sudo apt update && sudo apt install -y curl unzip postgresql nginx
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs
sudo npm install -g pm2
```

## 2. Baza yaratish
```bash
sudo -u postgres psql -c "CREATE USER rentequip WITH PASSWORD 'KUCHLI_PAROL';"
sudo -u postgres psql -c "CREATE DATABASE rentequip OWNER rentequip;"
```

## 3. Loyihani yuklash va sozlash
```bash
mkdir -p ~/rentequip && cd ~/rentequip
# kompyuteringizdan:  scp RentEquip-v5.3.zip user@SERVER_IP:~/rentequip/
unzip RentEquip-v5.3.zip
cd backend
cp .env.example .env
nano .env
```
`.env` da almashtiring:
```
NODE_ENV=production
DATABASE_URL=postgres://rentequip:KUCHLI_PAROL@localhost:5432/rentequip
JWT_SECRET=...            # node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
CORS_ORIGINS=https://rentequip.uz
PUBLIC_URL=https://rentequip.uz
```

## 4. O'rnatish va ishga tushirish
```bash
npm install --omit=dev
npm run setup                      # jadvallar + namuna ma'lumotlar (namunasiz: npm run migrate)
cd ..
pm2 start deploy/ecosystem.config.cjs
pm2 save
pm2 startup                        # chiqqan buyruqni nusxalab bajaring — server qayta yonsa ham ishlaydi
curl http://localhost:4000/api/health
```
Endi sayt `http://SERVER_IP:4000` da ochiladi.

## 5. Domen va HTTPS (nginx + Let's Encrypt)
Domenning DNS `A` yozuvini server IP manziliga yo'naltiring, keyin:
```bash
sudo cp deploy/nginx-rentequip.conf /etc/nginx/sites-available/rentequip
sudo nano /etc/nginx/sites-available/rentequip      # server_name ga domeningizni yozing
sudo ln -s /etc/nginx/sites-available/rentequip /etc/nginx/sites-enabled/
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl reload nginx
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d rentequip.uz -d www.rentequip.uz
```
4000-portni tashqaridan yopish: `sudo ufw allow OpenSSH && sudo ufw allow 'Nginx Full' && sudo ufw enable`

## 6. Kundalik ishlar
```bash
pm2 logs rentequip                 # loglar
pm2 restart rentequip              # qayta ishga tushirish
# yangi versiya: fayllarni almashtiring, keyin
cd ~/rentequip/backend && npm install --omit=dev && npm run migrate && pm2 restart rentequip
# zaxira nusxa
pg_dump -U rentequip -h localhost rentequip > backup-$(date +%F).sql
# tiklash
psql -U rentequip -h localhost rentequip < backup.sql
```
Har kuni avtomatik zaxira (`crontab -e`):
```
0 3 * * * pg_dump -U rentequip -h localhost rentequip | gzip > ~/backups/re-$(date +\%F).sql.gz
```
(parol so'ramasligi uchun `~/.pgpass` fayliga `localhost:5432:rentequip:rentequip:KUCHLI_PAROL` yozing va `chmod 600 ~/.pgpass`.)

## 7. Windows serverda
Node.js va PostgreSQL'ni rasmiy saytlardan o'rnating, `backend\.env` ni sozlang, keyin:
```
cd backend
npm install --omit=dev
npm run setup
npm install -g pm2 pm2-windows-startup
pm2 start ..\deploy\ecosystem.config.cjs
pm2 save
pm2-startup install
```

## 8. Faqat sayt (backendsiz demo)
`frontend/` papkasini istalgan statik xostingga (cPanel `public_html`, Netlify, Vercel) yuklang. `frontend/js/config.js` da `RENTEQUIP_API = ""` qolsa, sayt demo rejimda ishlaydi.

## Ishga chiqarishdan oldin
- Demo hisoblarni (`*@demo.uz`) o'chiring yoki parollarini almashtiring.
- To'lov provayderi va E-IMZO kerak emas: to'lovlar ijarachidan egaga to'g'ridan-to'g'ri, platforma pul ushlamaydi va komissiya olmaydi.
- `TZ=Asia/Tashkent` o'rnatilgan (PM2 faylida).
- Xarita OpenStreetMap'ning bepul plitkalaridan foydalanadi. Trafik ko'paysa, o'z plitka xizmatingizni ulang (`frontend/js/config.js` → `RENTEQUIP_TILES`, backend `.env` → `TILE_HOSTS`).
