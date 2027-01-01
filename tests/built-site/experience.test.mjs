import assert from "node:assert/strict";
import test from "node:test";
import { readExport } from "./helpers.mjs";

test("the experience page lists roles without a subheading, team names, or long months", async () => {
    const page = await readExport("work.html");
    const main = page.slice(page.indexOf("<main"), page.indexOf("</main>"));
    const text = main.replace(/<[^>]+>/g, "\n");

    assert.match(page, /<title>Experience \| Malcolm Shi<\/title>/);
    assert.match(main, /<h1>Experience<\/h1>/);
    assert.doesNotMatch(main, /<h2[^>]*>Experience<\/h2>/);
    assert.deepEqual([...main.matchAll(/<h2[^>]*>([^<]+)<\/h2>/g)].map((match) => match[1]), ["Huawei", "Nest Wealth", "OpenText", "Education"]);
    assert.match(text, /Jan – Apr 2025/);
    assert.match(text, /May – Aug 2023/);
    assert.match(text, /Sep – Dec 2022/);
    assert.match(text, /Jun 2026/);
    assert.doesNotMatch(text, /January|April|August|September|December|June/);
    assert.doesNotMatch(text, /Software-Hardware Optimization Lab|Pro 1\.0 Platform|Content Server Core/);
    assert.match(text, /high-performance computing, machine learning, and distributed systems/);
    assert.match(main, /<p>Coursework in high-performance computing, machine learning, and distributed systems\. Graduated with distinction\.<\/p>/);
});

test("each experience entry has a location under the date and a skills line, with no 'On the' opener", async () => {
    const page = await readExport("work.html");
    const main = page.slice(page.indexOf("<main"), page.indexOf("</main>"));
    const entries = [...main.matchAll(/<li class="work-entry">([\s\S]*?)<\/li>/g)].map((match) => match[1]);
    const expected = [
        ["Markham, ON", "Performance Optimization, GPU Programming, Computer Graphics"],
        ["Toronto, ON", "Full-Stack Development, Security &amp; Compliance, Wealth Management"],
        ["Waterloo, ON", "QA &amp; Automation, Content Management"],
    ];

    assert.equal(entries.length, 3);
    entries.forEach((entry, index) => {
        const [location, skills] = expected[index];
        assert.match(entry, new RegExp(`<p class="work-role">Software Engineer Intern</p><p class="entry-location">${location}</p>`));
        assert.match(entry, new RegExp(`<p class="work-meta">${skills.replace(/\+/g, "\\+")}</p>`));
        assert.doesNotMatch(entry, /<p>On (a|the) /);
    });
    assert.match(main, /<p class="entry-location">Waterloo, ON<\/p>[\s\S]*?Graduated with distinction/);
});

test("the work page resume link shows the resume icon", async () => {
    const html = await readExport("work.html");

    assert.match(html, /<a class="resume-download" href="\/resume\.pdf" target="_blank" rel="noopener"><svg[^>]*aria-hidden="true"[\s\S]*?<\/svg>View resume \(PDF\)<\/a>/);
});
