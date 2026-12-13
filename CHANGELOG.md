# Changelog

Notable changes to the public Lostopedia organization template are recorded here.
Template releases are independent of versions and deployments maintained by
organizations using this project.

Entries follow [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).
See [the release guide](docs/releases.md) for version rules and release steps.

## Unreleased

### Fixed

- Auth email links for signup verification, password reset, admin invitations, email changes, and magic links now use single-use `token_hash` links, so they work across browsers and devices without requiring the requesting browser's PKCE cookie (while retaining `?code=` PKCE fallback). Opening a link shows a public confirmation page; the token is redeemed with `verifyOtp` only after the recipient submits a same-origin, CSRF-protected form, so mail security scanners and link previews cannot consume it.
- After the first of two secure email-change confirmations, recipients see a public page asking them to confirm from their other inbox instead of being sent to sign in without instructions.
- The local Supabase Auth Site URL and redirect URLs now use `http://localhost:3000`, matching `NEXT_PUBLIC_APP_URL`, so local email-link sessions are not lost when redirecting between `127.0.0.1` and `localhost`.
- Disabled messaging and notifications no longer fetch counts or lists, poll, request browser notification permission, or open Realtime subscriptions. Their API routes return 404 without database access, and notification controls are hidden while paused.

### Removed

- Retired legacy image and embedding backfills, manual Redis/embedding/moderation diagnostics, and their package commands, example credentials, and Unsplash setup guide.

### Added

- Opt-in weekly encrypted Supabase database/Auth backups to private Cloudflare R2, with verified uploads, eight completed recovery points, template-aware recovery tests, and setup/recovery guides. Each deployment must configure and validate recovery; uploaded image files and external settings are excluded.
- Changelog, versioning guidance, and a maintainer release workflow.

## 0.1.0 — Existing public baseline (recorded 2026-10-25)

The template was already publicly available before formal release tracking began.
This entry retains the existing `package.json` version and summarizes the existing
template. **2026-10-25 is the baseline recording date, not the original launch
date.** Earlier release dates have not been reconstructed.

Release: [v0.1.0](https://github.com/S-W-Leong/lostopedia/releases/tag/v0.1.0)
Source: [`ccc36fa`](https://github.com/S-W-Leong/lostopedia/commit/ccc36faa105aa26a43c14a8e3e1538c3fc1c2e13)

### Existing capabilities

- One organization per deployment, with validated configuration for identity, registration domains, location, office pickup, and claimant reference labels.
- Account registration, email verification, login, and password recovery.
- Authenticated item browsing, search, map views, posting, image uploads, and item status management.
- Map markers loaded for the visible viewport, with the map remaining interactive during marker loading.
- Item matching, notifications, reputation, recovery credit, and moderation workflows.
- Fresh-install database migrations, organization setup scripts, Auth email templates, and a separately scheduled expiration function.
- Automated app, fresh-database, and secret-scanning checks.

### Installation and feature availability

- Replace the fictional Example Community configuration before inviting real members.
- Direct messaging and admin automation/MCP are paused by default.
- Images use public storage URLs; configure storage and collection instructions for your organization.
- Included migrations target fresh installations. This baseline does not provide an upgrade path for an existing operational database.
