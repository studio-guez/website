# studio-guez.ch

Website of studio guez, a graphic design studio in Geneva. Today it is a single
page (a full-screen slideshow of project images); it is built to grow into a
multi-page site.

## Tech stack

- **CMS:** Statamic 6 Pro (flat-file content and users), Laravel 13, PHP 8.4
- **DB:** SQLite (sessions, cache, jobs — content lives in flat files)
- **Frontend:** Antlers templates, Vite (vite-plus) + Tailwind 4, GSAP, dotLottie
- **Images:** Glide (Imagick), responsive WebP + JPEG fallback
- **Local dev:** Laravel Sail (Docker)
- **CI/CD:** GitHub Actions → image on GHCR (`ghcr.io/studio-guez/website`) →
  self-hosted runner on each server → `docker compose up -d`
- **Production runtime:** `app` (php-fpm) + `nginx` containers. TLS and the
  public hostname are handled by a reverse proxy on the host, outside this repo.

## Local development

Requirements: Docker. PHP, Composer and Node are not needed on the host.

```bash
git clone https://github.com/studio-guez/website.git
cd website/
cp .env.example .env    # then set the ports, see below
docker run --rm -u "$(id -u):$(id -g)" -v "$(pwd)":/opt -w /opt \
    laravelsail/php84-composer:latest composer install --ignore-platform-reqs
./vendor/bin/sail up -d
./vendor/bin/sail artisan key:generate
./vendor/bin/sail artisan migrate
./vendor/bin/sail artisan storage:link
./vendor/bin/sail npm ci
./vendor/bin/sail npm run build      # or `npm run dev` for HMR
./vendor/bin/sail artisan statamic:make:user
```

With the default `.env`: front <http://localhost>, control panel
<http://localhost/cp>, Mailpit <http://localhost:8025>.

If port 80 (or 5173/1025/8025) is already used by another project, `sail up`
fails or the site is unreachable: pick free ports in `.env` and keep `APP_URL`
in sync, e.g. `APP_PORT=8090` + `APP_URL=http://localhost:8090`, then open
<http://localhost:8090>. Check what is taken with
`docker ps --format '{{.Names}} {{.Ports}}'`.

Content is not in git (see below). To work with real content, copy it from
preprod — see [Syncing content](#syncing-content).

```bash
./vendor/bin/sail test                 # PHPUnit
./vendor/bin/sail bin pint --test      # code style (CI fails on unformatted code)
./vendor/bin/sail bin pint             # fix code style
./vendor/bin/sail artisan statamic:stache:clear   # when content changes aren't picked up
```

## Content model

What lives where — keep it this way as the site grows:

| Where | What | Handle |
| --- | --- | --- |
| **Globals** — facts used on every page | Site name, default SEO description and share image | `settings` (“Paramètres du site”) |
| | E-mail, social networks, postal address | `contact` |
| **Pages** collection — one entry per URL | Home (`/`) | blueprint `home` |
| | À propos (`/a-propos`): shown as an overlay over the slideshow, the "+" toggle is hidden while it is unpublished | blueprint `about` |
| **Projects** collection — portfolio | Title, discipline, date, collaborators, gallery | blueprint `project` |

- Pages use `template: '@blueprint'`: a page type is a blueprint in
  `resources/blueprints/collections/pages/` plus a template in
  `resources/views/pages/` with the same handle. Every page blueprint imports the
  `seo` fieldset.
- Home and À propos render the same one-page site (`partials/_site`): À propos
  is the slideshow with its overlay open. `{{ about }}` (`app/Tags/About.php`)
  exposes the published À propos page to every slideshow page, so the overlay
  can also open without loading `/a-propos`. Its contact block reads the
  `contact` global.
- Projects have no URL yet. Adding project pages later only needs a `route` on
  `content/collections/projects.yaml` and a `projects/project` template.
- Asset containers: `projects` (gallery images; `alt` and `photo_credit`) and
  `assets` (other media such as share images). Both live in
  `storage/app/public/` and are served through `public/storage`.

### Slideshow

The homepage slideshow is built from every image of every published project:

- `App\Slideshow\SlideOrder` shuffles them so that two images of the same
  project are never next to each other (including last → first, since it
  loops) whenever that is possible.
- `App\Slideshow\Slides` (one instance per request) builds the slide data —
  caption `Title – discipline`, orientation from the image's dimensions,
  `srcset`/`sizes` — and the `{{ slideshow }}` tag exposes it to Antlers.
- The order is random on every request, so the page cannot be statically cached.

### Front end

- **Intro:** on every page load, the logo plays its loop from a random
  letterform and, as soon as it stops, moves into the header (`resources/js/intro.js`); any click, tap or key skips it.
  It is black on white, or white on black when the header logo will be white
  over the first photo, so the logo never changes colour as it lands: the
  server estimates it (`app/Slideshow/LogoTone.php`, cached per image) and
  the browser corrects it while the logo spins if needed.
- **Slideshow:** autoplay every 5 s; click the left/right half, use the arrow
  keys, or swipe (left = next). Manual changes are quicker than autoplay and
  can be chained. On desktop the pointer becomes an arrow
  showing the direction (`cursor.js`).
- **Logo:** takes over the intro's letterform (`logo.js`,
  `resources/images/studio-guez-logo.lottie`); every slide change plays one
  loop and stops one letterform further.
- **Colours:** logo, caption, "+" and cursor turn white over dark images and
  black over light ones, measured from the image beneath them (`tone.js`).
- **À propos:** the "+" opens the overlay in place and switches the address
  bar to `/a-propos` (`about.js`); `/a-propos` itself is server-rendered with
  the overlay open, for SEO and direct links.

### Images

Glide presets live in `config/statamic/assets.php`:

- `source` caps uploads at 3840 px (applied to the original on upload).
- `slide_{640…3840}` (WebP) and `slide_{640…3840}_jpg` feed the slideshow
  `srcset`; they never upscale and are generated on upload.
- `og` is the 1200×630 social sharing crop.

The rendered `sizes` mirror the CSS (`app/Slideshow/Slides.php` ↔
`resources/css/site.css`, breakpoint 57rem): keep both in sync.

### SEO

`{{ seo }}` (`app/Tags/Seo.php`) resolves title, description, canonical, Open
Graph/Twitter tags and the JSON-LD `ProfessionalService` with fallbacks
**page `seo` fields → `settings` global → computed defaults** (the share image
falls back to the first image of the latest project). Every environment except
`production` sends `noindex`. `/sitemap.xml` lists published pages that have a
URL.

### What is versioned

`.gitignore` has `/content/*/*/` and `/users`:

- **In git:** collection, global set and asset container *definitions*
  (`content/collections/projects.yaml`, …), blueprints, fieldsets, roles and
  groups. A schema change is a code change and ships with the image.
- **Not in git:** entries, global values, trees, assets
  (`storage/app/public/`) and users. They are edited in the CP and live on each
  server under `shared/`.

## Deployment

### Environments

| Branch / tag | GitHub Environment | Image tags | Deploys to |
| --- | --- | --- | --- |
| `preprod` | `preprod` | `preprod-sha-<sha7>`, `preprod` | preproduction server |
| `main` | `production` | `sha-<sha7>`, `latest` | production server |
| tag `v*` | `production` | `sha-<sha7>`, `latest` | production server |

Pull requests to `main`/`preprod` only run the tests. Manual deploy:
`gh workflow run ci.yml --ref preprod -f target=preprod` (or
`--ref main -f target=production`).

### What happens on push (`.github/workflows/ci.yml`)

1. **test** — Composer + npm install, `npm run build`, `pint --test`,
   `php artisan test`.
2. **build-image** — builds `docker/prod/Dockerfile` once and pushes it to GHCR,
   plus a compose bundle (`docker/`, `.env.example`, `public/robots.txt`,
   `public/.htaccess`) as a workflow artifact.
3. **deploy-preprod** / **deploy-production** — runs
   `.github/actions/deploy` on the self-hosted runner of the target server:
   backs up SQLite, pulls the image, runs migrations, flips the `current`
   symlink, recreates the stack and warms the caches.

### Server layout

```
$DEPLOY_PATH/                      # e.g. /srv/studio-guez
├── current -> releases/<ts>-<sha7>
├── releases/<ts>-<sha7>/          # compose bundle
└── shared/
    ├── .env                       # environment config (seeded from .env.example on first deploy)
    ├── database/database.sqlite
    ├── storage/                   # assets (storage/app/public), Glide cache, logs
    ├── content/                   # entries, global values, trees (CP-managed)
    ├── users/                     # Statamic users
    ├── public/                    # optional overrides of public/ files (robots.txt…)
    ├── auth/                      # optional Basic Auth (auth.conf + .htpasswd)
    ├── backups/db-*.sqlite
    ├── current-tag.txt / last-tag.txt
```

### One-time setup (per server)

1. Install Docker (with the compose plugin), `python3` and `sqlite3`; create a
   `deploy` user in the `docker` group.
2. Register a GitHub Actions self-hosted runner for this repository (Settings →
   Actions → Runners), running as `deploy`, with the labels:
   - preproduction: `self-hosted`, `studio-guez`, `preprod`, `docker`
   - production: `self-hosted`, `studio-guez`, `production`, `docker`
3. Create the GitHub Environments `preprod` and `production` with these secrets:

   | Secret | Purpose |
   | --- | --- |
   | `DEPLOY_PATH` | e.g. `/srv/studio-guez` |
   | `GHCR_PULL_TOKEN` | PAT with `read:packages` |
   | `GHCR_PULL_USER` | optional, owner of the token (defaults to the actor) |
   | `COMPOSE_PROJECT_NAME` | preprod only, e.g. `studio-guez-preprod` (production uses `studio-guez`) |

4. Point the host reverse proxy for the domain to `127.0.0.1:$APP_HTTP_PORT`.

### First deploy

The first run seeds `shared/.env` from `.env.example`. Then, on the server:

```bash
export SHARED_PATH=$DEPLOY_PATH/shared
alias dc="docker compose -f $DEPLOY_PATH/current/docker/compose/compose.prod.yaml"

dc exec app php artisan key:generate --show   # copy the key
nano "$SHARED_PATH/.env"
#   APP_KEY=<key>  APP_ENV=production  APP_DEBUG=false  APP_URL=https://…
#   TRUSTED_PROXIES=*  FORCE_HTTPS=true  APP_HTTP_PORT=<port>
#   STATAMIC_LICENSE_KEY=<key>  MAIL_*=…
dc up -d app && dc exec app php artisan config:cache
dc exec app php artisan statamic:make:user
```

Then [sync the content](#syncing-content) and re-warm: `dc exec app php artisan statamic:stache:warm`.

On preprod, protect the site with Basic Auth: put an `auth.conf`
(`auth_basic "Preprod"; auth_basic_user_file /etc/nginx/auth/.htpasswd;`) and an
`.htpasswd` (`openssl passwd -apr1`) in `shared/auth/`, then
`dc exec nginx nginx -s reload`.

### Syncing content

Content (entries, global values, trees) and assets are not deployed with the
image. Copy them between environments with rsync, e.g. local → preprod:

```bash
rsync -av --delete content/collections/pages/ content/collections/projects/ \
    deploy@<server>:$DEPLOY_PATH/shared/content/collections/   # adapt to the dirs you need
rsync -av content/globals/fr/ deploy@<server>:$DEPLOY_PATH/shared/content/globals/fr/
rsync -av content/trees/ deploy@<server>:$DEPLOY_PATH/shared/content/trees/
rsync -av storage/app/public/ deploy@<server>:$DEPLOY_PATH/shared/storage/app/public/
```

Afterwards, on the server: make sure the files are owned by `www-data` (UID 33),
then `dc exec app php artisan statamic:stache:refresh`.
Glide variants are generated on demand (or ahead of time with `dc exec app php artisan statamic:assets:generate-presets`).

### Rollback

```bash
PREV=$(cat $DEPLOY_PATH/shared/last-tag.txt)
COMPOSE_PROJECT_NAME=<name> APP_IMAGE_TAG=$PREV SHARED_PATH=$DEPLOY_PATH/shared \
    docker compose -f $DEPLOY_PATH/current/docker/compose/compose.prod.yaml up -d
# Schema change involved? Restore shared/backups/db-<ts>.sqlite with the app stopped.
```

### Troubleshooting

| Symptom | Fix |
| --- | --- |
| Frontend 404s or `http://` URLs behind the proxy | `TRUSTED_PROXIES=*` and `FORCE_HTTPS=true` in `shared/.env`, then `dc up -d app && dc exec app php artisan config:cache`. |
| CSS/JS 404 after a deploy | The `app-public` volume wasn't refreshed: `docker volume rm <project>_app-public && dc up -d`. |
| Content edits lost / permission denied | `shared/{content,users,storage,database}` must be owned by `www-data` (UID 33). |
| Images missing | `storage/app/public` not synced, or the `public/storage` link missing (recreated on every container start). |

## Running the production image locally

```bash
docker build -f docker/prod/Dockerfile --build-arg WWWUSER=33 --build-arg WWWGROUP=33 -t studio-guez-website:local .
mkdir -p /tmp/sg/{database,storage,content,users,public,auth}
cp .env.example /tmp/sg/.env    # set APP_KEY, APP_ENV=production, APP_DEBUG=false
touch /tmp/sg/database/database.sqlite
APP_IMAGE=studio-guez-website APP_IMAGE_TAG=local SHARED_PATH=/tmp/sg APP_HTTP_PORT=8080 \
    docker compose -f docker/compose/compose.prod.yaml up --pull never
```

## Switching studio-guez.ch from GitHub Pages

Until this site is live, studio-guez.ch is served by GitHub Pages from
`main:/docs`, which this branch removes. At cutover:

1. Merge `preprod` into `main` (production deploy), check the site on the server.
2. Disable GitHub Pages (Settings → Pages) and delete the `github-pages` /
   `github_pages` environments.
3. Point the studio-guez.ch DNS records to the production reverse proxy.
