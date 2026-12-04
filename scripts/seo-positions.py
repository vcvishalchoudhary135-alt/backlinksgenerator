"""Update the keyword positions in SEO-POSITIONS.md from Google Search Console.

    python scripts/seo-positions.py                        latest 14 days
    python scripts/seo-positions.py 2026-10-09 2026-10-29  a chosen period

Run it by hand, about once every two weeks. Each run adds one column; running the same period
again replaces it. History is kept in seo/positions.csv. Edit KEYWORDS to track other searches.
"""
import csv, datetime as dt, json, os, sys
from google.oauth2 import service_account
from google.auth.transport.requests import AuthorizedSession

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MD, CSV = os.path.join(ROOT, "SEO-POSITIONS.md"), os.path.join(ROOT, "seo", "positions.csv")
API = "https://www.googleapis.com/webmasters/v3/sites/sc-domain%3Abacklinkgenerator.in/searchAnalytics/query"
FIELDS = ["start", "end", "keyword", "position", "impressions", "clicks"]
YT, YTBLOG = "/youtube-backlink-generator", "/blog/promote-youtube-video-free"
DA, CHECK = "/domain-authority-checker", "/blog/best-free-backlink-checkers"
KEYWORDS = {
    "1. YouTube (best chance)": [("youtube backlink generator", YT), ("youtube video backlink generator", YT), ("youtube back link generator", YT), ("youtube backlink", YT), ("how to promote youtube shorts for free", YTBLOG), ("free promotion youtube", YTBLOG), ("youtube video promotion free", YTBLOG), ("promote youtube channel free", YTBLOG)],
    "2. Backlink checkers": [("free backlink checker tools", CHECK), ("free online backlink checker", CHECK), ("check site backlinks free", CHECK)],
    "3. Free tools": [("da pa checker", DA), ("da pa spam score checker", DA), ("domain authority checker", DA), ("free website indexing", "/website-indexing-tool"), ("free seo tools", "/free-seo-tools"), ("website seo audit", "/website-audit")],
    "4. Main keywords (hardest)": [("backlink generator", "/"), ("free backlink generator", "/"), ("backlink generator online", "/"), ("backlinks generator", "/"), ("backlink maker", "/")],
}

if len(sys.argv) == 3:
    start, end = sys.argv[1], sys.argv[2]
else:  # Search Console is about two days behind.
    last = dt.date.today() - dt.timedelta(days=2)
    start, end = str(last - dt.timedelta(days=13)), str(last)

cfg = json.load(open(os.path.expanduser("~/.config/claude-seo/google-api.json"), encoding="utf-8"))
key = next(v for v in cfg.values() if isinstance(v, str) and v.endswith(".json"))
session = AuthorizedSession(service_account.Credentials.from_service_account_file(os.path.expanduser(key), scopes=["https://www.googleapis.com/auth/webmasters.readonly"]))

def query(dims):
    r = session.post(API, json={"startDate": start, "endDate": end, "dimensions": dims, "rowLimit": 25000, "dataState": "all"}, timeout=60)
    r.raise_for_status()
    return r.json().get("rows", [])

found = {r["keys"][0]: r for r in query(["query"])}
total = (query([]) or [{"position": 0, "impressions": 0, "clicks": 0}])[0]
rows = [r for r in csv.DictReader(open(CSV, encoding="utf-8"))] if os.path.exists(CSV) else []
rows = [r for r in rows if (r["start"], r["end"]) != (start, end)]
for kw in ["(whole site)"] + [k for group in KEYWORDS.values() for k, _ in group]:
    r = total if kw == "(whole site)" else found.get(kw)
    rows.append({"start": start, "end": end, "keyword": kw, "position": round(r["position"], 1) if r else "", "impressions": int(r["impressions"]) if r else 0, "clicks": int(r["clicks"]) if r else 0})
rows.sort(key=lambda r: r["end"])
os.makedirs(os.path.dirname(CSV), exist_ok=True)
with open(CSV, "w", encoding="utf-8", newline="") as f:
    w = csv.DictWriter(f, FIELDS); w.writeheader(); w.writerows(rows)

# The first period (before the October drop) stays; then the latest five.
periods = sorted({(r["start"], r["end"]) for r in rows}, key=lambda p: p[1])
periods = periods[:1] + periods[1:][-5:]
at = {(r["start"], r["end"], r["keyword"]): r for r in rows}
day = lambda s: f"{int(s[8:])} {dt.date.fromisoformat(s):%b}"
heads = [f"{day(a)} – {day(b)}" for a, b in periods]
def cell(p, kw):
    r = at.get((*p, kw))
    return f"{float(r['position']):.0f} ({r['impressions']})" if r and r["position"] != "" else "–"
out = [f"Last updated: {dt.date.today():%d %B %Y}", "", "| Whole site | " + " | ".join(heads) + " |", "|---|" + "---|" * len(heads)]
for name, field in (("Clicks from Google", "clicks"), ("Times shown in Google", "impressions")):
    out.append(f"| {name} | " + " | ".join(str(at[(*p, '(whole site)')][field]) for p in periods) + " |")
for group, kws in KEYWORDS.items():
    out += ["", f"### {group}", "", "| Keyword | Page that should rank | " + " | ".join(heads) + " |", "|---|---|" + "---|" * len(heads)]
    out += [f"| {kw} | `{page}` | " + " | ".join(cell(p, kw) for p in periods) + " |" for kw, page in kws]

text = open(MD, encoding="utf-8").read()
a, b = "<!-- positions:start -->", "<!-- positions:end -->"
text = text[: text.index(a) + len(a)] + "\n" + "\n".join(out) + "\n" + text[text.index(b):]
open(MD, "w", encoding="utf-8", newline="\n").write(text)
print(f"{start} to {end}: {sum(1 for g in KEYWORDS.values() for k, _ in g if k in found)} tracked keywords shown in Google. Updated SEO-POSITIONS.md")
