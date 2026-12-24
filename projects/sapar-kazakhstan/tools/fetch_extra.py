import catalogue as c
import json,io,time
from PIL import Image
files={12:'Mausoleum of Babaji Khatun.jpg',16:'Akyrtas 05-2020.jpg'}
meta=c.get('https://commons.wikimedia.org/w/api.php',params={'action':'query','format':'json','titles':'|'.join('File:'+f for f in files.values()),'prop':'imageinfo','iiprop':'extmetadata|url','iiurlwidth':1100}).json()
bytitle={x['title']:x for x in meta['query']['pages'].values()}
for id,fn in files.items():
    p=c.places[id-1];info=bytitle['File:'+fn]['imageinfo'][0];url=info.get('thumburl',info['url']);im=Image.open(io.BytesIO(c.get(url).content)).convert('RGB');im.thumbnail((1100,1100));im.save(c.A/p['photo'],quality=86)
    credit={'id':id,'name':p['name'],'file':fn,'url':url,'page':info['descriptionurl'],'metadata':info.get('extmetadata',{})}
    (c.ROOT/'tools'/f'credit_{id}.json').write_text(json.dumps(credit,ensure_ascii=False,indent=2),encoding='utf-8');print('OK',id,flush=True)
credits=[json.loads(x.read_text(encoding='utf-8')) for x in (c.ROOT/'tools').glob('credit_*.json')]
credits.sort(key=lambda x:x['id'])
(c.A/'photo_credits.json').write_text(json.dumps(credits,ensure_ascii=False,indent=2),encoding='utf-8')
