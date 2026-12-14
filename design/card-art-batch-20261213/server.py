# 270장 카드 그림을 그리는 페이지를 열어 주고, 그림을 cards/에 저장해요. public/에는 쓰지 않아요.
# 저장소 맨 위에서: python design/card-art-batch-20261213/server.py  →  /design/card-art-batch-20261213/render.html
import json
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
OUT = HERE / 'cards'


def load(path):
    return json.loads((ROOT / path).read_text(encoding='utf-8'))


def manifest():
    specs = {}
    for line in (HERE / 'specs.txt').read_text(encoding='utf-8').split('\n'):
        if line:
            title, main, badge, color = line.split('|')
            specs[title] = (main, badge, color)
    drafts = [('bronze', load('content/drafts/harbor-batch-20261213.json')['regions']['harbor']['bronze']),
              ('silver', load('content/drafts/harbor-batch2-silver.json')['rows']),
              ('gold', load('content/drafts/harbor-batch2-gold.json')['rows'])]
    ids = {q['title']: q['id'] for q in load('content/reviewed/bank.json')['questions'] if q['regionId'] == 'harbor'}
    cards = []
    for tier, rows in drafts:
        for row in rows:
            title = row[0]
            main, badge, color = specs.pop(title)
            cards.append(dict(title=title, tier=tier, main=main, badge=badge, color=color,
                              file=ids.get(title, f'new-{len(cards) + 1:03d}')))
    # 처음 만든 30장(frames.html) 중 여기서 다시 그리는 카드. export_art.py를 다시 돌리면 예전 그림으로 돌아가요.
    for q in load('content/reviewed/discovery.json')['questions'] + load('content/reviewed/history.json')['questions']:
        if q['title'] in specs:
            main, badge, color = specs.pop(q['title'])
            cards.append(dict(title=q['title'], tier=q['difficulty'], main=main, badge=badge, color=color, file=q['id']))
    assert not specs, f'specs without a draft: {list(specs)}'
    assert len(cards) == 349 and len({c['file'] for c in cards}) == 349
    assert len({(c['main'], c['badge']) for c in cards}) == 349, 'two cards share the same picture'
    return cards


CARDS = manifest()
ACTIVE = [dict(title=q['title'], tier=q['difficulty'], id=q['id'])
          for q in load('content/reviewed/discovery.json')['questions'] if q['regionId'] == 'harbor']


class Handler(SimpleHTTPRequestHandler):
    def translate_path(self, path):
        clean = urlparse(path).path
        if clean.startswith(('/assets/', '/edition/')):
            path = '/public' + clean
        elif not clean.startswith(('/design/', '/public/')):
            path = '/design/card-art-batch-20261213/404'
        return super().translate_path(path)

    def do_GET(self):
        if urlparse(self.path).path == '/design/manifest.json':
            data = json.dumps(dict(cards=CARDS, active=ACTIVE), ensure_ascii=False).encode()
            self.send_response(200)
            self.send_header('Content-Type', 'application/json; charset=utf-8')
            self.send_header('Content-Length', str(len(data)))
            self.end_headers()
            self.wfile.write(data)
        else:
            super().do_GET()

    def do_POST(self):
        name = parse_qs(urlparse(self.path).query).get('n', [''])[0]
        data = self.rfile.read(int(self.headers.get('Content-Length', 0)))
        if name not in {c['file'] for c in CARDS} or data[8:12] != b'WEBP':
            return self.send_error(400)
        OUT.mkdir(exist_ok=True)
        (OUT / f'{name}.webp').write_bytes(data)
        self.send_response(204)
        self.end_headers()


if __name__ == '__main__':
    ThreadingHTTPServer(('127.0.0.1', 4393), partial(Handler, directory=str(ROOT))).serve_forever()
