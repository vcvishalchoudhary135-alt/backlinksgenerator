// Tells Bing, Yandex, Seznam and other IndexNow engines about every page in the live sitemap,
// so new and updated pages get crawled in hours instead of weeks. Google doesn't use IndexNow.
//
//   node scripts/indexnow.mjs            submit every sitemap URL
//   node scripts/indexnow.mjs /blog/x    submit only the given paths
//
// Run it after a deploy that adds or changes pages. The key file lives at public/<key>.txt,
// and must be live on the site before submitting.
const SITE = "https://www.backlinkgenerator.in";
const KEY = "ed8dcf954cfe42c721c85b7bacf6b266";

const paths = process.argv.slice(2);
let urls;
if (paths.length) {
  urls = paths.map(path => new URL(path, SITE).href);
} else {
  const xml = await (await fetch(`${SITE}/sitemap.xml`)).text();
  urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
}

const keyCheck = await fetch(`${SITE}/${KEY}.txt`);
if (!keyCheck.ok || (await keyCheck.text()).trim() !== KEY) {
  console.error(`The key file ${SITE}/${KEY}.txt isn't live yet. Deploy first, then run this again.`);
  process.exit(1);
}

const res = await fetch("https://api.indexnow.org/indexnow", {
  method: "POST",
  headers: { "Content-Type": "application/json; charset=utf-8" },
  body: JSON.stringify({ host: new URL(SITE).host, key: KEY, keyLocation: `${SITE}/${KEY}.txt`, urlList: urls }),
});
// 200 = accepted, 202 = accepted and the key will be verified shortly.
console.log(`IndexNow: HTTP ${res.status} for ${urls.length} URLs`);
if (res.status >= 400) {
  console.error(await res.text());
  process.exit(1);
}
