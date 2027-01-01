import { Vector3, type PerspectiveCamera } from "three";
import { fitFrame } from "./frame";
import { groundFarEdge, hillHeight, type HillLayout, type Point3 } from "./hill";

export type PageEdges = { header: number; textBottom: number; textRight: number; footer: number };

export type HillWindow = { right: number; bottom: number };

export type SunPlace = { position: Point3; scale: number; travel: number };

export const sunRadius = 0.85;
const sunDistance = -12.5;
const crossHeight = 2.2;
export const labelGap = 0.02;
const labelHeight = 50;
const halfLabelWidth = 60;
const gap = 14;
const windowMargin = 32;

function toScreen(camera: PerspectiveCamera, point: Vector3, width: number, height: number) {
    const projected = point.clone().project(camera);
    return { x: (projected.x + 1) / 2 * width, y: (1 - projected.y) / 2 * height };
}

export function labelAnchor(layout: HillLayout, [x, z]: readonly [number, number]): Vector3 {
    return new Vector3(x, hillHeight(layout, x, z) - 0.11, z + 0.35);
}

export function aimCamera(camera: PerspectiveCamera, layout: HillLayout, width: number, height: number, edges: PageEdges, hillWindow?: HillWindow) {
    const view = layout.cameraFor(width / height);
    camera.clearViewOffset();
    camera.aspect = width / height;
    camera.position.set(...view.position);
    camera.lookAt(...view.target);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();

    const [peakX, peakZ] = layout.sites[0];
    const crossTop = new Vector3(peakX, hillHeight(layout, peakX, peakZ) + crossHeight, peakZ);
    const labels = layout.sites.map((site) => toScreen(camera, labelAnchor(layout, site), width, height));
    const scene = {
        left: Math.min(...labels.map((label) => label.x)) - halfLabelWidth,
        right: Math.max(...labels.map((label) => label.x)) + halfLabelWidth,
        top: toScreen(camera, crossTop, width, height).y,
        bottom: Math.max(...labels.map((label) => label.y)) + labelGap * height + labelHeight,
    };
    const openRoom = {
        left: layout.textSide === "left" ? edges.textRight + gap : 0,
        right: width,
        top: (layout.textSide === "above" ? edges.textBottom : edges.header) + gap,
        bottom: edges.footer,
    };
    const room = hillWindow 
        ? { left: windowMargin, right: hillWindow.right - windowMargin, top: edges.header + gap, bottom: hillWindow.bottom - gap }
        : openRoom;
    const frame = fitFrame(scene, room, width);
    camera.setViewOffset(width * frame.scale, height * frame.scale, frame.offsetX, frame.offsetY, width, height);
}

function findSunSpot(layout: HillLayout, width: number, edges: PageEdges, hillWindow?: HillWindow) {
    if (!hillWindow) {
        return layout.sunSpot?.(width);
    }

    if (hillWindow.right === width) {
        const radius = hillWindow.bottom * 0.055;
        return { x: width * 0.7, y: edges.header + 16 + radius, radius };
    }

    return undefined;
}

export function placeSun(camera: PerspectiveCamera, layout: HillLayout, width: number, height: number, edges: PageEdges, hillWindow?: HillWindow): SunPlace {
    const spot = findSunSpot(layout, width, edges, hillWindow);

    if (!spot) {
        return layout.sun;
    }

    const direction = new Vector3(spot.x / width * 2 - 1, 1 - spot.y / height * 2, 0.5).unproject(camera).sub(camera.position);
    const position = direction.multiplyScalar((sunDistance - camera.position.z) / direction.z).add(camera.position);
    const pixelsPerUnit = toScreen(camera, position, width, height).y - toScreen(camera, position.clone().add(new Vector3(0, 1, 0)), width, height).y;
    const horizon = toScreen(camera, new Vector3(position.x, 0, groundFarEdge), width, height).y;
    const drop = (horizon - spot.y + spot.radius) / pixelsPerUnit;

    return {
        position: [position.x, position.y, position.z],
        scale: spot.radius / pixelsPerUnit / sunRadius,
        travel: drop * 1.35,
    };
}
