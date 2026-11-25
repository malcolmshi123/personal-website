type Sized = { width: number; height: number };

export type Pile<T> = { label: string; photos: T[] };

export type DealtCard<T> = { key: number; photo: T; label: string; slot: number };

export function columnsForWidth(width: number): number {
    if (width <= 760) {
        return 2;
    }
    return width <= 1100 ? 3 : 4;
}

export function placeInColumns<T extends Sized>(photos: T[], count: number): T[][] {
    const columns = Array.from({ length: count }, () => ({ photos: [] as T[], height: 0 }));
    for (const photo of photos) {
        const shortest = columns.reduce((low, column) => (column.height < low.height ? column : low));
        shortest.photos.push(photo);
        shortest.height += photo.height / photo.width;
    }
    return columns.map((column) => column.photos);
}

export function createDealer<T>(piles: Pile<T>[], shuffle: (photos: readonly T[]) => T[]): (slot: number) => DealtCard<T> {
    const remaining = piles.map(() => [] as T[]);
    let dealt = 0;
    return (slot: number): DealtCard<T> => {
        const pileIndex = dealt % piles.length;
        if (remaining[pileIndex].length === 0) {
            remaining[pileIndex] = shuffle(piles[pileIndex].photos);
        }
        dealt += 1;
        return { key: dealt, photo: remaining[pileIndex].pop()!, label: piles[pileIndex].label, slot };
    };
}

export function tossFrontCard<T>(cards: DealtCard<T>[], incoming: DealtCard<T>): DealtCard<T>[] {
    return [...cards.filter((card) => card.slot >= 0).map((card) => ({ ...card, slot: card.slot - 1 })), incoming];
}
