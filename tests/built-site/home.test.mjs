import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { loadBuiltStyles } from "./built-css.mjs";
import { assertDeclaration, declares, readExport } from "./helpers.mjs";

test("homepage HTML contains the greeting and description without JavaScript", async () => {
    const html = await readExport("index.html");

    const greeting = html.match(/<h1[^>]*class="greeting"[^>]*>([\s\S]*?)<\/h1>/);

    assert.ok(greeting, "greeting heading is missing");
    assert.equal(greeting[1].replace(/<[^>]+>/g, ""), "Hi, I’m Malcolm!");
    const description = html.match(/<p class="home-description">([\s\S]*?)<\/p>/);

    assert.ok(description, "homepage description is missing");
    assert.equal(description[1].replace(/<[^>]+>/g, ""), "I’m a computer engineering graduate from Waterloo. Have a look around!");
});

test("the homepage calls the work entry Experience", async () => {
    const html = await readExport("index.html");

    assert.match(html, /<h3>Experience<\/h3>/);
    assert.doesNotMatch(html, /<h3>Work<\/h3>/);
});

test("the homepage work entry says see more and names its destination for screen readers", async () => {
    const html = await readExport("index.html");

    assert.match(html, /href="\/work">View<span class="visually-hidden"> my experience<\/span><\/a>/);
});

test("the homepage greeting has the portrait photo beside it, outside the heading", async () => {
    const html = await readExport("index.html");

    assert.match(html, /<div class="greeting-row"><h1[^>]*class="greeting"[^>]*>[\s\S]*?<\/h1><div class="greeting-portrait"><img[^>]*src="\/photos\/portrait\.webp"[^>]*><\/div><\/div>/);
    assert.match(html, /<img[^>]*alt="Malcolm smiling in a suit outdoors"/);
    assert.doesNotMatch(html, /portrait coming soon/);
    await readFile(new URL("../../out/photos/portrait.webp", import.meta.url));
});

test("the homepage greeting is split into two lines that can rise in", async () => {
    const html = await readExport("index.html");

    assert.match(html, /<h1[^>]*class="greeting"[^>]*><span class="greeting-line"><span>Hi, I’m <\/span><\/span><span class="greeting-line"><span class="greeting-accent">Malcolm!<\/span><\/span><\/h1>/);
});

test("the homepage hero has no icon links of its own", async () => {
    const html = await readExport("index.html");
    const hero = html.slice(html.indexOf('class="home-hero"'), html.indexOf('class="home-ground'));

    assert.doesNotMatch(hero, /<a[^>]*>(?:(?!<\/a>)[\s\S])*<svg/);
    assert.doesNotMatch(hero, /link-icon/);
});

test("the homepage has no streamed greeting readout", async () => {
    const html = await readExport("index.html");

    assert.doesNotMatch(html, /greeting-readout|greeting-token/);
});

test("the homepage band ends after the featured entries without an extra link row", async () => {
    const html = await readExport("index.html");

    assert.doesNotMatch(html, /class="home-also"/);
});

test("the homepage hero links to the contact page", async () => {
    const html = await readExport("index.html");

    assert.match(html, /<a class="home-link" href="\/contact">Contact me<\/a>/);
});

test("the good news entry says read more and names its destination for screen readers", async () => {
    const html = await readExport("index.html");

    assert.match(html, /href="\/gospel">Read<span class="visually-hidden"> about the good news<\/span><\/a>/);
});

test("the homepage band lists Projects to the right of Experience", async () => {
    const html = await readExport("index.html");
    const titles = [...html.matchAll(/<li class="home-entry"><h3>([^<]+)<\/h3>/g)].map((match) => match[1]);
    assert.deepEqual(titles, ["The Good News", "Experience", "Projects"]);
    assert.match(html, /href="\/projects">Browse<span class="visually-hidden"> my projects<\/span><\/a>/);

    const styles = await loadBuiltStyles();
    assertDeclaration(styles, ".home-entries", "grid-template-columns", "repeat(3, minmax(0, 1fr))");
});

test("homepage entries reuse each page's own intro, and only Projects mentions LLM inference", async () => {
    const home = await readExport("index.html");
    const experience = "GPU performance and graphics at Huawei, plus earlier work in web apps, security, and testing.";
    assert.match(await readExport("work.html"), new RegExp(`class="introduction">${experience}<`));
    assert.match(home, new RegExp(`<h3>Experience</h3><p>${experience}</p>`));
    assert.match(home, /<h3>Projects<\/h3><p>LLM inference benchmarks, a Lethal Company mod, and this site\.<\/p>/);
    assert.equal(home.split("<h3>").filter((entry) => entry.includes("LLM inference")).length, 1);
});

test("the homepage band text scales with the screen height so three columns still fit one screen", async () => {
    const styles = await loadBuiltStyles();
    assertDeclaration(styles, ".home-entry p", "font-size", /^clamp\(.*svh/);
    assertDeclaration(styles, ".home-entry p", "line-height", "1.5");
});

test("the homepage description never drops below body size, and the phone deck starts at the left edge with the text", async () => {
    const styles = await loadBuiltStyles();
    assertDeclaration(styles, ".home-description", "font-size", /^clamp\(18px,/);
    const phone = "@media (max-width: 760px)";
    assertDeclaration(styles, ".home", "--stack-height", /^clamp\(200px,77vw,340px\)$/, phone);
    assertDeclaration(styles, ".photo-stack", "justify-self", "stretch", phone);
    assertDeclaration(styles, ".photo-stack", "text-align", "left", phone);
    assertDeclaration(styles, ".photo-stack-caption", "width", "auto", phone);
});

test("polish: band links share a row, text never strands one word, and the deck hint sits beside the caption", async () => {
    const styles = await loadBuiltStyles();
    assertDeclaration(styles, ".home-entry", "display", "flex");
    assertDeclaration(styles, ".home-entry", "flex-direction", "column");
    assertDeclaration(styles, ".home-entry a", "margin-top", "auto");
    assertDeclaration(styles, "p", "text-wrap", "pretty");
    assertDeclaration(styles, ".site-footer-copyright", "white-space", "nowrap");
    assertDeclaration(styles, ".deck-hint", "display", "inline-block");
    assertDeclaration(styles, ".photo-stack-name-end", "white-space", "nowrap");
    assertDeclaration(styles, ".site-footer-verse-reference", "white-space", "nowrap");
});

test("on tall screens the homepage's spare height is shared by the hero and the band, each centered in its share", async () => {
    const styles = await loadBuiltStyles();
    assertDeclaration(styles, ".home-hero", "flex", /^1( 1 0(%|px)?)?$/);
    assertDeclaration(styles, ".home-hero", "align-content", "center");
    assertDeclaration(styles, ".home-ground", "flex", "1 0 auto");
    assertDeclaration(styles, ".home-ground", "display", "flex");
    assertDeclaration(styles, ".home-ground-band", "flex", /^1( 1 0(%|px)?)?$/);
    assertDeclaration(styles, ".home-ground-band", "align-content", "center");
    assertDeclaration(styles, ".home-ground-inner", "width", "100%");
});

test("the cards keep a steady gap after the greeting text, and the portrait lifts instead of tilting", async () => {
    const styles = await loadBuiltStyles();
    assertDeclaration(styles, ".home-hero", "grid-template-columns", "minmax(0, max-content) max-content");
    assertDeclaration(styles, ".home-hero", "column-gap", "calc(var(--greeting-size) * 0.9)");
    assert.ok(!declares(styles, (item) => item.selector === ".greeting-portrait:hover" && /rotate/.test(`${item.property}:${item.value}`)));
    assertDeclaration(styles, ".greeting-portrait:hover", "transform", "translateY(-4px)", "@media (hover: hover) and (pointer: fine)");
    assert.ok(!styles.rules.some((rule) => rule.selector.includes(".greeting-portrait:hover img")));
});
