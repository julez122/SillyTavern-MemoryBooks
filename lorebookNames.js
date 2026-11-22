// Use this key only to check proposed names for collisions. A stored lorebook
// name is a filename stem and must be passed to reads and writes verbatim.
export function lorebookNameCollisionKey(name) {
    return String(name || '')
        .trim()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase();
}
