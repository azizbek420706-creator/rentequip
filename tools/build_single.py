"""frontend/ papkasidan bitta mustaqil HTML fayl yig'adi (rasmlar ichiga joylanadi)."""
import re,base64,os,sys,json
root=sys.argv[1];out=sys.argv[2]
rd=lambda p:open(os.path.join(root,p),encoding='utf-8').read()
b64=lambda p,mt:f"data:{mt};base64,"+base64.b64encode(open(os.path.join(root,p),'rb').read()).decode()
imgs={f[:-4]:b64('img/'+f,'image/jpeg') for f in os.listdir(os.path.join(root,'img')) if f.endswith('.jpg')}
icon=b64('icons/icon-192.png','image/png')
html=rd('index.html')
html=html.replace('<link rel="manifest" href="manifest.webmanifest">','')
html=html.replace('icons/icon-192.png',icon)
html=re.sub(r'img/(\w+)\.jpg',lambda m:imgs[m.group(1)],html)
css=rd('css/app.css')
html=re.sub(r'<link rel="stylesheet" href="css/app.css"[^>]*>',lambda m:'<style>'+css+'</style>',html)
def inl(m):
    js=rd(m.group(1))
    js=re.sub(r'img/\$\{([^}]+)\}\.jpg',r'${IMGD[\1]}',js)
    js=re.sub(r'img/(\w+)\.jpg',lambda k:imgs[k.group(1)],js)
    js=js.replace('icons/icon-192.png',icon)
    js=js.replace('</script','<\\/script')
    return '<script>'+js+'</script>'
pre='<script>window.IMGD='+json.dumps(imgs)+'</script>'
html=html.replace('<script src="js/config.js"></script>',pre+'<script>window.RENTEQUIP_API="";</script>')
html=html.replace('leaflet.min.js" defer','leaflet.min.js"').replace('qrcode.min.js" defer','qrcode.min.js"')
html=re.sub(r'<script src="(js/[\w-]+\.js)" defer></script>',inl,html)
assert 'src="js/' not in html and 'href="css/' not in html, "local refs left"
open(out,'w',encoding='utf-8').write(html);print(out,round(len(html)/1024),'KB')
