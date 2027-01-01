import assert from "node:assert/strict";
import test from "node:test";
import { projectsDescription } from "../../src/content/projects.ts";
import { loadBuiltStyles } from "./built-css.mjs";
import { assertDeclaration, declares, readExport } from "./helpers.mjs";

test("the projects page lists the three projects in order, with tech, status, and GitHub links but no dates", async () => {
    const html = await readExport("projects.html");
    const text = html.replace(/<[^>]+>/g, "\n");
    const names = [...html.matchAll(/<h2[^>]*>(?:<a[^>]*>)?([^<]+)</g)].map((match) => match[1]);

    assert.match(html, /<title>Projects \| Malcolm Shi<\/title>/);
    assert.deepEqual(names, ["LLM Inference Optimization Lab", "GojoBracken", "malcolmshi.ca"]);
    assert.match(text, /C#, Unity, Blender/);
    assert.match(text, /TypeScript, React, Next\.js, Three\.js, Vercel, Formspree/);
    assert.match(text, /Python, vLLM, Modal, AIPerf, Prometheus, PyTorch Profiler/);
    assert.doesNotMatch(html, /TFTeacher|tfteacher/);
    for (const repo of ["llm-inference-optimization-lab", "GojoBracken", "personal-website"]) {
        assert.match(html, new RegExp(`href="https://github\\.com/malcolmshi123/${repo}"`));
    }
    assert.doesNotMatch(html, /class="entry-date"/);
});

test("each project shows its title, then its photo, then the new description", async () => {
    const html = await readExport("projects.html");
    const entries = [...html.matchAll(/<li class="work-entry">([\s\S]*?)<\/li>/g)].map((match) => match[1]);
    const descriptions = [
        "I set up a dedicated GPU server and a benchmarking pipeline with AIPerf to study how configuration choices affect latency and throughput. I compare scheduling budgets and KV cache reuse on questions about public SEC filings, and analyze the results with server metrics and GPU profiling.",
        "I made a cosmetic mod for Lethal Company that replaces the Bracken with Gojo Satoru. When the Bracken enters aggro, Gojo plays a Japanese voice line over looping music. As the Bracken gets angrier, the music gets louder and Gojo’s aura grows stronger.",
        "I built this site to bring my faith, work, writing, and photos together in one place!",
    ];

    assert.equal(entries.length, 3);
    entries.forEach((entry, index) => {
        assert.ok(entry.indexOf("<h2") < entry.indexOf("<img"), `title before photo in entry ${index}`);
        assert.ok(entry.lastIndexOf("<img") < entry.indexOf(`<p>${descriptions[index]}</p>`), `photo before description in entry ${index}`);
    });
});

test("each project's GitHub logo link sits below its skills line, not in the title row", async () => {
    const html = await readExport("projects.html");
    const entries = [...html.matchAll(/<li class="work-entry">([\s\S]*?)<\/li>/g)].map((match) => match[1]);
    const repos = ["llm-inference-optimization-lab", "GojoBracken", "personal-website"];

    assert.equal(entries.length, 3);
    entries.forEach((entry, index) => {
        const heading = entry.match(/<div class="project-heading">([\s\S]*?)<\/div>/)[1];
        assert.doesNotMatch(heading, /github\.com/);
        assert.match(entry, new RegExp(`<p class="work-meta">[^<]*</p><div class="project-links"><a href="https://github.com/malcolmshi123/${repos[index]}"[^>]*><svg[^>]*class="link-icon link-icon-github"[\\s\\S]*?</svg>GitHub</a></div>$`));
    });
    assert.doesNotMatch(html, /link-icon-thunderstore|View on GitHub/);
});

test("GojoBracken's download count beside the title links to Thunderstore", async () => {
    const html = await readExport("projects.html");
    const entries = [...html.matchAll(/<li class="work-entry">([\s\S]*?)<\/li>/g)].map((match) => match[1]);

    assert.match(entries[1], /<h2 class="project-name">GojoBracken<\/h2><a class="project-downloads" href="https:\/\/thunderstore.io\/c\/lethal-company\/p\/FreakyFriday\/GojoBracken"[^>]*aria-label="\d{1,3}(,\d{3})* downloads? on Thunderstore"><svg[^>]*class="link-icon link-icon-download"[\s\S]*?<\/svg>\d{1,3}(,\d{3})*<\/a>/);
    assert.ok([entries[0], entries[2]].every((entry) => !entry.includes("project-downloads")));
});

test("malcolmshi.ca links home from its title and has its own theme toggle beside it, with no hint", async () => {
    const html = await readExport("projects.html");
    const entries = [...html.matchAll(/<li class="work-entry">([\s\S]*?)<\/li>/g)].map((match) => match[1]);
    const website = entries[2];
    const toggle = website.indexOf('class="theme-toggle');

    assert.match(website, /<div class="project-heading"><h2 class="project-name"><a class="project-name-link" href="\/">malcolmshi\.ca<\/a><\/h2><button class="theme-toggle/);
    assert.ok(toggle > -1 && toggle < website.indexOf("<img"), "toggle sits between the title and the screenshot");
    assert.match(website, /<button class="theme-toggle[^>]*><svg class="theme-toggle-icon"[\s\S]*?<\/svg><\/button>/);
    assert.doesNotMatch(website, /deck-hint|theme-toggle-hint|click me/);
    assert.ok(entries.slice(0, 2).every((entry) => !entry.includes("theme-toggle")));
});

test("every id on the projects page is unique", async () => {
    const html = await readExport("projects.html");
    const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]);

    assert.equal(new Set(ids).size, ids.length, ids.join(", "));
});

test("projectsDescription lists the first three project labels", () => {
    const labelled = (...labels) => labels.map((label) => ({ label }));

    assert.equal(projectsDescription(labelled("a game")), "What I’ve built: a game.");
    assert.equal(projectsDescription(labelled("a game", "an app")), "What I’ve built: a game and an app.");
    assert.equal(projectsDescription(labelled("a game", "an app", "a site", "a bot")), "What I’ve built: a game, an app, and a site.");
});

test("the projects page description comes from the project list and fits in a search snippet", async () => {
    const html = await readExport("projects.html");
    const description = html.match(/<meta name="description" content="([^"]+)"/)[1];

    assert.equal(description, "What I’ve built: LLM inference benchmarks, a Lethal Company mod, and this site.");
    assert.ok(description.length <= 155, `${description.length} characters`);
    assert.match(html, new RegExp(`<meta property="og:description" content="${description.replace(/\./g, "\\.")}"`));
});

test("each project shows a 16:9 picture with alt text that exists in public", async () => {
    const html = await readExport("projects.html");
    const images = [...html.matchAll(/<img([^>]*)>/g)].map((match) => match[1]);
    const sources = images.map((attributes) => attributes.match(/src="([^"]+)"/)[1]);

    assert.deepEqual(sources, ["/projects/llm-inference-optimization-lab.webp", "/projects/gojobracken.webp", "/projects/personal-website-dark.webp", "/projects/personal-website.webp"]);
    assert.match(images[2], /class="project-image shows-in-light-theme"/);
    assert.match(images[3], /class="project-image shows-in-dark-theme"/);
    for (const attributes of images) {
        assert.match(attributes, /class="project-image/);
        assert.match(attributes, /width="1280"/);
        assert.match(attributes, /height="720"/);
        assert.match(attributes, /alt="[^"]{10,}"/);
    }
    assert.deepEqual(images.map((attributes) => attributes.match(/loading="([a-z]+)"/)[1]), ["lazy", "lazy", "eager", "eager"]);
    for (const source of sources) {
        await readExport(source.slice(1));
    }
});

test("project image borders fade with the theme instead of jumping", async () => {
    const styles = await loadBuiltStyles();

    assertDeclaration(styles, ".project-image", "transition", "border-color var(--theme-fade), background-color var(--theme-fade)");
});

test("the projects page sits after Work in the navigation, and Work no longer lists projects", async () => {
    const html = await readExport("work.html");
    const nav = [...html.matchAll(/<a[^>]*href="(\/[a-z]+)"[^>]*>(The Good News|Experience|Projects|Blog|Gallery|Contact)<\/a>/g)].map((match) => match[2]);

    assert.deepEqual(nav.slice(0, 6), ["The Good News", "Experience", "Projects", "Blog", "Gallery", "Contact"]);
    assert.doesNotMatch(html, /id="projects"/);
    assert.doesNotMatch(html, /View on GitHub/);
});

test("a project's theme toggle and download count line up with its title", async () => {
    const styles = await loadBuiltStyles();

    assertDeclaration(styles, ".project-heading", "align-items", "baseline");
    assertDeclaration(styles, ".prose .project-downloads", "position", "relative");
    assertDeclaration(styles, ".prose .project-downloads", "top", /^calc\(/);
    assertDeclaration(styles, ".project-heading .theme-toggle", "margin-block", "-10px");
    assert.ok(!styles.rules.some((rule) => rule.selector.endsWith(".project-link")));
});

test("the themed project screenshots crossfade, the photo viewer fades both ways, and status and hint ease", async () => {
    const projects = await readExport("projects.html");
    assert.match(projects, /<div class="project-image-pair"><img[^>]*class="project-image shows-in-light-theme"[^>]*><img[^>]*class="project-image shows-in-dark-theme"[^>]*><\/div>/);

    const styles = await loadBuiltStyles();
    assert.ok(!declares(styles, (item) => item.selector.endsWith(".shows-in-dark-theme") && item.property === "display" && item.value === "none"));
    assertDeclaration(styles, ".project-image-pair > .project-image", "transition", /^opacity var\(--theme-fade\)/);
    assertDeclaration(styles, ":root[data-theme-switching] .project-image-pair > .project-image", "transition", /opacity var\(--theme-fade\).*!important$/);

    assertDeclaration(styles, ".photo-viewer", "transition", /(^|,)overlay 150ms [^,]*allow-discrete/);
    assertDeclaration(styles, ".photo-viewer[open]", "opacity", "0", "@starting-style");
    assertDeclaration(styles, ".photo-viewer::backdrop", "opacity", "0");
    assertDeclaration(styles, ".photo-viewer[open]::backdrop", "opacity", "1");
    assertDeclaration(styles, ".photo-viewer::backdrop", "backdrop-filter", "blur(14px)");
    assert.ok(!styles.hasKeyframes("viewer-in"));

    assertDeclaration(styles, ".contact-status-message", "animation", /^status-in /);
    assert.ok(styles.hasKeyframes("status-in"));
});
