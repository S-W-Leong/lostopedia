<div align="center">
  <a href="https://lostopedia.com">
    <img src="public/readme-banner.svg" alt="Lostopedia — Lost something? Let's help it find its way back." width="100%">
  </a>

  <h1>Lostopedia</h1>

  <p><strong>An open-source, AI-assisted lost-and-found platform for communities.</strong></p>
  <p>Help people reconnect with their belongings, one item at a time.</p>

  <p>
    <a href="https://lostopedia.com"><img alt="Live website" src="https://img.shields.io/badge/Visit-lostopedia.com-2457D6?style=flat-square"></a>
    <a href="LICENSE"><img alt="Apache 2.0 license" src="https://img.shields.io/badge/License-Apache%202.0-17417D?style=flat-square"></a>
    <a href="https://github.com/S-W-Leong/lostopedia/releases"><img alt="GitHub release" src="https://img.shields.io/github/v/release/S-W-Leong/lostopedia?style=flat-square&color=2457D6"></a>
    <a href="https://github.com/S-W-Leong/lostopedia/stargazers"><img alt="GitHub stars" src="https://img.shields.io/github/stars/S-W-Leong/lostopedia?style=flat-square&color=2457D6"></a>
    <a href="https://github.com/S-W-Leong/lostopedia/forks"><img alt="GitHub forks" src="https://img.shields.io/github/forks/S-W-Leong/lostopedia?style=flat-square&color=2457D6"></a>
  </p>

  <p>
    <a href="https://lostopedia.com"><strong>Explore the live site</strong></a> ·
    <a href="#features">Features</a> ·
    <a href="#getting-started">Get started</a> ·
    <a href="#documentation">Docs</a> ·
    <a href="#contributing">Contribute</a>
  </p>
</div>

## Why Lostopedia?

Losing something is frustrating. Finding the right owner shouldn't be.

Lostopedia brings lost and found reports into a single, searchable community space. Members can share what they've lost or found, discover potentially matching items, and coordinate returns using available contact details. Organizations can configure their own identity, registration rules, location, and collection office.

[**lostopedia.com**](https://lostopedia.com) is the live campus lost-and-found site. This repository is the reusable, self-hostable **single-organization template**; each organization runs its own deployment and database. The live site's registration policy and enabled features may differ from this template's defaults.

## Features

<table>
  <tr>
    <td width="50%" valign="top"><strong>📝 Lost &amp; found reports</strong><br>Post item descriptions, photos, categories, dates and locations. Manage your listings and mark completed recoveries.</td>
    <td width="50%" valign="top"><strong>✨ AI-assisted matching</strong><br>Suggest related lost and found listings using text embeddings, metadata and location proximity when configured.</td>
  </tr>
  <tr>
    <td valign="top"><strong>📍 Search &amp; map discovery</strong><br>Browse, filter and search listings after signing in. Explore locations on an interactive map with Google Maps configured.</td>
    <td valign="top"><strong>🤝 Community recovery</strong><br>Connect through shared profile contact details, earn recovery recognition and build reputation.</td>
  </tr>
  <tr>
    <td valign="top"><strong>🛡️ Organization administration</strong><br>Configure membership policies, office pickup details and branding. Manage reports and moderation workflows.</td>
    <td valign="top"><strong>⚙️ Self-hostable by design</strong><br>Fresh Supabase migrations, configurable Auth templates, scheduled expiration and optional encrypted backups.</td>
  </tr>
</table>

## How it works

1. **Report** — Share what was lost or found with useful identifying details.
2. **Discover** — Browse, search or explore the map; matching suggestions can surface related reports.
3. **Reconnect** — Contact the poster through their available profile details and arrange a safe return.

## Tech stack

<p>
  <a href="https://nextjs.org/"><img alt="Next.js" src="https://img.shields.io/badge/Next.js-16-132033?style=flat-square&logo=nextdotjs&logoColor=white"></a>
  <a href="https://react.dev/"><img alt="React" src="https://img.shields.io/badge/React-19-132033?style=flat-square&logo=react"></a>
  <a href="https://www.typescriptlang.org/"><img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white"></a>
  <a href="https://tailwindcss.com/"><img alt="Tailwind CSS" src="https://img.shields.io/badge/Tailwind_CSS-4-132033?style=flat-square&logo=tailwindcss"></a>
  <a href="https://supabase.com/"><img alt="Supabase" src="https://img.shields.io/badge/Supabase-132033?style=flat-square&logo=supabase"></a>
  <a href="https://huggingface.co/"><img alt="Hugging Face" src="https://img.shields.io/badge/Hugging_Face-132033?style=flat-square&logo=huggingface"></a>
</p>

| Layer | Technology |
| --- | --- |
| Web app | Next.js App Router, React, TypeScript, Tailwind CSS |
| Data & identity | Supabase (PostgreSQL, Auth, Storage), pgvector, PostGIS |
| Matching & location | Hugging Face text embeddings, Google Maps (optional integrations) |
| Caching & rate limiting | Upstash Redis (optional) |
| Testing & tooling | Vitest, pnpm, Supabase CLI, GitHub Actions |

## Getting started

Follow the [deployment guide](docs/deployment.md) for the complete local and hosted setup, including first administrator creation.

**Prerequisites:** Node.js 24, pnpm and Docker (for local Supabase; the CLI is included in the locked dependencies).

> [!IMPORTANT]
> The checked-in configuration represents a **fictional Example Community**, with registration restricted to `example.org`. Customize it before inviting real members. The included migrations are for **fresh installations only**, not upgrades of an existing operational database.

### 1. Clone and configure

```bash
git clone https://github.com/S-W-Leong/lostopedia.git
cd lostopedia
pnpm install --frozen-lockfile
cp .env.example .env.local
# Edit config/organization.json and set NEXT_PUBLIC_APP_URL=http://localhost:3000
# in .env.local.
pnpm run setup:organization
pnpm exec tsx scripts/configure-organization.ts --check
```

### 2. Start the local database

```bash
pnpm exec supabase start
docker ps --filter name=lostopedia-template --format '{{.Names}}'
# Confirm this is the isolated lostopedia-template project before resetting.
pnpm exec supabase db reset --local
pnpm exec supabase status
```

Copy the local project's URL, publishable key and secret key into `.env.local`. Keep service credentials private.

### 3. Validate and run

```bash
set -a
. ./.env.local
set +a
pnpm run check:organization
pnpm run dev
```

Open [http://localhost:3000](http://localhost:3000). No users, items, administrators or passwords are seeded. The setup check needs `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SECRET_KEY` exported into the command's environment.

For production, follow the [hosted installation instructions](docs/deployment.md#hosted-installation) and [customization guide](docs/customization.md).

## Deployment defaults

- Browsing, search, map and item details require authentication. Map and matching features depend on optional integrations.
- Messaging and notifications are paused by default (`MESSAGING_ENABLED = false`, `NOTIFICATIONS_ENABLED = false` in `src/lib/constants.ts`). The flags hide corresponding controls, stop client fetches, polling, browser permission prompts and Realtime subscriptions, and make API routes return 404 before database access. Set the relevant flag to `true` and rebuild/restart to restore it; notification generation in database workflows is unchanged.
- Admin automation and the MCP endpoint are paused by default (`NEXT_PUBLIC_ADMIN_AUTOMATION_ENABLED=false`). The optional admin MCP runtime in `mcp/lostopedia-admin/` uses each deployment's own credentials.
- Images in the `avatars` and `item-images` buckets have public URLs. Only an owner may mutate files under their UUID prefix.
- The sample collection office has no phone, email, hours or map link; configure these before presenting collection instructions.
- Expiration reminders and archival require the separately secured [Edge Function schedule](supabase/functions/item-expiration-cron/README.md).
- Optional [encrypted database/Auth backups](docs/operations/supabase-backup.md) use GitHub Actions and private Cloudflare R2. They are disabled until each operator configures and validates recovery; uploaded image files are excluded.

## Development

| Command | Purpose |
| --- | --- |
| `pnpm run dev` | Start the development server |
| `pnpm run build` | Build for production |
| `pnpm run test:ci` | Run the test suite once |
| `pnpm run lint` | Lint the project |
| `pnpm run type-check` | Check TypeScript types |
| `pnpm run setup:organization` | Generate organization SQL and Auth templates |
| `pnpm exec tsx scripts/configure-organization.ts --check` | Verify generated configuration |
| `pnpm run check:release` | Check tracked files for release safety |

Organization setup, validation, release checks and local-auth tooling live under `scripts/`.

## Documentation

| Guide | Description |
| --- | --- |
| [Deployment & first admin](docs/deployment.md) | Set up a local or hosted instance |
| [Configuration & customization](docs/customization.md) | Configure your organization's branding, registration and collection office |
| [Member guide](docs/user-side/USER_GUIDE.md) | Posting, discovery and recovery |
| [Admin guide](docs/user-side/ADMIN_GUIDE.md) | Administration and moderation |
| [Auth email templates](templates/README.md) | Customize authentication emails |
| [Admin MCP adapter](mcp/lostopedia-admin/README.md) | Optional administration automation |
| [Backup setup](docs/operations/supabase-backup.md) | Configure encrypted database/Auth backups |
| [Recovery procedure](docs/operations/supabase-recovery.md) | Restore a deployment |
| [Recovery drill checklist](docs/operations/supabase-recovery-drill-template.md) | Validate recovery readiness |
| [Security reporting](SECURITY.md) | Report vulnerabilities privately |

## Contributing

Help improve Lostopedia for more communities. Bug reports, documentation improvements and pull requests are welcome. Start with the [contributing guide](CONTRIBUTING.md), browse the [issues](https://github.com/S-W-Leong/lostopedia/issues), or [open a pull request](https://github.com/S-W-Leong/lostopedia/pulls).

<p align="center">
  <a href="https://github.com/S-W-Leong/lostopedia/graphs/contributors"><img src="https://contrib.rocks/image?repo=S-W-Leong/lostopedia" alt="Lostopedia GitHub contributors"></a>
</p>
<p align="center"><a href="https://github.com/S-W-Leong/lostopedia/graphs/contributors">Meet the contributors</a></p>

Please keep real member records, credentials and institution-specific data out of public issues, test fixtures and seeds.

## Versioning

The public template baseline is **0.1.0**, matching `package.json`. Formal release tracking began on **2026-10-25** (the baseline recording date, not the original launch date). Template versions are independent of each organization's deployment versions.

See the [changelog](CHANGELOG.md), [GitHub releases](https://github.com/S-W-Leong/lostopedia/releases) and [maintainer release guide](docs/releases.md).

## License

Lostopedia is licensed under the [Apache License 2.0](LICENSE).

---

<div align="center">
  <strong>Lost something? Let's help it find its way back.</strong>
  <p><a href="https://lostopedia.com">Visit Lostopedia</a> · <a href="https://github.com/S-W-Leong/lostopedia">Star the repository</a></p>
</div>
