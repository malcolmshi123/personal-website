import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import test from "node:test";
import { loadBuiltStyles } from "./built-css.mjs";
import { assertDeclaration, pages, readExport } from "./helpers.mjs";

test("the about page is gone from the export and the navigation", async () => {
    const html = await readExport("index.html");

    await assert.rejects(readFile(new URL("../../out/about/index.html", import.meta.url)));
    assert.doesNotMatch(html, /href="\/about\/"/);
});

test("page introductions use the new wording", async () => {
    assert.match(await readExport("projects.html"), /class="introduction">LLM inference benchmarks, a Lethal Company mod, and this site\.</);
    assert.match(await readExport("blog.html"), /class="introduction">I post on Medium!</);
    assert.match(await readExport("contact.html"), /class="introduction">Let’s get in touch!</);
});

test("the projects, blog, and gallery pages never call their contents things", async () => {
    for (const page of ["projects.html", "blog.html", "photos.html"]) {
        assert.doesNotMatch(await readExport(page), /things I/i, page);
    }
});

test("resume links open the PDF in the browser instead of downloading it", async () => {
    for (const page of pages) {
        const html = await readExport(page);

        assert.doesNotMatch(html, /<a[^>]*href="\/resume\.pdf"[^>]*download/, page);
    }
});

test("motion only runs during the intro and stops for reduced motion", async () => {
    const styles = await loadBuiltStyles();

    assert.ok(styles.rules.some((rule) => rule.selector.startsWith(":root[data-intro=play] .greeting-line")));
    assert.ok(styles.hasKeyframes("greeting-rise"));
    assert.ok(styles.hasKeyframes("hill-breathe"));
    assertDeclaration(styles, "*", "animation", "none !important", "@media (prefers-reduced-motion: reduce)");
});

test("every page links the M. favicon and the iPhone home screen icon", async () => {
    for (const page of pages) {
        const html = await readExport(page);
        const head = html.slice(0, html.indexOf("</head>"));

        assert.match(head, /<link rel="icon" href="\/icon\.svg[^"]*"[^>]*type="image\/svg\+xml"/, page);
        assert.match(head, /<link rel="apple-touch-icon" href="\/apple-icon\.png[^"]*"/, page);
    }

    const svg = await readFile(new URL("../../out/icon.svg", import.meta.url), "utf8");

    assert.match(svg, /fill="#e9dcc5"/);
    assert.match(svg, /fill="#1b1712"/);
    assert.match(svg, /fill="#944124"/);

    const darkSvg = await readFile(new URL("../../out/icon-dark.svg", import.meta.url), "utf8");

    assert.match(darkSvg, /fill="#1b1712"/);
    assert.match(darkSvg, /fill="#df937a"/);
    await readFile(new URL("../../out/apple-icon.png", import.meta.url));
});

test("no content is hidden with inline opacity styles", async () => {
    const html = await readExport("index.html");

    assert.doesNotMatch(html, /opacity:\s*0[;"]/);
});

test("no link on any page ends in a slash, apart from the home link and ESV verses", async () => {
    for (const page of pages) {
        const html = await readExport(page);
        const urls = [
            ...[...html.matchAll(/<a[^>]*\shref="([^"]+)"/g)].map((match) => match[1]),
            ...[...html.matchAll(/<link rel="canonical" href="([^"]+)"/g)].map((match) => match[1]),
            ...[...html.matchAll(/<meta property="og:url" content="([^"]+)"/g)].map((match) => match[1]),
        ];
        const slashed = urls.filter((url) => url.endsWith("/") && url !== "/" && !url.startsWith("https://www.esv.org/"));

        assert.ok(urls.length > 0, page);
        assert.deepEqual(slashed, [], page);
    }
});

test("the missing page uses the site's own colors", async () => {
    const html = await readExport("404.html");

    assert.match(html, /<h1>404<\/h1>/);
    assert.match(html, /This page could not be found\./);
    assert.ok(!html.includes("background:#fff"));
});

test("the sitemap lists the homepage and every page in the navigation", async () => {
    const xml = await readFile(new URL("../../out/sitemap.xml", import.meta.url), "utf8");
    const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);

    assert.deepEqual(urls.sort(), [
        "https://malcolmshi.ca",
        "https://malcolmshi.ca/blog",
        "https://malcolmshi.ca/contact",
        "https://malcolmshi.ca/gospel",
        "https://malcolmshi.ca/photos",
        "https://malcolmshi.ca/projects",
        "https://malcolmshi.ca/work",
    ]);
});

test("links that leave the site, and the resume PDF, open in a new tab while page links stay put", async () => {
    const pages = (await readdir(new URL("../../out/", import.meta.url))).filter((name) => name.endsWith(".html"));
    let outbound = 0;

    for (const page of pages) {
        const html = await readExport(page);
        for (const [tag, href] of html.matchAll(/<a\b[^>]*\bhref="([^"]*)"[^>]*>/g)) {
            if (/^https?:|\.pdf$/.test(href)) {
                outbound += 1;
                assert.match(tag, /\btarget="_blank"/, `${page}: ${href}`);
                assert.match(tag, /\brel="noopener"/, `${page}: ${href}`);
            } else {
                assert.doesNotMatch(tag, /\btarget=/, `${page}: ${href}`);
            }
        }
    }
    assert.ok(outbound > 20, `found only ${outbound} outbound links`);
});

test("inner pages end close to the hill, and the short blog page fits one screen", async () => {
    const styles = await loadBuiltStyles();
    assertDeclaration(styles, ".page-content", "padding-block", "clamp(40px, 6vw, 88px) 0");
    assertDeclaration(styles, ".site-footer", "margin-top", "clamp(40px, 6vw, 72px)");
    assert.match(await readExport("blog.html"), /class="page-content reading-page fit-screen"/);
    assertDeclaration(styles, "body:has(.fit-screen) .site-footer", "margin-top", "0");
    assertDeclaration(styles, ".fit-screen h1", "font-size", /^min\(/);
});

test("link previews use the current card and describe it", async () => {
    const html = await readExport("index.html");
    assert.match(html, /<meta property="og:image:alt" content="Malcolm Shi and malcolmshi\.ca above a green hill with a cross on top\."/);
    assert.doesNotMatch(html, /Faith, engineering, writing, and photography/);
    const card = await readFile(new URL("../../out/social-card.png", import.meta.url));
    assert.equal(card.readUInt32BE(16), 1200);
    assert.equal(card.readUInt32BE(20), 630);
    const version = createHash("sha256").update(card).digest("hex").slice(0, 10);
    for (const name of ["og:image", "twitter:image"]) {
        const attribute = name.startsWith("og:") ? "property" : "name";
        assert.match(html, new RegExp(`<meta ${attribute}="${name}" content="https://malcolmshi\\.ca/social-card\\.png\\?v=${version}"`), name);
    }
});

test("images come in sizes close to how they're shown, so the browser never has to shrink a big file", async () => {
    const home = await readExport("index.html");
    const portrait = home.match(/<div class="greeting-portrait"><img[^>]*>/)[0];
    assert.match(portrait, /srcSet="\/photos\/portrait-160\.webp 160w, \/photos\/portrait-320\.webp 320w, \/photos\/portrait\.webp 400w"/);
    assert.match(portrait, /sizes="\(max-width: 760px\) 80px, 200px"/);
    const projects = await readExport("projects.html");
    for (const image of projects.match(/<img[^>]*class="project-image[^"]*"[^>]*>/g)) {
        const src = image.match(/src="\/projects\/([a-z-]+)\.webp"/)[1];
        assert.match(image, new RegExp(`srcSet="/projects/${src}-800\.webp 800w, /projects/${src}\.webp 1280w"`), src);
        await readFile(new URL(`../../out/projects/${src}-800.webp`, import.meta.url));
    }
    for (const width of [160, 320]) {
        await readFile(new URL(`../../out/photos/portrait-${width}.webp`, import.meta.url));
    }
});
