## Test-driven development

Build every feature and bug fix test-first with the `/mattpocock-skills:tdd` skill: load it before writing the first line of code.

## Design work

Use these skills whenever a change affects how foldie looks or feels. Both are vendored in `.claude/skills`.

- `/impeccable` before and while designing: new pages, restyling, layout, colour, type, motion, critique and polish. Load it before the first UI edit.
- `/web-design-guidelines` after the UI code is written: check the changed files for accessibility, focus, forms, touch and performance, and fix what it finds.

foldie's own rules win over their advice: the UX principle in `README.md` and the pinned brand decisions in `PRODUCT.md`. Don't add another general style skill next to `/impeccable`; two of them give conflicting directions.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
