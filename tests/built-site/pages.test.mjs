import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import test from "node:test";
import { projectsDescription } from "../../src/content/projects.ts";
import { canonicalSelector, canonicalValue, loadBuiltStyles, readBuiltCss } from "./built-css.mjs";

function assertDeclaration(styles, selector, property, expected, within = "") {
    const value = styles.value(selector, property, within);
    const label = `${within} ${selector} { ${property} }`.trim();
    if (expected instanceof RegExp) {
        assert.match(value ?? "", expected, label);
    } else {
        assert.equal(value, canonicalValue(expected), label);
    }
}

function declares(styles, test) {
    return styles.declarations.some(test);
}

async function readExport(path) {
    const html = await readFile(new URL(`../../out/${path}`, import.meta.url), "utf8");

    return html.replaceAll("<!-- -->", "");
}

test("homepage HTML contains the greeting and description without JavaScript", async () => {
    const html = await readExport("index.html");

    const greeting = html.match(/<h1[^>]*class="greeting"[^>]*>([\s\S]*?)<\/h1>/);

    assert.ok(greeting, "greeting heading is missing");
    assert.equal(greeting[1].replace(/<[^>]+>/g, ""), "Hi, I’m Malcolm!");
    const description = html.match(/<p class="home-description">([\s\S]*?)<\/p>/);

    assert.ok(description, "homepage description is missing");
    assert.equal(description[1].replace(/<[^>]+>/g, ""), "I’m a computer engineering graduate from Waterloo. Have a look around!");
});

const pages = ["index.html", "blog.html", "contact.html", "gospel.html", "photos.html", "projects.html", "work.html"];

test("the blog lists Medium posts newest first with Medium titles, short months, and read times", async () => {
    const page = await readExport("blog.html");
    const html = page.slice(page.indexOf('class="article-list"'), page.indexOf("</ul>", page.indexOf('class="article-list"')));
    const text = html.replace(/<[^>]+>/g, "\n");
    const titles = [...html.matchAll(/<h2><a href="https:\/\/medium\.com\/@malcolmshi123\/[^"]+" target="_blank" rel="noopener">([^<]+)<\/a><\/h2>/g)].map((match) => match[1]);

    assert.deepEqual(titles.slice(-2), ["Running Thoughts", "my testimony"]);
    assert.doesNotMatch(html, /my testimony!/);
    assert.match(text, /Nov 18, 2026/);
    assert.match(text, /Nov 26, 2024/);
    assert.match(html, /<p class="article-meta">A Short Devo · 5 min<\/p><p class="article-date"><time[^>]*>Nov 18, 2026<\/time><\/p>/);
    assert.match(html, /<p class="article-meta">the extended version · 6 min<\/p><p class="article-date"><time[^>]*>Nov 26, 2024<\/time><\/p>/);
    assert.doesNotMatch(html, /article-duration/);
    assert.doesNotMatch(text, /min read/);
    assert.doesNotMatch(text, /November/);
});

test("each blog post is one link: its title, stretched over the whole post, without mentioning Medium", async () => {
    const page = await readExport("blog.html");
    const html = page.slice(page.indexOf('class="article-list"'), page.indexOf("</ul>", page.indexOf('class="article-list"')));
    const posts = html.split("<li>").slice(1);

    assert.ok(posts.length >= 2);
    for (const post of posts) {
        assert.equal([...post.matchAll(/<a /g)].length, 1, post);
    }
    assert.doesNotMatch(html, /article-link|Medium ·|on Medium/);
    const styles = await loadBuiltStyles();
    assertDeclaration(styles, ".article-list article", "position", "relative");
    assertDeclaration(styles, ".article-list h2 a::after", "inset", "0");
});

test("each blog post shows its Medium preview image", async () => {
    const page = await readExport("blog.html");
    const html = page.slice(page.indexOf('class="article-list"'), page.indexOf("</ul>", page.indexOf('class="article-list"')));
    const posts = html.split("<li>").slice(1);

    assert.ok(posts.length >= 2);
    for (const post of posts) {
        const image = post.match(/<img class="article-image"[^>]*>/)[0];
        assert.match(image, /src="https:\/\/miro\.medium\.com\/v2\/resize:fit:440\/[^"]+"/);
        assert.match(image, /srcSet="[^"]+ 440w, [^"]+resize:fit:880\/[^"]+ 880w"/i);
        assert.match(image, /sizes="\(max-width: 600px\) 100vw, 220px"/);
        assert.match(image, /alt=""/);
        assert.doesNotMatch(image, /loading="lazy"/);
    }
    assert.doesNotMatch(html, /_\/stat/);
});

test("blog thumbnail borders fade with the theme instead of jumping", async () => {
    const styles = await loadBuiltStyles();

    assertDeclaration(styles, ".article-with-image .article-image", "transition", "border-color var(--theme-fade), background-color var(--theme-fade)");
});

test("the projects page lists the three projects in order, with tech, status, and GitHub links but no dates", async () => {
    const html = await readExport("projects.html");
    const text = html.replace(/<[^>]+>/g, "\n");
    const names = [...html.matchAll(/<h2[^>]*>(?:<a[^>]*>)?([^<]+)</g)].map((match) => match[1]);

    assert.match(html, /<title>Projects \| Malcolm Shi<\/title>/);
    assert.deepEqual(names, ["LLM Inference Optimization Lab", "GojoBracken", "malcolmshi.ca"]);
    assert.match(text, /C#, Unity, Blender/);
    assert.match(text, /TypeScript, Next\.js, Vercel, Formspree/);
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

test("the homepage calls the work entry Experience", async () => {
    const html = await readExport("index.html");

    assert.match(html, /<h3>Experience<\/h3>/);
    assert.doesNotMatch(html, /<h3>Work<\/h3>/);
});

test("the about page is gone from the export and the navigation", async () => {
    const html = await readExport("index.html");

    await assert.rejects(readFile(new URL("../../out/about/index.html", import.meta.url)));
    assert.doesNotMatch(html, /href="\/about\/"/);
});

test("page introductions use the new wording", async () => {
    assert.match(await readExport("projects.html"), /class="introduction">LLM inference benchmarks, a Lethal Company mod, and this site\.</);
    assert.match(await readExport("blog.html"), /class="introduction">I post on Medium!</);
    assert.match(await readExport("contact.html"), /class="introduction">Let’s get in touch!</);
});

test("the projects, blog, and gallery pages never call their contents things", async () => {
    for (const page of ["projects.html", "blog.html", "photos.html"]) {
        assert.doesNotMatch(await readExport(page), /things I/i, page);
    }
});

test("the photos page is called Gallery in its heading and the navigation", async () => {
    const html = await readExport("photos.html");

    assert.match(html, /<h1>Gallery<\/h1>/);
    assert.match(html, /<title>Gallery \| Malcolm Shi<\/title>/);
    assert.match(html, /<a[^>]*href="\/photos"[^>]*>Gallery<\/a>/);
    assert.doesNotMatch(html.replace(/<[^>]+>/g, " "), /\bPhotos\b/);
});

test("every page footer carries Psalm 34:8", async () => {
    for (const page of pages) {
        const html = await readExport(page);

        assert.match(html.replace(/<[^>]+>/g, ""), /“Oh, taste and see that the LORD is good!” Psalm 34:8/, page);
    }
});

test("the homepage work entry says see more and names its destination for screen readers", async () => {
    const html = await readExport("index.html");

    assert.match(html, /href="\/work">View<span class="visually-hidden"> my experience<\/span><\/a>/);
});

test("the gospel testimony uses the updated wording and references", async () => {
    const page = await readExport("gospel.html");
    const body = page.slice(page.indexOf('class="prose"'), page.indexOf("<footer")).replace(/<[^>]+>/g, "\n");
    const testimony = body.slice(body.indexOf("My testimony"), body.indexOf("Come to Jesus"));

    assert.match(testimony, /I had tasted and seen what the world had to offer, but I was still lost and unsatisfied\./);
    assert.match(testimony, /I have tasted and seen that His grace is sufficient\./);
    assert.doesNotMatch(body, /Psalm 34:8/);
    assert.equal((body.match(/Ephesians 2:1-5/g) ?? []).length, 1);
});

test("every page footer has labeled LinkedIn, GitHub, and resume icons", async () => {
    for (const page of pages) {
        const html = await readExport(page);
        const footer = html.slice(html.indexOf("<footer"));

        for (const [href, label] of [
            ["https://linkedin.com/in/malcolm-shi", "LinkedIn"],
            ["https://github.com/malcolmshi123", "GitHub"],
            ["/resume.pdf", "Resume (PDF)"],
        ]) {
            const link = footer.match(new RegExp(`<a href="${href}"[^>]*aria-label="${label.replace(/[()]/g, "\\$&")}"[^>]*>([\\s\\S]*?)</a>`));

            assert.ok(link, `${page}: footer ${label} link is missing`);
            assert.match(link[1], /^<svg[^>]*aria-hidden="true"/, `${page}: footer ${label} link has no icon`);
        }
    }
});

test("the header keeps the wordmark and the footer shows a copyright notice instead", async () => {
    for (const page of pages) {
        const html = await readExport(page);
        const footer = html.slice(html.indexOf("<footer"), html.indexOf("</footer>"));

        assert.match(html, /<a class="wordmark"[^>]*>Malcolm Shi\.<\/a>/, page);
        assert.match(footer, /<p class="site-footer-copyright">© \d{4} Malcolm Shi<\/p>/, page);
        assert.doesNotMatch(footer, /Malcolm Shi\./, page);
    }
});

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

test("the work page resume link shows the resume icon", async () => {
    const html = await readExport("work.html");

    assert.match(html, /<a class="resume-download" href="\/resume\.pdf" target="_blank" rel="noopener"><svg[^>]*aria-hidden="true"[\s\S]*?<\/svg>View resume \(PDF\)<\/a>/);
});

test("resume links open the PDF in the browser instead of downloading it", async () => {
    for (const page of pages) {
        const html = await readExport(page);

        assert.doesNotMatch(html, /<a[^>]*href="\/resume\.pdf"[^>]*download/, page);
    }
});

test("the homepage hero shows a labeled photo stack in place of the single photo", async () => {
    const html = await readExport("index.html");
    const hero = html.slice(html.indexOf('class="home-hero"'), html.indexOf('class="home-ground'));

    assert.match(hero, /<button[^>]*class="photo-stack-button"[^>]*aria-label="Show another photo"/);
    assert.match(hero.replace(/<[^>]+>/g, ""), /tasted/);
    assert.doesNotMatch(hero, /class="hero-photo"/);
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

test("motion only runs during the intro and stops for reduced motion", async () => {
    const styles = await loadBuiltStyles();

    assert.ok(styles.rules.some((rule) => rule.selector.startsWith(":root[data-intro=play] .greeting-line")));
    assert.ok(styles.hasKeyframes("greeting-rise"));
    assert.ok(styles.hasKeyframes("hill-breathe"));
    assertDeclaration(styles, "*", "animation", "none !important", "@media (prefers-reduced-motion: reduce)");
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

test("a project's theme toggle and download count line up with its title", async () => {
    const styles = await loadBuiltStyles();

    assertDeclaration(styles, ".project-heading", "align-items", "baseline");
    assertDeclaration(styles, ".prose .project-downloads", "position", "relative");
    assertDeclaration(styles, ".prose .project-downloads", "top", /^calc\(/);
    assertDeclaration(styles, ".project-heading .theme-toggle", "margin-block", "-10px");
    assert.ok(!styles.rules.some((rule) => rule.selector.endsWith(".project-link")));
});

test("the homepage hero has no icon links of its own", async () => {
    const html = await readExport("index.html");
    const hero = html.slice(html.indexOf('class="home-hero"'), html.indexOf('class="home-ground'));

    assert.doesNotMatch(hero, /<a[^>]*>(?:(?!<\/a>)[\s\S])*<svg/);
    assert.doesNotMatch(hero, /link-icon/);
});

test("the theme toggle is hidden when JavaScript never sets a theme", async () => {
    const styles = await loadBuiltStyles();

    assertDeclaration(styles, ":root:not([data-theme]) .theme-toggle", "display", "none");
});

test("every page links the M. favicon and the iPhone home screen icon", async () => {
    for (const page of pages) {
        const html = await readExport(page);
        const head = html.slice(0, html.indexOf("</head>"));

        assert.match(head, /<link rel="icon" href="\/icon\.svg[^"]*"[^>]*type="image\/svg\+xml"/, page);
        assert.match(head, /<link rel="apple-touch-icon" href="\/apple-icon\.png[^"]*"/, page);
    }

    const svg = await readFile(new URL("../../out/icon.svg", import.meta.url), "utf8");

    assert.match(svg, /fill="#e9dcc5"/);
    assert.match(svg, /fill="#1b1712"/);
    assert.match(svg, /fill="#944124"/);

    const darkSvg = await readFile(new URL("../../out/icon-dark.svg", import.meta.url), "utf8");

    assert.match(darkSvg, /fill="#1b1712"/);
    assert.match(darkSvg, /fill="#df937a"/);
    await readFile(new URL("../../out/apple-icon.png", import.meta.url));
});

test("the theme boot script ships in the head", async () => {
    const html = await readExport("index.html");
    const head = html.slice(0, html.indexOf("</head>"));

    assert.match(head, /prefers-color-scheme/);
});

test("no content is hidden with inline opacity styles", async () => {
    const html = await readExport("index.html");

    assert.doesNotMatch(html, /opacity:\s*0[;"]/);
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

test("no link on any page ends in a slash, apart from the home link and ESV verses", async () => {
    for (const page of pages) {
        const html = await readExport(page);
        const urls = [
            ...[...html.matchAll(/<a[^>]*\shref="([^"]+)"/g)].map((match) => match[1]),
            ...[...html.matchAll(/<link rel="canonical" href="([^"]+)"/g)].map((match) => match[1]),
            ...[...html.matchAll(/<meta property="og:url" content="([^"]+)"/g)].map((match) => match[1]),
        ];
        const slashed = urls.filter((url) => url.endsWith("/") && url !== "/" && !url.startsWith("https://www.esv.org/"));

        assert.ok(urls.length > 0, page);
        assert.deepEqual(slashed, [], page);
    }
});

test("the missing page uses the site's own colors", async () => {
    const html = await readExport("404.html");

    assert.match(html, /<h1>404<\/h1>/);
    assert.match(html, /This page could not be found\./);
    assert.ok(!html.includes("background:#fff"));
});

test("the sitemap lists the homepage and every page in the navigation", async () => {
    const xml = await readFile(new URL("../../out/sitemap.xml", import.meta.url), "utf8");
    const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);

    assert.deepEqual(urls.sort(), [
        "https://malcolmshi.ca",
        "https://malcolmshi.ca/blog",
        "https://malcolmshi.ca/contact",
        "https://malcolmshi.ca/gospel",
        "https://malcolmshi.ca/photos",
        "https://malcolmshi.ca/projects",
        "https://malcolmshi.ca/work",
    ]);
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

test("links that leave the site, and the resume PDF, open in a new tab while page links stay put", async () => {
    const pages = (await readdir(new URL("../../out/", import.meta.url))).filter((name) => name.endsWith(".html"));
    let outbound = 0;

    for (const page of pages) {
        const html = await readExport(page);
        for (const [tag, href] of html.matchAll(/<a\b[^>]*\bhref="([^"]*)"[^>]*>/g)) {
            if (/^https?:|\.pdf$/.test(href)) {
                outbound += 1;
                assert.match(tag, /\btarget="_blank"/, `${page}: ${href}`);
                assert.match(tag, /\brel="noopener"/, `${page}: ${href}`);
            } else {
                assert.doesNotMatch(tag, /\btarget=/, `${page}: ${href}`);
            }
        }
    }
    assert.ok(outbound > 20, `found only ${outbound} outbound links`);
});

test("nav, theme toggle, and touch hovers follow the motion polish rules", async () => {
    const styles = await loadBuiltStyles();

    assert.ok(!declares(styles, (item) => item.selector === ".site-navigation a" && item.property.startsWith("border-bottom")));
    assertDeclaration(styles, ".site-navigation a[aria-current=page]::after", "opacity", "1");
    assert.ok(!styles.rules.some((rule) => rule.selector.includes(".theme-toggle:hover .theme-toggle-sun")));
    assert.ok(styles.rules.some((rule) => rule.selector.includes("[data-theme-switching]")));
    assert.ok(styles.hasRule(".photo-stack-button:hover .photo-stack-card[data-slot=0]", "@media (hover: hover) and (pointer: fine)"));
    assert.ok(styles.value(":root", "--field-border"));
});

test("the header tabs in the order it reads, and buttons and the phone menu give motion feedback", async () => {
    const header = (await readExport("index.html")).match(/<header class="site-header"[\s\S]*?<\/header>/)[0];
    const positions = ['class="wordmark"', 'class="menu-toggle"', 'class="site-navigation"', 'class="theme-toggle'].map((marker) => header.indexOf(marker));
    assert.ok(positions.every((position) => position >= 0), positions.join());
    assert.deepEqual([...positions].sort((a, b) => a - b), positions);

    const styles = await loadBuiltStyles();
    assertDeclaration(styles, ".theme-toggle:active", "transform", "scale(0.97)");
    assertDeclaration(styles, ".menu-toggle:active", "transform", "scale(0.97)");
    assertDeclaration(styles, ".contact-form button:active:not(:disabled)", "transform", "scale(0.97)");
    assertDeclaration(styles, ".site-navigation[data-open=true]", "opacity", "0", "@media (max-width: 760px) @starting-style");
    assert.ok(!declares(styles, (item) => item.property === "--sun-disc" || item.value.includes("--sun-disc")));
    assertDeclaration(styles, ".theme-toggle-sun", "fill", "var(--sun)");
});

test("the header stays at the top while a page scrolls, and never covers what has focus", async () => {
    const styles = await loadBuiltStyles();

    assertDeclaration(styles, ".site-header", "position", "sticky");
    assertDeclaration(styles, ".site-header", "position", "static", "@media (max-height: 340px)");
    assertDeclaration(styles, "html", "scroll-padding-top", "108px");
});

test("the tabs fold into a menu while the hill is on, and it opens without moving the page", async () => {
    const styles = await loadBuiltStyles();
    const hillOn = ":root[data-scene=\"on\"]";

    assertDeclaration(styles, ".menu-toggle", "display", "none");
    assertDeclaration(styles, `${hillOn} .menu-toggle`, "display", "inline-flex");
    assertDeclaration(styles, `${hillOn} .site-navigation`, "position", "absolute");
    assertDeclaration(styles, `${hillOn} .site-navigation[data-open=false]`, "display", "none");
    assertDeclaration(styles, `${hillOn} .site-navigation`, "backdrop-filter", "blur(14px)");
    assert.match(styles.value(`${hillOn} .site-navigation`, "background"), /var\(--sky\) 80%/);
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

test("inner pages end close to the hill, and the short blog page fits one screen", async () => {
    const styles = await loadBuiltStyles();
    assertDeclaration(styles, ".page-content", "padding-block", "clamp(40px, 6vw, 88px) 0");
    assertDeclaration(styles, ".site-footer", "margin-top", "clamp(40px, 6vw, 72px)");
    assert.match(await readExport("blog.html"), /class="page-content reading-page fit-screen"/);
    assertDeclaration(styles, "body:has(.fit-screen) .site-footer", "margin-top", "0");
    assertDeclaration(styles, ".fit-screen h1", "font-size", /^min\(/);
});

test("the gallery is one Pinterest-style board fed by every processed photo", async () => {
    const html = await readExport("photos.html");
    const gallery = JSON.parse(await readFile(new URL("../../src/content/gallery.json", import.meta.url), "utf8"));
    assert.match(html, /class="introduction">Malcolm core! All shot by me\.</);
    assert.match(gallery.updated, /^\d{4}-\d{2}-\d{2}$/);
    const shown = new Date(gallery.updated).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
    assert.match(html, new RegExp(`<h1>Gallery</h1><p class="page-meta">Updated <time dateTime="${gallery.updated}">${shown}</time></p><p class="introduction">`));
    assert.match(html, /class="photo-board"/);
    assert.doesNotMatch(html, /album-grid|class="gear"|coming soon/);

    const photos = gallery.photos;
    assert.ok(photos.length > 0);
    for (const photo of photos) {
        assert.match(photo.id, /^[a-z0-9-]+$/);
        assert.ok(photo.caption && !/[-_]/.test(photo.caption), photo.id);
        for (const width of [320, 640, 1280]) {
            const file = await readFile(new URL(`../../out/photos/board/${photo.id}-${width}.webp`, import.meta.url));
            assert.ok(!file.includes("EXIF") && !file.includes("Exif"), `${photo.id}-${width} still has metadata`);
        }
    }
    assert.ok(photos.some((photo) => photo.folder === "food"));
    assert.ok(photos.some((photo) => photo.folder === "places"));
});

test("the original photos never reach git", async () => {
    const ignore = await readFile(new URL("../../.gitignore", import.meta.url), "utf8");
    assert.match(ignore, /^photo-inbox\/$/m);
});

test("the board fades into a Show more button and the viewer can close", async () => {
    const styles = await loadBuiltStyles();
    assertDeclaration(styles, ".photo-board[data-more]", "mask-image", /^linear-gradient\(/);
    assert.ok(styles.hasRule(".photo-board-more"));
    assert.ok(styles.hasRule(".photo-viewer::backdrop"));
    assertDeclaration(styles, ".photo-pin-caption", "opacity", "0");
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
    assertDeclaration(styles, ".greeting-portrait", "margin", /^calc\(var\(--greeting-size\) \* 0\.15\) 0 0$/);
    assertDeclaration(styles, ".photo-stack-card[data-leaving]", "opacity", "0");
    assertDeclaration(styles, ".photo-stack-card[data-slot=1] img", "filter", /^blur\(/);
    assert.equal(styles.value(".photo-stack-card[data-slot=2] img", "filter"), styles.value(".photo-stack-card[data-slot=1] img", "filter"));
    assert.ok(!styles.hasKeyframes("photo-stack-swap"));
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

test("polish: footer verse reads at meta size, icon links are 44px targets, and cards keep an edge at night", async () => {
    const styles = await loadBuiltStyles();
    assertDeclaration(styles, ".site-footer-verse", "font-size", "15px");
    assertDeclaration(styles, ".site-footer-links a", "min-width", "44px");
    assertDeclaration(styles, ".site-footer-links a", "min-height", "44px");
    assert.ok(styles.value(":root", "--card-edge"));
    assert.ok(styles.value(":root[data-theme=dark]", "--card-edge"));
    assert.notEqual(styles.value(":root", "--card-edge"), styles.value(":root[data-theme=dark]", "--card-edge"));
    for (const card of [".greeting-portrait", ".photo-stack-card"]) {
        assertDeclaration(styles, card, "box-shadow", /^0 0 0 1px var\(--card-edge\),/);
    }
});

test("the one-screen blog spends its spare height above the heading, so the heading sits where other pages' does", async () => {
    const styles = await loadBuiltStyles();
    assertDeclaration(styles, "body:has(.fit-screen) .main-content", "display", "flex");
    assertDeclaration(styles, "body:has(.fit-screen) .main-content::before", "flex", "1 0 0");
    assertDeclaration(styles, "body:has(.fit-screen) .main-content::before", "max-height", /^max\(0,.*clamp\(40px,6vw,88px\)/);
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

test("hovering the deck lifts only the front card; the queued cards stay put", async () => {
    const styles = await loadBuiltStyles();
    assertDeclaration(styles, ".photo-stack-button:hover .photo-stack-card[data-slot=0]", "transform", /translateY\(-4%\)/, "@media (hover: hover) and (pointer: fine)");
    assert.ok(!styles.rules.some((rule) => /\.photo-stack-button:hover \.photo-stack-card\[data-slot=[12]\]/.test(rule.selector)));
});

test("the cards keep a steady gap after the greeting text, and the portrait lifts instead of tilting", async () => {
    const styles = await loadBuiltStyles();
    assertDeclaration(styles, ".home-hero", "grid-template-columns", "minmax(0, max-content) max-content");
    assertDeclaration(styles, ".home-hero", "column-gap", "calc(var(--greeting-size) * 0.9)");
    assert.ok(!declares(styles, (item) => item.selector === ".greeting-portrait:hover" && /rotate/.test(`${item.property}:${item.value}`)));
    assertDeclaration(styles, ".greeting-portrait:hover", "transform", "translateY(-4px)", "@media (hover: hover) and (pointer: fine)");
    assert.ok(!styles.rules.some((rule) => rule.selector.includes(".greeting-portrait:hover img")));
});

test("the homepage photo cards sit still when idle", async () => {
    const styles = await loadBuiltStyles();
    assert.ok(!styles.hasKeyframes("card-drift") && !declares(styles, (item) => item.value.includes("card-drift")));
    assert.ok(!declares(styles, (item) => item.selector.includes(".photo-stack-card") && item.value.includes("infinite")));
});

test("link previews use the current card and describe it", async () => {
    const html = await readExport("index.html");
    assert.match(html, /<meta property="og:image:alt" content="Malcolm Shi and malcolmshi\.ca above a green hill with a cross on top\."/);
    assert.doesNotMatch(html, /Faith, engineering, writing, and photography/);
    const card = await readFile(new URL("../../out/social-card.png", import.meta.url));
    assert.equal(card.readUInt32BE(16), 1200);
    assert.equal(card.readUInt32BE(20), 630);
    const version = createHash("sha256").update(card).digest("hex").slice(0, 10);
    for (const name of ["og:image", "twitter:image"]) {
        const attribute = name.startsWith("og:") ? "property" : "name";
        assert.match(html, new RegExp(`<meta ${attribute}="${name}" content="https://malcolmshi\\.ca/social-card\\.png\\?v=${version}"`), name);
    }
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

test("the enlarged photo fades and sharpens in over its placeholder instead of popping", async () => {
    const styles = await loadBuiltStyles();
    assertDeclaration(styles, ".photo-viewer-frame img", "opacity", "0");
    assertDeclaration(styles, ".photo-viewer-frame img", "transition", "opacity 240ms var(--ease-out), filter 240ms var(--ease-out)");
    assertDeclaration(styles, ".photo-viewer-frame img[data-loaded]", "opacity", "1");
    assertDeclaration(styles, ".photo-viewer-frame", "aspect-ratio", "var(--photo-ratio)");
});

test("images come in sizes close to how they're shown, so the browser never has to shrink a big file", async () => {
    const home = await readExport("index.html");
    const portrait = home.match(/<div class="greeting-portrait"><img[^>]*>/)[0];
    assert.match(portrait, /srcSet="\/photos\/portrait-160\.webp 160w, \/photos\/portrait-320\.webp 320w, \/photos\/portrait\.webp 400w"/);
    assert.match(portrait, /sizes="[^"]+"/);
    const projects = await readExport("projects.html");
    for (const image of projects.match(/<img[^>]*class="project-image[^"]*"[^>]*>/g)) {
        const src = image.match(/src="\/projects\/([a-z-]+)\.webp"/)[1];
        assert.match(image, new RegExp(`srcSet="/projects/${src}-800\.webp 800w, /projects/${src}\.webp 1280w"`), src);
        await readFile(new URL(`../../out/projects/${src}-800.webp`, import.meta.url));
    }
    for (const width of [160, 320]) {
        await readFile(new URL(`../../out/photos/portrait-${width}.webp`, import.meta.url));
    }
});

test("every page's header has the same spacing, and the contact status keeps its gap below the button", async () => {
    const styles = await loadBuiltStyles();
    assertDeclaration(styles, ".site-header", "padding-block", "28px");
    assert.ok(!declares(styles, (item) => item.selector.startsWith("body:has(") && item.selector.endsWith(".site-header") && item.property === "padding-block"));
    assertDeclaration(styles, ".contact-form .contact-status", "margin", "16px 0 0");
});

test("the homepage ships its links and an empty canvas, and the 3D hill only shows once the boot script turns it on", async () => {
    const html = await readExport("index.html");
    const styles = await loadBuiltStyles();

    assert.match(html, /<canvas class="hill-canvas" aria-hidden="true"><\/canvas>/);
    assert.doesNotMatch(html, /data-scene="on"/);
    assertDeclaration(styles, ".hill-canvas", "display", "none");
    assertDeclaration(styles, ":root[data-scene=\"on\"] .hill-canvas", "display", "block");
    assertDeclaration(styles, ":root[data-scene=\"on\"] .home-ground", "display", "none");
});

test("the 3D library stays out of the homepage's first scripts", async () => {
    const html = await readExport("index.html");
    const scripts = [...html.matchAll(/<script[^>]*src="\/([^"]+\.js)[^"]*"/g)].map((match) => match[1]);

    assert.ok(scripts.length > 0);
    for (const script of scripts) {
        assert.doesNotMatch(await readFile(new URL(`../../out/${script}`, import.meta.url), "utf8"), /WebGLRenderer/, script);
    }
});

test("the 3D homepage gives the sunset more time, except under reduced motion", async () => {
    const styles = await loadBuiltStyles();
    const fades = styles.declarations.filter((declaration) => declaration.property === "--theme-fade" && declaration.selector.includes("data-scene"));

    assert.equal(fades.length, 1);
    assert.match(fades[0].within, /prefers-reduced-motion:\s*no-preference/);
});

test("the clickable sun stays out of the keyboard and screen reader order, since the header has the same switch", async () => {
    const html = await readExport("index.html");
    const styles = await loadBuiltStyles();
    const button = html.match(/<button[^>]*class="sky-button"[^>]*>/)[0];

    assert.match(button, /tabindex="-1"/i);
    assert.match(button, /aria-hidden="true"/);
    assertDeclaration(styles, ".sky-button", "display", "none");
    assertDeclaration(styles, ":root[data-scene=\"on\"] .hill-canvas[data-ready] + .sky-button", "z-index", "1");
    assertDeclaration(styles, ".site-header", "z-index", "5");
    assert.match(html.slice(0, html.indexOf("<main")), /<button class="theme-toggle"/);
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

test("each object on the hill has a real link, in the order of the navigation, after the greeting", async () => {
    const html = await readExport("index.html");
    const styles = await loadBuiltStyles();
    const labels = html.match(/<nav class="hill-labels" aria-label="Around the site">([\s\S]*?)<\/nav>/);

    assert.ok(labels, "hill labels are missing");
    assert.deepEqual([...labels[1].matchAll(/<a[^>]*href="([^"]+)"[^>]*>([^<]+)<\/a>/g)].map((match) => [match[1], match[2]]), [
        ["/gospel", "The Good News"],
        ["/work", "Experience"],
        ["/projects", "Projects"],
        ["/blog", "Blog"],
        ["/photos", "Gallery"],
        ["/contact", "Contact"],
    ]);
    assert.ok(html.indexOf('class="greeting"') < html.indexOf('class="hill-labels"'));
    assertDeclaration(styles, ".hill-labels", "display", "none");
});

test("every page shares one phone footer: two rows, with the verse on one line and full-size tap targets", async () => {
    const styles = await loadBuiltStyles();
    const phone = "@media (max-width: 760px)";

    assertDeclaration(styles, ".site-footer-verse", "grid-area", /^1\/1\/(auto|2)\/-1$/, phone);
    assertDeclaration(styles, ".site-footer-verse", "font-size", "clamp(12px, 3.6vw, 15px)", phone);
    assertDeclaration(styles, ".site-footer-links a", "min-height", "44px");

    const homeOnly = styles.declarations.filter((item) => item.within.includes("760px") && item.selector.includes("body:has(.home)") && item.selector.includes(".site-footer"));
    assert.deepEqual(homeOnly.map((item) => item.property), ["padding-top"]);
    assertDeclaration(styles, ".site-footer-verse", "text-align", "center", "@media (max-width: 760px)");
    assertDeclaration(styles, ":root[data-scene=on] body:not(:has(.home,.photos-page)) .site-footer-verse", "text-align", "center", "@media (orientation:landscape),(min-width:1025px)");
});

test("the hill's canvas is on every page so it stays loaded, but its links are only on the homepage", async () => {
    for (const page of pages) {
        const html = await readExport(page);

        assert.equal(html.split('<canvas class="hill-canvas"').length, 2, page);
        assert.equal(html.includes('class="hill-labels"'), page === "index.html", page);
        assert.equal(html.includes('class="sky-button"'), page === "index.html", page);
    }
});

test("every page except the homepage has a link back to the hill, hidden unless the hill is on", async () => {
    const styles = await loadBuiltStyles();

    for (const page of pages) {
        const html = await readExport(page);
        const link = html.match(/<a class="sheet-close" href="\/"><svg[^>]*aria-hidden="true"[\s\S]*?<\/svg>Back<\/a>/);

        assert.equal(link !== null, page !== "index.html", page);
    }
    assertDeclaration(styles, ".sheet-close", "display", "none");
    assertDeclaration(styles, ":root[data-scene=\"on\"] body:not(:has(.home)) .sheet-close", "display", "flex");
});

test("every page starts downloading the 3D code right away, except on tiny screens", async () => {
    for (const page of pages) {
        const links = (await readExport(page)).match(/<link rel="preload" as="script"[^>]*media="not [^>]*>/g);

        assert.equal(links?.length, 1, page);
        assert.match(links[0], /fetchpriority="low"/, page);
        const chunk = links[0].match(/href="\/([^"]+)"/)[1];
        assert.match(await readExport(chunk), /THREE\.WebGLRenderer/, page);
    }
});

test("enlarged photos have a blurred background, and grow from the clothesline without fading in as well", async () => {
    const styles = await loadBuiltStyles();

    assert.match(styles.value(".photo-viewer::backdrop", "background"), /var\(--sky,\s?#e9dcc5\) 80%/);
    assertDeclaration(styles, ".photo-viewer[data-grows]", "transition", "none");
    assertDeclaration(styles, ".hill-photo", "cursor", "zoom-in");
    assert.ok((await readExport("index.html")).includes('<section class="hill-photos" aria-label="Photos on the clothesline">'));
});

test("the sheet is one 80% layer with blur", async () => {
    const styles = await loadBuiltStyles();
    const sheet = ":root[data-scene=\"on\"] body:not(:has(.home))::before";

    assertDeclaration(styles, sheet, "backdrop-filter", "blur(14px)");
    assert.match(styles.value(sheet, "background"), /var\(--sky\) 80%/);
});

test("pages draw a hidden copy of the portrait's look early, so closing them doesn't freeze", async () => {
    const styles = await loadBuiltStyles();
    const early = ":root[data-scene=\"on\"]:not(:has(.home))::after";

    for (const property of ["border-radius", "box-shadow"]) {
        assert.equal(styles.value(early, property), styles.value(".greeting-portrait", property), property);
    }
    assertDeclaration(styles, early, "z-index", "-3");
});

test("the Gallery's sheet covers the whole screen at 90%", async () => {
    const styles = await loadBuiltStyles();
    const { fullSheetPath } = await import("../../src/lib/sheet.ts");
    const gallery = ":root[data-scene=\"on\"] body:has(.photos-page)";

    assertDeclaration(styles, `${gallery}::before`, "inset", "0");
    assert.match(styles.value(`${gallery}::before`, "background"), /var\(--sky\) 90%/);
    assertDeclaration(styles, `${gallery} .main-content`, "width", "auto");

    for (const page of pages) {
        const html = await readExport(page);
        assert.equal(/class="[^"]*\bphotos-page\b/.test(html), page === `${fullSheetPath.slice(1)}.html`, page);
    }
});

test("pages only slide while the hill is on, since the flat site has no sheet", async () => {
    const styles = await loadBuiltStyles();

    assert.ok(declares(styles, (item) => item.selector.includes("data-sheet")));
    assert.ok(!declares(styles, (item) => item.selector.includes("data-sheet") && !item.selector.includes("[data-scene=on]")));
});

test("the sheet's numbers match between the CSS and the scene", async () => {
    const styles = await loadBuiltStyles();
    const { bottomSheetQuery, bottomSheetTop, sheetOpeningMs } = await import("../../src/lib/sheet.ts");
    const body = ":root[data-scene=\"on\"] body";

    assertDeclaration(styles, body, "--sheet-top", `${bottomSheetTop * 100}svh`, `@media ${bottomSheetQuery}`);
    assert.match(styles.value(":root[data-scene=\"on\"][data-sheet=\"opening\"] body::before", "animation"), new RegExp(`\\b${sheetOpeningMs}ms`));
});
