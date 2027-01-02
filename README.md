# Personal website

Malcolm Shi's personal site, live at https://malcolmshi.ca. The homepage is a small
3D hill, and each object on it opens a page. It's a Next.js App Router site in
TypeScript, exported as static pages and hosted on Vercel.

<a href="https://malcolmshi.ca">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="public/projects/personal-website.webp">
    <img src="assets/theme-toggle.webp" alt="The homepage hill going from day to night and back as the theme toggle is clicked" width="960">
  </picture>
</a>

## Running it

You need Node.js 22.18 or newer, since the unit tests and some build steps load
TypeScript directly.

```sh
npm install
npm run dev
```

| Command | What it does |
| --- | --- |
| `npm run build` | Builds the site into `out/` |
| `npm test` | Runs the unit tests |
| `npm run test:html` | Checks the built pages, so build first |
| `npm run typecheck` | Checks the types |
| `npm run photos` | Turns the originals in `photo-inbox/` into the Gallery's photos, with location data removed |
| `npm run site-screenshots` | Retakes the pictures of the homepage and the recording above, so build first |
| `npm run social-card` | Redraws the image people see when the link is shared |

If the hill changes, run `site-screenshots`, then `social-card`, then build again.

## Where things are

| Folder | What's in it |
| --- | --- |
| `src/app/` | The pages |
| `src/components/` | The parts pages are made of, like the header and the photo viewer |
| `src/content/` | The wording, links and photo list |
| `src/scene/` | The 3D hill |
| `src/styles/` | The CSS, one file per part of the site |
| `src/lib/` | Small helpers, like the theme switch |
| `api/` | The download count for the Projects page |
| `scripts/` | Build steps, and the commands above |
| `tests/` | Unit tests. `tests/built-site/` checks the built pages, one file per page or topic |
| `assets/`, `resume/` | Sources for the link preview image and the resume, and the recording above |

## The hill

The scene is in `src/scene/`, drawn with [three.js](https://threejs.org).
`hill-scene.ts` puts everything together, `models.ts` and `gallery-cards.ts` have
the objects, and `hill.ts` sets where they go on each screen size. Every object is
built in code from simple shapes, so there are no 3D model files.

- The hill stays loaded as you move around the site. Opening a page moves the
  camera to its object, and the page slides in over the hill.
- Switching to the dark theme plays a sunset. You can click the sun to switch too.
- It only draws while something is moving, so a still hill uses almost no power.
- Without WebGL 2, or on a very small screen, the site shows a flat homepage with
  normal links. Without JavaScript, the text and links still work.

The 3D code is about 150 KB compressed and loads separately from the page. After
each build, `scripts/preload-scene.mjs` adds a link to every page so the browser
starts downloading it early.

## How it's built

The build writes static HTML, CSS, and JavaScript to `out/`, and Vercel serves that
folder (`vercel.json` runs `npm run build`). Headings use Lora and body text uses
Hanken Grotesk. `next/font` downloads both at build time, and the site serves them
itself.

On Windows, Next.js puts some prefetch files in the wrong folders, which breaks page
navigation once deployed. The build moves any misplaced files back, and `npm test`
checks that step.

The site has one server-side piece: `api/thunderstore.mjs`, a Vercel Function that
gets the GojoBracken download count for the Projects page. Thunderstore doesn't let
browsers on other sites call its API, so the page can't ask for it directly. The
build also saves a count with `scripts/fetch-thunderstore.mjs`, or uses the one in
`src/content/thunderstore-fallback.json` if Thunderstore is down.

## Pages and content

Page wording lives in `src/content/`:

| Page | Path | Content |
| --- | --- | --- |
| Home | `/` | `src/app/page.tsx`, and `home.ts` for the flat version's links |
| The Good News | `/gospel` | `gospel.ts` |
| Experience | `/work` | `work.ts` |
| Projects | `/projects` | `projects.ts` |
| Blog | `/blog` | Medium feed, see below |
| Gallery | `/photos` | `gallery.json`, from `npm run photos` |
| Contact | `/contact` | `contact.ts` |

The menu and the footer verse are in `site.ts`.

Blog posts come from the Medium feed at build time (`npm run blog:fetch`), or from
`src/content/blog-fallback.json` if Medium is down. A GitHub Action
(`.github/workflows/refresh-blog.yml`) rebuilds the site on Vercel every day at 13:00
UTC using the `VERCEL_DEPLOY_HOOK` secret, so new posts show up on their own.

The contact form posts to Formspree and opens its response page. The email it goes
to is set in the Formspree dashboard, not in this repo.

The resume at `public/resume.pdf` is linked from the Experience page, the Contact
page, and every footer. I compile it from `resume/main.tex` with my phone and email
removed. To update it, recompile that file and replace the PDF, but keep the private
original. Then check the new PDF's text and links for contact info, and make sure it
still looks right.
