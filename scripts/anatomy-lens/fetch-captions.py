import json,time,re,urllib.request,urllib.parse,urllib.error,sys
UA="AnatomyPlateFetcher/1.0 (educational physiotherapy project; non-commercial)"
API="https://commons.wikimedia.org/w/api.php"
def get(params,tries=8):
    body=urllib.parse.urlencode(params).encode()
    for t in range(tries):
        try:
            return json.load(urllib.request.urlopen(urllib.request.Request(API,data=body,headers={"User-Agent":UA}),timeout=60))
        except urllib.error.HTTPError as e:
            print("http",e.code,file=sys.stderr); time.sleep(8*(t+1))
        except Exception as e:
            print("err",e,file=sys.stderr); time.sleep(5*(t+1))
    raise SystemExit("fail")
titles=json.load(open('plates.json'))
try: out=json.load(open('plates_meta.json'))
except Exception: out={}
todo=[t for t in titles if t not in out]
strip=lambda s: re.sub(r"<[^>]+>","",s or "").strip()
for i in range(0,len(todo),25):
    chunk=todo[i:i+25]
    d=get({"action":"query","titles":"|".join(chunk),"prop":"imageinfo","iiprop":"url|size|extmetadata","iiextmetadatafilter":"ImageDescription|LicenseShortName|Artist","format":"json"})
    for p in d["query"]["pages"].values():
        ii=(p.get("imageinfo") or [{}])[0]; em=ii.get("extmetadata",{})
        out[p["title"]]={"url":ii.get("url"),"w":ii.get("width"),"h":ii.get("height"),"desc":strip(em.get("ImageDescription",{}).get("value")),"lic":strip(em.get("LicenseShortName",{}).get("value")),"artist":strip(em.get("Artist",{}).get("value"))[:80]}
    json.dump(out,open('plates_meta.json','w')); print(len(out),flush=True); time.sleep(2.5)
from collections import Counter
print(len(out), Counter(v["lic"] for v in out.values()).most_common(6))
