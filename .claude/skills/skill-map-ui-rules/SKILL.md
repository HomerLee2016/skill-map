---
name: skill-map-ui-rules
description: Apply Skill Map UI/UX principles and rules when adding or changing any page, dialog, menu or button (one blue primary per page, red only for destructive confirms, icon-only familiar actions, kebab menus, placement, spacing, colours, naming) and QA it on desktop and phone.
---

`docs/UI-UX-RULES.md` is the source of truth. Read it (principles in section 0) before changing UI; do not copy its rules here.

Quick checklist:
- ONE primary button per page/dialog; red only on the final confirm of a destructive action (the opener is secondary).
- 3+ secondary actions on a card go in a ⋮ `PopoverMenu` (rules section 11).
- Edit/delete on items: icon-only `ContentActions` with title + aria-label.
- CSS variables only; sentence-case verb-first labels; Remove vs Delete used consistently.
- Spacing on the 4/8/12/16/24 scale.
- Phone navigation is the bottom bar (max five icon+label tabs, active tab blue); group pages with a segmented switch, keep settings/account on the Me tab, never ask for a name in another dialog (rules section 12).
- Blue is only for the one primary button and the selected state of navigation (tab, radio card, avatar).

Flow (rules section 13): plan and reuse components, change code and `docs/UI-UX.md`, grep old label text in `src`/`regression`/`docs`, run tsc + tests, capture desktop/phone x light/dark and the interactive states, read every screenshot and review all UI you pass through, fix findings yourself and re-capture, push one PR, then reply with screenshots first and a point-form summary (screenshots go in the thread, never the repo; say what you did not check).

Update `docs/UI-UX.md` when a page, menu or modal changes.
