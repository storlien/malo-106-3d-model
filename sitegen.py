"""Build the site's text pages into public/, with the standard library only (Vercel's build has nothing else):

  content/lady.md          -> /lady/          SY Alizée's own page: specs, text and a photo gallery
  log/*.md, log/*/index.md -> /log/<name>/    one page per log entry, newest first; a folder's photos are copied with it
                           -> /log/           every entry
  and on the front page (already copied to public/index.html): the three newest entries and the lady's specs.

Called at the end of model/build.py. See log/README.md for how to write an entry.
"""
import datetime, html, re, shutil
from pathlib import Path

ROOT = Path(__file__).parent
PUB = ROOT/'public'
SITE = 'SY Alizée'


# ---------- Markdown, the small part of it a log needs ----------

def front_matter(text):
    """'---' block at the top: `key: value` lines, and lists of `- item` lines under a key."""
    meta, body = {}, text
    m = re.match(r'---\s*\n(.*?)\n---\s*\n?', text, re.S)
    if m:
        body, key = text[m.end():], None
        for line in m.group(1).splitlines():
            if re.match(r'\s+-\s', line) and key:
                meta.setdefault(key, [])
                if isinstance(meta[key], list): meta[key].append(line.split('-', 1)[1].strip())
            elif ':' in line and not line.startswith(' '):
                key, v = (x.strip() for x in line.split(':', 1))
                meta[key] = v.strip('"\'') if v else []
    return meta, body


def inline(s, url):
    s = html.escape(s, quote=False)
    codes = []
    s = re.sub(r'`([^`]+)`', lambda m: codes.append(m.group(1)) or f'\0{len(codes) - 1}\0', s)
    s = re.sub(r'!\[([^\]]*)\]\(([^)\s]+)\)', lambda m: f'<img src="{url(m.group(2))}" alt="{html.escape(m.group(1))}" loading="lazy">', s)
    s = re.sub(r'\[([^\]]+)\]\(([^)\s]+)\)', lambda m: f'<a href="{url(m.group(2))}">{m.group(1)}</a>', s)
    s = re.sub(r'\*\*(.+?)\*\*', r'<strong>\1</strong>', s)
    s = re.sub(r'(?<![\w*])\*(?!\s)(.+?)(?<!\s)\*(?![\w*])', r'<em>\1</em>', s)
    s = re.sub(r'(?<!\w)_(?!\s)(.+?)(?<!\s)_(?!\w)', r'<em>\1</em>', s)
    return re.sub(r'\0(\d+)\0', lambda m: f'<code>{codes[int(m.group(1))]}</code>', s)


def markdown(text, url):
    out, blocks = [], re.split(r'\n\s*\n', text.strip())
    for b in blocks:
        lines = b.strip('\n').splitlines()
        first = lines[0].strip() if lines else ''
        if not first: continue
        if m := re.match(r'(#{1,4})\s+(.*)', first):
            lvl = min(len(m.group(1)) + 1, 4)      # '#' in a post is a section: the page's own title is the h1
            out.append(f'<h{lvl}>{inline(m.group(2), url)}</h{lvl}>')
            if len(lines) > 1: out.append(markdown('\n'.join(lines[1:]), url))
        elif re.fullmatch(r'(-{3,}|\*{3,})', first):
            out.append('<hr>')
        elif len(lines) == 1 and (m := re.fullmatch(r'!\[([^\]]*)\]\(([^)\s]+)\)', first)):
            cap = f'<figcaption>{inline(m.group(1), url)}</figcaption>' if m.group(1) else ''
            out.append(f'<figure><img src="{url(m.group(2))}" alt="{html.escape(m.group(1))}" loading="lazy">{cap}</figure>')
        elif all(re.match(r'\s*[-*]\s', l) or l.startswith('  ') for l in lines):
            items = re.split(r'\n\s*[-*]\s', '\n' + '\n'.join(lines))[1:]
            out.append('<ul>' + ''.join(f'<li>{inline(" ".join(i.split()), url)}</li>' for i in items) + '</ul>')
        elif all(re.match(r'\s*\d+[.)]\s', l) or l.startswith('  ') for l in lines):
            items = re.split(r'\n\s*\d+[.)]\s', '\n' + '\n'.join(lines))[1:]
            out.append('<ol>' + ''.join(f'<li>{inline(" ".join(i.split()), url)}</li>' for i in items) + '</ol>')
        elif all(l.startswith('>') for l in lines):
            out.append('<blockquote>' + markdown('\n'.join(l[1:].lstrip() if len(l) > 1 else '' for l in lines), url) + '</blockquote>')
        else:
            out.append('<p>' + '<br>'.join(inline(l.strip(), url) for l in lines) + '</p>')
    return '\n'.join(out)


# ---------- pages ----------

def page(depth, title, desc, head, main, extra_head=''):
    up = '../'*depth
    t = SITE if title == SITE else f'{title} · {SITE}'
    return f'''<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{html.escape(t)}</title>
<meta name="description" content="{html.escape(desc)}">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Gelasio:ital,wght@1,500;1,600&family=Figtree:wght@400;500;600;700&display=swap">
<link rel="stylesheet" href="{up}css/site.css">{extra_head}
</head>
<body>

<header>
  <a class="mark" href="{up}">SY Alizée</a>
  <nav aria-label="Sections"><a href="{up}#tracking">Tracking</a><a href="{up}lady/">The lady</a><a href="{up}log/">Logbook</a></nav>
  <a class="btn" href="{up}model/">3D model</a>
</header>

{head}

<main>
{main}
</main>

<footer class="band">
  <div class="wrap">
    <span>SY Alizée · Malö 106 · LB0TI</span>
    <a href="https://aprs.fi/LB0TI" rel="noopener">LB0TI on aprs.fi</a>
  </div>
</footer>
<script src="{up}js/lightbox.js"></script>
</body>
</html>
'''


def pagehead(cover, crumb, title, sub='', sub_html=''):
    style = f' style="background-image:url(\'{cover}\')"' if cover else ''
    cls = 'pagehead' if cover else 'pagehead plain'
    p = sub_html or (f'<p>{html.escape(sub)}</p>' if sub else '')
    return f'<section class="{cls}"{style}>\n  <div class="wrap">\n    {crumb}\n    <h1>{html.escape(title)}</h1>\n    {p}\n  </div>\n</section>'


def resolver(depth, here=''):
    """Paths in Markdown: '/x' is the site's own file, 'x' sits beside the entry, anything with a scheme is left alone."""
    up = '../'*depth
    def url(u):
        if re.match(r'[a-z][a-z0-9+.-]*:|#', u, re.I): return html.escape(u)
        if u.startswith('/'): return html.escape(up + u[1:]) if up else html.escape('.' + u)
        return html.escape(here + u)
    return url


def nice_date(d):
    return f'{d.day} {d:%B %Y}'


def card(e, up, show_year=True):
    when = nice_date(e['date']) if show_year else f'{e["date"].day} {e["date"]:%B}'
    cover = f'<div class="ph" style="background-image:url(\'{e["cover_from"](up)}\')"></div>' if e['cover'] else '<div class="ph"></div>'
    tag = ' · sample' if e['sample'] else ''
    return (f'<a class="post" href="{up}log/{e["slug"]}/">{cover}<time datetime="{e["date"].isoformat()}">{when}{tag}</time>'
            f'<h3>{html.escape(e["title"])}</h3><p>{html.escape(e["summary"])}</p></a>')


def read_log():
    entries = []
    for f in sorted((ROOT/'log').glob('*')):
        if f.is_dir() and (f/'index.md').exists(): md, slug, folder = f/'index.md', f.name, f
        elif f.suffix == '.md' and f.name.lower() != 'readme.md': md, slug, folder = f, f.stem, None
        else: continue
        meta, body = front_matter(md.read_text('utf-8'))
        m = re.match(r'(\d{4}-\d{2}-\d{2})', str(meta.get('date') or slug))
        if not m: print(f'  skipped {md.relative_to(ROOT)}: no date'); continue
        date = datetime.date.fromisoformat(m.group(1))
        title = meta.get('title') or slug[11:].replace('-', ' ').capitalize()
        summary = meta.get('summary') or re.sub(r'[#*_>`\[\]!]|\(.*?\)', '', body.strip().split('\n\n')[0])[:200]
        cover = meta.get('cover') or ''
        def cover_from(up, c=cover, s=slug):
            if re.match(r'[a-z]+:', c): return html.escape(c)
            return html.escape(up + c[1:]) if c.startswith('/') else html.escape(f'{up}log/{s}/{c}')
        entries.append(dict(slug=slug, folder=folder, date=date, title=title, summary=summary, cover=cover, cover_from=cover_from,
                            body=body, sample=str(meta.get('sample', '')).lower() in ('true', 'yes', '1')))
    return sorted(entries, key=lambda e: (e['date'], e['slug']), reverse=True)


def build():
    for d in ('log', 'lady'): shutil.rmtree(PUB/d, ignore_errors=True)
    entries = read_log()

    # one page per entry, with links to the next and previous ones
    for i, e in enumerate(entries):
        out = PUB/'log'/e['slug']
        out.mkdir(parents=True, exist_ok=True)
        if e['folder']:
            for f in e['folder'].iterdir():
                if f.is_file() and f.name != 'index.md': shutil.copy2(f, out/f.name)
        newer, older = (entries[i - 1] if i else None), (entries[i + 1] if i + 1 < len(entries) else None)
        link = lambda x, w: f'<a href="../{x["slug"]}/"><small>{w}</small>{html.escape(x["title"])}</a>' if x else '<span></span>'
        sample = '<p class="sample">This is a sample entry, to show how a logbook page looks.</p>\n' if e['sample'] else ''
        main = (f'<article class="band">\n{sample}<div class="prose">\n{markdown(e["body"], resolver(2))}\n</div>\n'
                f'<nav class="pager" aria-label="More entries">{link(older, "← Older")}{link(newer, "Newer →")}</nav>\n</article>')
        head = pagehead(e['cover_from']('../../') if e['cover'] else '', '<a class="crumb" href="../">← Logbook</a>', e['title'],
                        sub_html=f'<p><time datetime="{e["date"].isoformat()}">{nice_date(e["date"])}</time></p>')
        (out/'index.html').write_text(page(2, e['title'], e['summary'], head, main), 'utf-8')

    # every entry
    note = '<p class="note">Entries marked sample are there to show the layout.</p>' if any(e['sample'] for e in entries) else ''
    grid = '\n'.join(card(e, '../') for e in entries) or '<p>No entries yet.</p>'
    (PUB/'log').mkdir(parents=True, exist_ok=True)
    (PUB/'log/index.html').write_text(page(1, 'Logbook', 'The logbook of SY Alizée.',
        pagehead('../img/hero.jpg', '<a class="crumb" href="../">← SY Alizée</a>', 'Logbook', 'News from on board, newest first.'),
        f'<section class="band"><div class="wrap"><div class="posts all">\n{grid}\n</div>{note}</div></section>'), 'utf-8')

    # the lady
    meta, body = front_matter((ROOT/'content/lady.md').read_text('utf-8'))
    url = resolver(1)
    specs = [s.split(':', 1) for s in meta.get('specs', []) if ':' in s]
    dl = lambda: '<dl class="specs">' + ''.join(f'<div><dt>{html.escape(k.strip())}</dt><dd>{html.escape(v.strip())}</dd></div>' for k, v in specs) + '</dl>'
    gallery = ''
    if meta.get('gallery'):
        items = [(g.split('|', 1) + [''])[:2] for g in meta['gallery']]
        gallery = ('<section class="band" style="padding-top:0"><div class="gallery">' +
                   ''.join(f'<a href="{url(src.strip())}"><img src="{url(src.strip())}" alt="{html.escape(cap.strip())}" loading="lazy"></a>' for src, cap in items) +
                   '</div></section>')
    main = f'<section class="band"><div class="facts">{dl()}</div><div class="prose">\n{markdown(body, url)}\n</div></section>\n{gallery}'
    (PUB/'lady').mkdir(parents=True, exist_ok=True)
    title = meta.get('title', 'The lady')
    (PUB/'lady/index.html').write_text(page(1, title, meta.get('subtitle', ''),
        pagehead(url(meta['cover']) if meta.get('cover') else '', '<a class="crumb" href="../">← SY Alizée</a>', title, meta.get('subtitle', '')), main), 'utf-8')

    # front page: newest three entries, and the specs
    front = PUB/'index.html'
    s = front.read_text('utf-8')
    s = s.replace('<!--POSTS-->', '\n'.join(card(e, '', show_year=False) for e in entries[:3]) or '<p>No entries yet.</p>')
    s = s.replace('<!--LADY-SPECS-->', dl())
    front.write_text(s, 'utf-8')
    print(f'{PUB/"log"} ({len(entries)} entries), {PUB/"lady"}')


if __name__ == '__main__':
    build()
