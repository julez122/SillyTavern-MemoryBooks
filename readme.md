# 📕 Memory Books

This is my personal fork of aikohanasakis [Memory Books](https://github.com/aikohanasaki/SillyTavern-MemoryBooks) extension.

---

## `custom-features` branch changes

**Among various CSS fixes, the following features of the extension were fixed, removed, added or changed:**

- **Fix and removal:** Removed hardcoded love/lust sludge and "Story Suggestions" that contaminated outputs by any model. [⤷](https://github.com/julez122/SillyTavern-MemoryBooks/commit/ce9d1bcfa216160ff5e8309a8ca6cb2c9ba07a77) , [⤷](https://github.com/aikohanasaki/SillyTavern-MemoryBooks/pull/72)
- **Removal** Deleted outdated user guides, different language userguides, locales and copyright notices stamped at the start of each file. [⤷](https://github.com/julez122/SillyTavern-MemoryBooks/commit/e523277e9fc230dfda2ca47aa56038b17cda6309)
- **Fix:** Prevented lorebook duplication, entries not saving, entries showing up only after a SillyTavern reload and empty lorebook being bound to chats. New names are trimmed after truncation and checked for same-label collisions. [⤷](https://github.com/julez122/SillyTavern-MemoryBooks/commit/6098f7ccc3eda5122a6fbff98ee304f57c46f834) , [⤷](https://github.com/julez122/SillyTavern-MemoryBooks/commit/5b3ea9fb1a194dae07c830aba9851410c6859b0e)
- **Change:** Added save-as-copy option for compaction. Preserves original entries when saving compacted copies, with unique titles and inherited settings. [⤷](https://github.com/julez122/SillyTavern-MemoryBooks/commit/5ffff2415fec38b7a68f3324e4176bd19f2a2fd0)
- **Change:** Turned keyword text `<input>`s into `<textarea>`s and gave them a specific class (`.stmb-keywords`) for better mobile accessibility.

---

### Modification Details

#### Local modification: neutral relationship reports

This copy modifies upstream 9.2.3's **Status** Side Prompt. It describes any relationship using established facts, each participant's perspective, changes and evidence, trust/boundaries/communication, goals, and unresolved questions. It has no attraction factors or numerical relationship ladder, and does not suggest future plot developments. Romance or sexuality is included only when established in the supplied story. Other Memory Books features are unchanged.

Both **Prompt** and **Response Format** are updated, including the translated defaults and downloadable Side Prompt packs. Existing saved copies of recognized upstream wording are migrated without resetting their names, enabled state, triggers, profiles, lorebook settings, or set references. Exact known sections can be replaced within a customized format. Unrecognized legacy wording is preserved and marked **Review relationship instructions** in the tracker list and editor; inspect both fields before using such a custom tracker.

Before migrating saved wording, the extension saves a complete recovery copy to your SillyTavern user files as `stmb-side-prompts-before-neutral-status-<timestamp>-<id>.json`. Backup filenames appear under `relationshipPromptBackups` in a Side Prompts JSON export. If backup or save fails, migration stops; it does not reset your prompts. These copies contain your saved prompt configuration and should be kept private. To recover custom text, copy the relevant original fields from the backup into the editor. Importing a backup is additive and runs migration again; it is not a rollback command.

Install the patched extension files, including **index.build.js**, then reload SillyTavern. Keep a copy of this modified folder; an upstream extension update may overwrite the local patch. Do not use **Recreate Built-in Side Prompts** for this update, because it resets every built-in tracker's settings. Stop old pending jobs and start a new run: queued requests retain their original assembled prompt, including on retry. Existing reports and regeneration/rollback history are preserved. The new instructions correct unsupported interpretations during future updates, but cannot automatically repair every inaccurate claim already saved in a lorebook; review old reports and regenerate from the relevant original scene where needed.

Developer commands (from this folder): `node bin/update-relationship-prompts.js` synchronizes neutral translations/packs and the legacy recognition hashes; `node --experimental-vm-modules --test` runs tests; `bun run build.ts` rebuilds the files loaded by SillyTavern. Historical wording exists only in migration recognition and regression fixtures, not in active generation defaults. See [CONTEXT.md](CONTEXT.md) for patch architecture and verification status.

#### 2026-11-22 duplicate-lorebook fix on `custom-features`

New names are trimmed after truncation and checked for same-label collisions. The queue, branch sources, and related lorebook lookups use existing names verbatim. Branch copying verifies and binds its own destination before a memory request proceeds. Single-book saves confirm the persisted entry before progress and editor refresh. Queued retries retain the approved draft and stable save ID until the write is confirmed. Existing duplicate books can be repaired by explicitly rebinding to the populated file.

#### 2026-11-27 Compaction: save a separate copy

**Compact Entry** generates a draft for review. The review offers **Save as new entry** alongside **Replace with Compacted Version**, **Copy Compacted Draft** and **Cancel**. A new copy receives its own UID and a collision-safe **(Compacted)** title while retaining activation settings, keywords, placement, filters and memory provenance. The original and its on/off state stay unchanged; toggle either version in the lorebook. Both remain available in Compaction, with wrapping titles on narrow screens.

Copies clear source-specific save IDs, linked-copy ownership, parent-disable links and Side Prompt rollback snapshots. Saving shares the job system's lorebook write lane, verifies the persisted result, and retains the review on stale targets or save failures. Compaction itself remains a direct popup workflow.

---

# Original README

Memory Books is a SillyTavern extension for creating and managing long-term chat memory. It turns completed scenes or automatically selected portions of a chat into structured, editable lorebook entries that preserve important events, decisions, relationships, discoveries, promises, and unresolved threads.

As your chat grows, older messages can be hidden from the active context while their important information remains available through the Memory Book. You keep a durable record of what actually happened without carrying the entire raw conversation inside every new request.

Use Memory Books manually when you want precise control over scene boundaries, or automate the process and let it create memories as the chat continues.

> **Not sure how AI memory actually works?**
> Read [How Memory Works in SillyTavern](https://www.hanasaki.ai/ref/stmemory.html) for a plain-language explanation of chat history, summaries, lorebooks, vector retrieval, trackers, and where Memory Books fits.

## 📖 Learn Memory Books

STMB has a lot of features, and its documentation became too large to navigate comfortably as a traditional README. Choose whichever guide option works best for you. 

### Quickstart

Just want to get STMB up and running? [Start here.](./Start_Here.md)

### AI Reference Manual

Download the [Memory Books AI Reference Manual](userguides/1%20Memory_Books_AI_Reference_Manual.md), upload it to your preferred assistant, and ask it questions about Memory Books.

## Copyright and License

SillyTavern Memory Books is Copyright © 2024–2026 Aiko Hanasaki.

See [LICENSE](./LICENSE).
