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

QA (rules section 12): review all UI/UX you pass through while testing, not just your change, and fix what is off yourself (small things in the same PR, bigger redesigns as a proposal) rather than asking; read every screenshot, desktop + phone, light + dark; test menu open, selection mode, phone sideways scroll and post-transition states; show screenshots in the Claude thread (never commit them); say what you did not check.

Update `docs/UI-UX.md` when a page, menu or modal changes.
