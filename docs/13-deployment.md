# 13. Deployment

Human Brain is a static site. `corepack pnpm build` writes everything to `dist/`, which can be served by any static host.

## GitHub Pages

`.github/workflows/deploy.yml` builds and publishes the site on every push to `main`. To enable it:

1. In **Settings, Pages**, set the source to **GitHub Actions**.
2. In **Settings, Secrets and variables, Actions, Variables**, add `PAGES_ENABLED` set to `true`.
3. The site is served at [human-brain.akramcodez.com](https://human-brain.akramcodez.com/). `public/CNAME` holds the domain, and DNS needs a `CNAME` record from `human-brain` to `akramcodez.github.io`.

## Checks

`.github/workflows/ci.yml` runs types, lint, format, unit tests, the build, the size budget and the Playwright tests on every push and pull request. Locally:

```bash
corepack pnpm check
```

```bash
corepack pnpm test:e2e
```

## Assets

The processed brain model and fibre files in `public/assets/` are committed. Raw downloads are not; the `assets:brain`, `assets:fibres` and `assets:volume` scripts rebuild the processed files from them.
