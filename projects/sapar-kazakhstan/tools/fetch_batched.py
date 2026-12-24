import catalogue as c
import json,io,time,pathlib
from PIL import Image, ImageOps, ImageDraw
missing=[p for p in c.places if not (c.ROOT/'tools'/f"credit_{p['id']}.json").exists()]
print('Missing:',len(missing),flush=True)
params={'action':'query','format':'json','redirects':1,'titles':'|'.join(p['wiki'] for p in missing),'prop':'pageimages','piprop':'thumbnail|name','pithumbsize':1000}
pages=c.get('https://en.wikipedia.org/w/api.php',params=params).json()
(c.ROOT/'tools/wiki_batch.json').write_text(json.dumps(pages,ensure_ascii=False,indent=2),encoding='utf-8')
redirects={x['from']:x['to'] for x in pages.get('query',{}).get('redirects',[])}
normalized={x['from']:x['to'] for x in pages.get('query',{}).get('normalized',[])}
pgs={p['title']:p for p in pages['query']['pages'].values()}
filenames=[]; selected=[]
for p in missing:
    title=normalized.get(p['wiki'],p['wiki']);title=redirects.get(title,title);pg=pgs.get(title,{})
    if 'thumbnail' in pg: selected.append((p,pg));filenames.append('File:'+pg['pageimage'])
    else: print('NO IMAGE',p['id'],p['name'],title,flush=True)
time.sleep(5)
meta=c.get('https://commons.wikimedia.org/w/api.php',params={'action':'query','format':'json','titles':'|'.join(filenames),'prop':'imageinfo','iiprop':'extmetadata|url'}).json()
(c.ROOT/'tools/commons_batch.json').write_text(json.dumps(meta,ensure_ascii=False,indent=2),encoding='utf-8')
meta_pages={p['title'].replace('_',' '):p for p in meta['query']['pages'].values()}
for p,pg in selected:
    try:
        thumb=pg['thumbnail']['source'];filename=pg['pageimage'];inf=meta_pages.get('File:'+filename.replace('_',' '),{}).get('imageinfo',[{}])[0]
        img=Image.open(io.BytesIO(c.get(thumb).content)).convert('RGB');img.thumbnail((1100,1100));img.save(c.A/p['photo'],quality=86)
        credit={'id':p['id'],'name':p['name'],'file':filename,'url':thumb,'page':inf.get('descriptionurl',p['source']),'metadata':inf.get('extmetadata',{})}
        (c.ROOT/'tools'/f"credit_{p['id']}.json").write_text(json.dumps(credit,ensure_ascii=False,indent=2),encoding='utf-8')
        print('OK',p['id'],p['name'],flush=True);time.sleep(1)
    except Exception as e: print('ERROR',p['id'],str(e),flush=True)
credits=[json.loads(x.read_text(encoding='utf-8')) for x in sorted((c.ROOT/'tools').glob('credit_*.json'))]
(c.A/'photo_credits.json').write_text(json.dumps(credits,ensure_ascii=False,indent=2),encoding='utf-8')
