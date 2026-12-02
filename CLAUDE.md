@AGENTS.md

# Claude Code specifics

## Browser checks (Claude in Chrome)

- Open your own tab and close it when you're done. Reuse `localhost:5173` if it answers;
  otherwise start `pnpm dev` with `run_in_background`.
- Drive a whole scenario (click → wait → measure) in one `javascript_tool` call that returns a
  JSON summary, rather than a series of screenshots.
- Record downloads instead of saving files:
  `HTMLAnchorElement.prototype.click = function () { if (this.download) (window.__saved ??= []).push(this.download); }`.
  Toasts are `.mantine-Notification-root`.
- Start from an empty media cache:
  `await (await import('/src/shared/lib/media-cache/index.ts')).mediaCache.clear()`.
- Use real key presses. A synthetic `Escape` on `document` throws inside Mantine; that's a test
  artifact, not an app bug.
- Chrome is no proof for Safari or iOS. Serve the build on the LAN and ask the developer to
  check on the phone.

## Context

- Don't read `public/demo/**`, `offline-fixtures/**`, `research/**`, `dist/**`,
  `pnpm-lock.yaml` or binary fixtures. They are big, generated or sensitive.
- Keep check output short without losing its exit code: a pipe into `tail` or `grep` reports
  success even when the check fails. Gate on the check itself:
  `pnpm -s check > check.log 2>&1 && git commit … ; tail -15 check.log`.
- Decisions that matter to everyone go into AGENTS.md, with the developer's agreement, not only
  into personal memory.
