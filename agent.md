# Spill agent rules (cedwyn-spill)

Read this file before any change to Spill. These rules are rigid. Only the owner's express instruction can bypass them.

## Work flow

- Source of truth is `unclehowell/cedwyn-spill` on `main`. The monorepo branch is historical provenance only.
- Read-only audit first. Do not merge, deploy, publish, email or pay without the one approval bundle.
- Make every change through a pull request. If a PR for the work is already pending, update that PR. Do not open a parallel PR and do not deploy a parallel preview.
- Keep `CHANGELOG.md`, `APP-README.md` and this `agent.md` in the same PR as the code change.
- Stage a proper semver bump of `+0.0.1` with a changelog row. The next release is `1.6.9` (already staged in PR #34); do not bump again unless the scope changes.
- State the rollback in every PR. For Spill: revert the PR (`git revert`), keep the `cedwyn-spill` database and Worker; do not delete the Worker, because deleting it deletes its database.
- Auto-merge only after 4 hours with no activity on the PR. Any new activity resets the 4-hour timer.
- One URL is not called live until it is live-rendered on the apex (`https://bucklerfamily.estate/spill/`) and on the mirror (`https://unclehowell.github.io/cedwyn-spill/`).

## Preview before deploy

- Show the owner a real Cloudflare Worker preview of the PR before any deploy to production.
- Use the actual PR Worker. Never substitute a proxy Worker.
- Run `npx wrangler preview --config wrangler.preview.toml --name pr-34` from the PR branch, or run the `.github/workflows/preview.yml` workflow (manual trigger, same PR).
- The preview needs a Cloudflare API token with Workers Scripts: Edit, stored as the GitHub Actions secret `CLOUDFLARE_API_TOKEN`, and the account ID as `CLOUDFLARE_ACCOUNT_ID`. Never put a token in a file, a commit or a chat message.
- The preview uses an isolated Durable Object. It has no production route and no production `CATALOGUE_API` binding, so catalogue checks fail closed (`checks_complete: false`) until a non-production binding exists.
- After the preview is shown and approved, merge, then re-release with the semver bump. Do not merge before the owner sees the real preview.

## One approval bundle

Ask for one approval that covers, together:

1. Merge of the PR.
2. Deploy of Worker `cedwyn-spill` `1.6.9` through the existing path, keeping the `SPILL` Durable Object namespace, `SpillDB` class and migration `v1`, `SPILL_ADMIN_KEY`, `CATALOGUE_API` binding and the `cedwyn-datro.bucklerfamily.estate/spill*` route.
3. Any follow-up rerelease listed in the PR.

## Content and wording rules

- Facts only. Write "suspected", not "alleged", unless a source states "alleged".
- Keep Parcel A and Parcel B distinct. Keep Parcel A1, A2, B and C separate; DBDT/123/7 concerns Parcel B only; Parcel C is provisional.
- Name the catalogue and Kissed Frogs explicitly; do not blur them into generic wording.
- Respect the dashboard lock: do not show unverified counts, and do not rewrite the queue store to force a dashboard total.
- Never publish Proton material, in any form.
- Never use Tab.

## Muse handoff

- The Muse Chats API is unpublished and has no endpoint. Muse is the messenger for now.
- When the Muse Chats API is published, adopt it and add the WebMCP manifest in the Muse Chats API space.
