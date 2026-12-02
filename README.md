# 2010AcademyGirls

Recruitment roster for the 2010 NC Courage Academy, built with [Eleventy](https://www.11ty.dev/) and edited
through [Sveltia CMS](https://sveltiacms.app/) at `/admin`.

## Editing content (no coding needed)

1. Go to `https://2010couragecacdemy.netlify.app/admin/` and click **Sign In with GitHub**.
2. Open **Players**, pick a player (or click **New Player**), make changes, and click **Save**.
3. The site rebuilds automatically and goes live in a minute or two.

Each player has: Position, Jersey, Photo, High School, Class, GPA, Height, ACT/SAT (box label can be switched to
Clearing House or NCAA ID#), Major, Foot, Honors & Achievements, Email, Player Phone, Parents, Parent Phone,
Highlight Film Link, Instagram, X / Twitter, a Committed badge and Committed To. The school's logo is pulled from
ESPN at build time (saved in `src/assets/logos/`) and shown on the badge; upload one under **Committed School Logo**
to replace it (square 256 × 256 PNG, transparent background). **Events** holds the dates that rotate in the
header, one category at a time: Showcases, Mid-Atlantic Cup, USL and National Championship (categories with no upcoming
dates are hidden). A nightly GitHub Action (`scripts/archive-events.mjs`) moves ended events to each category's
read-only Past list.
**Site Settings** covers the header, coach contact and footer.

Editors need a free GitHub account that has been invited to this repo as a collaborator with **Write** access.

## Where things live

| Path | What |
| --- | --- |
| `src/_data/players/*.json` | One file per player (what the CMS edits) |
| `src/_data/site.json` | Header, coach contact, footer |
| `src/_data/events.json` | Event dates for the header carousel, by category (what the CMS edits) |
| `src/index.njk` | Roster page template |
| `src/player-sheets.njk` | Printable roster page (`/player-sheets.html`) |
| `design/og.html` | Source for the link-preview image; re-render with `sh design/render.sh` |
| `src/assets/` | CSS, JS, images (uploaded photos land in `src/assets/images/`) |
| `src/admin/config.yml` | CMS fields and labels |

Players are ordered by class year, then jersey number. The "Find Player by #" menu is generated from the same data;
the printable sheet goes by jersey number. Tailwind is compiled at build time and player photos are resized to
AVIF/WebP by `@11ty/eleventy-img` (so are the crest and school logos). Inter is self-hosted in `src/assets/fonts/`
and the CSS is inlined into the page at build time; `netlify.toml` gives the hashed image copies and the font a
one-year cache.

## Local development

```sh
npm install
npm start          # http://localhost:8080 (add --port=NNNN if 8080 is taken)
npm run build      # outputs to _site/
```
