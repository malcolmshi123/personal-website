# Personal website

Malcolm Shi's personal site, live at https://malcolmshi.ca. It's a Next.js App
Router site in TypeScript, exported as static pages and hosted on Vercel.

## How it's built

The build writes static HTML, CSS, and JavaScript to `out/`, and Vercel serves
that folder (`vercel.json` runs `npm run build`). It needs Node.js 22.18 or newer,
since the unit tests and the Thunderstore build step load TypeScript directly.
Headings use Lora and body text uses Hanken Grotesk, both loaded with `next/font`,
which downloads them at build time and serves them from the site itself.

On Windows, Next.js puts some prefetch files in the wrong folders, which breaks
page navigation once deployed. The build moves them back, and does nothing if
they're already right. Run `npm run test:export` to check it.

The site has one server-side piece: `api/thunderstore.mjs`, a Vercel Function that
fetches the GojoBracken download count for the Projects page, since Thunderstore
doesn't let browsers on other sites call its API. The build also saves a count
with `scripts/fetch-thunderstore.mjs`. If Thunderstore is down, it uses the one in
`src/content/thunderstore-fallback.json`.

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

Blog posts come from the Medium feed at build time (`npm run blog:fetch`), or from
`src/content/blog-fallback.json` if Medium is down. New posts show up on their own,
since a GitHub Action (`.github/workflows/refresh-blog.yml`) rebuilds the site on
Vercel every day at 13:00 UTC using the `VERCEL_DEPLOY_HOOK` secret.

The contact form posts to Formspree and opens its response page. The email it goes
to is set in the Formspree dashboard, not in this repo.

The resume at `public/resume.pdf` is linked from the Experience page, the Contact
page, and every footer. It's compiled from `resume/main.tex` with phone and email
removed. To update it, recompile that file and replace the PDF, but keep the
private original. Then check the new PDF's text and links for contact info, and
make sure it still looks right.
