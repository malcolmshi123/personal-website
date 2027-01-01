type Box = { left: number; top: number; width: number; height: number };
type Card = { x: number; y: number; width: number; height: number; angle: number };

export type GrowthFrame = { transform: string; clipPath: string };

const frameCorner = 14;
const cardCorner = 0.06;

export function shrinkToCard(card: Card, frame: Box): GrowthFrame {
    const scale = Math.max(card.width / frame.width, card.height / frame.height);
    const right = card.x - (frame.left + frame.width / 2);
    const down = card.y - (frame.top + frame.height / 2);
    const cropX = (frame.width - card.width / scale) / 2;
    const cropY = (frame.height - card.height / scale) / 2;
    return {
        transform: `translate(${right}px, ${down}px) rotate(${card.angle}rad) scale(${scale})`,
        clipPath: `inset(${cropY}px ${cropX}px round ${card.width * cardCorner / scale}px)`,
    };
}

export const fullSize: GrowthFrame = {
    transform: "translate(0px, 0px) rotate(0rad) scale(1)",
    clipPath: `inset(0px 0px round ${frameCorner}px)`,
};
