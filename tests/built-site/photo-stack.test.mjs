import assert from "node:assert/strict";
import test from "node:test";
import { loadBuiltStyles } from "./built-css.mjs";
import { assertDeclaration, declares, readExport } from "./helpers.mjs";

test("the homepage hero shows a labeled photo stack in place of the single photo", async () => {
    const html = await readExport("index.html");
    const hero = html.slice(html.indexOf('class="home-hero"'), html.indexOf('class="home-ground'));

    assert.match(hero, /<button[^>]*class="photo-stack-button"[^>]*aria-label="Show another photo"/);
    assert.match(hero.replace(/<[^>]+>/g, ""), /tasted/);
    assert.doesNotMatch(hero, /class="hero-photo"/);
});

test("the homepage deck hints with a swiping fingertip on touch and a clicking cursor with a mouse, and lets sideways drags swipe while the page still scrolls", async () => {
    const html = await readExport("index.html");
    const styles = await loadBuiltStyles();

    assert.match(html, /<figcaption class="photo-stack-caption"[^>]*>[\s\S]*<svg class="deck-hint photo-stack-hint"[^>]*aria-hidden="true"[\s\S]*<\/figcaption>/);
    assert.doesNotMatch(html, /swipe for more|click for another|tap for another/);
    assertDeclaration(styles, ".deck-hint-pointer", "display", "none");
    assertDeclaration(styles, ".deck-hint-touch", "display", "none", "@media (hover: hover) and (pointer: fine)");
    assertDeclaration(styles, ".deck-hint-pointer", "display", "inline", "@media (hover: hover) and (pointer: fine)");
    assertDeclaration(styles, ".deck-hint-cursor", "animation", /^deck-hint-press .* 3$/);
    assertDeclaration(styles, ".deck-hint-rays", "animation", /^deck-hint-rays .* 3$/);
    assertDeclaration(styles, ".deck-hint-finger", "animation", /^deck-hint-swipe .* 3$/);
    assertDeclaration(styles, ".deck-hint-arrow", "animation", /^deck-hint-nudge .* 3$/);
    assertDeclaration(styles, ".photo-stack-button", "touch-action", "pan-y");
    assertDeclaration(styles, ".photo-stack-card[data-leaving=left]", "transform", /^translate\(-70%/);
    assertDeclaration(styles, ".photo-stack-card[data-leaving]", "transform", /^translate\(70%/);
    assertDeclaration(styles, ".site-shell", "overflow-x", "clip", "@media (max-width: 760px)");
});

test("the photo stack hint is hidden when JavaScript never runs", async () => {
    const styles = await loadBuiltStyles();

    assertDeclaration(styles, ":root:not([data-theme]) .photo-stack-hint", "display", "none");
});

test("the homepage stack never spins on a tap, and the board shows no photo count", async () => {
    const styles = await loadBuiltStyles();
    assert.ok(!styles.hasKeyframes("photo-stack-in"));
    assert.ok(!styles.rules.some((rule) => rule.selector === ".photo-board-more p"));
});

test("the stack is a held fan of playing cards, and only the leaving card tilts away", async () => {
    const styles = await loadBuiltStyles();
    assertDeclaration(styles, ".photo-stack-button", "aspect-ratio", "5 / 7");
    assertDeclaration(styles, ".photo-stack-card[data-slot=1]", "transform", "translateX(-15%)");
    assert.ok(!declares(styles, (item) => /\.photo-stack-card\[data-slot=[123]\]/.test(item.selector) && /rotate/.test(`${item.property}:${item.value}`)));
    assert.ok(!declares(styles, (item) => (item.property === "rotate" && item.value.startsWith("y")) || (item.property === "perspective" && item.value === "900px")));
    assertDeclaration(styles, ".greeting-portrait", "aspect-ratio", "5 / 7");
    assertDeclaration(styles, ".greeting-portrait", "border-radius", "6% / 4.3%");
    assertDeclaration(styles, ".greeting-portrait", "height", "calc(var(--greeting-size) * 2)");
    assertDeclaration(styles, ".greeting-portrait", "align-self", "flex-start");
    const hillPortrait = ":root[data-scene=\"on\"] .greeting-portrait";
    assertDeclaration(styles, hillPortrait, "height", "calc(var(--greeting-size) * 2.76)");
    const laptop = "@media (min-width: 761px) and (min-height: 601px) and (orientation: landscape)";
    assertDeclaration(styles, hillPortrait, "height", "var(--portrait-height)", laptop);
    assertDeclaration(styles, hillPortrait, "position", "absolute", laptop);
    assertDeclaration(styles, ".greeting-portrait", "margin", /^calc\(var\(--greeting-size\) \* 0\.15\) 0 0$/);
    assertDeclaration(styles, ".photo-stack-card[data-leaving]", "opacity", "0");
    assertDeclaration(styles, ".photo-stack-card[data-slot=1] img", "filter", /^blur\(/);
    assert.equal(styles.value(".photo-stack-card[data-slot=2] img", "filter"), styles.value(".photo-stack-card[data-slot=1] img", "filter"));
    assert.ok(!styles.hasKeyframes("photo-stack-swap"));
});

test("the deck plays second to the portrait: 0.85 of its old size, its top on the portrait's top", async () => {
    const styles = await loadBuiltStyles();
    assertDeclaration(styles, ".home", "--stack-height", /^clamp\(170px,min\(28svh,25\.5vw\),390px\)$/);
    assertDeclaration(styles, ".home", "--stack-height", /^clamp\(153px,min\(25\.5svh,25\.5vw\),390px\)$/, "@media (max-height: 740px)");
    assertDeclaration(styles, ".home-hero", "align-items", "start");
    assertDeclaration(styles, ".photo-stack", "margin", /^calc\(var\(--greeting-size\) \* 0\.15\) 0 /);
});

test("the desktop deck caption is wide enough that photo names stay on one line", async () => {
    const styles = await loadBuiltStyles();
    assertDeclaration(styles, ".photo-stack-caption", "width", "calc(var(--stack-height) * 1.3 + 24px)");
    assertDeclaration(styles, ".photo-stack-caption", "margin", "20px 0 0 calc(var(--stack-height) * (5 / 7 - 1.3) / 2 - 12px)");
});

test("hovering the deck lifts only the front card; the queued cards stay put", async () => {
    const styles = await loadBuiltStyles();
    assertDeclaration(styles, ".photo-stack-button:hover .photo-stack-card[data-slot=0]", "transform", /translateY\(-4%\)/, "@media (hover: hover) and (pointer: fine)");
    assert.ok(!styles.rules.some((rule) => /\.photo-stack-button:hover \.photo-stack-card\[data-slot=[12]\]/.test(rule.selector)));
});

test("the homepage photo cards sit still when idle", async () => {
    const styles = await loadBuiltStyles();
    assert.ok(!styles.hasKeyframes("card-drift") && !declares(styles, (item) => item.value.includes("card-drift")));
    assert.ok(!declares(styles, (item) => item.selector.includes(".photo-stack-card") && item.value.includes("infinite")));
});
