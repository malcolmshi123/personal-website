import assert from "node:assert/strict";
import test from "node:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { inlineAssets } from "../scripts/build-social-card.mjs";

test("card fonts and photos are inlined as data URLs", () => {
    const directory = mkdtempSync(path.join(tmpdir(), "card-"));
    writeFileSync(path.join(directory, "a.woff2"), "font");
    writeFileSync(path.join(directory, "b.webp"), "photo");
    const html = inlineAssets('url("{{font:a.woff2}}") <img src="{{image:b.webp}}">', directory);
    assert.equal(html, `url("data:font/woff2;base64,${Buffer.from("font").toString("base64")}") <img src="data:image/webp;base64,${Buffer.from("photo").toString("base64")}">`);
    rmSync(directory, { recursive: true, force: true });
});

test("an unknown asset type is an error, not a broken card", () => {
    assert.throws(() => inlineAssets("{{image:card.gif}}", "."), /Unknown asset type/);
});

// The card is drawn in the site's light theme. Its colors are typed in by hand, so this keeps them from drifting when a
// theme color changes, the way the sun once stayed orange after the site's sun became brick.
test("the card uses the light theme's colors", () => {
    const foundation = readFileSync(new URL("../src/styles/foundation.css", import.meta.url), "utf8");
    const lightTheme = foundation.slice(foundation.indexOf(":root {"), foundation.indexOf("}", foundation.indexOf(":root {")));
    const token = (name) => lightTheme.match(new RegExp(`--${name}:\\s*(#[0-9a-f]{6})`, "i"))[1].toLowerCase();
    const card = readFileSync(new URL("../assets/social-card.html", import.meta.url), "utf8").toLowerCase().replaceAll("\r\n", "\n");
    // Every block for the selector, since `body` also shares a block with `html`.
    const rule = (selector) => card.split(`\n${selector} {`).slice(1).map((block) => block.slice(0, block.indexOf("}"))).join("\n");

    assert.match(rule("body"), new RegExp(`background: ${token("sky")};`));
    assert.match(rule("body"), new RegExp(`color: ${token("heading")};`));
    assert.match(rule(".sun"), new RegExp(`background: ${token("brick")};`));
    assert.match(rule(".name span"), new RegExp(`color: ${token("brick")};`));
    // Just the name and the address on the sky, no tagline.
    assert.match(rule(".url"), new RegExp(`color: ${token("ink-soft")};`));
    assert.doesNotMatch(card, /class="line"|a bit about/);
    assert.match(card, new RegExp(`<path [^>]*fill="${token("ground")}"`));
});
