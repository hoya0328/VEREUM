"""Rasterize the code-authored VEREUM mark with Pillow; no external artwork or font.

The geometry and colors correspond to public/assets/app-icon.svg.
Run only when changing the icon; this is not an application runtime dependency.
"""
from pathlib import Path
from PIL import Image, ImageDraw

assets = Path(__file__).resolve().parents[1] / 'public' / 'assets'
scale = 4
image = Image.new('RGB', (512 * scale, 512 * scale), '#20584e')
draw = ImageDraw.Draw(image)
def coords(values):
    return [tuple(scale * value for value in point) for point in values]

draw.rounded_rectangle((114*scale, 96*scale, 398*scale, 416*scale),
                       radius=34*scale, outline='#6a9480', width=5*scale)
draw.polygon(coords([(150,168),(202,168),(256,308),(310,168),(362,168),
                     (275,369),(237,369)]), fill='#fff3cf')
draw.polygon(coords([(342,103),(355,130),(385,138),(355,149),(342,177),
                     (330,149),(301,138),(330,130)]), fill='#e3be67')
draw.ellipse((250*scale,391*scale,262*scale,403*scale), fill='#e3be67')
for size in (180, 192, 512):
    image.resize((size,size), Image.Resampling.LANCZOS).save(assets / f'app-icon-{size}.png', optimize=True)
