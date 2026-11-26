import { createPageMetadata } from "@/lib/site-metadata";
import PhotoBoard from "@/components/photo-board";
import { galleryPhotos, galleryUpdated } from "@/content/photos";
import { formatDate } from "@/lib/dates";

export const metadata = createPageMetadata(
    "Gallery",
    "What I’ve tasted and seen.",
    "/photos",
);

export default function Gallery() {
    return (
        <div className="page-content photos-page">
            <h1>Gallery</h1>
            {/* The date the photos last changed shows the gallery is still growing. */}
            <p className="page-meta">
                Updated{" "}
                <time dateTime={galleryUpdated}>{formatDate(galleryUpdated)}</time>
            </p>
            <p className="introduction">Malcolm core! All shot by me.</p>
            <PhotoBoard photos={galleryPhotos} />
        </div>
    );
}
