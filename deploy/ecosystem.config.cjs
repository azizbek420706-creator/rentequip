// PM2 sozlamasi: serverda dasturni doimiy ishlatadi va qayta ishga tushiradi
//   pm2 start deploy/ecosystem.config.cjs && pm2 save && pm2 startup
module.exports = {
  apps: [{
    name: 'rentequip',
    cwd: __dirname + '/../backend',
    script: 'src/server.js',
    env: { NODE_ENV: 'production', TZ: 'Asia/Tashkent' },
    instances: 1,            // fon vazifalari (avto-bekor qilish) bir nusxada ishlashi kerak
    max_memory_restart: '400M',
    time: true
  }]
};
