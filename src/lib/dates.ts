// Every date on the site reads like "Nov 30, 2026". UTC, so a date-only value like "2026-11-30" never slips a day.
export function formatDate(value: string): string {
    return new Date(value).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
}
