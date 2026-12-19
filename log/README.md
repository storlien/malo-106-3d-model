# Log entries

One Markdown file per entry, named `YYYY-MM-DD-short-title.md`. For an entry with its own photos, use a folder instead:
`YYYY-MM-DD-short-title/index.md` with the photos beside it. Each entry becomes a page at `/log/YYYY-MM-DD-short-title/`.
Pushing to the repo rebuilds the site (Vercel runs `python3 model/build.py`).

```markdown
---
title: Rounding Lindesnes
date: 2027-06-14
summary: One or two sentences for the card on the front page and the log list.
cover: harbour.jpg
---

Text in Markdown: paragraphs, ## headings, **bold**, *italic*, [links](https://example.com), lists and > quotes.

![A photo on its own line becomes a figure; this text is its caption](harbour.jpg)
```

- `cover` and image paths are relative to the entry's folder, or start with `/` for the site's own images (`/img/lady/2.jpg`).
- Keep photos below about 2000 px on the long side; they are served as they are.
- `sample: true` marks an entry as a sample. This file (README.md) is not an entry.
