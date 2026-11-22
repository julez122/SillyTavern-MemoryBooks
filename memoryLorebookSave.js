import { eventSource, event_types, getRequestHeaders } from '../../../../script.js';
import { saveWorldInfo, worldInfoCache, world_names } from '../../../world-info.js';
import { tr } from './i18nHelpers.js';

function unavailableLorebook(name) {
    return new Error(tr('STMemoryBooks_MemorySaveLorebookUnavailable', 'Lorebook "{{name}}" could not be loaded.', { name }));
}

async function readSavedLorebook(name) {
    const response = await fetch('/api/worldinfo/get', {
        method: 'POST',
        headers: getRequestHeaders(),
        body: JSON.stringify({ name }),
        cache: 'no-store',
    });
    if (!response.ok) throw unavailableLorebook(name);
    const data = await response.json();
    if (!data?.entries || typeof data.entries !== 'object') throw unavailableLorebook(name);
    return data;
}

export async function readExistingLorebookForMemory(name) {
    if (!world_names?.includes(name)) throw unavailableLorebook(name);
    const data = await readSavedLorebook(name);
    // SillyTavern returns the same empty entries object for a missing file.
    if (Object.keys(data.entries).length === 0) {
        const response = await fetch('/api/settings/get', {
            method: 'POST',
            headers: getRequestHeaders(),
            body: '{}',
            cache: 'no-store',
        });
        if (!response.ok) throw unavailableLorebook(name);
        const { world_names: names } = await response.json();
        if (!names?.includes(name)) throw unavailableLorebook(name);
    }
    return data;
}

export function findMemoryBySaveId(data, saveId) {
    if (!saveId) return undefined;
    return Object.values(data.entries).find(entry => entry?.STMB_memorySaveId === saveId);
}

async function publishCacheUpdate(name, data) {
    worldInfoCache.set(name, data);
    try {
        await eventSource.emit(event_types.WORLDINFO_UPDATED, name, data);
    } catch (error) {
        console.warn('STMemoryBooks: Could not refresh lorebook listeners:', error);
    }
}

export async function restoreConfirmedMemoryInCache(name, data, entry) {
    const cached = worldInfoCache.get(name) || structuredClone(data);
    cached.entries[entry.uid] = entry;
    await publishCacheUpdate(name, cached);
}

function matchesMemoryEntry(data, expected) {
    const entry = data?.entries?.[expected.uid];
    return !!entry && entry.uid === expected.uid &&
        entry.content === expected.content &&
        entry.STMB_memorySaveId === expected.STMB_memorySaveId;
}

export async function saveVerifiedMemoryEntry(name, data, entry) {
    let writeError;
    try {
        // Retain native cache updates, editor debounce handling, and extension events.
        await saveWorldInfo(name, data, true);
    } catch (error) {
        writeError = error;
    }

    try {
        const persisted = await readSavedLorebook(name);
        if (matchesMemoryEntry(persisted, entry)) return;
        throw new Error(tr('STMemoryBooks_MemorySaveUnconfirmed', 'Could not confirm that the memory was saved to "{{name}}".', { name }));
    } catch (error) {
        // The native helper updates the cache before the server write. Remove only
        // this unconfirmed addition so other cached editor changes are preserved.
        const cached = worldInfoCache.get(name);
        if (matchesMemoryEntry(cached, entry)) {
            delete cached.entries[entry.uid];
            await publishCacheUpdate(name, cached);
        }
        throw writeError || error;
    }
}
