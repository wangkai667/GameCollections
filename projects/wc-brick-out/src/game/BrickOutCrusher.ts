export const CRUSHER_CAPACITY = 7;

export interface PickupResult {
    slot: number;
    matched: boolean;
    full: boolean;
}

// Equal colors stay adjacent. The third piece clears the pair before capacity is checked.
export function previewPickup<T extends string>(slots: readonly T[], color: T): PickupResult {
    const firstIndex = slots.indexOf(color);
    const matched = firstIndex >= 0 && slots[firstIndex + 1] === color;
    return {
        slot: firstIndex === -1 ? slots.length : firstIndex,
        matched,
        full: !matched && slots.length + 1 >= CRUSHER_CAPACITY,
    };
}

export function applyPickup<T extends string>(slots: T[], color: T): PickupResult {
    const result = previewPickup(slots, color);
    if (result.matched) {
        slots.splice(result.slot, 2);
    } else {
        slots.splice(result.slot, 0, color);
    }
    return result;
}

// First settle all held colors. With an empty tray any permutation of two
// complete triples is safe, because the tray cannot reach seven.
export function safeDeck<T extends string>(
    pool: readonly T[], tray: readonly T[], random: () => number
): T[] | null {
    if (tray.length >= CRUSHER_CAPACITY) return null;
    const held = new Map<T, number>();
    const remaining = new Map<T, number>();
    for (const color of tray) held.set(color, (held.get(color) ?? 0) + 1);
    for (const color of pool) remaining.set(color, (remaining.get(color) ?? 0) + 1);

    const pairs: T[] = [], singles: T[] = [], triples: T[] = [];
    for (const [color, count] of held) {
        const left = (remaining.get(color) ?? 0) - (3 - count);
        if (count > 2 || left < 0) return null;
        (count === 2 ? pairs : singles).push(color);
        remaining.set(color, left);
    }
    if (singles.length === CRUSHER_CAPACITY - 1) return null;
    for (const [color, count] of remaining) {
        if (count % 3 !== 0) return null;
        for (let i = 0; i < count; i += 3) triples.push(color);
    }
    function shuffle(arr: T[]): T[] {
        for (let i = arr.length - 1; i > 0; i--) {
            const j = Math.floor(random() * (i + 1));
            [arr[i], arr[j]] = [arr[j], arr[i]];
        }
        return arr;
    }
    const deck = shuffle(pairs);
    for (const color of shuffle(singles)) deck.push(color, color);
    shuffle(triples);
    for (let i = 0; i < triples.length; i += 2) {
        const a = triples[i], b = triples[i + 1];
        if (b === undefined) deck.push(a, a, a);
        else deck.push(...shuffle([a, a, a, b, b, b]));
    }
    return deck;
}
