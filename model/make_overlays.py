#!/usr/bin/env python3
"""Extract the builder's profile and plan drawings from the brochure as
transparent red line-art overlays. Pixel grid: 1800 px across = page x 295..540
(at 827 px page width), which is the 'G' coordinate used in spec.js."""
import subprocess, tempfile
from pathlib import Path
from PIL import Image
import numpy as np
from scipy import ndimage as nd

def hull_only(a):
    """The plan is printed over the large sail plan: keep the hull outline and what is inside it, and drop the mast, stays and
    sail seams that run on outside. The outline is the biggest connected line figure, filled, and opened with a disc to cut
    off lines that touch it. Some seams close into triangles against the starboard side, so that side is limited by the clean
    port edge mirrored in the centreline."""
    disc = lambda r: np.hypot(*np.mgrid[-r:r + 1, -r:r + 1]) <= r
    ink = nd.binary_closing(a > 90, disc(3)); lab, n = nd.label(ink, np.ones((3, 3)))
    body = nd.binary_fill_holes(lab == 1 + np.argmax(nd.sum(ink, lab, range(1, n + 1))))
    core = nd.binary_opening(body, disc(9)); xs = np.where(core.any(0))[0]
    core[:, xs[-1] - 12:] |= body[:, xs[-1] - 12:]        # the stem is narrower than the disc
    xs = np.where(core.any(0))[0]
    port = nd.median_filter(core[:, xs].argmax(0).astype(float), 121, mode='nearest'); port[:60] = core[:, xs[:60]].argmax(0); port[-60:] = core[:, xs[-60:]].argmax(0)
    centre, y, keep = 310, np.arange(a.shape[0])[:, None], np.zeros(a.shape, bool)
    keep[:, xs] = np.abs(y - centre) <= centre - port + 5
    keep[:, max(0, xs[0] - 4):xs[0]] = keep[:, xs[0]:xs[0] + 1]; keep[:, xs[-1] + 1:xs[-1] + 5] = keep[:, xs[-1]:xs[-1] + 1]
    out = np.where(keep, a, 0)
    depth = np.full(a.shape, -9.); depth[:, xs] = centre - port - np.abs(y - centre)
    lab, n = nd.label(out > 0, np.ones((3, 3)))           # specks left just outside the outline
    out[np.isin(lab, 1 + np.where(nd.maximum(depth, lab, range(1, n + 1)) < 1)[0])] = 0
    return out.astype('uint8')

root = Path(__file__).resolve().parent.parent
pdf = root / 'photos/M106-Brochure (1).pdf'
with tempfile.TemporaryDirectory() as d:
    subprocess.run(['pdftoppm', '-r', '400', '-f', '5', '-l', '5', '-png', str(pdf), f'{d}/p'], check=True)
    page = Image.open(next(Path(d).glob('p*.png'))).convert('L')

for name, (y0, y1) in {'profile': (735, 845), 'plan': (640, 735)}.items():
    c = page.crop((295*4, y0*4, 540*4, y1*4))
    c = c.resize((1800, round(c.size[1]*1800/c.size[0])), Image.LANCZOS)
    a = np.clip((205 - np.asarray(c, float))*2.1, 0, 255).astype('uint8')
    if name == 'plan': a = hull_only(a)
    rgba = np.dstack([np.full_like(a, 225), np.full_like(a, 20), np.full_like(a, 40), a])
    Image.fromarray(rgba, 'RGBA').quantize(32, method=Image.Quantize.FASTOCTREE).save(root/f'model/assets/{name}.png', optimize=True)
    print(name, c.size)
