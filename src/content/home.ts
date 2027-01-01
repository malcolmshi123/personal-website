import { projectsIntroduction } from "@/content/projects";
import { siteNavigation } from "@/content/site";
import { work } from "@/content/work";

type HomeLink = {
    title: string;
    description: string;
    href: string;
};

type FeaturedLink = HomeLink & {
    action: string;
    actionContext?: string;
};

export const hillPages = siteNavigation.slice(0, 1);

export const featuredLinks: FeaturedLink[] = [
    {
        title: "The Good News",
        description: "What I believe about Jesus and why it matters to me.",
        action: "Read",
        actionContext: " about the good news",
        href: "/gospel",
    },
    {
        title: "Experience",
        description: work.introduction,
        action: "View",
        actionContext: " my experience",
        href: "/work",
    },
    {
        title: "Projects",
        description: projectsIntroduction,
        action: "Browse",
        actionContext: " my projects",
        href: "/projects",
    },
];
