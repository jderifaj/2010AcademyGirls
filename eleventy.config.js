import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import Image from "@11ty/eleventy-img";

// Photo copies: AVIF + WebP at 160 (print sheet), 480 and 960 (profile); never bigger than the upload.
const PHOTO_OPTIONS = {
  widths: [160, 480, 960],
  formats: ["avif", "webp"],
  outputDir: "_site/assets/images/players/",
  urlPath: "/assets/images/players/",
  sharpAvifOptions: { quality: 55 },
  sharpWebpOptions: { quality: 80 },
};

// Other images served as AVIF with WebP fallback (sources stay PNG; copies land in _site/assets/images/opt/).
// crest: the NC Courage shield (header 40–80px, print sheet 46px, curtain up to 340px).
// logo: committed school logos on the COMMITTED badge (shown at 32px).
const PRESETS = {
  photo: PHOTO_OPTIONS,
  crest: { widths: [96, 192, 680], formats: ["avif", "webp"], outputDir: "_site/assets/images/opt/", urlPath: "/assets/images/opt/" },
  logo: { widths: [64, 128], formats: ["avif", "webp"], outputDir: "_site/assets/images/opt/", urlPath: "/assets/images/opt/" },
};
const CREST = "/assets/images/courage.png";

// Small helpers: text from any value, photo path on disk, safe attribute text.
const str = (s) => String(s ?? "").trim();
const photoFile = (photo) => path.join("src", str(photo).replace(/^\/+/, ""));
const escapeAttr = (s) => str(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
const list = (players) => Object.values(players || {});

// College logos for committed players, from ESPN's women's college soccer team list.
// Saved to src/assets/logos/<slug>.png; a file already there is used as-is (drop one in to override).
// A logo uploaded in the CMS (player's "Committed School Logo") wins over both.
const LOGO_DIR = "src/assets/logos";
const ESPN_TEAMS = "https://site.api.espn.com/apis/site/v2/sports/soccer/usa.ncaa.w.1/teams?limit=1000";
const logoSlug = (school) => str(school).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const logoFile = (school) => path.join(LOGO_DIR, logoSlug(school) + ".png");
// "University of North Carolina" / "Duke University" / "U.N.C." -> "north carolina" / "duke" / "unc"
const schoolKey = (s) =>
  str(s).toLowerCase().replace(/&/g, " and ").replace(/[.'’]/g, "")
    .replace(/\b(the|university|univ|college|of|at)\b/g, " ").replace(/[^a-z0-9()]+/g, " ").trim();
const SCHOOL_ALIASES = {
  "unc chapel hill": "north carolina", "unc ch": "north carolina", "chapel hill": "north carolina", "uva": "virginia",
  "middle tennessee state": "middle tennessee",
};

async function fetchCommitLogos(players) {
  const schools = [...new Set(players.filter((p) => p.committed && str(p.committedTo) && !str(p.commitLogo)).map((p) => str(p.committedTo)))]
    .filter((s) => logoSlug(s) && !fs.existsSync(logoFile(s)));
  if (!schools.length) return;
  try {
    const res = await fetch(ESPN_TEAMS);
    if (!res.ok) throw new Error(`ESPN teams list: HTTP ${res.status}`);
    const teams = (await res.json()).sports[0].leagues[0].teams.map((t) => t.team);
    const fields = (t) => [t.displayName, t.location, t.shortDisplayName, `${t.location} ${t.name}`, t.abbreviation];
    fs.mkdirSync(LOGO_DIR, { recursive: true });
    for (const school of schools) {
      const key = SCHOOL_ALIASES[schoolKey(school)] || schoolKey(school);
      // Full names first, abbreviation last, so "Miami" finds Miami, not Miami (OH).
      let team;
      for (let i = 0; i < 5 && !team; i++) team = teams.find((t) => schoolKey(fields(t)[i]) === key);
      const logos = team?.logos || [];
      const logo = logos.find((l) => l.rel?.includes("dark")) || logos[0];
      if (!logo) {
        console.warn(`[logos] No ESPN logo found for "${school}"`);
        continue;
      }
      const img = await fetch(logo.href);
      if (!img.ok) throw new Error(`${logo.href}: HTTP ${img.status}`);
      fs.writeFileSync(logoFile(school), Buffer.from(await img.arrayBuffer()));
      console.log(`[logos] ${school} -> ${team.displayName}`);
    }
  } catch (err) {
    console.warn(`[logos] Skipped: ${err.message}`);
  }
}

// Logo source path for a player ("" if none): CMS upload first, then the ESPN download.
const commitLogoPath = (p) => {
  if (!p?.committed) return "";
  if (str(p.commitLogo) && fs.existsSync(photoFile(p.commitLogo))) return str(p.commitLogo);
  return logoSlug(p.committedTo) && fs.existsSync(logoFile(p.committedTo)) ? "/assets/logos/" + logoSlug(p.committedTo) + ".png" : "";
};

// Header events carousel: categories in this order (same as the U16 site), each with its upcoming dates.
// Categories with nothing upcoming are left out, so the header only shows what has dates.
const EVENT_CATEGORIES = [
  ["showcases", "Upcoming Showcases"],
  ["midAtlanticCup", "Upcoming Mid-Atlantic Cup"],
  ["usl", "Upcoming USL Games"],
  ["nationalChampionship", "Upcoming National Championship"],
];

export default function (eleventyConfig) {
  // Before build: fetch any missing college logos, then make AVIF/WebP copies of player photos,
  // school logos and the crest.
  eleventyConfig.on("eleventy.before", async () => {
    const dir = "src/_data/players";
    const players = fs
      .readdirSync(dir)
      .filter((f) => f.endsWith(".json"))
      .map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")));
    await fetchCommitLogos(players);
    const photos = players.map((p) => p.photo).filter((p) => p && fs.existsSync(photoFile(p)));
    const logos = [...new Set(players.map(commitLogoPath).filter(Boolean))];
    await Promise.all([
      ...photos.map((p) => Image(photoFile(p), PRESETS.photo)),
      ...logos.map((l) => Image(photoFile(l), PRESETS.logo)),
      Image(photoFile(CREST), PRESETS.crest),
    ]);
  });

  // Before build: compile Tailwind into .cache/tailwind.css (it scans the templates, not the output).
  // inlineCss puts it, after styles.css, into a <style> tag in the page head, so there's no CSS to wait for.
  const TAILWIND_OUT = ".cache/tailwind.css";
  eleventyConfig.on("eleventy.before", () => {
    execFileSync(
      "npx",
      ["tailwindcss", "-c", "tailwind.config.cjs", "-i", "tailwind.input.css", "-o", TAILWIND_OUT, "--minify"],
      { stdio: ["ignore", "ignore", "inherit"] }
    );
  });
  eleventyConfig.addFilter("inlineCss", () => {
    const own = fs.readFileSync("src/assets/css/styles.css", "utf8")
      .replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s*\n\s*/g, "\n").trim();
    return own + "\n" + fs.readFileSync(TAILWIND_OUT, "utf8");
  });
  eleventyConfig.addWatchTarget("src/assets/css/");

  // Copied as-is, never processed as templates.
  eleventyConfig.ignores.add("src/admin/**");
  eleventyConfig.ignores.add("src/google*.html");
  eleventyConfig.addPassthroughCopy("src/admin");
  eleventyConfig.addPassthroughCopy("src/assets");
  eleventyConfig.addPassthroughCopy("src/favicon.ico");
  eleventyConfig.addPassthroughCopy("src/apple-touch-icon.png");
  eleventyConfig.addPassthroughCopy("src/site.webmanifest");
  eleventyConfig.addPassthroughCopy("src/google35e7e254673779b5.html");

  // Absolute URL used for Open Graph tags (link previews need full URLs).
  eleventyConfig.addGlobalData("siteUrl", "https://2010couragecacdemy.netlify.app");

  // Profiles and the Find Player menu: class year, then jersey number.
  eleventyConfig.addFilter("roster", (players) =>
    list(players).sort((a, b) => Number(a.classYear) - Number(b.classYear) || Number(a.jersey) - Number(b.jersey))
  );

  // Printable roster: jersey order.
  eleventyConfig.addFilter("byJersey", (players) => list(players).sort((a, b) => Number(a.jersey) - Number(b.jersey)));

  // Group a sorted roster into [{ year, players }] for the Find Player menu.
  eleventyConfig.addFilter("byClassYear", (players) => {
    const groups = new Map();
    for (const p of players) groups.set(p.classYear, [...(groups.get(p.classYear) || []), p]);
    return [...groups].map(([year, players]) => ({ year, players }));
  });

  // Events carousel: each category with its upcoming (not yet ended, Eastern time) events soonest first;
  // categories with nothing upcoming are left out. Each event gets display text:
  // badgeMonth "Dec", badgeDays "5–7" (or "Jan 30–Feb 1"), full "Sat, Dec 5 – Mon, Dec 7, 2026".
  eleventyConfig.addFilter("eventCategories", (data) => {
    const day = (iso) => new Date(str(iso) + "T12:00:00Z");
    const fmt = (d, opts) => d.toLocaleDateString("en-US", { timeZone: "UTC", ...opts });
    const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" }); // YYYY-MM-DD, Eastern
    const display = (e) => {
      const s = day(e.start), en = day(e.end);
      const sameDay = e.start === e.end;
      const sameMonth = fmt(s, { month: "short", year: "numeric" }) === fmt(en, { month: "short", year: "numeric" });
      const long = (d) => fmt(d, { weekday: "short", month: "short", day: "numeric" });
      return {
        name: str(e.name),
        location: str(e.location),
        end: e.end,
        badgeMonth: fmt(s, { month: "short" }),
        badgeDays: sameDay ? fmt(s, { day: "numeric" })
          : sameMonth ? `${fmt(s, { day: "numeric" })}–${fmt(en, { day: "numeric" })}`
          : `${fmt(s, { day: "numeric" })}–${fmt(en, { month: "short", day: "numeric" })}`,
        full: sameDay ? `${long(s)}, ${fmt(s, { year: "numeric" })}` : `${long(s)} – ${long(en)}, ${fmt(en, { year: "numeric" })}`,
      };
    };
    return EVENT_CATEGORIES.map(([key, defaultTitle]) => {
      const events = (data?.[key]?.upcoming || [])
        .filter((e) => str(e.name) && str(e.start))
        .map((e) => ({ ...e, start: str(e.start), end: str(e.end) || str(e.start) }))
        .filter((e) => e.end >= today)
        .sort((a, b) => a.start.localeCompare(b.start))
        .map(display);
      return { key, title: str(data?.[key]?.title) || defaultTitle, events };
    }).filter((c) => c.events.length);
  });

  // Image tag: <picture> with AVIF, WebP fallback. preset picks the copies (photo, crest, logo; see PRESETS);
  // maxWidth caps sizes offered; attrs go on <img>.
  eleventyConfig.addFilter("picture", (photo, alt, { preset = "photo", sizes = "100vw", maxWidth = Infinity, attrs = "", pictureAttrs = "" } = {}) => {
    const meta = Image.statsSync(photoFile(photo), PRESETS[preset]);
    const fit = (versions) => {
      const small = versions.filter((v) => v.width <= maxWidth);
      return small.length ? small : [versions[0]];
    };
    const srcset = (versions) => versions.map((v) => `${v.url} ${v.width}w`).join(", ");
    const avif = fit(meta.avif);
    const webp = fit(meta.webp);
    const largest = webp.at(-1);
    const extra = (a) => (a ? " " + a : "");
    return (
      `<picture${extra(pictureAttrs)}>` +
      `<source type="image/avif" srcset="${srcset(avif)}" sizes="${sizes}" />` +
      `<img src="${largest.url}" srcset="${srcset(webp)}" sizes="${sizes}" width="${largest.width}" height="${largest.height}" alt="${escapeAttr(alt)}"${extra(attrs)} />` +
      `</picture>`
    );
  });

  // Crest source path, for templates.
  eleventyConfig.addGlobalData("crest", CREST);

  // Committed school logo source path for a player, or "" if there isn't one.
  eleventyConfig.addFilter("commitLogo", commitLogoPath);

  // True when a link field holds something real (not blank, "N/A", "None", "TBD", "-").
  eleventyConfig.addFilter("hasLink", (value) => {
    const v = str(value);
    return !!v && !/^(n\/?a|none|tbd|-+)$/i.test(v);
  });

  // Social link: full URL, bare domain URL, or just a handle ("@name" / "name").
  const socialBase = { instagram: "https://www.instagram.com/", x: "https://x.com/" };
  eleventyConfig.addFilter("socialUrl", (value, network) => {
    const v = str(value);
    if (!v) return "";
    if (/^https?:\/\//i.test(v)) return v;
    if (/^(www\.)?(instagram\.com|x\.com|twitter\.com)\//i.test(v)) return "https://" + v;
    return socialBase[network] + v.replace(/^@/, "").replace(/\/+$/, "");
  });

  // Phone: 10-digit US number shows as (919) 555-1234; anything else as typed. telHref makes the tel: link.
  eleventyConfig.addFilter("phoneFormat", (s) => {
    const d = str(s).replace(/\D/g, "").replace(/^1(?=\d{10}$)/, "");
    return d.length === 10 ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : str(s);
  });
  eleventyConfig.addFilter("telHref", (s) => "tel:" + str(s).replace(/[^\d+]/g, ""));

  // Email: spam-safe mailto link. The address is stored reversed + base64 in data-email; main.js
  // decodes it in the browser and sets href/text. Without JS it shows "name [at] domain".
  eleventyConfig.addFilter("emailLink", (email, cls = "") => {
    const e = str(email);
    if (!e) return "";
    const enc = Buffer.from([...e].reverse().join("")).toString("base64");
    const shown = escapeAttr(e).replace("@", " [at] ").replace(/\./g, " [dot] ");
    return `<a data-email="${enc}" class="js-email ${escapeAttr(cls)}">${shown}</a>`;
  });

  // Name fit: widest "First Last" in ems (~0.64em per letter) so every name fits one line on phones.
  eleventyConfig.addFilter("nameEms", (players) =>
    Math.max(...list(players).map((p) => `${p.firstName} ${p.lastName}`.length)) * 0.64
  );

  // Text size: shrink long position/major text so it fits its box.
  eleventyConfig.addFilter("positionSize", (s = "") =>
    s.length <= 16 ? "text-2xl sm:text-3xl" : s.length <= 22 ? "text-xl sm:text-2xl" : "text-lg sm:text-xl"
  );
  eleventyConfig.addFilter("majorSize", (s = "") => (s.length <= 17 ? "text-xs" : "text-[8px]"));

  // N/A check: blank, "N/A" or "NA", any case (blank stats show N/A on this site).
  eleventyConfig.addFilter("isNA", (s) => !str(s) || /^n\/?a$/i.test(str(s)));

  return {
    dir: { input: "src", output: "_site" },
    htmlTemplateEngine: "njk",
  };
}
