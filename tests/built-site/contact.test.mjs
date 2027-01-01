import assert from "node:assert/strict";
import test from "node:test";
import { readExport } from "./helpers.mjs";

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
