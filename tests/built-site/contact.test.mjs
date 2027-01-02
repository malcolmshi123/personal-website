import assert from "node:assert/strict";
import test from "node:test";
import { loadBuiltStyles } from "./built-css.mjs";
import { assertDeclaration, readExport } from "./helpers.mjs";

test("the contact page lists LinkedIn, GitHub, and the resume with icons", async () => {
    const html = await readExport("contact.html");
    const links = [...html.matchAll(/<div class="related-links contact-links">([\s\S]*?)<\/div>/g)][0][1];

    assert.match(links, /<a href="https:\/\/linkedin\.com\/in\/malcolm-shi" target="_blank" rel="noopener"><svg[^>]*aria-hidden="true"[\s\S]*?<\/svg>LinkedIn<\/a>/);
    assert.match(links, /<a href="https:\/\/github\.com\/malcolmshi123" target="_blank" rel="noopener"><svg[^>]*aria-hidden="true"[\s\S]*?<\/svg>GitHub<\/a>/);
    assert.match(links, /<a href="\/resume\.pdf" target="_blank" rel="noopener"><svg[^>]*aria-hidden="true"[\s\S]*?<\/svg>Resume<\/a>/);
});

test("the contact form posts to Formspree with a spam trap and a status line", async () => {
    const html = await readExport("contact.html");
    const form = html.slice(html.indexOf("<form"), html.indexOf("</form>"));

    assert.match(form, /action="https:\/\/formspree\.io\/f\/xzeebqoe"/);
    assert.match(form, /method="POST"/);
    assert.match(form, /<input(?=[^>]*name="_gotcha")(?=[^>]*tabindex="-1")[^>]*>/);
    assert.match(form, /<p class="contact-status" role="status" aria-live="polite"><\/p>/);
    assert.doesNotMatch(form, /disabled=""/);
});

test("the send button is as tall as the name and email fields on every screen size", async () => {
    const html = await readExport("contact.html");
    const styles = await loadBuiltStyles();
    const button = ".contact-form button";

    assert.match(html, /<button type="submit">Send<\/button>/);
    assertDeclaration(styles, button, "font-size", "16px");
    assertDeclaration(styles, button, "line-height", "1.6");
    assertDeclaration(styles, button, "padding", "12px 24px");
    assertDeclaration(styles, button, "border-radius", "10px");
    assertDeclaration(styles, button, "border", /^1px /);
    assert.ok(!styles.declarations.some((item) => item.selector === button && item.within));
});
