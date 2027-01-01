import { ExtrudeGeometry, Shape } from "three";

export function roundedOutline(width: number, height: number, corner: number): Shape {
    const right = width / 2;
    const top = height / 2;
    const outline = new Shape();
    outline.absarc(right - corner, top - corner, corner, 0, Math.PI / 2);
    outline.absarc(-right + corner, top - corner, corner, Math.PI / 2, Math.PI);
    outline.absarc(-right + corner, -top + corner, corner, Math.PI, Math.PI * 1.5);
    outline.absarc(right - corner, -top + corner, corner, Math.PI * 1.5, Math.PI * 2);
    return outline;
}

export function thicken(createOutline: (inset: number) => Shape, depth: number, edge: number): ExtrudeGeometry {
    const geometry = new ExtrudeGeometry(createOutline(edge), {
        depth: depth - edge * 2,
        bevelSize: edge,
        bevelThickness: edge,
        bevelSegments: 4,
        curveSegments: 16,
    });
    return geometry.translate(0, 0, edge - depth / 2);
}

export function createSlab(width: number, height: number, depth: number, corner: number): ExtrudeGeometry {
    const edge = Math.min(0.014, depth * 0.4);
    return thicken((inset) => roundedOutline(width - inset * 2, height - inset * 2, corner - inset), depth, edge);
}
