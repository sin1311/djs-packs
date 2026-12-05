# 웹 살펴보기(녹음 팩 v3 ⓐ-2b): 주소 목록을 받아 상태 · 머리 · 본문 글 · 링크를 out/<이름>/ 에 저장. 실행: PNAME=이름 PURLS='주소 …' python3 scripts/web-probe.py (입력은 셸에 넣지 않고 환경 변수로)
import sys, os, re, json, html, gzip, urllib.request, urllib.parse
name = os.environ.get('PNAME') or sys.argv[1]; urls = os.environ.get('PURLS', '').split() or sys.argv[2:]
if not re.fullmatch(r'[A-Za-z0-9_-]+', name): sys.exit('이름은 영문 · 숫자 · _ · - 만')
urls = [u for u in urls if re.match(r'https?://', u)]
out = os.path.join('out', name); os.makedirs(out, exist_ok=True)
UA = 'djs-amb-ledger/2 (open-source research; github.com/sin1311/djs-packs)'
summary = []
for i, u in enumerate(urls):
    rec = {'url': u}
    try:
        req = urllib.request.Request(u, headers={'User-Agent': UA, 'Accept': 'text/html,*/*'})
        with urllib.request.urlopen(req, timeout=60) as r:
            body = r.read(4_000_000); rec.update(status=r.status, final=r.geturl(), type=r.headers.get('content-type', ''), length=r.headers.get('content-length'))
    except urllib.error.HTTPError as e:
        body = e.read(400_000) if hasattr(e, 'read') else b''; rec.update(status=e.code, final=u, type=e.headers.get('content-type', '') if e.headers else '')
    except Exception as e:
        body = b''; rec.update(status='ERR', err=str(e)[:200])
    t = body.decode('utf-8', 'replace')
    if 'html' in (rec.get('type') or '') or t.lstrip().startswith('<'):
        links = sorted(set(urllib.parse.urljoin(rec.get('final', u), h) for h in re.findall(r'href=["\']([^"\'#]+)', t)))
        text = re.sub(r'<script.*?</script>|<style.*?</style>', ' ', t, flags=re.S); text = html.unescape(re.sub(r'<[^>]+>', ' ', text)); text = re.sub(r'\s+', ' ', text).strip()
        open(os.path.join(out, f'{i:02d}.txt'), 'w').write(u + '\n\n' + text[:60000])
        open(os.path.join(out, f'{i:02d}.links'), 'w').write('\n'.join(links))
        rec.update(title=(re.search(r'<title[^>]*>(.*?)</title>', t, re.S) or [None, ''])[1].strip()[:200], links=len(links), text_len=len(text))
        with gzip.open(os.path.join(out, f'{i:02d}.html.gz'), 'wb') as g: g.write(body)
    elif t and ('text' in (rec.get('type') or '') or 'json' in (rec.get('type') or '')):  # 12-05 robots.txt · JSON 같은 글도 남김
        open(os.path.join(out, f'{i:02d}.txt'), 'w').write(u + '\n\n' + t[:200000]); rec.update(text_len=len(t))
    summary.append(rec); print(json.dumps(rec, ensure_ascii=False))
json.dump(summary, open(os.path.join(out, 'summary.json'), 'w'), ensure_ascii=False, indent=1)
