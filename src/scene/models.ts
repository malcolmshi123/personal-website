import {
    CircleGeometry,
    Group,
    LatheGeometry,
    Mesh,
    MeshBasicMaterial,
    MeshLambertMaterial,
    PlaneGeometry,
    SplineCurve,
    Vector2,
    type BufferGeometry,
    type Color,
} from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { cutWoodColor, darkColor, glowColor, keyColor, woodColor } from "./palette";
import { createSlab } from "./shapes";

type Triple = readonly [x: number, y: number, z: number];

function shape(geometry: BufferGeometry, color: Color, [x, y, z]: Triple = [0, 0, 0]): Mesh {
    const mesh = new Mesh(geometry, new MeshLambertMaterial({ color }));
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    return mesh;
}

function block(size: Triple, color: Color, position: Triple, radius = 0.045): Mesh {
    return shape(new RoundedBoxGeometry(...size, 4, radius), color, position);
}

function slab([width, height, depth]: Triple, color: Color, position: Triple, corner: number): Mesh {
    return shape(createSlab(width, height, depth, corner), color, position);
}

function createCross(): Group {
    return new Group().add(
        block([0.18, 2.2, 0.16], woodColor, [0, 1.1, 0]),
        block([1.3, 0.18, 0.13], woodColor, [0, 1.62, 0]),
    );
}

const stumpSide = new SplineCurve([[0.44, 0], [0.485, 0.07], [0.5, 0.2], [0.49, 0.34], [0.46, 0.44], [0.4, 0.495], [0.34, 0.5]].map(([across, up]) => new Vector2(across, up)));

function createStump(): Group {
    const top = 0.5;
    return new Group().add(
        shape(new LatheGeometry(stumpSide.getPoints(32), 64), woodColor),
        shape(new CircleGeometry(0.4, 64).rotateX(-Math.PI / 2), cutWoodColor, [0, top + 0.002, 0]),
    );
}

const codeLines = [[0, 0.5], [0.1, 0.62], [0.2, 0.4], [0.2, 0.55], [0.1, 0.3], [0, 0.2]] as const;

function createScreen(width: number, height: number): Group {
    const lineGap = height / (codeLines.length + 1);
    const screen = new Group().add(new Mesh(new PlaneGeometry(width, height), new MeshBasicMaterial({ color: glowColor })));

    codeLines.forEach(([indent, length], index) => {
        const line = new Mesh(new PlaneGeometry(length * width, lineGap * 0.4), new MeshBasicMaterial({ color: woodColor }));
        line.position.set((-0.42 + indent + length / 2) * width, height / 2 - lineGap * (index + 1), 0.003);
        screen.add(line);
    });

    return screen;
}

function createLaptop(): Group {
    const keyboard = [0, 1, 2, 3].map((row) => block([0.58, 0.012, 0.045], keyColor, [0, 0.025, -0.13 + row * 0.062], 0.005));
    const trackpad = block([0.2, 0.006, 0.11], keyColor, [0, 0.022, 0.155], 0.003);
    const base = slab([0.72, 0.48, 0.04], darkColor, [0, 0, 0], 0.05);
    base.rotation.x = -Math.PI / 2;

    const lid = new Group().add(slab([0.72, 0.48, 0.03], darkColor, [0, 0.24, 0], 0.05));
    const screen = createScreen(0.65, 0.4);
    screen.position.set(0, 0.245, 0.017);
    lid.add(screen);
    lid.position.set(0, 0.01, -0.23);
    lid.rotation.x = -0.25;

    return new Group().add(base, ...keyboard, trackpad, lid);
}

function createWorkspace(): Group {
    const laptop = createLaptop();
    laptop.position.set(0, 0.525, 0.03);
    const workspace = new Group().add(createStump(), laptop);
    workspace.rotation.y = 0.18;
    return workspace;
}

export const models = [createCross, createWorkspace];
