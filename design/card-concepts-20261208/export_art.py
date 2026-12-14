# card-pilot.html을 열어 주고, 그 페이지가 보내는 그림을 public/assets/edition/cards/<카드 id>.webp로 저장해요.
# 저장소 맨 위에서: python design/card-concepts-20261208/export_art.py  →  http://127.0.0.1:4392/card-pilot.html
# 다 그려진 뒤 콘솔에서 한 번 실행:
#   for (const f of document.querySelectorAll('figure')) {
#     const c = Object.assign(document.createElement('canvas'), { width: 600, height: 840 });
#     c.getContext('2d').drawImage(f.querySelector('canvas'), 0, 0, 600, 840);
#     const b = await new Promise((r) => c.toBlob(r, 'image/webp', 0.86));
#     await fetch('/save?n=' + parseInt(f.querySelector('figcaption').textContent.slice(3)), { method: 'POST', body: b });
#   }
import json, subprocess
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
OUT = ROOT / 'public/assets/edition/cards'
JS = ("import('./server/exploration-catalog.mjs').then(m=>console.log(JSON.stringify("
      "Object.fromEntries(m.defaultExplorationCatalog.active.filter(c=>c.regionId==='harbor').map(c=>[c.number,c.id])))))")
IDS = json.loads(subprocess.check_output(['node', '-e', JS], cwd=ROOT))


class Handler(SimpleHTTPRequestHandler):
    def do_POST(self):
        card = IDS.get(parse_qs(urlparse(self.path).query).get('n', [''])[0])
        data = self.rfile.read(int(self.headers.get('Content-Length', 0)))
        if not card or data[8:12] != b'WEBP':
            return self.send_error(400)
        OUT.mkdir(parents=True, exist_ok=True)
        (OUT / f'{card}.webp').write_bytes(data)
        self.send_response(204)
        self.end_headers()


ThreadingHTTPServer(('127.0.0.1', 4392), partial(Handler, directory=str(HERE))).serve_forever()
