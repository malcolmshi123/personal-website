import {
    Color,
    DirectionalLight,
    HemisphereLight,
    LinearSRGBColorSpace,
    MathUtils,
    Mesh,
    MeshLambertMaterial,
    PlaneGeometry,
    type PerspectiveCamera,
    Scene,
    Vector3,
    WebGLRenderer,
} from "three";
import type { GalleryPhoto } from "@/content/photos";
import type { Theme } from "@/lib/theme";
import { groundFarEdge, hillHeight, layoutFor, type HillLayout } from "./hill";
import { createSharpness } from "./frame-rate";
import { createGalleryCards, type PhotoSpot } from "./gallery-cards";
import { watchGraphicsLoss } from "./graphics-loss";
import { easeOut, moveToward } from "./motion";
import { createObjects, type ObjectSpot } from "./objects";
import { day, night } from "./palette";
import { applyPose, createCamera, mixPoses, poseForObject, type HillWindow, type Pose } from "./pose";
import { createSky } from "./sky";
import { lightAt } from "./sunset";
import { createTrees } from "./trees";
import { placeSun, poseForHill, sunRadius, toScreen, type PageEdges } from "./view";

export type SkySpot = { x: number; y: number; radius: number };

export type SceneSpots = { sky: SkySpot; objects: ObjectSpot[]; photos: PhotoSpot[] };

export type HoverTarget = "sky" | number | `photo ${number}`;

export type HillSceneOptions = {
    theme: Theme;
    onFail: () => void;
    onSkyColor: (color: string) => void;
};

export type OpenPage = { index: number; hillWindow: HillWindow };

export type ScreenSize = { width: number; height: number; canvasHeight: number };

export type HillScene = {
    photos: GalleryPhoto[];
    setTheme(theme: Theme, fadeMs: number): void;
    setHover(target: HoverTarget, hovered: boolean): void;
    setHidden(hidden: boolean): void;
    show(size: ScreenSize, edges: PageEdges, page: OpenPage | null, moveMs: number): SceneSpots;
    findPhotoSpot(index: number): PhotoSpot | null;
    setPhotoTaken(index: number, taken: boolean): void;
    dispose(): void;
};

const fullLight = Math.PI;
const lightDistance = 14;
const hoverMs = 200;
const hoverGrowth = 0.12;
const dayLight = { sunStrength: 0.55, skyStrength: 0.8, slopeShade: 0.105, shadowShade: 0.055 };
const nightLight = { sunStrength: 0.34, skyStrength: 0.92, slopeShade: 0.36, shadowShade: 0.09 };

const grassShading = `
    float facing = clamp(dot(normal, directionalLights[0].direction) / sunHeight, 0.0, 1.6);
    vec3 outgoingLight = (reflectedLight.indirectDiffuse + diffuseColor.rgb * flatSunlight)
        * (1.0 + slopeShade * (facing - 1.0) - shadowShade * (1.0 - getShadowMask()) * min(facing, 1.0));
`;

const grassUniforms = `
    uniform float sunHeight;
    uniform vec3 flatSunlight;
    uniform float slopeShade;
    uniform float shadowShade;
    #include <shadowmask_pars_fragment>
`;

function createSunLight(): DirectionalLight {
    const light = new DirectionalLight();
    light.castShadow = true;
    light.shadow.mapSize.set(2048, 2048);
    light.shadow.normalBias = 0.03;
    light.shadow.bias = -0.0006;
    Object.assign(light.shadow.camera, { left: -9, right: 9, top: 8, bottom: -6, near: 0.5, far: 40 });
    return light;
}

function createGrass() {
    const uniforms = {
        sunHeight: { value: 1 },
        flatSunlight: { value: new Color() },
        slopeShade: { value: 0 },
        shadowShade: { value: 0 },
    };
    const material = new MeshLambertMaterial();
    material.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, uniforms);
        shader.fragmentShader = shader.fragmentShader
            .replace("void main() {", `${grassUniforms}void main() {`)
            .replace(/vec3 outgoingLight = [^;]+;/, grassShading);
    };
    return { material, uniforms };
}

function createGround(layout: HillLayout): PlaneGeometry {
    const geometry = new PlaneGeometry(44, 36, 220, 180).rotateX(-Math.PI / 2).translate(0, 0, groundFarEdge + 18);
    const positions = geometry.attributes.position;

    for (let index = 0; index < positions.count; index += 1) {
        positions.setY(index, hillHeight(layout, positions.getX(index), positions.getZ(index)));
    }

    geometry.computeVertexNormals();
    return geometry;
}

export function createHillScene(canvas: HTMLCanvasElement, { theme, onFail, onSkyColor }: HillSceneOptions): HillScene {
    const renderer = new WebGLRenderer({ canvas, antialias: true });
    renderer.outputColorSpace = LinearSRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
    renderer.debug.onShaderError = (gl, _program, vertexShader, fragmentShader) => {
        if (gl.isContextLost()) {
            return;
        }

        console.error("A shader in the 3D hill failed to compile.", gl.getShaderInfoLog(vertexShader), gl.getShaderInfoLog(fragmentShader));
        queueMicrotask(onFail);
    };

    const scene = new Scene();
    const camera = createCamera();
    const homeCamera = createCamera();
    const pageCamera = createCamera();
    const skyLight = new HemisphereLight("#ffffff", "#b0a58c");
    const sunLight = createSunLight();
    const sky = createSky();
    const grass = createGrass();
    let layout = layoutFor(canvas.clientWidth, canvas.clientHeight);
    const ground = new Mesh(createGround(layout), grass.material);
    ground.receiveShadow = true;
    let trees = createTrees(layout);
    const galleryCards = createGalleryCards(startAnimating);
    const objects = createObjects(galleryCards.group);
    objects.place(layout);
    scene.add(skyLight, sunLight, sky.group, ground, trees.group, objects.group);

    let sun = placeSun(homeCamera, layout, canvas.clientWidth, canvas.clientHeight);
    let shownSkyColor = "";
    let nightTarget = theme === "dark" ? 1 : 0;
    let nightAmount = nightTarget;
    let frame = 0;
    let lastFrameTime = 0;
    let isHidden = false;
    let isPageOpen = false;
    let screen = { width: 1, height: 1 };
    let fromPose: Pose | null = null;
    let toPose: Pose | null = null;
    let moveAmount = 1;
    let moveDuration = 0;
    const sharpness = createSharpness();
    let fadeDuration = 0;
    const hovers = new Map<HoverTarget, { amount: number; target: number }>();

    function applyHovers(atRest = false) {
        for (const [target, { amount }] of hovers) {
            const grown = atRest ? 0 : easeOut(amount);

            if (typeof target === "number") {
                objects.setGrowth(target, 1 + hoverGrowth * grown);
            } else if (target !== "sky") {
                galleryCards.setLift(Number(target.slice("photo ".length)), grown);
            }
        }
    }

    function findRestingPhotoSpots(width: number, height: number): PhotoSpot[] {
        applyHovers(true);
        const spots = galleryCards.photos.map((_photo, index) => galleryCards.findSpot(index, homeCamera, width, height));
        applyHovers();
        return spots;
    }

    function updateLight(sunOpacity: number) {
        const amount = MathUtils.smoothstep(nightAmount, 0, 1);
        const light = lightAt(amount, layout.light.height);
        const sunStrength = (light.source === "sun" ? dayLight : nightLight).sunStrength * layout.light.strength * light.strength;

        sunLight.position.set(sun.light.x, Math.max(0.5, light.height), sun.light.z).setLength(lightDistance);
        const sunHeight = sunLight.position.y / lightDistance;

        grass.material.color.lerpColors(day.grass, night.grass, amount);
        skyLight.intensity = MathUtils.lerp(dayLight.skyStrength, nightLight.skyStrength, amount) * fullLight;
        sunLight.color.lerpColors(day.light, night.light, amount);
        sunLight.intensity = sunStrength * fullLight;
        grass.uniforms.sunHeight.value = sunHeight;
        grass.uniforms.flatSunlight.value.copy(sunLight.color).multiplyScalar(sunStrength * sunHeight);
        grass.uniforms.slopeShade.value = MathUtils.lerp(dayLight.slopeShade, nightLight.slopeShade, amount) * light.strength;
        grass.uniforms.shadowShade.value = MathUtils.lerp(dayLight.shadowShade, nightLight.shadowShade, amount) * light.strength;

        const growth = 1 + hoverGrowth * easeOut(hovers.get("sky")?.amount ?? 0);
        sky.update(sun, camera, amount, growth, sunOpacity);
        renderer.setClearColor(sky.color);
        const skyColor = `#${sky.color.getHexString()}`;

        if (skyColor !== shownSkyColor) {
            shownSkyColor = skyColor;
            onSkyColor(skyColor);
        }
    }

    function currentPose(): Pose | null {
        return fromPose && toPose ? mixPoses(fromPose, toPose, easeOut(moveAmount)) : null;
    }

    function resize(isStill: boolean) {
        const ratio = sharpness.ratioFor(window.devicePixelRatio, isStill);

        if (canvas.width !== Math.floor(screen.width * ratio) || canvas.height !== Math.floor(screen.height * ratio)) {
            renderer.setPixelRatio(ratio);
            renderer.setSize(screen.width, screen.height, false);
        }
    }

    function render(isStill = frame === 0) {
        const pose = currentPose();

        if (!pose) {
            return;
        }

        resize(isStill);
        applyPose(camera, pose, screen.width, screen.height);
        updateLight(pose.sunOpacity);
        renderer.render(scene, camera);
    }

    function animate(time: number) {
        const elapsed = time - lastFrameTime;
        lastFrameTime = time;
        renderer.shadowMap.needsUpdate ||= nightAmount !== nightTarget;
        nightAmount = moveToward(nightAmount, nightTarget, elapsed, fadeDuration);

        if (moveAmount < 1) {
            sharpness.note(elapsed);
            moveAmount = moveToward(moveAmount, 1, elapsed, moveDuration);

            if (moveAmount === 1) {
                sharpness.finishGlide();
            }
        }
        let settled = nightAmount === nightTarget && moveAmount === 1;

        for (const hover of hovers.values()) {
            renderer.shadowMap.needsUpdate ||= hover.amount !== hover.target;
            hover.amount = moveToward(hover.amount, hover.target, elapsed, hoverMs);
            settled &&= hover.amount === hover.target;
        }

        applyHovers();
        render(settled);
        frame = settled ? 0 : requestAnimationFrame(animate);
    }

    function startAnimating() {
        if (frame === 0 && !isHidden) {
            lastFrameTime = performance.now();
            frame = requestAnimationFrame(animate);
        }
    }

    const stopWatchingGraphics = watchGraphicsLoss(canvas, document, {
        onRestore: () => {
            renderer.shadowMap.needsUpdate = true;
            render();
        },
        onGiveUp: onFail,
    });

    function findSkySpot(viewCamera: PerspectiveCamera, width: number, height: number): SkySpot {
        const center = new Vector3(...sun.position);
        const top = new Vector3(0, sunRadius * sun.scale, 0).applyQuaternion(viewCamera.quaternion).add(center);
        const { x, y } = toScreen(viewCamera, center, width, height);
        return { x, y, radius: y - toScreen(viewCamera, top, width, height).y };
    }

    return {
        photos: galleryCards.photos,
        setTheme(nextTheme, fadeMs) {
            nightTarget = nextTheme === "dark" ? 1 : 0;
            fadeDuration = fadeMs;

            if (isHidden) {
                nightAmount = nightTarget;
            }

            startAnimating();
        },
        setHover(target, hovered) {
            hovers.set(target, { amount: hovers.get(target)?.amount ?? 0, target: hovered ? 1 : 0 });
            startAnimating();
        },
        setHidden(hidden) {
            if (hidden === isHidden) {
                return;
            }

            isHidden = hidden;

            if (!hidden) {
                renderer.shadowMap.needsUpdate = true;
                startAnimating();
                return;
            }

            cancelAnimationFrame(frame);
            frame = 0;
            nightAmount = nightTarget;
            moveAmount = 1;
        },
        show({ width, height, canvasHeight }, edges, page, moveMs) {
            const nextLayout = layoutFor(width, height);

            if (nextLayout !== layout) {
                layout = nextLayout;
                ground.geometry.dispose();
                ground.geometry = createGround(layout);
                scene.remove(trees.group);
                trees.dispose();
                trees = createTrees(layout);
                scene.add(trees.group);
                objects.place(layout);
                renderer.shadowMap.needsUpdate = true;
            }

            if (isPageOpen !== (page !== null)) {
                isPageOpen = page !== null;
                hovers.forEach((hover) => {
                    hover.target = 0;
                });
            }

            const homePose = poseForHill(layout, width, height, edges);
            applyPose(homeCamera, homePose, width, height);
            const nextSun = placeSun(homeCamera, layout, width, height);
            renderer.shadowMap.needsUpdate ||= nextSun.light.x !== sun.light.x;
            sun = nextSun;

            let nextPose = homePose;
            if (page) {
                const hasObject = page.index >= 0;
                nextPose = hasObject ? poseForObject(objects.findBounds(page.index), page.hillWindow) : poseForHill(layout, width, height, edges, page.hillWindow);

                applyPose(pageCamera, nextPose, width, height);
                const spot = findSkySpot(pageCamera, width, height);
                nextPose.sunOpacity = spot.y - spot.radius < edges.header + 8 ? 0 : 1;
            }

            if (moveMs > 0 && toPose) {
                fromPose = currentPose();
                moveAmount = 0;
                moveDuration = moveMs;
            } else if (moveAmount === 1) {
                fromPose = nextPose;
            }

            toPose = nextPose;
            screen = { width, height: canvasHeight };
            render(moveAmount === 1);
            startAnimating();
            return {
                sky: findSkySpot(homeCamera, width, height),
                objects: objects.findSpots(homeCamera, width, height),
                photos: findRestingPhotoSpots(width, height),
            };
        },
        findPhotoSpot(index) {
            return isHidden ? null : galleryCards.findSpot(index, camera, screen.width, screen.height);
        },
        setPhotoTaken(index, taken) {
            galleryCards.setTaken(index, taken);
            renderer.shadowMap.needsUpdate = true;
            render();
        },
        dispose() {
            cancelAnimationFrame(frame);
            stopWatchingGraphics();
            ground.geometry.dispose();
            grass.material.dispose();
            trees.dispose();
            galleryCards.dispose();
            objects.dispose();
            sky.dispose();
            renderer.dispose();
        },
    };
}
