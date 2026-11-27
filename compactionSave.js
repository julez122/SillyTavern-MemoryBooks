import { createWorldInfoEntry, saveWorldInfo, worldInfoCache } from '../../../world-info.js';
import { eventSource, event_types } from '../../../../script.js';
import { uuidv4 } from '../../../utils.js';
import { fingerprintRegenerationEntry } from './memoryRegeneration.js';
import { readExistingLorebookForMemory } from './memoryLorebookSave.js';
import { withStmbWriteLane } from './stmbJobs.js';
import { tr } from './i18nHelpers.js';

export const COMPACTION_METADATA_KEY = 'STMB_compaction';

// Keep the terminal markers used to recognize Clips and Side Prompt trackers.
const MANAGED_TITLE_SUFFIX = /( \[STMB Clip\]| \(STMB (?:SidePrompt|Side Prompt|Plotpoints|Scoreboard|Tracker)\))$/;
const SOURCE_IDENTITY_FIELDS = [
    'STMB_memorySaveId', 'STMB_sidePromptRegeneration',
    'STMB_canonical', 'STMB_canonicalLorebook', 'STMB_canonicalEntryUid',
    'STMB_canonicalMemoryNumber', 'STMB_inclusionGroup',
    'disabledBySummaryId', 'disabledByArcId',
];

export function makeCompactedEntryTitle(sourceTitle, lorebookData) {
    const title = String(sourceTitle || '').trimEnd();
    const suffix = title.match(MANAGED_TITLE_SUFFIX)?.[0] || '';
    const base = (suffix ? title.slice(0, -suffix.length) : title)
        .replace(/ \(Compacted(?: \d+)?\)$/, '');
    const occupied = new Set(Object.values(lorebookData.entries || {})
        .map(entry => String(entry?.comment || '').trimEnd().toLocaleLowerCase()));
    let number = 1;
    let candidate;
    do {
        candidate = `${base} (Compacted${number === 1 ? '' : ` ${number}`})${suffix}`;
        number++;
    } while (occupied.has(candidate.toLocaleLowerCase()));
    return candidate;
}

export function populateCompactedEntry(copy, source, lorebookName, lorebookData, content, operationId) {
    const uid = copy.uid;
    Object.assign(copy, structuredClone(source));
    copy.uid = uid;
    copy.comment = makeCompactedEntryTitle(source.comment, lorebookData);
    copy.content = getCompactedCopyContent(content, source.comment, copy.comment);
    // Preserve activation, filters, memory tier/range, and valid summary sources.
    // Save/retry IDs, linked-copy ownership and rollback snapshots belong to the
    // original entry. This independent copy must not impersonate that entry.
    for (const field of SOURCE_IDENTITY_FIELDS) delete copy[field];
    if (source.STMB_inclusionGroup && source.group === source.STMB_inclusionGroup) {
        copy.group = '';
        copy.groupOverride = false;
    }
    const indexes = Object.values(lorebookData.entries || {})
        .filter(entry => entry !== copy && Number.isFinite(Number(entry?.displayIndex)))
        .map(entry => Number(entry.displayIndex));
    copy.displayIndex = indexes.length ? indexes.reduce((max, index) => Math.max(max, index), -1) + 1 : 0;
    copy[COMPACTION_METADATA_KEY] = {
        version: 1,
        operationId,
        sourceLorebook: lorebookName,
        sourceUid: source.uid,
    };
    return copy;
}

function getCompactedCopyContent(content, sourceTitle, copyTitle) {
    const suffix = ' [STMB Clip]';
    if (!String(sourceTitle || '').trimEnd().endsWith(suffix)) return content;
    const sourceHeadline = sourceTitle.trimEnd().slice(0, -suffix.length).trim();
    const copyHeadline = copyTitle.slice(0, -suffix.length).trim();
    // Clip editing expects wrapper labels to match the title. Keep this new
    // copy editable without changing facts or arbitrary headings in the body.
    return content
        .replace(`=== ${sourceHeadline} ===`, `=== ${copyHeadline} ===`)
        .replace(`=== END ${sourceHeadline} ===`, `=== END ${copyHeadline} ===`);
}

export function createCompactionSaveId() {
    return `stmb-compaction-${uuidv4()}`;
}

async function publishConfirmedCache(lorebookName, data) {
    worldInfoCache.set(lorebookName, data);
    try {
        await eventSource.emit(event_types.WORLDINFO_UPDATED, lorebookName, data);
    } catch (error) {
        console.warn('STMemoryBooks: Could not refresh Compaction lorebook listeners:', error);
    }
}

/** Save only after review, sharing the same write lane as queued memory jobs. */
export async function saveCompactionDraft({ lorebookName, sourceEntry, content, saveAsNew = false, operationId = createCompactionSaveId() }) {
    const draft = String(content || '').trim();
    if (!draft) throw new Error(tr('STMemoryBooks_Compaction_Empty', 'Compaction returned empty content.'));
    return await withStmbWriteLane({ type: 'lorebook', name: lorebookName }, async () => {
        const fresh = await readExistingLorebookForMemory(lorebookName);
        if (saveAsNew) {
            // A failed acknowledgement may follow a successful disk write.
            // Retrying this review must find that copy, not create another one.
            const savedCopy = Object.values(fresh.entries).find(entry =>
                entry?.[COMPACTION_METADATA_KEY]?.operationId === operationId);
            if (savedCopy) {
                if (savedCopy.content !== getCompactedCopyContent(draft, sourceEntry.comment, savedCopy.comment)) throw new Error(tr('STMemoryBooks_Compaction_AlreadySaved', 'This draft was already saved as a new entry. Close this review and open the saved entry to edit it.'));
                await publishConfirmedCache(lorebookName, fresh);
                return { entry: savedCopy, lorebookData: fresh, created: true };
            }
        }
        const source = fresh.entries[sourceEntry.uid];
        if (!saveAsNew && source && fingerprintRegenerationEntry(source) === fingerprintRegenerationEntry({ ...sourceEntry, content: draft })) {
            await publishConfirmedCache(lorebookName, fresh);
            return { entry: source, lorebookData: fresh, created: false };
        }
        if (!source || fingerprintRegenerationEntry(source) !== fingerprintRegenerationEntry(sourceEntry)) {
            throw new Error(tr('STMemoryBooks_Compaction_TargetChanged', 'The original entry changed or was removed after this draft was generated. Copy the draft or cancel and open Compaction again. Nothing was overwritten.'));
        }
        const beforeSave = structuredClone(fresh);
        let target = source;
        if (saveAsNew) {
            target = createWorldInfoEntry(lorebookName, fresh);
            if (!target) throw new Error(tr('STMemoryBooks_Clip_ErrorCreateEntryFailed', 'Failed to create clip entry.'));
            populateCompactedEntry(target, source, lorebookName, fresh, draft, operationId);
        } else {
            target.content = draft;
        }
        let writeError;
        try {
            await saveWorldInfo(lorebookName, fresh, true);
        } catch (error) {
            writeError = error;
        }
        let persisted;
        try {
            persisted = await readExistingLorebookForMemory(lorebookName);
            if (fingerprintRegenerationEntry(persisted.entries[target.uid]) !== fingerprintRegenerationEntry(target)) {
                throw new Error(tr('STMemoryBooks_Compaction_SaveUnconfirmed', 'Could not confirm that the compacted entry was saved. Your draft is still available here.'));
            }
        } catch (error) {
            // Native save updates its cache optimistically, even on HTTP failure.
            // Restore the confirmed disk version, or the last known original.
            await publishConfirmedCache(lorebookName, persisted || beforeSave);
            throw writeError || error;
        }
        await publishConfirmedCache(lorebookName, persisted);
        return { entry: persisted.entries[target.uid], lorebookData: persisted, created: saveAsNew };
    });
}
