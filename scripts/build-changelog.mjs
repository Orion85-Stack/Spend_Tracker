// Writes public/changelog.js, the list of app updates shown in the Guide and the Audit log.
//
// src/changelog.json holds the hand-written entries. Any later commit that did not add its own entry
// there is appended automatically from the git history, so an update is never missing from the app.
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";

const FILE = "src/changelog.json";
const written = JSON.parse(readFileSync(FILE, "utf8"));

export function commitsWithoutEntry(log) {
  const commits = log.split("\x1e").filter((c) => c.trim()).map((c) => {
    const [head, ...files] = c.trim().split("\n");
    const [date, by, subject] = head.split("\x1f");
    return { date, by, subject, files: files.map((f) => f.trim()).filter(Boolean) };
  });
  // Everything up to the commit that introduced the file is already covered by it.
  const introduced = commits.findLastIndex((c) => c.files.includes(FILE));
  return commits
    .slice(0, Math.max(0, introduced))
    .filter((c) => !c.files.includes(FILE))
    .map((c) => ({
      date: c.date,
      title: c.subject.replace(/\s*\([0-9a-f]{24}\)\s*$/, ""),
      by: c.by === "netlify[bot]" ? "Netlify agent" : c.by,
    }));
}

let automatic = [];
try {
  const log = execFileSync(
    "git",
    ["log", "--no-merges", "--date=short", "--name-only", "--format=%x1e%ad%x1f%an%x1f%s"],
    { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, stdio: ["ignore", "pipe", "ignore"] },
  );
  automatic = commitsWithoutEntry(log);
} catch {
  console.warn("No git history available; using src/changelog.json only.");
}

const updates = [...automatic, ...written].sort((a, b) => b.date.localeCompare(a.date));
writeFileSync("public/changelog.js", `window.SPENDWELL_UPDATES = ${JSON.stringify(updates).replace(/</g, "\\u003c")};\n`);
console.log(`Changelog: ${written.length} written and ${automatic.length} automatic entries.`);

// The Guide still covers a screen without instructions, but say so to whoever is reading the build log.
const pages = [...readFileSync("public/index.html", "utf8").matchAll(/class="nav[^"]*" data-page="([^"]+)"/g)].map((m) => m[1]);
const guide = readFileSync("public/guide.js", "utf8");
for (const page of pages) {
  if (!new RegExp(`^  ${page}: \\{`, "m").test(guide)) console.warn(`Guide: no instructions for the "${page}" screen in public/guide.js.`);
}
