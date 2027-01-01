import assert from "node:assert/strict";
import test from "node:test";
import { loadBuiltStyles } from "./built-css.mjs";
import { assertDeclaration, pages, readExport } from "./helpers.mjs";

test("the blog lists Medium posts newest first with Medium titles, short months, and read times", async () => {
    const page = await readExport("blog.html");
    const html = page.slice(page.indexOf('class="article-list"'), page.indexOf("</ul>", page.indexOf('class="article-list"')));
    const text = html.replace(/<[^>]+>/g, "\n");
    const titles = [...html.matchAll(/<h2><a href="https:\/\/medium\.com\/@malcolmshi123\/[^"]+" target="_blank" rel="noopener">([^<]+)<\/a><\/h2>/g)].map((match) => match[1]);

    assert.deepEqual(titles.slice(-2), ["Running Thoughts", "my testimony"]);
    assert.doesNotMatch(html, /my testimony!/);
    assert.match(text, /Nov 18, 2026/);
    assert.match(text, /Nov 26, 2024/);
    assert.match(html, /<p class="article-meta">A Short Devo · 5 min<\/p><p class="article-date"><time[^>]*>Nov 18, 2026<\/time><\/p>/);
    assert.match(html, /<p class="article-meta">the extended version · 6 min<\/p><p class="article-date"><time[^>]*>Nov 26, 2024<\/time><\/p>/);
    assert.doesNotMatch(html, /article-duration/);
    assert.doesNotMatch(text, /min read/);
    assert.doesNotMatch(text, /November/);
});

test("each blog post is one link: its title, stretched over the whole post, without mentioning Medium", async () => {
    const page = await readExport("blog.html");
    const html = page.slice(page.indexOf('class="article-list"'), page.indexOf("</ul>", page.indexOf('class="article-list"')));
    const posts = html.split("<li>").slice(1);

    assert.ok(posts.length >= 2);
    for (const post of posts) {
        assert.equal([...post.matchAll(/<a /g)].length, 1, post);
    }
    assert.doesNotMatch(html, /article-link|Medium ·|on Medium/);
    const styles = await loadBuiltStyles();
    assertDeclaration(styles, ".article-list article", "position", "relative");
    assertDeclaration(styles, ".article-list h2 a::after", "inset", "0");
});

test("each blog post shows its Medium preview image", async () => {
    const page = await readExport("blog.html");
    const html = page.slice(page.indexOf('class="article-list"'), page.indexOf("</ul>", page.indexOf('class="article-list"')));
    const posts = html.split("<li>").slice(1);

    assert.ok(posts.length >= 2);
    for (const post of posts) {
        const image = post.match(/<img class="article-image"[^>]*>/)[0];
        assert.match(image, /src="https:\/\/miro\.medium\.com\/v2\/resize:fit:440\/[^"]+"/);
        assert.match(image, /srcSet="[^"]+ 440w, [^"]+resize:fit:880\/[^"]+ 880w"/i);
        assert.match(image, /sizes="\(max-width: 600px\) 100vw, 220px"/);
        assert.match(image, /alt=""/);
        assert.doesNotMatch(image, /loading="lazy"/);
    }
    assert.doesNotMatch(html, /_\/stat/);
});

test("blog thumbnail borders fade with the theme instead of jumping", async () => {
    const styles = await loadBuiltStyles();

    assertDeclaration(styles, ".article-with-image .article-image", "transition", "border-color var(--theme-fade), background-color var(--theme-fade)");
});

test("the one-screen blog spends its spare height above the heading, so the heading sits where other pages' does", async () => {
    const styles = await loadBuiltStyles();
    assertDeclaration(styles, "body:has(.fit-screen) .main-content", "display", "flex");
    assertDeclaration(styles, "body:has(.fit-screen) .main-content::before", "flex", "1 0 0");
    assertDeclaration(styles, "body:has(.fit-screen) .main-content::before", "max-height", /^max\(0,.*clamp\(40px,6vw,88px\)/);
});
