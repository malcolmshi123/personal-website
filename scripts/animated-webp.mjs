const headerSize = 12;
const neverBlend = 0b10;
const animationFlag = 0b10;

function chunk(name, content) {
    const head = Buffer.alloc(8);
    head.write(name, 0, "latin1");
    head.writeUInt32LE(content.length, 4);
    return Buffer.concat([head, content, Buffer.alloc(content.length % 2)]);
}

function frameChunk({ image, delay }, width, height) {
    const head = Buffer.alloc(16);
    head.writeUIntLE(width - 1, 6, 3);
    head.writeUIntLE(height - 1, 9, 3);
    head.writeUIntLE(delay, 12, 3);
    head.writeUInt8(neverBlend, 15);
    return chunk("ANMF", Buffer.concat([head, image.subarray(headerSize)]));
}

export function joinWebpFrames(frames, { width, height }) {
    const canvas = Buffer.alloc(10);
    canvas.writeUInt8(animationFlag, 0);
    canvas.writeUIntLE(width - 1, 4, 3);
    canvas.writeUIntLE(height - 1, 7, 3);
    const animation = Buffer.alloc(6);
    const chunks = [chunk("VP8X", canvas), chunk("ANIM", animation), ...frames.map((frame) => frameChunk(frame, width, height))];
    return chunk("RIFF", Buffer.concat([Buffer.from("WEBP", "latin1"), ...chunks]));
}
