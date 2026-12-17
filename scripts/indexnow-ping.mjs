// Tell Bing/Yandex/other IndexNow search engines about pages changed in the latest commit.
// Free, optional and never blocks a deploy.
import { execSync } from "node:child_process";
const HOST = "physionexusacademy.com";
const KEY = "e8b023421a394c1aa46984069225f22f";
const base = `https://${HOST}`;
const urls = new Set([`${base}/`, `${base}/learn`, `${base}/sitemap.xml`]);
try {
  const files = execSync("git diff --name-only HEAD^ HEAD", { encoding: "utf8" }).split("\n");
  for (const f of files) {
    const m = f.match(/lessons\/authored\/\d+-(.+)\.pna$/);
    if (m) urls.add(`${base}/learn/${m[1]}`);
    const c = f.match(/^src\/app\/([a-z0-9-]+)\/page\.tsx$/);
    if (c) urls.add(`${base}/${c[1]}`);
  }
} catch (e) {
  console.log("could not read the diff:", e.message);
}
const list = [...urls].slice(0, 500);
const res = await fetch("https://api.indexnow.org/indexnow", {
  method: "POST",
  headers: { "content-type": "application/json; charset=utf-8" },
  body: JSON.stringify({ host: HOST, key: KEY, keyLocation: `${base}/${KEY}.txt`, urlList: list }),
});
console.log(`IndexNow: ${list.length} URLs submitted, status ${res.status}`);
