@AGENTS.md

# Claude Code

What follows applies only to Claude Code. Everything else is in AGENTS.md, which is imported
above.

## Checking in the browser (Claude in Chrome)

- Open your own tab and close it when you're done. Reuse the dev server on `localhost:5173` if
  it answers. If it doesn't, start `pnpm dev` in the background.
- Downloads: don't let real files pile up in the developer's Downloads folder. Record them
  instead:
  `HTMLAnchorElement.prototype.click = function () { if (this.download) (window.__saved ??= []).push(this.download); }`
  Then press the button and read `window.__saved` and the toasts
  (`.mantine-Notification-root`).
- To start from an empty media cache (dev server only):
  `await (await import('/src/shared/lib/media-cache/index.ts')).mediaCache.clear()`.
- Mobile: resize the window to 375 × 812. For Safari and iOS behaviour, build, serve over the
  LAN (see Commands) and ask the developer to check on the phone. Chrome is not proof for Apple
  devices.
- Use real key presses, not synthetic events. A synthetic `Escape` dispatched on `document`
  throws inside Mantine. The error is a test artifact, not a bug in the app.
- One `javascript_tool` call can drive a whole scenario (click → wait → measure) and return a
  JSON summary. Prefer that to a long series of screenshots.

## Background processes

- Run the dev server, the LAN preview and long builds with `run_in_background`. Tell the
  developer the URL and stop what you started when it's no longer needed.
- GUI tools can hang on bad input (`qlmanage` on a fragmented MP4). Run them in the background
  and kill them if they stall.

## Context economy

- Don't read `public/demo/**`, `offline-fixtures/**`, `research/**`, `dist/**`,
  `pnpm-lock.yaml` or binary fixtures. They are big, generated or sensitive. Use `ls`, sizes
  and small parsers instead.
- Filter noisy output: `pnpm -s check 2>&1 | tail -15`. While iterating, run only the affected
  tests. Run the full check before committing.
- Run independent reads and commands in parallel.
- The codebase is small, so work directly. Use subagents only when the developer asks for them.

## Memory

Decisions that matter to anyone working on the repo belong in AGENTS.md, with the developer's
agreement, not only in Claude's personal memory. That way other agents and reviewers see them
too.
