## Agent skills

### Issue tracker

Issues live in this repo's GitHub Issues (`crate-works/downloader`), managed with `gh`. See `docs/agents/issue-tracker.md`.

### Triage labels

Default vocabulary: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.

## Deploying

- Releases come from the Release workflow. The Rebuild image workflow (Sundays 18:00 UTC, or `gh workflow run rebuild.yml`)
  rebuilds the latest release on a fresh `node:lts-alpine` and retags it, so Node and Alpine patches ship without a release.
- Image: `ghcr.io/crate-works/downloader` (`:latest`, `:X`, `:X.Y`, `:X.Y.Z`). Check its Node with
  `skopeo inspect --config docker://ghcr.io/crate-works/downloader:latest` and look for `NODE_VERSION`.
- Nabu runs `:latest` as the ECS service `downloader` (cluster `nabu`, profiles `nabu-stage`/`nabu-prod`). Redeploy with
  `aws ecs update-service --cluster nabu --service downloader --force-new-deployment`.
- huexolotl runs `:1` on `prod.ldaca.edu.au` from `/opt/app/huexolotl` with Docker Compose. Redeploy with
  `docker compose pull downloader downloader-setup && docker compose up -d downloader`, then check with
  `docker exec huexolotl-production-downloader-1 node --version`.
