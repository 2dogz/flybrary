#!/usr/bin/env python3
"""Build the pattern media index from original tutorial pages and exact-name retail searches.
Only save images/videos from a matching pattern page, and attribute each source.
Run from the repository root; existing entries are retained when a request fails.
"""
import json, re, glob, os, html, unicodedata, urllib.request, urllib.parse, concurrent.futures, threading, time
from html.parser import HTMLParser
from collections import Counter
BASE='https://tacticalflyfisher.com/blogs/news/'
INDEX='app/pattern-media.json'
pats=[p for f in glob.glob('app/collections/*.json') for p in json.load(open(f)) if 'source' in p]
for i,n,c,s in re.findall(r'def\(\{id:"([^"]+)",name:"([^"]+)",category:"([^"]+)",slug:"([^"]+)"',open('app/patterns.ts').read()):
 pats.append(dict(id=i,name=n,category=c,collection='Devin Olsen',source=s if s.startswith('http') else BASE+s))
shared=Counter(p['source'] for p in pats)
lock=threading.Lock()
# Explicitly reviewed fishing/retail/tutorial domains. Never follow a redirect
# to arbitrary hosts (including expired or repurposed catalog links).
ALLOWED={'tacticalflyfisher.com','www.tacticalflyfisher.com','www.flyfishfood.com','flyfishfood.com','charliesflybox.com','www.charliesflybox.com','www.tridentflyfishing.com','tridentflyfishing.com','www.youtube.com','youtube.com','youtu.be','www.patdorseyflyfishing.com','patdorseyflyfishing.com','news.orvis.com','www.santacruzflyfishing.org','sportingroad.com','joshpgh.blogspot.com','www.davywottonflyfishing.com','davywottonflyfishing.com','davyandtbird.wordpress.com','planettrout.wordpress.com','midcurrent.com','www.flytyer.com','flytyer.com','thenorthernangler.com','flyfishsd.com','diyflyfishing.com','bodkinflies.com','flyfishingthesierra.com','feather-craft.com','www.adh-fishing.com','www.slideinn.com','bluequillangler.com','www.lwflies.com','www.avidmax.com','globalflyfisher.com','flylordsmag.com','www.flyfishersinternational.org','www.cjtu.org','anglersall.com','troutstrike.com','ozarkflyfisherjournal.wordpress.com','www.mtfa-springfield.org','fortworthflyfishers.org'}
def allowed(url):
 u=urllib.parse.urlsplit(url)
 return u.scheme=='https' and u.hostname in ALLOWED and not u.username and not u.password
class ReviewedRedirect(urllib.request.HTTPRedirectHandler):
 def redirect_request(self,req,fp,code,msg,headers,newurl):
  if not allowed(newurl):raise ValueError('Redirect outside reviewed fishing domains')
  return super().redirect_request(req,fp,code,msg,headers,newurl)
OPENER=urllib.request.build_opener(ReviewedRedirect())
try: output=json.load(open(INDEX))
except FileNotFoundError: output={}
def get(url):
 if not allowed(url):raise ValueError('Unreviewed source domain')
 req=urllib.request.Request(url,headers={'User-Agent':'Mozilla/5.0 (compatible; FlybraryPatternIndex/1.0)','Accept':'text/html,application/json,*/*'})
 with OPENER.open(req,timeout=12) as r: return r.read(8_000_000).decode('utf-8',errors='replace'),r.url
def normalize(s):
 s=unicodedata.normalize('NFKD',s.lower()).encode('ascii','ignore').decode().replace("'","").replace('’','')
 return re.findall(r'[a-z0-9]+',s)
def words(s):
 s=re.split(r'\s+[—–]\s+|\s*\(',s)[0]
 return set(normalize(s)) - {'fly','flies','tying','tutorial','pattern','video','the','a','galloups','egans','gds','rozas','cdc','jig','nymph','dry','streamer','midge','perdigon'}
def match(name,title):
 keys=words(name); tokens=set(normalize(title))
 return bool(keys) and keys.issubset(tokens)
def yt(s):
 s=html.unescape(s).replace('\\/','/')
 return list(dict.fromkeys(re.findall(r'(?:youtube(?:-nocookie)?\.com/(?:embed/|watch\?v=|shorts/)|youtu\.be/)([\w-]{11})(?![\w-])',s)))
def absurl(url,base):
 return urllib.parse.urljoin(base,html.unescape(url or ''))
class Page(HTMLParser):
 def __init__(self): super().__init__(); self.meta={}; self.img=[]; self.frames=[]; self.title=''; self.in_title=False
 def handle_starttag(self,tag,attrs):
  a=dict(attrs)
  if tag=='meta':
   if a.get('property') or a.get('name'): self.meta[a.get('property') or a.get('name')]=a.get('content','')
  if tag=='title': self.in_title=True
  if tag=='img': self.img.append(a)
  if tag=='iframe': self.frames.append(a)
 def handle_endtag(self,tag):
  if tag=='title': self.in_title=False
 def handle_data(self,d):
  if self.in_title: self.title+=d
def source_media(p):
 url=p['source']; vids=yt(json.dumps(p,ensure_ascii=False)); result={}
 if vids: result['youtube']=['https://www.youtube.com/watch?v='+v for v in vids]
 if 'youtube.com/' in url or 'youtu.be/' in url:
  if vids: result.update(image='https://i.ytimg.com/vi/'+vids[0]+'/hqdefault.jpg',imageSource=url,imageLabel='Tutorial thumbnail')
  return result
 try:
  raw,final=get(url); page=Page();page.feed(raw)
  title=page.meta.get('og:title') or page.title
  exact=match(p['name'],title) or (shared[url]==1 and match(p['name'],urllib.parse.unquote(final).replace('-',' ')))
  if exact and (shared[url]==1 or re.search(r'\s[—–]\s',p['name'])):
   image=page.meta.get('og:image:secure_url') or page.meta.get('og:image') or page.meta.get('twitter:image')
   if image and not re.search(r'logo|favicon|social.share|default.?social|placeholder',image,re.I):
    result.update(image=absurl(image,final),imageSource=final,imageLabel=('Reference photo · variant may differ' if shared[url]>1 else urllib.parse.urlsplit(final).netloc.removeprefix('www.')))
   videos=yt(' '.join(str(f.get('src',''))+' '+str(f.get('data-src','')) for f in page.frames))
   if not videos: videos=yt(raw)
   if len(videos)==1: result['youtube']=list(dict.fromkeys(result.get('youtube',[])+['https://www.youtube.com/watch?v='+videos[0]]))
  # Exact descriptive alt text is useful even on pages with multiple patterns.
  if 'image' not in result:
   for im in page.img:
    alt=im.get('alt','')
    if match(p['name'],alt) and len(alt)<180 and not re.search(r'logo|banner|material|hook package',alt,re.I):
     src=im.get('data-src') or im.get('src')
     if src and not src.startswith('data:') and not re.search('logo|placeholder',src,re.I):
      result.update(image=absurl(src,final).replace('{width}','640'),imageSource=final,imageLabel=urllib.parse.urlsplit(final).netloc.removeprefix('www.'));break
  if 'image' not in result and result.get('youtube'):
   v=yt(result['youtube'][0])[0];result.update(image='https://i.ytimg.com/vi/'+v+'/hqdefault.jpg',imageSource=result['youtube'][0],imageLabel='Tutorial thumbnail')
 except Exception: pass
 return result
def commercial_match(name,title):
 a=set(normalize(name)) - {'fly','flies','the','rozas','egans','cravens','galloups','millers'}
 b=set(normalize(title))
 # Preserve type and variant terms: a midge isn't a rubberlegs, a perdigon
 # isn't its non-perdigon namesake, and a mini isn't a full-sized streamer.
 if not a or not a.issubset(b):return False
 if 'mini' in b and 'mini' not in a:return False
 if len(a)==1 and len(words(title))>1:return False
 return True
def commercial(p):
 if re.search(r'variation|variant|interpretation|dressing|\s[—–]\s|\(.*tie',p['name'],re.I): return {}
 name=re.split(r'\s+[—–]\s+|\s*\(',p['name'])[0]
 # Direct public retail search, never infer a commercial tier from a recipe's hook brand.
 stores=['https://tacticalflyfisher.com'] if p['category'] in ('Perdigon','Nymph','Midge','Attractor') else ['https://www.tridentflyfishing.com']
 for store in stores:
  try:
   url=store+'/search/suggest.json?'+urllib.parse.urlencode({'q':name,'resources[type]':'product','resources[limit]':'8'})
   raw,_=get(url); products=json.loads(raw)['resources']['results']['products']
   for pr in products:
    title=pr.get('title','');brand=pr.get('vendor','')
    if not commercial_match(name,title) or not brand or re.search(r'\b(hook[s]?|bead[s]?|dubbing|thread|material[s]?|kit|wire|tinsel|book|video|box|tool|resin|feathers?)\b',title,re.I):continue
    if not re.search(r'fulling mill|umpqua|montana fly company|\bmfc\b|tactical fly fisher|rainy|rio|orvis|solitude|fly fish food|dream drift|hanak',brand,re.I):continue
    link=absurl(pr['url'],store).split('?')[0]
    if urllib.parse.urlsplit(link).hostname!=urllib.parse.urlsplit(store).hostname or not '/products/' in link:continue
    # Ensure this is a finished fly by confirming product type.
    raw,_=get(link+'.js'); product=json.loads(raw);typ=product.get('type','')
    if not re.search(r'fly|flies|nymph|perdigon|streamer|midge|dry|attractor|terrestrial',typ,re.I) or re.search(r'material|hook|tool|kit|box',typ,re.I):continue
    image=pr.get('image') or pr.get('featured_image',{}).get('url')
    data={'commercial':{'brand':brand,'url':link,'title':title}}
    if image:data['retailImage']=absurl(image,store)
    return data
  except Exception: pass
 return {}
def run(p):
 ident=p['id']
 old=output.get(ident,{})
 if old.get('image') and old.get('youtube') and 'commercial' in old:return
 if old.get('image') and old.get('youtube'):return
 item=source_media(p) if not old.get('image') or not old.get('youtube') else {}
 brand=commercial(p) if not old.get('commercial') else {}
 if brand:
  image=brand.pop('retailImage',None);item.update(brand)
  if image: item.update(image=image,imageSource=brand['commercial']['url'],imageLabel=brand['commercial']['brand'])
 with lock:
  output[ident]={**output.get(ident,{}),**item}
  if len(output)%10==0 or ident=='roza-french-bomb':
   with open(INDEX+'.tmp','w') as f:json.dump(output,f,ensure_ascii=False,indent=2)
   os.replace(INDEX+'.tmp',INDEX)
  print(ident, 'image' in item, 'youtube' in item, 'commercial' in item,flush=True)
if __name__=='__main__':
 for p in pats:
  item=output.get(p['id'],{})
  commercial_data=item.get('commercial')
  if commercial_data and (not commercial_match(re.split(r'\s+[—–]\s+|\s*\(',p['name'])[0],commercial_data['title']) or re.search(r'variation|variant|interpretation|dressing|\s[—–]\s|\(.*tie',p['name'],re.I)):
   if item.get('imageSource')==commercial_data['url']:
    for k in ['image','imageSource','imageLabel']:item.pop(k,None)
   item.pop('commercial',None)
 with concurrent.futures.ThreadPoolExecutor(max_workers=10) as ex:list(ex.map(run,pats))
 with open(INDEX,'w') as f:json.dump(output,f,ensure_ascii=False,indent=2)
 print('TOTAL',len(output),'IMAGES',sum('image' in p for p in output.values()),'VIDEOS',sum('youtube' in p for p in output.values()),'COMMERCIAL',sum('commercial' in p for p in output.values()))
