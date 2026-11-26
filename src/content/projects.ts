type Project = {
    name: string;
    // A short phrase for the page description, like "a Lethal Company mod".
    label: string;
    status?: string;
    description: string;
    technologies: string;
    href: string;
    // Makes the title itself a link, like this site's title pointing home.
    titleHref?: string;
    thunderstoreHref?: string;
    // srcInLightTheme replaces src while the site is in light mode.
    image: { src: string; alt: string; srcInLightTheme?: string };
};

export const projectsIntroduction = "LLM inference benchmarks, a Lethal Company mod, and this site.";

export function downloadsLabel(count: number): string {
    return `${count.toLocaleString("en-US")} ${count === 1 ? "download" : "downloads"}`;
}

// Search results cut descriptions off around 155 characters, so only the first three projects are named.
export function projectsDescription(list: { label: string }[]): string {
    const labels = list.slice(0, 3).map((project) => project.label);
    const joined = labels.length < 3 ? labels.join(" and ") : `${labels.slice(0, -1).join(", ")}, and ${labels.at(-1)}`;
    return `What I’ve built: ${joined}.`;
}

export const projects: Project[] = [
    {
        name: "LLM Inference Optimization Lab",
        label: "LLM inference benchmarks",
        description: "I set up a dedicated GPU server and a benchmarking pipeline with AIPerf to study how configuration choices affect latency and throughput. I compare scheduling budgets and KV cache reuse on questions about public SEC filings, and analyze the results with server metrics and GPU profiling.",
        technologies: "Python, vLLM, Modal, AIPerf, Prometheus, PyTorch Profiler",
        href: "https://github.com/malcolmshi123/llm-inference-optimization-lab",
        image: { src: "/projects/llm-inference-optimization-lab.webp", alt: "System architecture diagram: AIPerf on Windows sends authenticated streaming requests to vLLM on a Modal A10 GPU, and client results, Prometheus metrics, and worker traces feed offline validation" },
    },
    {
        name: "GojoBracken",
        label: "a Lethal Company mod",
        description: "I made a cosmetic mod for Lethal Company that replaces the Bracken with Gojo Satoru. When the Bracken enters aggro, Gojo plays a Japanese voice line over looping music. As the Bracken gets angrier, the music gets louder and Gojo’s aura grows stronger.",
        technologies: "C#, Unity, Blender",
        href: "https://github.com/malcolmshi123/GojoBracken",
        thunderstoreHref: "https://thunderstore.io/c/lethal-company/p/FreakyFriday/GojoBracken",
        image: { src: "/projects/gojobracken.webp", alt: "Gojo standing in the Lethal Company ship, surrounded by a blue aura" },
    },
    {
        name: "malcolmshi.ca",
        label: "this site",
        description: "I built this site to bring my faith, work, writing, and photos together in one place!",
        technologies: "TypeScript, Next.js, Vercel, Formspree",
        href: "https://github.com/malcolmshi123/personal-website",
        titleHref: "/",
        image: { src: "/projects/personal-website.webp", srcInLightTheme: "/projects/personal-website-dark.webp", alt: "The landing page of this website" },
    },
];
