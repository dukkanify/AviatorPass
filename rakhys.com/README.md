# Rakhys clone

Static visual clone of the public pages on [rakhys.com](https://rakhys.com/) (Arabic RTL, with an English mirror). It is a separate app from AviatorPass. Nothing in this folder changes the AviatorPass routes, branding, or data.

## Run locally

From the repository root:

```bash
cd rakhys.com
npm run dev
```

On this machine that folder is `/workspace/rakhys.com`.

That starts a small static server with no dependencies on [http://127.0.0.1:4173/](http://127.0.0.1:4173/). `/` redirects to `/ar/`, the same way the live site does. English pages are under `/en/`.

Override the port with `PORT=4180 npm run dev`.

Regenerate HTML after editing `scripts/build.py` or `data/`:

```bash
python3 scripts/build.py
```

## Pages

| Path                                                                     | Page                                                     |
| ------------------------------------------------------------------------ | -------------------------------------------------------- |
| `/ar/` and `/en/`                                                        | Home                                                     |
| `/ar/products/` and `/en/products/`                                      | Product listing (local snapshot, filters in the browser) |
| `/ar/products/<slug>/`                                                   | Product detail for each snapshot item                    |
| `/ar/stores/` and `/en/stores/`                                          | Stores                                                   |
| `/ar/about/`, `/faq/`, `/contact/`, `/download/`, `/privacy/`, `/terms/` | Content pages, also in English                           |

Search, category chips, and the departments menu stay inside this clone. The contact form and sign-in dialog do not submit anywhere. The Rashed chat replies locally and does not call the live assistant.

## What this is not

- Not the full catalog (the live site lists on the order of 180,000 products across many sitemap files).
- Not connected to Rakhys price, account, or chat APIs.
- Store and brand counts on the filters are the numbers captured from the live page. Filtering only searches the local snapshot.
