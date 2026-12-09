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
