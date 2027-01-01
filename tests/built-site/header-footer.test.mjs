import assert from "node:assert/strict";
import test from "node:test";
import { loadBuiltStyles } from "./built-css.mjs";
import { assertDeclaration, declares, pages, readExport } from "./helpers.mjs";

test("every page footer carries Psalm 34:8", async () => {
    for (const page of pages) {
        const html = await readExport(page);

        assert.match(html.replace(/<[^>]+>/g, ""), /“Oh, taste and see that the LORD is good!” Psalm 34:8/, page);
    }
});

test("every page footer has labeled LinkedIn, GitHub, and resume icons", async () => {
    for (const page of pages) {
        const html = await readExport(page);
        const footer = html.slice(html.indexOf("<footer"));

        for (const [href, label] of [
            ["https://linkedin.com/in/malcolm-shi", "LinkedIn"],
            ["https://github.com/malcolmshi123", "GitHub"],
            ["/resume.pdf", "Resume (PDF)"],
        ]) {
            const link = footer.match(new RegExp(`<a href="${href}"[^>]*aria-label="${label.replace(/[()]/g, "\\$&")}"[^>]*>([\\s\\S]*?)</a>`));

            assert.ok(link, `${page}: footer ${label} link is missing`);
            assert.match(link[1], /^<svg[^>]*aria-hidden="true"/, `${page}: footer ${label} link has no icon`);
        }
    }
});

test("the header keeps the wordmark and the footer shows a copyright notice instead", async () => {
    for (const page of pages) {
        const html = await readExport(page);
        const footer = html.slice(html.indexOf("<footer"), html.indexOf("</footer>"));

        assert.match(html, /<a class="wordmark"[^>]*>Malcolm Shi\.<\/a>/, page);
        assert.match(footer, /<p class="site-footer-copyright">© \d{4} Malcolm Shi<\/p>/, page);
        assert.doesNotMatch(footer, /Malcolm Shi\./, page);
    }
});

test("nav, theme toggle, and touch hovers follow the motion polish rules", async () => {
    const styles = await loadBuiltStyles();

    assert.ok(!declares(styles, (item) => item.selector === ".site-navigation a" && item.property.startsWith("border-bottom")));
    assertDeclaration(styles, ".site-navigation a[aria-current=page]::after", "opacity", "1");
    assert.ok(!styles.rules.some((rule) => rule.selector.includes(".theme-toggle:hover .theme-toggle-sun")));
    assert.ok(styles.rules.some((rule) => rule.selector.includes("[data-theme-switching]")));
    assert.ok(styles.hasRule(".photo-stack-button:hover .photo-stack-card[data-slot=0]", "@media (hover: hover) and (pointer: fine)"));
    assert.ok(styles.value(":root", "--field-border"));
});

test("the header tabs in the order it reads, and buttons and the phone menu give motion feedback", async () => {
    const header = (await readExport("index.html")).match(/<header class="site-header"[\s\S]*?<\/header>/)[0];
    const positions = ['class="wordmark"', 'class="menu-toggle"', 'class="site-navigation"', 'class="theme-toggle'].map((marker) => header.indexOf(marker));
    assert.ok(positions.every((position) => position >= 0), positions.join());
    assert.deepEqual([...positions].sort((a, b) => a - b), positions);

    const styles = await loadBuiltStyles();
    assertDeclaration(styles, ".theme-toggle:active", "transform", "scale(0.97)");
    assertDeclaration(styles, ".menu-toggle:active", "transform", "scale(0.97)");
    assertDeclaration(styles, ".contact-form button:active:not(:disabled)", "transform", "scale(0.97)");
    assertDeclaration(styles, ".site-navigation[data-open=true]", "opacity", "0", "@media (max-width: 760px) @starting-style");
    assert.ok(!declares(styles, (item) => item.property === "--sun-disc" || item.value.includes("--sun-disc")));
    assertDeclaration(styles, ".theme-toggle-sun", "fill", "var(--sun)");
});

test("the header stays at the top while a page scrolls, and never covers what has focus", async () => {
    const styles = await loadBuiltStyles();

    assertDeclaration(styles, ".site-header", "position", "sticky");
    assertDeclaration(styles, ".site-header", "position", "static", "@media (max-height: 340px)");
    assertDeclaration(styles, "html", "scroll-padding-top", "108px");
});

test("polish: footer verse reads at meta size, icon links are 44px targets, and cards keep an edge at night", async () => {
    const styles = await loadBuiltStyles();
    assertDeclaration(styles, ".site-footer-verse", "font-size", "15px");
    assertDeclaration(styles, ".site-footer-links a", "min-width", "44px");
    assertDeclaration(styles, ".site-footer-links a", "min-height", "44px");
    assert.ok(styles.value(":root", "--card-edge"));
    assert.ok(styles.value(":root[data-theme=dark]", "--card-edge"));
    assert.notEqual(styles.value(":root", "--card-edge"), styles.value(":root[data-theme=dark]", "--card-edge"));
    for (const card of [".greeting-portrait", ".photo-stack-card"]) {
        assertDeclaration(styles, card, "box-shadow", /^0 0 0 1px var\(--card-edge\),/);
    }
});

test("every page's header has the same spacing, and the contact status keeps its gap below the button", async () => {
    const styles = await loadBuiltStyles();
    assertDeclaration(styles, ".site-header", "padding-block", "28px");
    assert.ok(!declares(styles, (item) => item.selector.startsWith("body:has(") && item.selector.endsWith(".site-header") && item.property === "padding-block"));
    assertDeclaration(styles, ".contact-form .contact-status", "margin", "16px 0 0");
});

test("every page shares one phone footer: two rows, with the verse on one line and full-size tap targets", async () => {
    const styles = await loadBuiltStyles();
    const phone = "@media (max-width: 760px)";

    assertDeclaration(styles, ".site-footer-verse", "grid-area", /^1\/1\/(auto|2)\/-1$/, phone);
    assertDeclaration(styles, ".site-footer-verse", "font-size", "clamp(12px, 3.6vw, 15px)", phone);
    assertDeclaration(styles, ".site-footer-links a", "min-height", "44px");

    const homeOnly = styles.declarations.filter((item) => item.within.includes("760px") && item.selector.includes("body:has(.home)") && item.selector.includes(".site-footer"));
    assert.deepEqual(homeOnly.map((item) => item.property), ["padding-top"]);
    assertDeclaration(styles, ".site-footer-verse", "text-align", "center", "@media (max-width: 760px)");
    assertDeclaration(styles, ":root[data-scene=on] body:not(:has(.home,.photos-page)) .site-footer-verse", "text-align", "center", "@media (orientation:landscape),(min-width:1025px)");
});
