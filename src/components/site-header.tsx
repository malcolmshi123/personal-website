"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import ThemeToggle from "@/components/theme-toggle";
import { siteNavigation } from "@/content/site";

function markScrolled() {
    const header = document.querySelector(".site-header")?.getBoundingClientRect();
    const page = [...document.querySelectorAll(".sheet-close, .main-content")].map((part) => part.getBoundingClientRect());
    const pageTop = Math.min(...page.filter((part) => part.height > 0).map((part) => part.top));
    document.documentElement.toggleAttribute("data-scrolled", header !== undefined && pageTop < header.bottom - 1);
}

function measureScrollbar() {
    const { style, clientWidth } = document.documentElement;
    style.setProperty("--scrollbar", `${window.innerWidth - clientWidth}px`);
}

export default function SiteHeader() {
    const pathname = usePathname();

    useEffect(() => {
        const observer = new ResizeObserver(measureScrollbar);
        observer.observe(document.documentElement);
        return () => observer.disconnect();
    }, []);

    useEffect(() => {
        markScrolled();
        window.addEventListener("scroll", markScrolled, { passive: true });
        window.addEventListener("resize", markScrolled);
        return () => {
            window.removeEventListener("scroll", markScrolled);
            window.removeEventListener("resize", markScrolled);
        };
    }, [pathname]);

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
            <div className="site-brand">
                <Link className="wordmark" href="/" aria-label="Malcolm Shi, home">
                    Malcolm Shi.
                </Link>
                <ThemeToggle />
            </div>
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
        </header>
    );
}
