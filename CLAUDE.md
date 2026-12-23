## How we work

- Sign-off: Full review. It handles people's sign-ins and emails links to their files, so a bug could leak restricted
  recordings.
- Breaking changes: not allowed. The image is public, and the README promises that a major version won't break.
- Issues: GitHub.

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
