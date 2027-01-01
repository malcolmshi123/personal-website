import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { canonicalValue } from "./built-css.mjs";

export const pages = ["index.html", "blog.html", "contact.html", "gospel.html", "photos.html", "projects.html", "work.html"];

export function assertDeclaration(styles, selector, property, expected, within = "") {
    const value = styles.value(selector, property, within);
    const label = `${within} ${selector} { ${property} }`.trim();
    if (expected instanceof RegExp) {
        assert.match(value ?? "", expected, label);
    } else {
        assert.equal(value, canonicalValue(expected), label);
    }
}

export function declares(styles, test) {
    return styles.declarations.some(test);
}

export async function readExport(path) {
    const html = await readFile(new URL(`../../out/${path}`, import.meta.url), "utf8");

    return html.replaceAll("<!-- -->", "");
}
