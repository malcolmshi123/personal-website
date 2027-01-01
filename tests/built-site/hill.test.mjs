import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { loadBuiltStyles } from "./built-css.mjs";
import { assertDeclaration, declares, pages, readExport } from "./helpers.mjs";

test("the tabs fold into a menu while the hill is on, and it opens without moving the page", async () => {
    const styles = await loadBuiltStyles();
    const hillOn = ":root[data-scene=\"on\"]";

    assertDeclaration(styles, ".menu-toggle", "display", "none");
    assertDeclaration(styles, `${hillOn} .menu-toggle`, "display", "inline-flex");
    assertDeclaration(styles, `${hillOn} .site-navigation`, "position", "absolute");
    assertDeclaration(styles, `${hillOn} .site-navigation[data-open=false]`, "display", "none");
    assertDeclaration(styles, `${hillOn} .site-navigation`, "backdrop-filter", "blur(14px)");
    assert.match(styles.value(`${hillOn} .site-navigation`, "background"), /var\(--sky\) 80%/);
});

test("the small sun is beside the name on every page, the homepage included", async () => {
    const styles = await loadBuiltStyles();

    for (const page of pages) {
        const html = await readExport(page);
        assert.match(html, /<div class="site-brand"><a class="wordmark"[^>]*>Malcolm Shi\.<\/a><button class="theme-toggle"/, page);
    }

    const hiding = styles.declarations.filter((item) => item.selector.endsWith(".theme-toggle") && item.property === "display" && item.value === "none");
    assert.deepEqual(hiding.map((item) => item.selector), [":root:not([data-theme]) .theme-toggle"]);
});

test("the patches of sky behind the header follow the hill's sky, and start in line with the name", async () => {
    const styles = await loadBuiltStyles();
    const patch = ":root[data-scene=\"on\"] body:not(:has(.home,.photos-page)) .site-brand::before";

    assertDeclaration(styles, patch, "background-color", "var(--hill-sky,var(--sky))");
    assertDeclaration(styles, ":root[data-scene=\"on\"] body:not(:has(.home)) .menu-toggle", "background", "var(--hill-sky,var(--sky))");
    assertDeclaration(styles, ":root[data-scene=\"on\"] body:not(:has(.photos-page)) .site-brand::before", "inset", "-4px -12px -4px 0");
});

test("the hill keeps its size when a phone's address bar slides away", async () => {
    const styles = await loadBuiltStyles();
    const canvas = ":root[data-scene=\"on\"] .hill-canvas";

    assertDeclaration(styles, canvas, "height", "100lvh");
    assertDeclaration(styles, canvas, "min-height", "100svh");
});

test("the homepage ships its links and an empty canvas, and the 3D hill only shows once the boot script turns it on", async () => {
    const html = await readExport("index.html");
    const styles = await loadBuiltStyles();

    assert.match(html, /<canvas class="hill-canvas" aria-hidden="true"><\/canvas>/);
    assert.doesNotMatch(html, /data-scene="on"/);
    assertDeclaration(styles, ".hill-canvas", "display", "none");
    assertDeclaration(styles, ":root[data-scene=\"on\"] .hill-canvas", "display", "block");
    assertDeclaration(styles, ":root[data-scene=\"on\"] .home-ground", "display", "none");
});

test("the 3D library stays out of the homepage's first scripts", async () => {
    const html = await readExport("index.html");
    const scripts = [...html.matchAll(/<script[^>]*src="\/([^"]+\.js)[^"]*"/g)].map((match) => match[1]);

    assert.ok(scripts.length > 0);
    for (const script of scripts) {
        assert.doesNotMatch(await readFile(new URL(`../../out/${script}`, import.meta.url), "utf8"), /WebGLRenderer/, script);
    }
});

test("the 3D homepage gives the sunset more time, except under reduced motion", async () => {
    const styles = await loadBuiltStyles();
    const fades = styles.declarations.filter((declaration) => declaration.property === "--theme-fade" && declaration.selector.includes("data-scene"));

    assert.equal(fades.length, 1);
    assert.match(fades[0].within, /prefers-reduced-motion:\s*no-preference/);
});

test("the big sun is a real button for keyboards and screen readers, after the hill's links", async () => {
    const html = await readExport("index.html");
    const styles = await loadBuiltStyles();
    const button = html.match(/<button[^>]*class="sky-button"[^>]*>/)[0];

    assert.match(button, /aria-label="Switch theme"/);
    assert.doesNotMatch(button, /tabindex|aria-hidden/i);
    assert.ok(html.indexOf('class="sky-button"') > html.lastIndexOf('class="hill-label"'));
    assertDeclaration(styles, ".sky-button", "display", "none");
    assertDeclaration(styles, ":root[data-scene=\"on\"] .hill-canvas[data-ready]~.sky-button", "z-index", "1");
    assertDeclaration(styles, ".site-header", "z-index", "5");
});

test("each object on the hill has a real link, in the order of the navigation, after the greeting", async () => {
    const html = await readExport("index.html");
    const styles = await loadBuiltStyles();
    const labels = html.match(/<nav class="hill-labels" aria-label="Around the site">([\s\S]*?)<\/nav>/);

    assert.ok(labels, "hill labels are missing");
    assert.deepEqual([...labels[1].matchAll(/<a[^>]*href="([^"]+)"[^>]*>([^<]+)<\/a>/g)].map((match) => [match[1], match[2]]), [
        ["/gospel", "The Good News"],
        ["/work", "Experience"],
        ["/projects", "Projects"],
        ["/blog", "Blog"],
        ["/photos", "Gallery"],
        ["/contact", "Contact"],
    ]);
    assert.ok(html.indexOf('class="greeting"') < html.indexOf('class="hill-labels"'));
    assertDeclaration(styles, ".hill-labels", "display", "none");
});

test("the hill's canvas is on every page so it stays loaded, but its links are only on the homepage", async () => {
    for (const page of pages) {
        const html = await readExport(page);

        assert.equal(html.split('<canvas class="hill-canvas"').length, 2, page);
        assert.equal(html.includes('class="hill-labels"'), page === "index.html", page);
        assert.equal(html.includes('class="sky-button"'), page === "index.html", page);
    }
});

test("every page except the homepage has a link back to the hill, hidden unless the hill is on", async () => {
    const styles = await loadBuiltStyles();

    for (const page of pages) {
        const html = await readExport(page);
        const link = html.match(/<a class="sheet-close" href="\/"><svg[^>]*aria-hidden="true"[\s\S]*?<\/svg>Back<\/a>/);

        assert.equal(link !== null, page !== "index.html", page);
    }
    assertDeclaration(styles, ".sheet-close", "display", "none");
    assertDeclaration(styles, ":root[data-scene=\"on\"] body:not(:has(.home)) .sheet-close", "display", "flex");
});

test("every page starts downloading the 3D code right away, except on tiny screens", async () => {
    for (const page of pages) {
        const links = (await readExport(page)).match(/<link rel="preload" as="script"[^>]*media="not [^>]*>/g);

        assert.equal(links?.length, 1, page);
        assert.match(links[0], /fetchpriority="low"/, page);
        const chunk = links[0].match(/href="\/([^"]+)"/)[1];
        assert.match(await readExport(chunk), /THREE\.WebGLRenderer/, page);
    }
});

test("enlarged photos have a blurred background, and grow from the clothesline without fading in as well", async () => {
    const styles = await loadBuiltStyles();

    assert.match(styles.value(".photo-viewer::backdrop", "background"), /var\(--sky,\s?#e9dcc5\) 80%/);
    assertDeclaration(styles, ".photo-viewer[data-grows]", "transition", "none");
    assertDeclaration(styles, ".hill-photo", "cursor", "zoom-in");
    assert.ok((await readExport("index.html")).includes('<section class="hill-photos" aria-label="Photos on the clothesline">'));
});

test("the sheet is one 80% layer with blur", async () => {
    const styles = await loadBuiltStyles();
    const sheet = ":root[data-scene=\"on\"] body:not(:has(.home))::before";

    assertDeclaration(styles, sheet, "backdrop-filter", "blur(14px)");
    assert.match(styles.value(sheet, "background"), /var\(--sky\) 80%/);
});

test("pages draw a hidden copy of the portrait's look early, so closing them doesn't freeze", async () => {
    const styles = await loadBuiltStyles();
    const early = ":root[data-scene=\"on\"]:not(:has(.home))::after";

    for (const property of ["border-radius", "box-shadow"]) {
        assert.equal(styles.value(early, property), styles.value(".greeting-portrait", property), property);
    }
    assertDeclaration(styles, early, "z-index", "-3");
});

test("the Gallery's sheet covers the whole screen at 90%", async () => {
    const styles = await loadBuiltStyles();
    const { fullSheetPath } = await import("../../src/lib/sheet.ts");
    const gallery = ":root[data-scene=\"on\"] body:has(.photos-page)";

    assertDeclaration(styles, `${gallery}::before`, "inset", "0");
    assert.match(styles.value(`${gallery}::before`, "background"), /var\(--sky\) 90%/);
    assertDeclaration(styles, `${gallery} .main-content`, "width", "auto");

    for (const page of pages) {
        const html = await readExport(page);
        assert.equal(/class="[^"]*\bphotos-page\b/.test(html), page === `${fullSheetPath.slice(1)}.html`, page);
    }
});

test("pages only slide while the hill is on, since the flat site has no sheet", async () => {
    const styles = await loadBuiltStyles();

    assert.ok(declares(styles, (item) => item.selector.includes("data-sheet")));
    assert.ok(!declares(styles, (item) => item.selector.includes("data-sheet") && !item.selector.includes("[data-scene=on]")));
});

test("the sheet's numbers match between the CSS and the scene", async () => {
    const styles = await loadBuiltStyles();
    const { bottomSheetQuery, bottomSheetTop, sheetOpeningMs } = await import("../../src/lib/sheet.ts");
    const body = ":root[data-scene=\"on\"] body";

    assertDeclaration(styles, body, "--sheet-top", `${bottomSheetTop * 100}svh`, `@media ${bottomSheetQuery}`);
    assert.match(styles.value(":root[data-scene=\"on\"][data-sheet=\"opening\"] body::before", "animation"), new RegExp(`\\b${sheetOpeningMs}ms`));
});
