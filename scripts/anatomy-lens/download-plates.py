import json,re,time,urllib.request,urllib.error,os,sys
UA="AnatomyPlateFetcher/1.0 (educational physiotherapy project; non-commercial)"
m=json.load(open('plates_meta.json'))
want=set([84,85,86,87,88,89,304,305,306,307,385,378,384,794,804,800,513,176,188,190,309,310,311,382,380,778,781,782,112,113,115,122,312,313,315,325,390,391,819,821,82,90,92,93,95,96,97,301,302,319,320,389,388,823,822,824,828,799,796,386,387,383,381])
n_ok=0
for k,v in m.items():
    n=int(re.search(r"\d+",k).group())
    if n not in want or v['lic']!='Public domain': continue
    ext=v['url'].rsplit('.',1)[1]; path=f"img/{n}.{ext}"
    if os.path.exists(path): continue
    for t in range(6):
        try:
            data=urllib.request.urlopen(urllib.request.Request(v['url'],headers={"User-Agent":UA}),timeout=60).read()
            open(path,'wb').write(data); n_ok+=1; break
        except urllib.error.HTTPError as e:
            time.sleep(6*(t+1))
        except Exception: time.sleep(4)
    time.sleep(1.0)
print("downloaded",n_ok)
