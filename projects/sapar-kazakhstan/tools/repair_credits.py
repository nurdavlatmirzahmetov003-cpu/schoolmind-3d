import catalogue as c
import json
m=json.loads((c.ROOT/'tools/commons_batch.json').read_text(encoding='utf-8'))
bytitle={x['title'].replace('_',' '):x for x in m['query']['pages'].values()}
for path in (c.ROOT/'tools').glob('credit_*.json'):
    o=json.loads(path.read_text(encoding='utf-8'))
    if not o['metadata']:
        info=bytitle['File:'+o['file'].replace('_',' ')]['imageinfo'][0]
        o['metadata']=info['extmetadata'];o['page']=info['descriptionurl']
        path.write_text(json.dumps(o,ensure_ascii=False,indent=2),encoding='utf-8')
credits=[json.loads(x.read_text(encoding='utf-8')) for x in (c.ROOT/'tools').glob('credit_*.json')]
credits.sort(key=lambda x:x['id'])
(c.A/'photo_credits.json').write_text(json.dumps(credits,ensure_ascii=False,indent=2),encoding='utf-8')
print('Credits repaired:',len(credits))
