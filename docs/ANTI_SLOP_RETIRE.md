# Files retired by the anti-slop redesign

The redesign (see `ANTI_SLOP_REDESIGN_PLAN.md`) no longer uses or links to any of
these files. They were left in place because deletion was not allowed in the
session that did the work. Nothing in `frontend/src`, the tests, `README.md` or
`frontend/docs/` refers to them any more, so removing them changes no behaviour.

| Path | What it was |
|---|---|
| `frontend/public/backgrounds/aurora-dawn.svg` | Light-mode gradient backdrop (old "Aurora Night" look) |
| `frontend/public/backgrounds/aurora-night.svg` | Dark-mode gradient backdrop |
| `frontend/src/components/StatsRow.tsx` | Old percentage stat cards; now an empty stub (`export {};`) |
| `docs/mockups/assets/aurora-night.svg` | Backdrop used by the old mockup |
| `docs/mockups/revamp-mockup.html` | Old "Aurora Night" mockup |
| `docs/mockups/revamp-inbox.png` | Render of the old mockup |
| `docs/mockups/revamp-agent.png` | Render of the old mockup |
| `docs/mockups/implemented/*.png` (18 files) | Renders of the old implementation; replaced by `docs/mockups/anti-slop/implemented/` |
| `docs/DESIGN_REVAMP_PLAN.md` | Plan for the old look; replaced by `ANTI_SLOP_REDESIGN_PLAN.md` |

## Remove them

Run from the repository root, then check and commit:

```sh
git rm -- \
  frontend/public/backgrounds/aurora-dawn.svg \
  frontend/public/backgrounds/aurora-night.svg \
  frontend/src/components/StatsRow.tsx \
  docs/mockups/assets/aurora-night.svg \
  docs/mockups/revamp-mockup.html \
  docs/mockups/revamp-inbox.png \
  docs/mockups/revamp-agent.png \
  docs/DESIGN_REVAMP_PLAN.md
git rm -r -- docs/mockups/implemented

cd frontend && npx tsc --noEmit && npx vitest run && npx next build && cd ..
git commit -m "chore: remove assets retired by the anti-slop redesign"
```
