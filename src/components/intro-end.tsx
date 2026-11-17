"use client";

import { useEffect } from "react";

export default function IntroEnd() {
    useEffect(() => {
        const timer = window.setTimeout(() => {
            delete document.documentElement.dataset.intro;
        }, 1600);
        return () => window.clearTimeout(timer);
    }, []);

    return null;
}
