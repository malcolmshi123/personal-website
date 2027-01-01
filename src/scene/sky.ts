import {
    BufferGeometry,
    CircleGeometry,
    Color,
    Float32BufferAttribute,
    Group,
    Mesh,
    MeshBasicMaterial,
    Points,
    PointsMaterial,
    Shape,
    ShapeGeometry,
    type Camera,
} from "three";
import { day, dusk, moonColor, night, starColor, sunColor } from "./palette";
import { moonDrop, sunDrop } from "./sunset";
import { sunRadius, type SunPlace } from "./view";

export type Sky = {
    group: Group;
    color: Color;
    update(place: SunPlace, camera: Camera, nightAmount: number, growth: number, opacity: number): void;
    dispose(): void;
};

const duskStrength = 0.65;
const starCount = 70;

function createCrescent(radius: number): ShapeGeometry {
    const cutRadius = radius * 7 / 8;
    const cutX = radius * 5 / 8;
    const cutY = radius * 4 / 8;
    const distance = Math.hypot(cutX, cutY);
    const cutAngle = Math.atan2(cutY, cutX);
    const outerAngle = Math.acos((radius ** 2 + distance ** 2 - cutRadius ** 2) / (2 * radius * distance));
    const innerAngle = Math.acos((distance ** 2 + cutRadius ** 2 - radius ** 2) / (2 * distance * cutRadius));

    const shape = new Shape();
    shape.absarc(0, 0, radius, cutAngle + outerAngle, cutAngle - outerAngle + 2 * Math.PI, false);
    shape.absarc(cutX, cutY, cutRadius, cutAngle + Math.PI + innerAngle, cutAngle + Math.PI - innerAngle, true);
    return new ShapeGeometry(shape, 64);
}

function createStars(): BufferGeometry {
    const positions: number[] = [];

    for (let index = 1; index <= starCount; index += 1) {
        const across = (index * 0.7549) % 1;
        const up = (index * 0.5698) % 1;
        positions.push((across - 0.5) * 34, 2 + up * 9, -14);
    }

    return new BufferGeometry().setAttribute("position", new Float32BufferAttribute(positions, 3));
}

export function createSky(): Sky {
    const sun = new Mesh(new CircleGeometry(sunRadius, 96), new MeshBasicMaterial({ color: sunColor, transparent: true }));
    const moon = new Mesh(createCrescent(0.7), new MeshBasicMaterial({ color: moonColor, transparent: true }));
    const stars = new Points(createStars(), new PointsMaterial({ color: starColor, size: 0.07, transparent: true }));
    const group = new Group().add(sun, moon, stars);
    const color = new Color();

    return {
        group,
        color,
        update(place, camera, nightAmount, growth, opacity) {
            const [x, y, z] = place.position;
            const scale = place.scale * growth;

            sun.position.set(x, y - place.travel * sunDrop(nightAmount), z);
            moon.position.set(x, y - place.travel * moonDrop(nightAmount), z);
            sun.scale.setScalar(scale);
            moon.scale.setScalar(scale);
            sun.material.opacity = opacity;
            moon.material.opacity = opacity;
            sun.visible = nightAmount < 1 && opacity > 0;
            moon.visible = nightAmount > 0.5 && opacity > 0;
            sun.quaternion.copy(camera.quaternion);
            moon.quaternion.copy(camera.quaternion);
            stars.material.opacity = 0.9 * Math.max(0, nightAmount * 2 - 1);
            stars.visible = stars.material.opacity > 0;
            color.lerpColors(day.sky, night.sky, nightAmount).lerp(dusk, Math.sin(nightAmount * Math.PI) * duskStrength);
        },
        dispose() {
            for (const object of [sun, moon, stars]) {
                object.geometry.dispose();
                object.material.dispose();
            }
        },
    };
}
