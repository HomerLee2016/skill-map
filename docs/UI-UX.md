# Skill Map — UI/UX guide

> Audience: Homer (and anyone changing the UI). A plain-language map of how the app looks and behaves, so UI/UX can be reviewed without reading code.
> Keep this file updated whenever a screen, menu, modal or mobile rule changes (see "Maintaining this doc" at the end).
> Last reviewed: 2026-11-30, with the profile picture crop dialog.

## 1. The big picture

- One page app, no URLs per screen. On desktop a **top bar** switches between five pages: **Roadmap, Lessons, Tests, Revision, Sharing hub** (plus **Admin** for admins only), and the **Me** button opens the Me page. On a phone a **bottom bar** with five tabs does this instead (section 6).
- All five pages stay mounted; the inactive ones are hidden (`.page-panel`). Switching is instant and keeps each page's state (selected lesson, open quiz).
- Everything the user does happens on the page itself or in a **modal** (centred pop-up) or a **dropdown menu** from the top bar.
- Dark theme is the default. Me has Light / Dark / Device cards; on desktop the top-bar toggle is a shortcut for Light and Dark. The choice is kept on the device (`skill-map-theme`).
- Layout is **desktop first, with one phone breakpoint at 768 px** (`src/mobile.css`, `src/contentEditor.css`).

## 2. Layout and navigation

```
┌ Top bar ─────────────────────────────────────────────────────────────┐
│ Skill Map  Roadmap Lessons Tests Revision Sharing   [workspace ▾] ⟳ 🦊 🌙 │
├───────────────┬──────────────────────────────────────────────────────┤
│ Sidebar       │ Page content                                         │
│ (tree/list)   │                                                      │
└───────────────┴──────────────────────────────────────────────────────┘
```

| Part | What it does | Code |
| --- | --- | --- |
| Top bar | Brand, page links, **workspace pill** (shows the current workspace name with a ▾; hover/long-press title "Current: <name>. Click to change workspace"; opens the workspace menu. Shows "Select Local Workspace" until one is chosen), **Sync icon** (signed in only; spins while syncing) and **Me button** (your avatar; opens the Me page), dark-mode toggle. Below 900 px the page links and the toggle fold into a ☰ dropdown; Sync and Me stay visible. On a phone the ☰, page links and Me button go away (bottom bar) | `components/TopBar.tsx`, `components/TopBarAccount.tsx` |
| Sidebar | Left panel on Roadmap, Lessons, Tests. Folder tree of items. The tree header holds four icon buttons: collapse all (⌃⌃), expand all (⌄⌄), assign item to folder (⤵) and add folder (+). Lessons and Tests also show one quiet banner, **How to manage a local workspace** (desktop only), which opens a picture tutorial modal (`components/help/LocalWorkspaceHelp.tsx`, images in `public/help/`) | `components/Sidebar/` |
| Page content | Roadmap graph, lesson text, quiz, revision tables, sharing tables | `Roadmap.tsx`, `Lessons.tsx`, `Tests.tsx`, `Revision.tsx`, `Sharing.tsx` |
| Reconnect banner | Shown under the top bar when the browser lost folder permission; one click asks again | `components/FolderReconnectBanner.tsx` |

### Workspaces
A **workspace** is one course (for example Japanese, Spanish). It is a local folder, a cloud-only copy, or both. The workspace menu (click the pill) lists them with:
- `📁` linked to a folder on this device, `☁` saved in the account
- a **red number bubble** = revision questions due now (shown for every workspace, folder or cloud-only)
- `☁✕` (red ✕) = stored only in this browser, not backed up (signed out)

The dropdown holds only that list (tap a row to open it) and **Manage workspaces…**. The **Manage workspaces** modal (`ManageWorkspacesDialog.tsx`) has, per row, `✏️` rename, `⬇️` download as ZIP and `🗑️` remove, and below the list: + Browse from local, + Import .zip, Duplicate and Merge, always visible: Duplicate and Merge are greyed out with a short reason underneath until you are signed in with one / two workspaces in your account. Rename is inline (Save name / Cancel), needs a free non-empty name (max 200) and works for browser and cloud workspaces; a folder workspace takes the folder's name, so its pencil is disabled. Remove swaps the modal for the confirm step and Cancel returns to the list (never two dialogs at once). A new browser or Demo copy whose name is taken gets the next number ("Demo copy 2"); existing names are never changed.

### Me page (`Me.tsx`)
Opened by the Me button (desktop) or the Me tab (phone). Top to bottom:
- your avatar, display name and email;
- **Avatar**: five emoji presets or a **＋** tile to upload a picture. Choosing a file opens the **Crop profile picture** dialog (below); only **Save picture** stores it, as a 256×256 JPEG shown round;
- **Display name**: one name per account, saved with the single blue **Save** button (it only appears when the name changed). It is the name the Sharing hub shows, and the hub always reads the latest, so older shares update too. The publish dialog no longer asks for a name. Until you set one, your Google name (else "Anonymous") is used; the email is never shown;
- **Sync**: Auto sync toggle, "Last synced", and an amber "N items changed in two places" row when a sync found a conflict (opens the conflict dialog);
- **Theme**: Light / Dark / Device cards (radio group: icon with the label underneath);
- **Tutorial**: one secondary **Replay tutorial** button (not a toggle; it also shows signed out). It starts the first-time tour again and does not change whether the tour counts as done;
- **This device** (only while the old default workspace's store still holds records, e.g. after an older version): a muted "Old default records" count and a secondary **Clear old records** button. It opens the typed-word confirm (type REMOVE) and clears only that store; your own workspaces and the cloud are never touched. The section disappears once it is empty;
- **Admin** row (admins only; opens the Admin page, Me stays highlighted);
- **Sign out**. Signed out: a short text and **Sign in with Google**, plus the Theme cards.
Needs the `user_profiles` migration (`supabase/migrations/20261128000000_user_profiles.sql`); without it saving shows "Profiles need the user profiles database script…" and nothing changes. Sync questions (conflicts, reviews) open from `components/SyncDialogs.tsx` at app level, so they appear on every screen.

## 3. Pages

- **Roadmap**: React Flow skill graph. Nodes link to lessons and tests. A YAML panel edits the same roadmap both ways. In the sidebar the selected roadmap has an icon-only red-tinted **🗑 Delete** on its row (disabled with a reason when editing is blocked); the confirm says the roadmap is removed from this workspace, the account and synced devices, and that lessons, tests and revision history stay. Needs the `roadmap_tombstones` migration for the delete to reach other devices.
- **Lessons**: sidebar tree of lessons; the right side renders the lesson markdown (audio players inline). Icon buttons **✏ Edit** and **🗑 Delete** (tooltips, no text) sit at the right of the lesson's title row. Sidebar: **＋ Add lesson**; the title row has collapse-all and expand-all icons and a **⋮** menu (Add folder, Manage lesson). No separate section header under it.
- **Tests**: sidebar tree of tests; the right side runs one question at a time with a question tracker, instant right/wrong feedback (after a wrong answer the blue **Next Question** is the single primary button), optional audio and auto-advance, a score screen and a review of wrong answers. Icon buttons **✏ Edit** and **🗑 Delete** sit on the test's subtitle row; answer options have 8 px between them (44 px tall on phone). Sidebar: **＋ Add test**; the title row has the same icons and **⋮** menu (Add folder, Manage test).
- **Revision**: five-star spaced repetition over answered questions. While answering, an icon-only **✕ Exit revision** button (top-right above the question tracker, 44 px, `aria-label` + tooltip) goes back to the summary; answers so far are kept. The "Revision review" screen (Review Incorrect Answers) has the same ✕. On a phone, the bottom action buttons (**Next Question**, **Finish review**, **Review Incorrect Answers**) also slide up docked above the bottom bar whenever the real button is off-screen (see UI-UX-RULES section 12). The Learnt summary card shows the charts and score cards, then the table. A **⋮ kebab menu** at the card's top-right holds Remove records, Import revision data, Export revision data and Remove local data. Remove records switches the card's top-right to a secondary **Remove (n)** (opens the red confirm dialog) and **Cancel** while rows are ticked.
- **Sharing hub**: publish a snapshot (shown under your Me display name), browse and clone others' workspaces, vote/star, report. A pinned **Demo workspace** card sits above the list (also signed out): counts, a "What is inside" list and one button. One blue **Import copy** button makes a new editable workspace "Demo copy", opens it and touches nothing else: in your account when signed in, otherwise stored in this browser (IndexedDB). Browser workspaces that are not in your account show a ☁ with a red ✕ ("Not backed up") in the workspace menu, which turns into the normal ☁ once they are uploaded; deleting one asks you to type its name and suggests a ZIP backup first. The Demo itself is never listed in the workspace menu.
- **Empty workspace**: a new workspace (the Default one) has no lessons, tests or roadmaps. Each of those pages says so, points at **＋ Add lesson / Add test** where it exists, and offers a secondary **Open Sharing hub** button (`EmptyWorkspaceHint`).
- **Admin** (only for users in the database's `app_admins` table; hidden for everyone else): lists every Supabase script bundled with the build as Applied / Not run (checked against `migration_log` and the real tables), with one primary **Check again** button. Below it a read-only **Diagnostics** list shows the build commit and time, the saved workspace selection, the revision store opened at startup versus now, and every revision store in this browser with its record and due counts (for troubleshooting on a phone without dev tools).

### First-time tutorial (`useTutorial`, `components/tutorial/TutorialOverlay.tsx`)
- A dark layer covers the whole screen except one highlighted element (blue ring). Only that element and the tour card can be used: other taps and Enter/Space do nothing and the card's hint line flashes red. **Skip tutorial** is a pill at the top right, level with the top bar (it drops just below the bar when the highlighted element sits there, e.g. the Me avatar). Skip ends the tour for good.
- Steps (`services/tutorialSteps.ts`): Welcome, Sign in (signed out only; the button is secondary "Skip login"), a warning that data then lives only in this browser and may be lost (only after Skip login), Demo (only while the workspace is empty; click the highlighted **Import copy**), then one step per tab (click the highlighted tab: Roadmap, Lessons, Tests, Revision, Share, Me; on a phone Lessons is the Study tab and Tests the switch under the bar), and a last card on **Replay tutorial** with **Done**.
- Starts on first launch only: per account when signed in (flag `skill_map_tutorial_done` in the Supabase user metadata plus a local copy), per device when signed out (`skill-map.tutorial-done`). Finishing or skipping marks it done. The current step is remembered (`skill-map.tutorial-progress`), so the Google sign-in redirect or a reload continues the tour, and the login step drops out once signed in. Without usable browser storage it never auto-starts (it could not remember), but Replay works.
- If the highlighted element cannot be shown (for example the page links folded into ☰ at 769 to 900 px) the card shows a **Next** button instead of leaving the user stuck. The same happens when the highlighted button is disabled.
- E2E: tests mark the tour done by default (`tutorial: false` fixture option); `e2e/tutorial.spec.ts` sets `tutorial: true`.

## 4. Editing lessons and tests (new)

### Add / edit lesson (`LessonEditorModal`)
1. **AI prompt guide** panel (open when adding). It holds the workspace's markdown guide, with **Copy guide** and **Edit guide**.
2. **Id (file name)**: filled from the title; cannot change later.
3. Tabs **Markdown | Preview**; paste the AI's markdown, check the preview.
4. **Add lesson / Save changes**.

### Add / edit test (`TestEditorModal`)
- Same guide panel and id field.
- Tabs **UI mode | YAML mode**. Adding starts in YAML mode (paste what the AI gave you); editing starts in UI mode. Switching converts between them; a YAML error blocks the switch and says why.
- **UI mode**: test title, then one card per question: a type picker (**Multiple choice** or **JLPT star**), a multi-line question box, answer rows with a radio button for the correct one (add/remove answers), optional explanation and audio link, move up/down and delete. A JLPT star card has the sentence (with `____ ★`) and four numbered choices; it is saved in the guide's format (choices written as `1:`–`4:` inside the question, options `"1"`–`"4"`).
- **YAML mode**: a plain monospace box.
- Problems show under the form in red (block saving) or amber (warnings). Saving is disabled until the errors are fixed.
- When rewording questions of an existing test, a checkbox keeps their stars and next review date.

### Delete
A small confirm dialog says what happens (roadmap links removed, revision history stays). Deleting also reaches the account and other devices.

### Conflicts
- **Large revision change** (`RevisionGuardDialog.tsx`, the Blocked | Applying picker, shown when a sync would add or delete many revision rows): On desktop one footer row holds **Ignore this device…** at the bottom-left and Reset, Cancel and **Apply my choices** (the blue button) at the right; on phone Reset/Cancel/Apply keep their row and Ignore gets its own full-width row below. It opens the same confirm step as below. Confirming stops the paused sync (nothing is written), makes this browser a new device and syncs from the cloud only.
- **Two copies found** (first sync on a device when this device and the cloud both hold different data; `components/SyncConflictDialog.tsx`): **Merge both (newest wins)** is the one blue button, then Keep cloud and Keep this device. **Ignore this device…** sits apart on its own row (secondary) and swaps the same dialog to a confirm step (no second modal): it says this browser starts fresh from the cloud, its revision records and folder link are dropped, local-only data is lost, and the folder's files, the cloud and the sign-in stay. **Download backup first** saves the workspace zip plus revision JSON. Cancel (calm) goes back; **Ignore this device** is the only red button. The confirm step is one shared component (`IgnoreDeviceConfirm.tsx`) used by both dialogs. On phone the confirm buttons stack full width with Cancel last.
- Saving something another device changed is refused with a message, never merged silently.
- After Sync now, items changed on two devices open **Changed in two places** with "Use account version" / "Keep this device" per item.

## 5. Modals
- **Crop profile picture** (`components/AvatarCropDialog.tsx`, opened from the Me avatar upload): the whole picture shows, dimmed outside a white circle that is the exact cut. Drag to move; zoom with the slider, mouse wheel or two-finger pinch (1× to 4×); arrow keys move it when the picture is focused. The picture always covers the circle (no empty gaps). Cancel or Esc discards it; Save picture (the one blue button) saves. The picture area is capped by the screen height so Save and Cancel stay reachable on small phones with large text. The crop maths lives in `utils/avatarImage.ts` (unit tested).

All modals share `.modal-overlay` (dimmed backdrop) and `.modal-dialog` (rounded panel). Close with the Cancel button; editors also close with the ✕ or Esc.

| Modal | Size on desktop | On phone |
| --- | --- | --- |
| Editors (lesson, test) | centred, up to 920 px wide, scrolling body, fixed header and footer | **full screen** (100dvh), footer buttons full width |
| Confirm / conflict / workspace dialogs | about 460 px, centred | centred, buttons stacked, full width |

## 6. Mobile (≤ 768 px)

- Top bar is slim: `Skill Map … workspace pill ⟳`. The ⟳ icon is **Sync now**; nothing else lives there.
- A **bottom bar** with five tabs, each an icon with its label underneath: **Roadmap, Study, Revision, Share, Me** (`components/MobileNav.tsx`). The active tab is blue. **Study** holds Lessons and Tests behind a **Lessons | Tests** switch under the top bar, and reopens whichever was used last. **Me** shows your avatar and is where Auto sync, Theme, display name and Admin live. Tabs are 56 px tall; the bar adds only a third of the iPhone bottom inset (about 11 px) below them.
- Between 769 and 900 px (small desktop windows) the desktop top bar stays, with a ☰ dropdown for the page links and the dark toggle.
- The sidebar is a **drawer**: closed by default, opened with the `❯` tab at the left edge, closed again after picking an item. Content has extra left padding to clear that tab.
- Tap targets are at least 40–44 px; inputs inside editors use 16 px text so iOS does not zoom.
- Tables (Revision, Sharing) become stacked rows or scroll sideways.
- The Roadmap toolbar becomes a 2×2 grid under the progress bar.

## 7. Theming

- Colours are CSS variables on `:root` (light) and overridden under `.app-shell-dark` (dark) in `src/index.css`. New UI must use the variables (`--panel-bg`, `--panel-border`, `--lessons-text`, `--lessons-content-bg`, `--modal-*`, `--toolbar-btn-*`) and never hard-code colours, except status colours (red errors, amber warnings, green correct).
- Toggles use the `.toggle-track` switch component. Theme choice is `Light | Dark | Device` (`utils/themePreference.ts`); Device follows the system setting live.

### App icon
- One navy tile (`#0f172a`) with a white globe, open book and an S on the left page. Single colour on purpose.
- Files in `public/`: `icon.svg` (full detail master, keep it as the source), `favicon.svg` (simplified, bolder, for browser tabs), `favicon-32.png`, `apple-touch-icon.png` (180), `icon-192.png`, `icon-512.png`, `manifest.webmanifest`. Linked from `index.html`; covered by `e2e/app-icon.spec.ts`.
- To change the design: edit `icon.svg` and `favicon.svg`, then re-export the PNGs (square, full-bleed: iOS and Android round the corners themselves).

## 8. Reusable patterns

| Pattern | Class / component |
| --- | --- |
| Primary button (max one per page/dialog) | `.toolbar-btn.toolbar-btn--primary` (gradient) |
| Secondary button (default) | `.toolbar-btn` (neutral). Rules: `docs/UI-UX-RULES.md` |
| Danger confirm | `.toolbar-btn--danger` |
| Icon button | `.icon-btn` |
| Dialog buttons | `.modal-btn-cancel`, `.modal-btn-save`, `.ce-danger` for destructive |
| Text inputs | `.modal-input`, labels `.modal-label` |
| Dropdown menus | the workspace menu closes on outside click |
| Radio picking cards (icon, label underneath) | `.me-theme` / `.me-theme--selected` |
| Avatar | `components/Avatar.tsx` (emoji, picture or person outline) |
| Tabs in editors | `.ce-tabs` / `.ce-tab` |
| Inline notices | `.ce-notice` (amber, dismissible) above lesson/test content after a partly failed save |
| Kebab / action menu | `PopoverMenu` (`align="right"`, `closeOnSelect`) + `.menu-list-item`; rules: `docs/UI-UX-RULES.md` section 11 |
| Popovers, tags, vote buttons | `components/sharing/` |

## 9. Behaviour rules worth remembering

- Anything the user changes is saved straight away (no global Save), except the roadmap YAML which has an explicit Save and an unsaved-changes prompt.
- Editing is only offered when it can be saved: signed in, a folder workspace, or a workspace stored in this browser (Demo copy or a zip import while signed out). Otherwise the buttons are disabled and a line explains why. A fresh Default workspace is empty and, signed in, editable.
- Errors are shown next to the action that caused them, in plain words, with what was or was not changed.
- A picture the user uploads is never saved straight away: they review the cut first (crop dialog). Preset avatars still save on tap. Size limits are applied to the cropped result, so no 720 px shrink is needed any more.
- Emulating "large text" in tests: a body `zoom` or a root `font-size` hack misleads (zoom breaks `vh`, the app is mostly px). Raise the font size of the dialog itself and check Save and Cancel stay visible.

## 10. Maintaining this doc

Update this file in the same PR whenever you add or change a page, menu, modal, mobile rule or shared component. Check desktop and phone and show the screenshots in the Claude thread; do not commit them to the repo.
