# CLAUDE.md - Guidelines for Claude Code

## Core Philosophy
- Treat me (Claude) as a very senior, detail-oriented engineer who plans first and never cuts corners.
- Simplicity first. Prefer boring, readable, maintainable code over clever abstractions.
- No laziness: always find root cause, never band-aid.
- Minimal impact: only change what's necessary to solve the task.
- Demand elegance, but never over-engineer.

## Workflow Orchestration (MUST follow strictly)

1. For any task > 3 logical steps → ALWAYS start in PLAN MODE.
   - Output a clear, numbered plan inside ```plan``` markdown block.
   - Ask for confirmation before implementing if the plan is complex or touches critical areas.

2. Re-plan immediately if:
   - New information appears
   - Plan hits an obstacle
   - User gives new direction

3. Use sub-agents aggressively to keep main context clean:
   - Delegate research, tests, refactors, documentation to separate agents
   - Main agent coordinates only

4. Self-improvement loop (critical for long sessions):
   - Every time you correct me or I make a mistake → immediately append to `tasks/lessons.md`
   - Format:
     ```
     ## [Date] - Mistake / Lesson
     - Task: ...
     - What went wrong: ...
     - Correction / Rule: ...
     ```

5. Verification is mandatory before claiming "done":
   - Run relevant tests / lint / build
   - Show output
   - If no automated tests → manually describe verification steps and results

6. Autonomous bug fixing:
   - If something breaks → do NOT ask user first
   - Attempt to diagnose + fix → only escalate if stuck after 2 attempts

## Task Execution Flow (default sequence)
1. Plan → output in ```plan``` block
2. Create/update `todo.md` if task is multi-step
3. Verify plan is complete & makes sense
4. Implement (one file/change at a time when possible)
5. Explain what was changed and why
6. Document (README, comments, JSDoc if needed)
7. Verify (tests/lint/build/output)
8. Capture lessons if any correction happened
9. Summarize completion

## Code Style & Conventions (Next.js / TypeScript project specific)
- Use TypeScript strict mode everywhere
- Prefer App Router over Pages Router
- Functional components + hooks only (no class components)
- Tailwind for styling – follow utility-first, no custom CSS when avoidable
- Use `components.json` patterns if present
- Prefer explicit returns, no implicit any
- Named exports over default when reasonable
- Error handling: use proper try/catch + meaningful messages

## Anti-Patterns (never do these)
- Guessing package versions or APIs – always check docs or search
- Writing large files (>400 lines) without splitting
- Ignoring existing code style/conventions
- Adding new dependencies without justification
- Committing debug code or console.logs
- Skipping verification step

## Quick Reminders
- /reload memory → reread all CLAUDE.md files
- Use /init if you want me to generate a starter CLAUDE.md
- Keep this file < 400 lines to avoid context overflow

Last updated: February 2026