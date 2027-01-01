"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import ThemeToggle from "@/components/theme-toggle";
import { siteNavigation } from "@/content/site";

export default function SiteHeader() {
    const pathname = usePathname();

    return <HeaderNavigation key={pathname} pathname={pathname} />;
}

function withoutTrailingSlash(path: string): string {
    return path.replace(/\/$/, "");
}

function HeaderNavigation({ pathname }: { pathname: string }) {
    const [isOpen, setIsOpen] = useState(false);
    const menuButton = useRef<HTMLButtonElement>(null);
    const header = useRef<HTMLElement>(null);
    const currentPath = withoutTrailingSlash(pathname);

    useEffect(() => {
        if (!isOpen) {
            return;
        }

        function closeFromOutside(event: Event) {
            if (event.target instanceof Node && !header.current?.contains(event.target)) {
                setIsOpen(false);
            }
        }

        document.addEventListener("click", closeFromOutside);
        document.addEventListener("keyup", closeFromOutside);
        return () => {
            document.removeEventListener("click", closeFromOutside);
            document.removeEventListener("keyup", closeFromOutside);
        };
    }, [isOpen]);

    return (
        <header
            ref={header}
            className="site-header"
            onKeyDown={(event) => {
                if (event.key === "Escape" && isOpen) {
                    setIsOpen(false);
                    menuButton.current?.focus();
                }
            }}
        >
            <Link className="wordmark" href="/" aria-label="Malcolm Shi, home">
                Malcolm Shi.
            </Link>
            <button
                ref={menuButton}
                className="menu-toggle"
                type="button"
                aria-expanded={isOpen}
                aria-controls="site-navigation"
                onClick={() => setIsOpen(!isOpen)}
            >
                {isOpen ? "Close" : "Menu"}
                <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false">
                    <path d={isOpen ? "M3 8h10" : "M3 8h10M8 3v10"} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                </svg>
            </button>
            <nav id="site-navigation" className="site-navigation" aria-label="Main" data-open={isOpen}>
                <ul>
                    {siteNavigation.map(({ href, label }) => {
                        const isCurrent = withoutTrailingSlash(href) === currentPath;
                        return (
                            <li key={href}>
                                <Link
                                    href={href}
                                    aria-current={isCurrent ? "page" : undefined}
                                    onClick={() => {
                                        setIsOpen(false);
                                        if (isOpen && isCurrent) {
                                            menuButton.current?.focus();
                                        }
                                    }}
                                >
                                    {label}
                                </Link>
                            </li>
                        );
                    })}
                </ul>
            </nav>
            <ThemeToggle />
        </header>
    );
}
