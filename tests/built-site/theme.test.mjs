import assert from "node:assert/strict";
import { readdir } from "node:fs/promises";
import test from "node:test";
import { canonicalSelector, loadBuiltStyles, readBuiltCss } from "./built-css.mjs";
import { assertDeclaration, pages, readExport } from "./helpers.mjs";

test("no theme toggle has a hint", async () => {
    const styles = await loadBuiltStyles();
    const pages = (await readdir(new URL("../../out/", import.meta.url))).filter((name) => name.endsWith(".html"));

    for (const page of pages) {
        const html = await readExport(page);
        const header = html.slice(html.indexOf('<header class="site-header"'), html.indexOf("</header>"));
        assert.doesNotMatch(header, /theme-toggle-hint/, page);
    }
    assert.ok(!styles.rules.some((rule) => rule.selector.includes("theme-toggle-hint")));
});

test("the theme toggle is hidden when JavaScript never sets a theme", async () => {
    const styles = await loadBuiltStyles();

    assertDeclaration(styles, ":root:not([data-theme]) .theme-toggle", "display", "none");
});

test("the theme boot script ships in the head", async () => {
    const html = await readExport("index.html");
    const head = html.slice(0, html.indexOf("</head>"));

    assert.match(head, /prefers-color-scheme/);
});

test("links and the deck's hint carry their own color so they fade with the theme instead of jumping", async () => {
    const styles = await loadBuiltStyles();
    assertDeclaration(styles, ".prose .project-name-link", "color", "var(--heading)");
    assertDeclaration(styles, ".deck-hint", "color", "var(--brick)");
    assertDeclaration(styles, ".theme-toggle", "transition", /(^|,)color var\(--theme-fade\)/);
});

test("the light theme keeps the dark theme's soft horizon and a sun that stands out", async () => {
    const styles = await loadBuiltStyles();
    const token = (name) => styles.value(":root", `--${name}`);
    const luminance = (hex) => {
        const channels = [1, 3, 5].map((index) => parseInt(hex.slice(index, index + 2), 16) / 255)
            .map((value) => (value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
        return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
    };
    const contrast = (a, b) => {
        const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
        return (high + 0.05) / (low + 0.05);
    };
    assert.ok(contrast(token("sky"), token("ground")) < 1.6, `sky/ground ${contrast(token("sky"), token("ground"))}`);
    assert.ok(contrast(token("ground-ink"), token("ground")) >= 4.5);
    assert.ok(contrast(token("ground-soft"), token("ground")) >= 4.5);
    assert.ok(contrast(token("ground-link"), token("ground")) >= 4.5);
    assert.ok(contrast(token("brick"), token("sky")) >= 3, `sun ${contrast(token("brick"), token("sky"))}`);
    assertDeclaration(styles, "::selection", "background", "var(--highlight)");
});

test("the light theme mirrors the original night", async () => {
    const styles = await loadBuiltStyles();
    assertDeclaration(styles, ":root", "--sky", "#e9dcc5");
    assertDeclaration(styles, ":root", "--heading", "#1b1712");
    assertDeclaration(styles, ":root[data-theme=dark]", "--sky", "#1b1712");
    assertDeclaration(styles, ":root[data-theme=dark]", "--heading", "#fbf4e8");
    assertDeclaration(styles, ":root[data-theme=dark]", "--ink", "#e9dcc5");
    assertDeclaration(styles, ":root", "--sun", "var(--brick)");
    assertDeclaration(styles, ":root", "--moon", "var(--brick)");
});

test("theme colors fade once at the root, and nothing else fades its own color during a switch", async () => {
    const styles = await loadBuiltStyles();
    const switching = ":root[data-theme-switching]";
    const fading = styles.value(switching, "transition").split(",").map((part) => part.trim().split(" ")[0]);
    const isColor = (value) => /^(#|rgb)/.test(value);
    const themed = styles.declarations
        .filter((item) => item.selector === canonicalSelector(":root[data-theme=\"dark\"]") && item.property.startsWith("--") && isColor(item.value))
        .map((item) => item.property);

    assert.ok(themed.length > 10);
    assert.deepEqual([...fading].sort(), [...themed].sort());
    const css = await readBuiltCss();
    for (const name of themed) {
        assert.match(css, new RegExp(`@property ${name}\\s*\\{[^}]*syntax:\\s*"<color>"`), name);
    }
    assertDeclaration(styles, `${switching} ::before`, "transition", "none !important");
});
