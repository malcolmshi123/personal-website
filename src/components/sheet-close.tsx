"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";

const keepsEscape = "dialog[open], .site-navigation[data-open=\"true\"], input:focus, textarea:focus";

export default function SheetClose() {
    const pathname = usePathname();
    const router = useRouter();
    const isHome = pathname === "/";

    useEffect(() => {
        if (isHome) {
            return;
        }

        function closeOnEscape(event: KeyboardEvent) {
            const isSheet = document.documentElement.dataset.scene === "on";

            if (event.key === "Escape" && isSheet && !document.querySelector(keepsEscape)) {
                router.push("/");
            }
        }

        window.addEventListener("keydown", closeOnEscape, { capture: true });
        return () => window.removeEventListener("keydown", closeOnEscape, { capture: true });
    }, [isHome, router]);

    if (isHome) {
        return null;
    }

    return (
        <nav aria-label="Close page">
            <Link className="sheet-close" href="/">
                <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false">
                    <path d="M13 8H3M7.5 3.5L3 8l4.5 4.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                Back
            </Link>
        </nav>
    );
}
