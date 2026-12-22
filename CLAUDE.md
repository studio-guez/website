# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

Statamic 6 Pro (Laravel 13, PHP 8.4, SQLite) site for studio guez, a graphic design studio in Geneva. French only (`resources/sites.yaml`, site handle `fr`). Today it is one page — a full-screen GSAP slideshow built from the `projects` collection, with an À propos overlay at `/a-propos` — but it is meant to grow into a multi-page site. The layout follows the client's Figma (desktop 1728px, mobile 393px); measured values live as custom properties at the top of `resources/css/site.css`. Deployment mirrors `filogie.website` (GHCR image + self-hosted runners). See `README.md` for setup, deployment and content sync.

## Commands

Everything runs through Sail (`./vendor/bin/sail …`); there is no PHP/Node on the host.

```bash
sail up -d
sail test                          # PHPUnit; single test: sail artisan test --filter=Name
sail bin pint --test               # CI fails on unformatted code; `sail bin pint` fixes
sail npm run build                 # vite-plus (`vp build`); needs Node >= 22.18 (CI/Docker use 24)
sail artisan statamic:stache:clear
```

CI (`.github/workflows/ci.yml`): `npm run build` → `pint --test` → `php artisan test`, then image build + deploy on `preprod`/`main`.

## Architecture

- **Globals vs pages vs projects** — site-wide facts go in global sets (`settings`, `contact`; never name a global `site`, it collides with the Antlers `site` variable). Page content goes on `pages` entries (blueprint `home`, `about`, …). Pages use `template: '@blueprint'`, so blueprint `pages/<handle>` renders `resources/views/pages/<handle>.antlers.html`.
- **Not versioned** (`/content/*/*/`, `/users`): entries, global values, trees, assets in `storage/app/public`. Only definitions/blueprints are in git. Tests must not write to `content/`: use `Tests\Concerns\InteractsWithContent`, which redirects the writing Stache stores and fakes the asset disks.
- **Slideshow** — `App\Slideshow\SlideOrder` (pure, seeded `Randomizer` in tests) orders images with no adjacent same-project slides; `App\Slideshow\Slides` (scoped singleton) builds slide data (caption, orientation, srcset/sizes, eager/priority flags) once per request; `{{ slideshow }}` / `{{ slideshow:first }}` / `{{ slideshow:cover }}` expose it. Random per request ⇒ no static caching.
- **Images** — Glide presets in `config/statamic/assets.php` (`slide_*` webp + `_jpg`, `og`, `source` upload cap). Srcsets are computed in PHP (no `glide:generate` per request). `sizes` in `Slides.php` must match the CSS breakpoints in `resources/css/site.css`. AVIF was evaluated and rejected (Imagick ignores quality, loses texture).
- **À propos** — `pages/home` and `pages/about` both render `partials/_site` (header, slideshow, overlay); on `/a-propos` the overlay is open (`html.is-about-open`, `<main inert>`). `App\Tags\About` (`{{ about }}`) returns the published `about` page from anywhere (empty string otherwise — an empty array would render the pair with the outer context) plus `open`, `document_title`, `home_title`.
- **SEO** — `App\Tags\Seo` (`{{ seo }}`) resolves page `seo` fieldset → `settings` global → defaults (titles via `App\Seo\Title`; homepage = entry with uri `/`, not the cascade's `is_homepage`, which is wrong in tests), builds JSON-LD from `contact`; `noindex` outside production. `/sitemap.xml` via `SitemapController`.
- **JS** — `resources/js/site.js` wires `slideshow.js` (engine, emits `slideshow:transition`/`slideshow:change`), `controls.js` (input), `logo.js` (dotLottie; the intro starts on a random frame, the header logo takes it over and each slide change plays one loop and stops one frame further; the À propos logo stops on a new random letterform at every opening), `tone.js` (draws the incoming slide into a tiny canvas and sets `data-tone="light|dark"` on every `[data-tone]` element from what lies beneath it; CSS turns them black or white), `about.js` (opens/closes the overlay with `history.pushState`, title swap, focus, `inert`, Escape/back button; the slideshow keeps playing behind it, only its controls are off), `intro.js` (intro on every page load, `/a-propos` included: `html.has-intro` is set before first paint by the inline script in `partials/_site`; any click/tap/key skips it — press a key first in browser tests; its colours come from `intro-dark-wide|narrow` html classes set by `App\Slideshow\LogoTone` for the first slide, which mirrors `tone.js` for the Figma layouts — keep both in sync — and the browser's measurement corrects them), `cursor.js` (desktop-only arrow cursor following the mouse: direction by screen half, tone from the current slide, hidden over links/overlay/intro). `logo.js` must call `setWasmUrl()` before creating `<dotlottie-wc>` (the element starts loading the WASM when upgraded; otherwise it comes from jsDelivr), which is why the template renders a placeholder.
- **Runtime constraints** — production containers have no writable `.env`, no Composer, no npm; config is cached on deploy, so read env through `config()` (e.g. `app.force_https`). `TRUSTED_PROXIES`/`FORCE_HTTPS` are required behind the host reverse proxy.
