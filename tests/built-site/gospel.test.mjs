import assert from "node:assert/strict";
import test from "node:test";
import { readExport } from "./helpers.mjs";

test("the gospel testimony uses the updated wording and references", async () => {
    const page = await readExport("gospel.html");
    const body = page.slice(page.indexOf('class="prose"'), page.indexOf("<footer")).replace(/<[^>]+>/g, "\n");
    const testimony = body.slice(body.indexOf("My testimony"), body.indexOf("Come to Jesus"));

    assert.match(testimony, /I had tasted and seen what the world had to offer, but I was still lost and unsatisfied\./);
    assert.match(testimony, /I have tasted and seen that His grace is sufficient\./);
    assert.doesNotMatch(body, /Psalm 34:8/);
    assert.equal((body.match(/Ephesians 2:1-5/g) ?? []).length, 1);
});

test("the gospel page shows its reading time, counted like Medium: every word at 265 a minute, rounded up", async () => {
    const html = await readExport("gospel.html");
    const article = html.slice(html.indexOf("<article"), html.indexOf("</article>")).replace(/<p class="page-meta">.*?<\/p>/, "");
    const words = article.replace(/<[^>]+>/g, " ").trim().split(/\s+/).length;

    assert.match(html, new RegExp(`<p class="page-meta">About (<!-- -->)?${Math.ceil(words / 265)}(<!-- -->)? minutes</p>`));
});

test("the sin section names its effects and cites only Romans 3 and 6", async () => {
    const html = await readExport("gospel.html");

    assert.match(html, /harms our communities, relationships, and even ourselves/);
    assert.match(html, /We see its effects in greed, exploitation, and the suffering we cause one another\./);
    assert.doesNotMatch(html, /injustice/);
    assert.doesNotMatch(html, /Romans 1:/);
    assert.match(html, /Romans 3:23[\s\S]*?Romans 6:23/);
});

test("Living as His people is one paragraph that includes loving our neighbors", async () => {
    const html = await readExport("gospel.html");
    const section = html.slice(html.indexOf('id="living-in-his-kingdom"'), html.indexOf('id="my-story"'));

    assert.equal([...section.matchAll(/<p>/g)].length, 1);
    assert.match(section, /We are called to love our neighbors and share the gospel through our words and actions so that others may come to know Him\./);
    assert.doesNotMatch(section, /suffering/);
});

test("the gospel introduction is one sentence above the first section", async () => {
    const html = await readExport("gospel.html");

    assert.match(html, /<p class="introduction">The gospel is the good news of God’s kingdom\.<\/p>/);
});

test("the gospel invitation links to the contact page", async () => {
    const html = await readExport("gospel.html");

    assert.match(html, /<p>You don’t need to have every question answered before taking this step\. If you have any, find a local church or ask me <a href="\/contact">here<\/a>!<\/p>/);
    assert.match(html, /receive the life He offers\.<\/p>/);
    assert.doesNotMatch(html, /Come to Jesus, grow in His love/);
});

test("gospel reference labels keep the capitals in each heading", async () => {
    const html = await readExport("gospel.html");

    assert.match(html, /aria-label="Bible passages for God’s kingdom"/);
    assert.match(html, /aria-label="Bible passages for Alive in Christ"/);
    assert.doesNotMatch(html, /aria-label="Bible passages for [^"]*\b(god|christ|his)\b/);
});
