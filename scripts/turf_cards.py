"""Refresh only factual, drawn JRA flat turf stakes. No results or odds."""
import datetime as dt
import html
import json
from pathlib import Path
import re
import sys
import time
import unicodedata
import urllib.request

BASE = 'https://www.jra.go.jp'
VENUES = {'05': ('tokyo', '東京'), '06': ('nakayama', '中山'),
          '08': ('kyoto', '京都'), '09': ('hanshin', '阪神')}
CARD = r'/JRADB/accessD\.html\?CNAME=pw01dde01(\d{2})(\d{4})(\d\d)(\d\d)(\d\d)(\d{8})/[A-F0-9]{2}'
JST = dt.timezone(dt.timedelta(hours=9))


def get(path):
    time.sleep(2)
    req = urllib.request.Request(BASE + path, headers={
        'User-Agent': 'RaceLab/1.0 (+https://github.com/saikinorihito-star/race-lab)',
        'Accept': 'text/html', 'Accept-Language': 'ja'})
    with urllib.request.urlopen(req, timeout=20) as response:
        data = response.read(4000000)
        if not response.url.startswith(BASE + '/') or len(data) == 4000000:
            raise ValueError('unexpected response')
    for enc in ['cp932', 'utf-8', 'euc-jp']:
        s = data.decode(enc, 'replace')
        if '競馬' in s:
            return html.unescape(s)
    raise ValueError('JRA page unavailable')


def plain(s):
    return ''.join(unicodedata.normalize('NFKC', re.sub('<[^>]*>', '', s)).split())


def one(pattern, s):
    m = re.search(pattern, s, re.S)
    if not m:
        raise ValueError('missing required field: ' + pattern)
    return m.group(1)


def rail_for(venue, label, year, meeting, day):
    overview = get('/keiba/baba/overview/%s_%d_%s.html' % (year, int(meeting), venue))
    desc = plain(one(r'<caption[^>]*>(.*?)</caption>', overview))
    if '第%d回%s' % (int(meeting), label) not in desc:
        return None
    ranges = re.findall(r'(\d+)日(?:間)?([ABCD])コース', desc)
    if not ranges:
        codes = set(re.findall('([ABCD])コース', desc))
        return codes.pop() if len(codes) == 1 else None
    for n, rail in ranges:
        day -= int(n)
        if day <= 0:
            return rail
    return None


def parse_card(path, s):
    code, year, meeting, day, race, date = re.fullmatch(CARD, path).groups()
    venue, label = VENUES[code]
    title = one(r'<span class="race_name">(.*?)</h2>', s)
    grade = re.search(r'/grade/icon_grade_g([123])\.png', title)
    course = plain(one(r'<div class="cell course">(.*?)</div>', s))
    if not grade or '障害' in course or '(芝' not in course:
        return None
    name = plain(title)
    distance = one(r'([\d,]+)メートル', course).replace(',', '')
    if '外' in course and ((venue == 'hanshin' and distance == '1400') or
                            (venue == 'kyoto' and distance in ('1400','1600','2000'))):
        distance += '-outer'
    rows = re.findall(r'<tr\b[^>]*>(.*?)</tr>', s, re.S)
    entries = []
    for row in rows:
        if not re.search(r'<td\b[^>]*class="[^"]*\bwaku\b', row):
            continue
        frame = int(one(r'alt="枠([1-8])', row))
        bib = int(one(r'<td\b[^>]*class="[^"]*\bnum\b[^"]*"[^>]*>\s*(\d+)', row))
        cell = one(r'<td\b[^>]*class="[^"]*\bhorse\b[^"]*"[^>]*>(.*?)</td>', row)
        horse = plain(one(r'<div class="name(?: [^"]*)?">(.*?)</div>', cell))
        status = re.search('取消|除外', row[:row.index(cell) + len(cell)])
        entries.append([frame, bib, horse] + ([status[0]] if status else []))
    if len(entries) < 2 or len(entries) != len(re.findall(r'alt="枠[1-8]', s)):
        raise ValueError('missing runners')
    return dict(date=dt.date.fromisoformat(date).isoformat(), venue=venue, race=int(race),
                name=name, grade='G'+grade[1], surface='芝', course=distance,
                source=BASE+path, checkedAt=dt.datetime.now(dt.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'),
                entries=entries)


def main(file):
    old = json.loads(file.read_text())
    today = dt.datetime.now(JST).date()
    cards = {c['source']: c for c in old['races']
             if dt.date.fromisoformat(c['date']) >= today - dt.timedelta(days=28)}
    week = get('/keiba/thisweek/')
    pages = set(re.findall(r'href="(/keiba/(?:g1|race)/[\w-]+\.html)"', week))
    if not pages and re.search('今週の注目レース|今週の開催', plain(week)) and not any(c['date'] >= today.isoformat() for c in cards.values()):
        print('No featured races listed this week')
        return
    if not pages or len(pages) > 14:
        raise ValueError('unexpected weekly race list')
    links, errors, rails = set(), [], {}
    for page in sorted(pages):
        try:
            detail = get(page)
            if not re.search(r'\(GI{1,3}\)', plain(one('<title>(.*?)</title>', detail))):
                continue
            for m in re.finditer('href="('+CARD+')"', detail):
                if m[2] in VENUES and today <= dt.date.fromisoformat(m[7]) <= today+dt.timedelta(days=10):
                    links.add(m[1])
        except Exception as e:
            errors.append((page,str(e)))
    links.update(k.removeprefix(BASE) for k,c in cards.items() if c['date'] >= today.isoformat())
    if len(links) > 14:
        raise ValueError('unexpected number of links')
    for path in sorted(links):
        try:
            c = parse_card(path, get(path))
            if not c:
                if BASE+path in cards:
                    raise ValueError('previous card unavailable')
                continue
            prev = cards.get(BASE+path)
            if prev and [x[:3] for x in c['entries']] != [x[:3] for x in prev['entries']]:
                raise ValueError('draw differs from previous publication')
            code, year, meeting, day, *_ = re.fullmatch(CARD, path).groups()
            key = code, year, meeting, day
            if key not in rails:
                try:
                    rails[key] = rail_for(*VENUES[code], year, meeting, int(day))
                except Exception:
                    rails[key] = None
            c['rail'] = rails[key] or (prev or {}).get('rail')
            print('Verified', c['date'], c['venue'], c['grade'], c['name'], c['course'], rails[key], len(c['entries']), 'matched' if prev else 'new')
            cards[BASE+path] = c
        except Exception as e:
            errors.append((path,str(e)))
    for path, err in errors:
        print('::warning::', path, err)
    file.write_text(json.dumps(dict(version=1, races=sorted(cards.values(),
        key=lambda c:(c['date'],c['venue'],c['race']))), ensure_ascii=False, indent=1)+'\n')
    if errors:
        print('Incomplete refresh; previous records retained for unavailable races')
        sys.exit(2)


if __name__ == '__main__':
    main(Path(sys.argv[1]))
