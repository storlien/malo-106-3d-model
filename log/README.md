# Writing logbook entries

These are the rules for adding entries to SY Alizée's logbook on https://sy-alizee.vercel.app/log/. They are written for the
agent that turns the owner's emails into entries. This file is not itself an entry.

## Where

Entries live in this folder, `log/`, in the repo `github.com:storlien/malo-106-3d-model`, branch `master`.
Create or change files in `log/` only. Never touch any other folder.

Pushing to `master` rebuilds the site on Vercel within a minute or two. Each entry becomes a page at
`https://sy-alizee.vercel.app/log/<name>/`, where `<name>` is the file or folder name without `.md`. The logbook page
and the three newest cards on the front page update by themselves.

## One entry = one file, or one folder with photos

- **No photos:** `log/YYYY-MM-DD-short-title.md`
- **With photos:** `log/YYYY-MM-DD-short-title/index.md`, with the photos in the same folder.

Rules for the name:
- `YYYY-MM-DD` is the date of the entry, which is the day the events happened. If the email doesn't say, use the day the email was sent.
- `short-title` is three to six words of the title.
  - Use lowercase a–z, 0–9 and hyphens only.
  - Replace letters: æ → ae, ø → o, å → a, é → e.
  - Example: `2027-06-14-rounding-lindesnes`.
- Names must be unique. If two entries share a date and title, add `-2`.

## The file

```markdown
---
title: Rounding Lindesnes
date: 2027-06-14
summary: Light winds off the cape, then a fast reach into Mandal.
cover: lindesnes.jpg
---

First paragraph of the text.

Another paragraph.

![The lighthouse at dawn](lighthouse.jpg)

## A heading inside the entry

More text.
```

The block between the two `---` lines is the front matter. Each field goes on one line, as `key: value`.

| Field | Required | What it is |
|---|---|---|
| `title` | yes | The entry's title, in sentence case. |
| `date` | yes | `YYYY-MM-DD`, the same date as in the file name. |
| `summary` | yes | One or two sentences, at most 200 characters, shown on the cards. Plain text only. |
| `cover` | if there are photos | The header photo of the page and the photo on its card. It's the file name of a photo in the entry's folder. |
| `sample` | no | Only on the layout samples. Never set it on a real entry. |

Don't put a colon in a `title` or `summary` that would read as a second field. A colon inside the text is fine. Write it on one line, with no quotes needed.

## Text: the Markdown that works

- Paragraphs are separated by an empty line. A single line break inside a paragraph is kept as a line break.
- Headings: `## Heading` and `### Smaller heading`. Don't repeat the title as a heading, because the page shows it already.
- Formatting: `**bold**`, `*italic*`, and `[link text](https://…)`. A link to another entry is `[text](/log/2027-06-10-leaving-oslo/)`.
- Lists: lines starting with `- `, or `1. ` for numbered lists. Don't nest lists.
- Quotes: lines starting with `> `.
- `---` on its own line draws a divider.
- Not supported: HTML (it shows as plain text), tables, nested lists and footnotes.

## Photos

- Put each photo on its own line, with an empty line before and after: `![Caption text](photo.jpg)`. It becomes a full-width photo, and the text in the brackets is its caption.
- Visitors can click any photo to view it full size, and step through the photos with the arrow keys.
- Files:
  - Use JPEG, saved with the `.jpg` extension.
  - Make the long side at most 2000 px, at about 80 % quality, so each file is roughly 200–600 KB. Photos are served exactly as they are saved.
  - Convert HEIC photos to JPEG first.
  - Use lowercase file names with hyphens and no spaces, e.g. `mandal-harbour.jpg`.
- Remove location and camera data (EXIF) from the photos before committing.
- `cover` is usually the best photo of the entry. It can also appear again in the text.

## Content

- Use the owner's own words from the email. Fix only obvious typos and split the text into paragraphs.
- Don't add facts, positions, numbers or opinions that aren't in the email.
- Keep the language the email is written in.
- Always call the boat **SY Alizée**, never just "Alizée".
- Use the email's subject line as the title if it works as one. Otherwise, write a short title from the text.
- Leave out greetings, sign-offs, email signatures and quoted earlier emails.

## Changing or removing an entry

- **To correct an entry:** edit its file. Keep the file name, so its address stays the same.
- **To remove an entry:** delete its file or folder. It disappears from the site on the next deploy.
- **The sample entries:** the three `sample: true` entries from 2026 are layout samples. Delete all three when the first real entry is added.

## Committing

1. Optionally, check the result locally with `python3 model/build.py`. It needs only Python 3, and it prints `public/log (N entries)` with the new count. Then open `public/log/<name>/index.html` to look at the page.
2. Commit only the files in `log/`. Leave `public/` out, because Vercel builds it.
3. Use one commit per entry, with a message like `Logbook: Rounding Lindesnes`.
4. Push to `master`.
5. After about two minutes, check that `https://sy-alizee.vercel.app/log/<name>/` loads.
