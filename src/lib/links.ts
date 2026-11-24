type NewTabProps = { target?: "_blank"; rel?: "noopener" };

export function newTabProps(href: string): NewTabProps {
    return /^https?:|\.pdf$/.test(href) ? { target: "_blank", rel: "noopener" } : {};
}
