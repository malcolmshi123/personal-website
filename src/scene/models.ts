import {
    CircleGeometry,
    CylinderGeometry,
    ExtrudeGeometry,
    Group,
    LatheGeometry,
    Mesh,
    MeshBasicMaterial,
    MeshLambertMaterial,
    PlaneGeometry,
    Shape,
    SplineCurve,
    TorusGeometry,
    Vector2,
    type BufferGeometry,
    type Color,
} from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { brickColor, coverColor, cutWoodColor, darkColor, glowColor, keyColor, paperColor, woodColor } from "./palette";
import { createSlab, thicken } from "./shapes";

type Triple = readonly [x: number, y: number, z: number];

function shape(geometry: BufferGeometry, color: Color, [x, y, z]: Triple = [0, 0, 0]): Mesh {
    const mesh = new Mesh(geometry, new MeshLambertMaterial({ color }));
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    return mesh;
}

function block(size: Triple, color: Color, position: Triple, radius = 0.045): Mesh {
    const edgeSteps = radius < 0.035 ? 2 : 4;
    return shape(new RoundedBoxGeometry(...size, edgeSteps, radius), color, position);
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

function createHammer(): Group {
    return new Group().add(
        shape(new CylinderGeometry(0.028, 0.032, 0.42, 12), cutWoodColor, [0, 0.21, 0]),
        block([0.24, 0.09, 0.09], darkColor, [0, 0.42, 0], 0.035),
    );
}

function createScrewdriver(): Group {
    return new Group().add(
        shape(new CylinderGeometry(0.014, 0.014, 0.2, 8), darkColor, [0, 0.1, 0]),
        shape(new CylinderGeometry(0.045, 0.036, 0.2, 12), glowColor, [0, 0.27, 0]),
    );
}

function createWrench(): Group {
    const jaw = shape(new TorusGeometry(0.06, 0.024, 8, 20, Math.PI * 1.45).rotateZ(Math.PI * 0.775), keyColor, [0, 0.36, 0]);
    return new Group().add(block([0.05, 0.32, 0.03], keyColor, [0, 0.15, 0], 0.012), jaw);
}

function createToolbox(): Group {
    const top = 0.44;
    const toolbox = new Group().add(
        block([0.98, top, 0.52], brickColor, [0, top / 2, 0], 0.08),
        slab([0.84, 0.38, 0.01], darkColor, [0, top + 0.002, 0], 0.05).rotateX(-Math.PI / 2),
        slab([0.09, 0.1, 0.03], glowColor, [-0.27, top - 0.13, 0.262], 0.025),
        slab([0.09, 0.1, 0.03], glowColor, [0.27, top - 0.13, 0.262], 0.025),
        block([0.06, 0.44, 0.12], woodColor, [-0.4, top + 0.2, 0]),
        block([0.06, 0.44, 0.12], woodColor, [0.4, top + 0.2, 0]),
        shape(new CylinderGeometry(0.035, 0.035, 0.92, 16).rotateZ(Math.PI / 2), woodColor, [0, top + 0.36, 0]),
    );

    const tools = [
        { tool: createHammer(), x: -0.2, lean: 0.16 },
        { tool: createScrewdriver(), x: 0.03, lean: -0.1 },
        { tool: createWrench(), x: 0.22, lean: -0.22 },
    ];
    for (const { tool, x, lean } of tools) {
        tool.position.set(x, top - 0.12, 0.12);
        tool.rotation.z = lean;
        toolbox.add(tool);
    }

    toolbox.rotation.y = -0.18;
    return toolbox;
}

function createNotebook(): Group {
    const notebook = new Group().add(slab([0.5, 0.32, 0.014], coverColor, [0, 0, 0], 0.03).rotateX(-Math.PI / 2));

    for (const side of [-1, 1]) {
        const page = new Group().add(slab([0.225, 0.28, 0.016], paperColor, [0, 0, 0], 0.02).rotateX(-Math.PI / 2));
        const lines = [-0.08, -0.03, 0.02, 0.07].map((z) => block([0.15, 0.004, 0.012], keyColor, [0, 0.009, z], 0.001));
        page.add(...lines);
        page.position.set(side * 0.117, 0.022, 0);
        page.rotation.z = side * -0.1;
        notebook.add(page);
    }

    const pen = shape(new CylinderGeometry(0.012, 0.012, 0.26, 8).rotateX(Math.PI / 2), brickColor, [0.13, 0.05, 0.02]);
    pen.rotation.y = -0.5;
    return notebook.add(pen);
}

function createBench(): Group {
    const seatHeight = 0.4;
    const bench = new Group();

    for (const z of [-0.14, 0, 0.14]) {
        bench.add(block([1.36, 0.05, 0.12], woodColor, [0, seatHeight, z], 0.024));
    }

    const back = new Group().add(
        slab([1.36, 0.12, 0.045], woodColor, [0, 0.17, 0], 0.045),
        slab([1.36, 0.12, 0.045], woodColor, [0, 0.33, 0], 0.045),
    );
    back.position.set(0, seatHeight, -0.21);
    back.rotation.x = -0.16;
    bench.add(back);

    for (const x of [-0.56, 0.56]) {
        const support = block([0.06, 0.46, 0.05], darkColor, [x, seatHeight + 0.17, -0.27], 0.024);
        support.rotation.x = -0.16;
        bench.add(
            block([0.07, seatHeight, 0.07], darkColor, [x, seatHeight / 2, 0.15], 0.03),
            block([0.07, seatHeight, 0.07], darkColor, [x, seatHeight / 2, -0.17], 0.03),
            block([0.07, 0.05, 0.38], darkColor, [x, seatHeight - 0.05, 0], 0.024),
            support,
        );
    }

    const notebook = createNotebook();
    notebook.position.set(0.2, seatHeight + 0.15, -0.06);
    notebook.rotation.x = 0.8;
    bench.add(notebook);

    bench.rotation.y = 0.24;
    return bench;
}

function createMailboxOutline(halfWidth: number, sideHeight: number, bottom = 0): Shape {
    const outline = new Shape();
    outline.moveTo(-halfWidth, bottom);
    outline.lineTo(halfWidth, bottom);
    outline.lineTo(halfWidth, sideHeight);
    outline.absarc(0, sideHeight, halfWidth, 0, Math.PI, false);
    outline.closePath();
    return outline;
}

function createMailbox(): Group {
    const length = 0.62;
    const front = length / 2;
    const body = thicken((inset) => createMailboxOutline(0.21 - inset, 0.17, inset), length, 0.03);
    const opening = new ExtrudeGeometry(createMailboxOutline(0.18, 0.16), { depth: 0.01, bevelEnabled: false, curveSegments: 24 });
    const doorPanel = thicken((inset) => createMailboxOutline(0.2 - inset, 0.165, inset), 0.03, 0.012);

    const door = new Group().add(shape(doorPanel, brickColor));
    door.position.set(0, 0.005, front);
    door.rotation.x = 1.9;

    const letter = new Group().add(
        slab([0.27, 0.17, 0.012], paperColor, [0, 0, 0], 0.02),
        block([0.05, 0.05, 0.004], brickColor, [0.085, 0.045, 0.008], 0.002),
    );
    letter.position.set(0.01, 0.13, front + 0.06);
    letter.rotation.set(-0.25, 0, 0.12);

    const box = new Group().add(
        shape(body, brickColor),
        shape(opening.translate(0, 0.012, front), darkColor),
        door,
        letter,
        block([0.025, 0.28, 0.035], glowColor, [0.23, 0.28, 0.05], 0.012),
        block([0.025, 0.1, 0.15], glowColor, [0.23, 0.38, 0.1], 0.012),
    );
    box.position.y = 0.8;
    box.rotation.y = -0.5;

    return new Group().add(
        block([0.12, 0.8, 0.12], woodColor, [0, 0.4, 0]),
        block([0.3, 0.05, 0.3], woodColor, [0, 0.785, 0], 0.024),
        box,
    );
}

export function createModels(galleryCards: Group): Group[] {
    return [createCross(), createWorkspace(), createToolbox(), createBench(), galleryCards, createMailbox()];
}
