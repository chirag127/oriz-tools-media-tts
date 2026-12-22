---
okf_version: "0.3"
title: "oriz-tools-media-tts knowledge"
description: "Repository scope, commands, and navigation for oriz-tools-media-tts within the ORIZ site family."
license: AGPL-3.0-or-later
---

# oriz-tools-media-tts knowledge

Astro text-to-speech package named oriz-tts, with static API refresh and repository audit scripts.

## Scope and ownership

- Checkout: `subs/oriz-tools/subs/oriz-tools-media-tts` inside `oriz-site`.
- This repository owns its local source, commands, architecture, decisions, and review lessons. Family policy and routing belong to the [ORIZ umbrella](../../../../../okf/index.md).
- This checkout has no checked-out child repositories declared in its root `.gitmodules`.
- Parent bundle: [oriz-tools](../../../okf/index.md).

## Commands

Commands below are taken from the checked-out package manifests. Run them in the listed directory; deploy and publishing commands are not implied by a build.

### `site`

Source: [site/package.json](../site/package.json).

`pnpm install` installs this package.

| Command | Script |
| --- | --- |
| `pnpm run dev` | `astro dev` |
| `pnpm run build` | `astro build` |
| `pnpm run preview` | `astro preview` |
| `pnpm run check` | `astro check` |
| `pnpm run check:submodules` | `node scripts/check-submodules.mjs` |
| `pnpm run audit:repos` | `node scripts/repo-audit.mjs` |
| `pnpm run api:discover` | `node scripts/playwright-discover.mjs` |
| `pnpm run api:refresh` | `node scripts/refresh-static-api.mjs` |
| `pnpm run api:factory` | `node scripts/api-repo-factory.mjs` |
| `pnpm run api:pilot` | `node scripts/api-repo-factory.mjs --pilot` |
| `pnpm run api:pilot:dry` | `node scripts/api-repo-factory.mjs --dry-run --pilot` |
| `pnpm run api:publish` | `node scripts/publish-api-repos.mjs --all` |
| `pnpm run test` | `vitest run` |
| `pnpm run deploy` | `astro build && wrangler pages deploy dist --project-name oriz-tts --branch main --commit-dirty=true` |

## Local sources


Package scripts and `.gitmodules` describe this checkout. Older README names and URLs may describe a retired deployment; use the umbrella route table before deploying.
