<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Environments

This web runs against one of three environments of the measurement service:

- **local**: the service running on the same laptop, with its own database.
- **staging**: the deployed twin of production, with its own database. The everyday one.
- **production**: the only one with real people.

Rules:

- **No real person's data outside production, ever.** A web on a laptop points at staging or at
  a local service, never at production.
- **Every production deploy goes through staging first**, the service and this web alike.
- **Switching a laptop's web between local and staging is one command, run from the service's
  repo** (`scripts/web.py staging|local --web <this checkout>`). It starts `npm run dev` with
  `CORE_URL` and `CORE_SURFACE_SECRET` in the environment, which Next reads ahead of any `.env`
  file: no file to edit and nothing to rebuild. Switching is stopping it and running the other.
- Nothing in this repo names an AI provider or model (it is public): requirements only.

# The onboarding's development bar

`next dev` draws a small bar at the foot of `/onboarding` (`components/shell/dev-bar.tsx`). A production build has none of it: every server action behind it refuses outside development.

- **Vista previa** opens any screen of any stage on sample data. Nothing reaches the service: the server answers from an in-memory stand-in (`app/[locale]/(app)/onboarding/sample.ts`). Use it to look at a screen while changing it. With no `CORE_URL` it is the only mode.
- **Real** is the onboarding as a visitor has it, kept in the service at `CORE_URL` under the run in the `talkeo_interview` cookie. A stage opens where the run left it; one it has not reached is offered to be completed by itself (stand-in answers, cards answered against the service).
- **Sin guardar** (a switch inside Real) opens the run as the service has it and writes nothing: answers are not saved, the cards are the page's own list, the check does not change the level. A reload shows the run as it was.
- **Profiles** are named runs, written to `.dev/profiles.json` (ignored by git). "Cambiar" opens the list: create one, switch, see what it holds, delete the name. Each profile belongs to the service it was made against (the origin of `CORE_URL`); pointing the web at another service shows only that one's.

To jump to a screen: open the bar, choose the mode, press the stage; the stage on screen lists its other screens under it.

Never try things on somebody else's profile. Make your own (`smoke-*`), or use Vista previa.
