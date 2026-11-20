import generated from "./blog-feed.generated.json";

type BlogArticle = {
    title: string;
    summary: string;
    publishedAt: string;
    readingTimeMinutes: number;
    href: string;
    image?: string;
};

export const articles: BlogArticle[] = generated;
