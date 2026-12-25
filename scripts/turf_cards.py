import re,urllib.request,time
for path in ['/keiba/thisweek/', '/keiba/race/114.html', '/keiba/g1/arima.html','/JRADB/accessD.html?CNAME=pw01dde0106202605081120261227/D3','/keiba/baba/']:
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
    shown=set()
    for line in s.splitlines():
        if re.search(r'arima.html|/keiba/race/114|pw01dde|accessD.html|枠1白|クロワデュノール|class="horse|使用コース|コース：|<title>',line) and len(shown)<14:
            layout=re.sub(r'[0-9]+','X',line.strip())
            if layout in shown:continue
            shown.add(layout)
            print('markup',line.strip()[:230])
