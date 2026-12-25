import re,urllib.request,time
for path in ['/', '/keiba/thisweek/', '/keiba/graded/','/JRADB/accessD.html?CNAME=pw01dde0106202605081120261227/D3','/keiba/baba/', '/keiba/baba/overview/2026_5_hanshin.html']:
    time.sleep(2)
    try:
        req=urllib.request.Request('https://www.jra.go.jp'+path,headers={'User-Agent':'RaceLab/1.0 (+https://github.com/saikinorihito-star/race-lab)', 'Accept':'text/html','Accept-Language':'ja'})
        r=urllib.request.urlopen(req,timeout=15)
    except urllib.error.HTTPError as e:
        print('HTTP',path,e.code, re.sub('<[^>]*>',' ',e.read(400).decode('utf-8','ignore'))[:165])
        continue
    page=r.read()
    print(path, r.status, len(page))
    for enc in ['utf-8','euc-jp','cp932']:
        s=page.decode(enc,'replace')
        if '競馬' in s:
            break
    print(enc)

    print('HEAD',path,enc)
    if 'accessD' in path:
        for k in ['クロワデュノール','第71回','コース：']:
            i=s.find(k)
            if i>=0:print('markup',re.sub(r'\s+',' ',s[i-650:i+140]))
    elif 'baba' in path:
        for k in ['<h3>使用コース','第5回阪神','後2日','第5回中山']:
            i=s.find(k)
            if i>=0:print('markup',re.sub(r'\s+',' ',s[i-80:i+260]))
    else:
        print('markup',list(dict.fromkeys(re.findall(r'href="(/keiba/(?:g1|race)/[^/"]+html)"',s)))[:18])
        for k in ['有馬記念','阪神カップ']:
            i=s.rfind(k)
            if i>=0:print('markup',re.sub(r'\s+',' ',s[i-138:i+90]))
