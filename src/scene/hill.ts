export type Point3 = readonly [x: number, y: number, z: number];
type Site = readonly [x: number, z: number];
type Tree = readonly [x: number, z: number, size: number];

type SunSpot = { x: number; y: number; radius: number };

export type HillLayout = {
    sites: readonly Site[];
    trees: readonly Tree[];
    light: { height: number; distance: number; strength: number };
    sun: { position: Point3; scale: number; travel: number };
    sunSpot?(width: number, height: number): SunSpot;
    textSide?: "above" | "left";
    cameraFor(aspect: number): { position: Point3; target: Point3 };
};

export const groundFarEdge = -11;

const sideTrees: readonly Tree[] = [[-5.6, -1.6, 1], [-4.4, -3.2, 0.7], [6.3, -2.8, 1.5], [8.4, -4.4, 1]];

const wideLayout: HillLayout = {
    sites: [[0, -2.2], [-2.5, -0.5], [2.9, -0.7], [-3.7, 1.9], [0.1, 1.7], [3.7, 1.7]],
    trees: sideTrees,
    light: { height: 4.7, distance: 6.85, strength: 0.75 },
    sun: { position: [5.29, 2.97, -12.5], scale: 1.27, travel: 7.5 },
    cameraFor(aspect) {
        const distance = Math.max(1, 1.5 / aspect);
        return { position: [0, 2.4 + 1.4 * distance, 10.9 * distance], target: [0, 1.5, 0] };
    },
};

const contentMaxWidth = 1280;
const headerHeight = 100;

function pagePadding(width: number): number {
    return clamp(20, width * 0.05, 72);
}

function clamp(smallest: number, value: number, biggest: number): number {
    return Math.max(smallest, Math.min(value, biggest));
}

function laptopPortraitMiddle(width: number, height: number): number {
    const description = clamp(18, height * 0.011 + 9, 21);
    const greeting = clamp(45, Math.min(width * 0.047, height * 0.084, height * 0.215 - 106), 96) + 1.5 * (description - 18);
    const portraitHeight = greeting * 1.85 + clamp(16, height * 0.02, 24) + description * 2.72;
    return headerHeight + clamp(4, height * 0.015, 48) + greeting * 0.15 + portraitHeight / 2;
}

const laptopLayout: HillLayout = {
    ...wideLayout,
    sunSpot(width, height) {
        const rightEdge = (width + Math.min(width, contentMaxWidth)) / 2 - pagePadding(width);
        const radius = Math.min(65, height * 0.068);
        const aboveTree = height * 0.352 - radius - 10;
        return { x: rightEdge - radius, y: Math.min(laptopPortraitMiddle(width, height), aboveTree), radius };
    },
};

const phoneGreetingWidth = 159;
const phonePortraitWidth = 71;
const phoneMinGap = 17;

const phoneLayout: HillLayout = {
    sites: [[0, -2.2], [-2.1, -0.2], [2.2, -0.25], [-1.55, 3.15], [0.1, 0.85], [1.75, 3.05]],
    trees: [...sideTrees, [-2.95, -2.75, 1.1], [3.05, -3.05, 1.2]],
    light: { height: 4.9, distance: 7.14, strength: 1 },
    sun: { position: [2.65, 4.02, -12.5], scale: 0.89, travel: 7.5 },
    sunSpot(width) {
        const rightEdge = width - pagePadding(width);
        const room = rightEdge - pagePadding(width) - phoneGreetingWidth - phonePortraitWidth - 2 * phoneMinGap;
        const radius = Math.min(32, room / 2);
        return { x: rightEdge - radius, y: 134, radius };
    },
    textSide: "above",
    cameraFor() {
        return { position: [0, 8.2, 14.5], target: [0, 2.3, 0] };
    },
};

const shortPhoneLayout: HillLayout = {
    ...phoneLayout,
    sites: [[0, -2.2], [-2.8, -0.9], [2.8, -0.8], [-2.25, 3.1], [0.1, 1.4], [2.3, 3.25]],
    trees: [...sideTrees, [-4.25, -2.5, 1], [4.3, -2.9, 1.1]],
};

const sidewaysLayout: HillLayout = {
    ...wideLayout,
    textSide: "left",
    trees: wideLayout.trees.filter(([x]) => x > 0),
    sites: [[0, -2.2], [-2.5, -0.5], [3.3, -0.6], [-4.3, 2.1], [0.1, 2.4], [4.5, 2.3]],
};
const phoneMaxWidth = 760;
const shortPhoneMaxHeight = 760;
const sidewaysMaxHeight = 600;

export function layoutFor(width: number, height: number): HillLayout {
    if (height <= sidewaysMaxHeight && width > height) {
        return sidewaysLayout;
    }

    if (width <= phoneMaxWidth) {
        return height <= shortPhoneMaxHeight ? shortPhoneLayout : phoneLayout;
    }

    return width >= height ? laptopLayout : wideLayout;
}

function naturalHeight(x: number, z: number): number {
    const ripples = 0.1 * Math.sin(x * 0.8 + 0.6) + 0.08 * Math.sin(x * 0.5 + z * 0.7);
    return ripples + 2.2 * Math.exp(-(x ** 2 / 10 + (z + 2.2) ** 2 / 8));
}

function smoothstep(value: number): number {
    const clamped = Math.min(1, Math.max(0, value));
    return clamped * clamped * (3 - 2 * clamped);
}

export function hillHeight(layout: HillLayout, x: number, z: number): number {
    let height = naturalHeight(x, z);

    for (const [siteX, siteZ] of layout.sites.slice(1)) {
        const closeness = smoothstep((1.45 - Math.hypot(x - siteX, z - siteZ)) / 0.7);

        if (closeness === 0) {
            continue;
        }
        height += (naturalHeight(siteX, siteZ) - height) * closeness;
    }

    return height;
}
