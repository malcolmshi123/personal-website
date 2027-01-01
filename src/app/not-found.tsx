import type { Metadata } from "next";

export const metadata: Metadata = {
    title: "Page not found",
};

export default function NotFound() {
    return (
        <div className="page-content">
            <h1>404</h1>
            <p className="introduction">This page could not be found.</p>
        </div>
    );
}
