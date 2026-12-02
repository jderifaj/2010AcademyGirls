// For every category in src/_data/events.json (Showcases, Mid-Atlantic Cup, USL, National Championship),
// moves events whose last day has passed (Eastern time) from "upcoming" to "past".
// "past" is read-only in Sveltia CMS, so ended events can be seen there but not edited.
// Run nightly by .github/workflows/archive-showcases.yml.
// Usage: node scripts/archive-events.mjs   (prints what moved; exit 0 either way)
import fs from "node:fs";

const FILE = new URL("../src/_data/events.json", import.meta.url);
const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" }); // YYYY-MM-DD
const str = (s) => String(s ?? "").trim();
const lastDay = (e) => str(e.end) || str(e.start);

const data = JSON.parse(fs.readFileSync(FILE, "utf8"));
let moved = 0;
for (const [key, category] of Object.entries(data)) {
  const upcoming = category?.upcoming || [];
  const ended = upcoming.filter((e) => lastDay(e) && lastDay(e) < today);
  if (!ended.length) continue;
  category.upcoming = upcoming.filter((e) => !ended.includes(e));
  category.past = [...ended, ...(category.past || [])].sort((a, b) => lastDay(b).localeCompare(lastDay(a)));
  ended.forEach((e) => console.log(`Archived (${key}): ${e.name} (ended ${lastDay(e)})`));
  moved += ended.length;
}

if (moved) fs.writeFileSync(FILE, JSON.stringify(data, null, 2) + "\n");
else console.log(`No events ended before ${today}.`);
