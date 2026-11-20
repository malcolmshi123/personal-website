const thumbnailWidths = [440, 880];

function resized(imageId: string, width: number): string {
    return `https://miro.medium.com/v2/resize:fit:${width}/${imageId}`;
}

export function mediumImageSet(url: string): { src: string; srcSet: string } {
    const imageId = url.split("/").pop() ?? "";
    return {
        src: resized(imageId, thumbnailWidths[0]),
        srcSet: thumbnailWidths.map((width) => `${resized(imageId, width)} ${width}w`).join(", "),
    };
}
