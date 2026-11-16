---
name: "source-command-save"
description: "Update AGENTS.md with everything done since the last save, then prep a clean handoff for the next session."
---

# source-command-save

Use this skill when the user asks to run the migrated source command `save`.

## Command Template

You are saving a handoff so the next session can resume with zero lost context.

Do the following, step by step:

1. Read the current `AGENTS.md` in the project root.

2. Figure out what changed since the last save. Use BOTH sources:
   - Everything we did in THIS session (it is all in your current context — this equals the work since the last save, because the user runs /clear after each save).
   - If this is a git repo, also run `git log` and `git diff` since the last commit to catch concrete file changes.

3. Update `AGENTS.md` in place:
   - Update the top line to: `Last updated: <today's date and time>`.
   - In "## Current Status", rewrite it to reflect where the project actually is now.
   - In "## Remaining Tasks", check off / remove anything now completed. Keep what's still pending accurate.
   - In "## Pending Decisions", record any decision made this session (e.g. package chosen, approach picked).
   - APPEND a new dated bullet to a "## Progress Log" section (create the section if missing). One or two lines: what got done this session. Do NOT rewrite old log entries — only append.
   - Update or add a final line: `NEXT SESSION: <the exact next task and the exact file(s) to start from>`.

4. Keep AGENTS.md lean. If the Progress Log has grown very long, condense the oldest entries into a one-line summary so the file stays small (it loads on every session).

5. If this is a git repo, stage and commit the changes with a short, clear message describing this session's work.

6. Finally, print a 3-line summary to me:
   - What you saved to AGENTS.md
   - What NEXT SESSION says
   - A reminder: "Safe to /clear now."
