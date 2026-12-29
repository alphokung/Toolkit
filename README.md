# Toolkit

Small web tools that work on both mobile and desktop. The interface is in Thai.

Live site: https://toolkit-bh7.pages.dev/

## Tools

| Tool | Path | What it does |
| --- | --- | --- |
| หารค่าข้าว (bill splitter) | [`harntung/`](harntung/) | Splits a shared meal by household, including a separate split for drinks, shows who should transfer how much to whom, and saves the summary as images. Data stays in the browser (`localStorage`). |
| การ์ดฝึกฝนการฟัง (listening cards) | [`card/listening/`](card/listening/) | 60 flashcards for ages 5–8. Read a sentence aloud (or let the device speak it), ask four questions, and tap a question to reveal its answer. All answers are listed on [`review.html`](card/listening/review.html). |
| PromptPay QR | [`promptpay/`](promptpay/) | Creates a PromptPay (Thai QR Payment) image from a phone number, national ID or e-Wallet ID, with an optional amount and name. |
| ทอยลูกเต๋า (dice roller) | [`dice/`](dice/) | Rolls 1–6 3D dice. Tap, press Space, shake the mouse over the tray, or shake a phone. Has sound, four dice colors and a roll history. Results use `crypto.getRandomValues`. |
| ต่อภาพแคปจอ (screenshot stitcher) | [`stitch/`](stitch/) | Merges several phone screenshots into one image. Finds the overlap between scrolling screenshots and cuts it out, with manual seam adjustment, or places images in a column or row. Saves PNG or JPG. Images never leave the browser. |

A PromptPay share link carries the ID, amount and name in its URL, so only send it to people who should see them.

## Project structure

```
index.html          Home page listing the tools
harntung/
  index.html        Bill splitter
  app.js            Logic and rendering
  style.css         Styles
card/listening/
  index.html        Flashcards
  review.html       All questions and answers
  cards.json        Card data
  style.css         Styles for both pages
promptpay/
  index.html        QR generator
  payload.js        PromptPay (EMVCo) payload builder
  qrcode.js         QR code library
dice/
  index.html        Dice roller (single file)
stitch/
  index.html        Screenshot stitcher
  app.js            Image list, preview and export
  match.js          Overlap detection
  style.css         Styles
assets/             Shared stylesheet and Anuphan font files
_media/             Favicons and social share (Open Graph) images
CLAUDE.md           Project rules: font and icons
```

Plain HTML, CSS and JavaScript. There is no build step and nothing to install.

## Run locally

From the repository root:

```bash
python3 -m http.server 8765 --bind 127.0.0.1
```

Then open http://127.0.0.1:8765/.

Use a server rather than opening the files directly: the listening cards load `cards.json` with `fetch`, which browsers block on `file://`.

## Editing

### Add a tool to the home page

Add an entry to the `tools` array in [`index.html`](index.html):

```js
{
  icon: 'calculate',
  name: 'Tool name',
  description: 'One line about it',
  href: 'my-tool/',
  color: 'linear-gradient(135deg, #ff8a3d, #f0506e)'
}
```

`icon` is a [Material Symbols](https://fonts.google.com/icons) name; add it to `icon_names` in the font link too. All pages use the Anuphan font and Material Symbols instead of emoji; see [`CLAUDE.md`](CLAUDE.md).

### Add or change listening cards

Edit [`card/listening/cards.json`](card/listening/cards.json). Both pages read from it.

```json
{
  "time": "ตอนเช้า",
  "sentence": "ย่ามาเดินเล่นที่สวนสาธารณะ",
  "questions": [
    { "q": "ใครกำลังเดินเล่น?", "a": "ย่า" }
  ]
}
```

Give each card four questions, and order them so that an earlier question does not give away a later answer. If the number of cards changes, update the "60 ใบ" text in the meta descriptions in `card/listening/index.html`.

## Deployment

Pushing to `main` deploys to Cloudflare Pages, so a push goes live immediately.

## Credits

- [QR Code Generator](http://www.d-project.com/) by Kazuhiko Arase, MIT License
- [Anuphan](https://github.com/cadsondemak/Anuphan) font, SIL Open Font License 1.1
- [Material Symbols](https://fonts.google.com/icons) by Google, Apache License 2.0
- "QR Code" is a registered trademark of DENSO WAVE INCORPORATED
