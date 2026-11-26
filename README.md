# Personal website

Malcolm Shi's personal site, live at https://malcolmshi.ca. It's a Next.js App
Router site in TypeScript, exported as static pages and hosted on Vercel.

## How it's built

The build exports static HTML, CSS, and JavaScript to `out/`, and Vercel serves
that folder (`vercel.json` runs `npm run build`). It needs Node.js 22.18 or newer,
since the unit tests and the Thunderstore build step load TypeScript directly.
Headings use Lora and body text uses Hanken Grotesk, both loaded with `next/font`,
which downloads them at build time and serves them from the site itself.

The build also fixes nested prefetch filenames that Next.js produces on Windows,
so page navigation keeps working once deployed. On exports with correct filenames
this step changes nothing. Run `npm run test:export` to check it.

The site has one server-side piece: `api/thunderstore.mjs`, a Vercel Function that
fetches the GojoBracken download count for the Projects page, since Thunderstore
doesn't let browsers on other sites call its API. The build also saves a count
with `scripts/fetch-thunderstore.mjs`, and `src/content/thunderstore-fallback.json`
covers the case where Thunderstore is unreachable.

## Pages and content

Page wording lives in `src/content/`:

| Page | Path | Content |
| --- | --- | --- |
| Home | `/` | `home.ts` |
| The Good News | `/gospel` | `gospel.ts` |
| Experience | `/work` | `work.ts` |
| Projects | `/projects` | `projects.ts` |
| Blog | `/blog` | Medium feed, see below |
| Gallery | `/photos` | `gallery.json`, from `npm run photos` |
| Contact | `/contact` | `contact.ts` |

The navigation and the footer verse are in `site.ts`.

Blog posts come from the Medium feed at build time (`npm run blog:fetch`), with
`src/content/blog-fallback.json` as the offline fallback. A GitHub Action
(`.github/workflows/refresh-blog.yml`) triggers a Vercel rebuild every day at
13:00 UTC through the `VERCEL_DEPLOY_HOOK` secret, so new posts appear on their
own.

The contact form posts to Formspree and opens its response page. The receiving
email is managed in the Formspree dashboard and isn't in the site source.

The resume at `public/resume.pdf` is linked from the Experience page, the Contact
page, and every footer. It's compiled from `resume/main.tex` with phone and email
removed. Recompile that source and replace the PDF when updating it, keep the
private original, and check the PDF's text and link annotations as well as how it
looks.
