# Skill Map — UI/UX rules

Short rules so every page and dialog looks clean and consistent. Check them before adding or changing UI.

## 0. Principles (the "why" behind the rules)
1. **One thing per screen to do next.** Show a single blue action; everything else steps back. If everything is highlighted, nothing is.
2. **Quiet by default.** Neutral grey for most controls, colour only where it carries meaning (blue = next step, red = destructive, amber = warning, green = correct).
3. **Put actions next to what they act on.** Edit/delete live on the title/subtitle row of the item, right-aligned, not in a separate toolbar row above it.
4. **Familiar things get icons, new things get words.** Pencil and bin are icon-only (with tooltip + aria-label); anything the user has not seen before keeps a text label.
5. **Same thing, same look, same name** on every page, both themes and both screen sizes. Reuse components before inventing styles.
6. **Make the safe choice easy, the risky choice deliberate.** Destructive actions need a confirm that says what is lost and what stays; cancel is always the calmer button.
7. **Phone is not an afterthought.** Same hierarchy, bigger tap targets (44 px), full-width stacked dialog buttons.
8. **Say why.** Disabled controls, empty lists and errors explain the reason and the next step in plain words.
9. **Less chrome.** Remove a button, label or divider before adding one. Do not repeat an action in two places in the same colour.

## 1. Buttons (most important rule)
- **One primary (blue) button per page or dialog** — the single action the user most likely wants next. Class: `toolbar-btn toolbar-btn--primary` (modals may use `modal-btn-save`).
- Everything else is **secondary**: plain `toolbar-btn` (neutral grey, bordered) or `modal-btn-cancel`.
- **Danger (red)** `toolbar-btn--danger` only on the final confirm of a destructive action. The button that *opens* that confirm is secondary.
- Dialog footer order: Cancel (secondary) on the left, confirm (primary/danger) on the right.
- Repeated buttons (table rows, list items) are secondary, never primary.
- Navigation-style buttons (sidebar action lists, canvas toolbars) are secondary. If the page header already has the primary for an action, do not duplicate it in blue.
- Actions belong on the same row as the item they act on, right-aligned (e.g. edit/delete icons beside the test subtitle).
- Disabled = 50% opacity, `not-allowed` cursor, and a tooltip or line saying why.

## 2. Spacing
- 4 / 8 / 12 / 16 / 24 px scale only. 8 px between buttons, 16 px inside cards, 24 px between sections. (Some older cards still use 10 / 14 px; use the scale for anything new and when you touch them.)
- Phone: 16 px side gutter, tap targets at least 40 px.

## 3. Typography
- Page title 24 px bold, card title 18 px, body 14 px, helper text 12–13 px muted.
- One font everywhere: `var(--app-font)` (Inter, then system fonts), set on `html/body/#root`; `button, input, select, textarea` inherit it (browsers otherwise show their own, e.g. Arial). Anything rendered outside `.app-layout` (portals, overlays) still inherits from `body`, so never hard-code another family; only code areas use monospace.
- Button labels: sentence case ("Start revision", not "Start Revision"), verb first, 1–3 words.

## 4. Colour
- Always CSS variables (`--panel-bg`, `--lessons-text`, `--toolbar-btn-bg`, ...). No hard-coded colours except status: red = error/destructive, amber = warning, green = correct/done.
- Blue means "do this next" or "you are here". It is allowed for the single primary button and for the **selected state of navigation** (the active bottom-bar tab, the chosen radio card, a selected avatar). Do not use it for decoration, links or unselected items.
- Every screen must be checked in both light and dark.

## 5. Icons and emoji
- Prefer one consistent inline SVG set (stroke 2, 16 px, `currentColor`) over emoji for actions; emoji only in decorative labels already in use.
- Optional, one per button at most, always before the label, never the only cue for a destructive action. Icon-only buttons need `aria-label` and a title.

## 6. Modals
- One purpose per modal, title says the action. Close with Cancel, ✕ or Esc. Never stack two modals.
- Editors full-screen on phone; confirm dialogs centred with full-width stacked buttons.
- Destructive confirm says exactly what is removed and what stays. When a dialog already has a primary and several choices, the risky one sits apart and swaps the same dialog to its confirm step (never stack a second modal); offer a backup there if data would be lost. Scope phone-only CSS to a class, not `:last-child` (it also hits the first step).

## 7. Empty, loading and error states
- Empty: one sentence on why it is empty + the next step (a single secondary or primary button).
- Loading: say what is loading; buttons show "Saving…" and disable.
- Errors: plain words next to the action that failed, and say what was or was not changed.

## 8. Naming and consistency
- Same thing, same name everywhere (Workspace, Lesson, Test, Revision, Roadmap). Do not mix "Remove", "Delete" and "Clear" for the same thing: **Remove** = take out of a list/device, **Delete** = permanent.
- Reuse existing components/classes (see UI-UX.md section 8) before inventing new ones.

## 9. Page checklist
1. How many blue buttons are visible? (must be ≤ 1 per page/dialog; the selected tab/card highlight is not a button)
2. Is red used only for the final destructive confirm?
3. Light + dark, desktop + phone checked, including the interactive states in section 13?
4. Labels sentence case, names consistent?
5. Empty and error states present?

## 10. Icon-only buttons
- Use icon-only (`icon-btn`) for repeated, well-known row/header actions such as edit and delete (`ContentActions`). Always add `title` + `aria-label`; delete icon is red-tinted but opens a confirm. Text buttons for anything unfamiliar or primary.

## 11. Menus (kebab ⋮)
- Three or more secondary actions on one card or header go into a ⋮ menu at the card's top-right. The primary action stays visible outside the menu.
- Use `PopoverMenu` (`components/sharing/PopoverMenu.tsx`) with `align="right"` and `closeOnSelect`; items are `.menu-list-item` buttons (sentence case, verb first, 44 px tall on phone).
- A disabled item says why (title). Destructive items open a confirm; the menu item itself is not red.
- Keep file inputs and dialogs **outside** the menu panel, because the panel unmounts when it closes.
- When a mode needs its own buttons (e.g. selecting rows to remove), swap them into the kebab's spot instead of adding a second toolbar.

## 12. Navigation, phone bottom bar and Me
- Phone (≤ 768 px) navigates with a **bottom bar of at most five tabs**: icon (24 px, stroke 2) with a label underneath, 56 px tall, active tab blue (icon pill + bold label). Group related pages in one tab with a segmented switch (Study = Lessons | Tests) instead of adding a sixth tab.
- **Safe area:** `index.html` keeps `viewport-fit=cover`, so iOS reports `env(safe-area-inset-*)`. Anything fixed to a screen edge (full-screen dialogs, modal overlays) adds that inset as padding. The phone bottom bar adds **a third** of the bottom inset (about 11 px on iPhone, 0 on phones without one), because its 56 px tabs already leave slack above the home indicator; keep it compact, do not add the full inset. Test with CDP `Emulation.setSafeAreaInsetsOverride` (`e2e/safe-area.spec.ts`).
- The phone top bar keeps only brand, workspace and one icon-only action (Sync). Settings and account things live on the **Me** tab, not in a menu.
- **Docked primary button (phone only):** when a question page's one primary button (**Next Question**, **Finish review**, **Review Incorrect Answers**, **Back to Test/Summary**, **Close review**; any new bottom action on Tests or Revision pages should use it too) is scrolled out of view, a copy slides up (220 ms) docked right above the bottom bar, and slides away once the real button is in view. Hidden by default, so short pages and desktop never show it. Built with `PhoneDockedButton.tsx`: the dock is portalled into the `.tests-content` pane and sticks to its bottom edge (`bottom: -32px` cancels the pane's bottom padding). The dock copy is `aria-hidden`; the inline button stays the accessible one.
- Desktop keeps the top bar links; below 900 px they fold into a ☰ dropdown. Desktop has no bottom bar. Both reach Me (desktop: avatar button).
- Pick-one settings with few choices (theme) use **radio cards**: icon with the label underneath, selected card blue-bordered. A person's name and avatar are set once on Me and read everywhere else; never ask for a name inside another dialog.
- An entry point for a rare role (Admin) is a row on Me, shown only to that role.

## 13. UI change flow and QA

Run `npm run test:e2e` after any UI change and add or update a spec in `e2e/` for new behaviour (rules in section 12 are covered by `e2e/audit.spec.ts`).
Follow these steps in order for every UI change. Keep it to **one PR** unless the user asks to split.

1. **Plan.** Read sections 0 to 12. Grep for an existing component or class before inventing one (e.g. `PopoverMenu`, `icon-btn`, `modal-*`).
2. **Change.** Update `docs/UI-UX.md` in the same PR. If you rename a label, grep `src`, `regression` (e2e) and `docs` for the old text and update every hit.
3. **Check.** `npx tsc -b`, `npm test`, `npx oxlint` (warnings that were already there are fine). Say if you could not run e2e.
4. **Capture.** Run the app and take screenshots: desktop (1280) and phone (390), light and dark, and the states, not only the resting page: menu open, selection mode, dialogs, empty and error states.
5. **Review all UI/UX you see, not just your change.** Open and read **every** screenshot, plus every screen, menu and dialog you pass through, against sections 0 to 12: blue buttons, red use, naming, spacing, colours, alignment, phone tap targets, empty and error text.
6. **Fix, then re-capture.** Fix what you find in the same PR (spacing, casing, alignment, colours, tap targets); do not ask first. Larger redesigns go in your reply as a proposal. Repeat steps 4 to 6 until nothing looks off.
7. **Push.** Commit, check against `origin/main` (`git merge-tree --write-tree origin/main HEAD`), push, then watch CI.
8. **Report.** Attach the screenshots in the Claude thread first (copy them to `/mnt/project-files/qa-screenshots/<topic>/`, never into the repo), then a short point-form summary: what changed, test results, and anything you did not check.

Things that bit us before:
- Phone: scroll wide tables sideways. Only the table scrolls; the card header and its actions stay put.
- A first-time tutorial dims the whole screen: new fixed UI must not sit where a tutorial highlight can be (the Skip button moves for that reason), and e2e tests start with the tour marked done (`tutorial: false` fixture option) so it never covers them.
- Wait for transitions to finish before capturing (a button mid-fade looks disabled).
- Screenshot recipe (Playwright, pre-installed Chromium at `/opt/pw-browsers/chromium`):
  - theme is stored in `localStorage` key `skill-map-theme` (`light` | `dark` | `device`); seed it with `addInitScript`, or use the Me theme cards;
  - on phone use the bottom bar (`.mobile-nav-tab`, then `.study-switch-btn` for Lessons/Tests); `regression/nav.ts` has `openPageByName` and `pressSync`;
  - a signed-in run needs the fake Supabase in `regression/mobile-nav.e2e.ts` (copy its `install` helper);
  - seed Revision data by importing a JSON file (`{ "version": 1, "records": [...] }`) through the file input with `accept="application/json"`.
