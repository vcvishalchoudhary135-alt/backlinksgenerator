// Shared SEO engine for the popup and the full report.
//   bgCollect(doc, url)         → page facts from any Document (the live page or fetched HTML)
//   bgTech(doc, headers, globs) → technologies detected from HTML, response headers and page globals
//   bgAnalyze(data)             → { score, checks[] } with plain-English fixes
// Everything runs locally; nothing is sent anywhere.
(() => {
  const text = el => (el?.textContent || "").replace(/\s+/g, " ").trim();
  const attr = (doc, sel, name) => doc.querySelector(sel)?.getAttribute(name)?.trim() || "";

  function bgCollect(doc, url) {
    const base = new URL(url);
    const abs = href => { try { return new URL(href, base).href; } catch { return ""; } };
    const headings = [...doc.querySelectorAll("h1,h2,h3,h4,h5,h6")].map(h => ({ level: +h.tagName[1], text: text(h).slice(0, 160) })).slice(0, 300);
    const images = [...doc.querySelectorAll("img")];
    const links = [...doc.querySelectorAll("a[href]")].map(a => {
      const href = abs(a.getAttribute("href"));
      let internal = false;
      try { internal = new URL(href).hostname.replace(/^www\./, "") === base.hostname.replace(/^www\./, ""); } catch { /* ignore */ }
      return { href, text: text(a).slice(0, 80), rel: (a.getAttribute("rel") || "").toLowerCase(), internal };
    }).filter(l => /^https?:/.test(l.href));
    const schemaTypes = new Set();
    for (const s of doc.querySelectorAll('script[type="application/ld+json"]')) {
      try {
        const walk = node => {
          if (!node || typeof node !== "object") return;
          if (Array.isArray(node)) return node.forEach(walk);
          const t = node["@type"]; if (t) (Array.isArray(t) ? t : [t]).forEach(x => schemaTypes.add(String(x)));
          if (node["@graph"]) walk(node["@graph"]);
        };
        walk(JSON.parse(s.textContent));
      } catch { schemaTypes.add("Invalid JSON-LD"); }
    }
    for (const el of doc.querySelectorAll("[itemtype]")) schemaTypes.add(el.getAttribute("itemtype").split("/").pop());
    const meta = name => attr(doc, `meta[name="${name}" i]`, "content");
    const prop = name => attr(doc, `meta[property="${name}" i]`, "content") || attr(doc, `meta[name="${name}" i]`, "content");
    const bodyText = text(doc.body || doc.documentElement);
    return {
      url, host: base.hostname,
      title: text(doc.querySelector("title")),
      description: meta("description"),
      canonical: attr(doc, 'link[rel="canonical" i]', "href"),
      canonicalAbs: abs(attr(doc, 'link[rel="canonical" i]', "href")),
      robots: meta("robots"),
      lang: doc.documentElement.getAttribute("lang") || "",
      viewport: meta("viewport"),
      charset: !!doc.querySelector("meta[charset], meta[http-equiv='Content-Type' i]"),
      generator: meta("generator"),
      favicon: !!doc.querySelector('link[rel~="icon" i]'),
      hreflang: [...doc.querySelectorAll('link[rel="alternate" i][hreflang]')].map(l => ({ lang: l.getAttribute("hreflang"), href: abs(l.getAttribute("href")) })),
      headings,
      h1: headings.filter(h => h.level === 1).map(h => h.text),
      images: { total: images.length, noAlt: images.filter(i => !i.hasAttribute("alt")).length, emptyAlt: images.filter(i => i.getAttribute("alt") === "").length, noSize: images.filter(i => !i.getAttribute("width") || !i.getAttribute("height")).length, lazy: images.filter(i => i.getAttribute("loading") === "lazy").length, missingAlt: images.filter(i => !i.hasAttribute("alt")).slice(0, 15).map(i => abs(i.getAttribute("src") || "")) },
      links: { total: links.length, internal: links.filter(l => l.internal).length, external: links.filter(l => !l.internal).length, nofollow: links.filter(l => /nofollow/.test(l.rel)).length, sponsored: links.filter(l => /sponsored/.test(l.rel)).length, ugc: links.filter(l => /ugc/.test(l.rel)).length, list: links.slice(0, 500) },
      schema: [...schemaTypes],
      og: { title: prop("og:title"), description: prop("og:description"), image: prop("og:image"), type: prop("og:type"), url: prop("og:url"), siteName: prop("og:site_name") },
      twitter: { card: meta("twitter:card"), title: meta("twitter:title"), image: meta("twitter:image") },
      wordCount: bodyText ? bodyText.split(" ").length : 0,
      amp: attr(doc, 'link[rel="amphtml" i]', "href"),
    };
  }

  // [name, category, test(html, headers, globals)] — html is lower-cased; headers is a lower-cased map.
  const TECH = [
    ["WordPress", "CMS", (h, x) => h.includes("/wp-content/") || h.includes("/wp-includes/") || /wordpress/.test(x.generator || "")],
    ["WooCommerce", "E-commerce", h => h.includes("woocommerce")],
    ["Shopify", "E-commerce", (h, x, g) => g.Shopify || h.includes("cdn.shopify.com") || !!x["x-shopid"]],
    ["Wix", "Site builder", (h, x) => h.includes("static.wixstatic.com") || h.includes("wix.com") && h.includes("x-wix") || !!x["x-wix-request-id"]],
    ["Squarespace", "Site builder", h => h.includes("squarespace.com") || h.includes("static1.squarespace")],
    ["Webflow", "Site builder", h => h.includes("webflow.com") || h.includes("data-wf-page")],
    ["Blogger", "CMS", h => h.includes("blogger.com") || h.includes("blogspot.com")],
    ["Ghost", "CMS", (h, x) => /ghost/.test(x.generator || "")],
    ["Joomla", "CMS", (h, x) => /joomla/.test(x.generator || "") || h.includes("/media/jui/")],
    ["Drupal", "CMS", (h, x) => /drupal/.test(x.generator || "") || h.includes("drupal-settings-json") || !!x["x-drupal-cache"]],
    ["Magento", "E-commerce", h => h.includes("mage/") || h.includes("magento")],
    ["HubSpot CMS", "CMS", h => h.includes("hs-scripts.com") || h.includes("hubspot")],
    ["Elementor", "Page builder", h => h.includes("elementor")],
    ["Divi", "Page builder", h => h.includes("et_pb_") || h.includes("/divi/")],
    ["Yoast SEO", "SEO plugin", h => h.includes("yoast")],
    ["Rank Math", "SEO plugin", h => h.includes("rank-math") || h.includes("rankmath")],
    ["Next.js", "Framework", (h, x, g) => g.next || h.includes("/_next/") || h.includes("__next_data__") || /next\.js/.test(x["x-powered-by"] || "")],
    ["Nuxt", "Framework", (h, x, g) => g.nuxt || h.includes("/_nuxt/")],
    ["Gatsby", "Framework", h => h.includes("___gatsby")],
    ["React", "JavaScript library", (h, x, g) => g.react || h.includes("data-reactroot") || h.includes("react-dom")],
    ["Vue.js", "JavaScript library", (h, x, g) => g.vue || /data-v-[0-9a-f]{6,}/.test(h)],
    ["Angular", "Framework", (h, x, g) => g.angular || h.includes("ng-version")],
    ["Svelte", "Framework", h => /svelte-[a-z0-9]{5,}/.test(h)],
    ["jQuery", "JavaScript library", (h, x, g) => g.jquery || /jquery(\.min)?\.js/.test(h)],
    ["Bootstrap", "CSS framework", h => /bootstrap(\.min)?\.(css|js)/.test(h)],
    ["Tailwind CSS", "CSS framework", h => /class="[^"]*\b(?:px-\d|py-\d|text-(?:sm|lg|xl)|flex items-center)\b/.test(h)],
    ["Google Analytics (GA4)", "Analytics", (h, x, g) => g.gtag || h.includes("googletagmanager.com/gtag/js") || h.includes("google-analytics.com")],
    ["Google Tag Manager", "Tag manager", h => h.includes("googletagmanager.com/gtm.js") || /gtm-[a-z0-9]{5,}/.test(h)],
    ["Meta Pixel", "Advertising", (h, x, g) => g.fbq || h.includes("connect.facebook.net")],
    ["Microsoft Clarity", "Analytics", h => h.includes("clarity.ms")],
    ["Hotjar", "Analytics", h => h.includes("hotjar.com")],
    ["Google AdSense", "Advertising", h => h.includes("pagead2.googlesyndication.com")],
    ["Razorpay", "Payments", h => h.includes("checkout.razorpay.com")],
    ["Stripe", "Payments", h => h.includes("js.stripe.com")],
    ["PayPal", "Payments", h => h.includes("paypal.com/sdk")],
    ["Intercom", "Live chat", h => h.includes("intercom")],
    ["Tawk.to", "Live chat", h => h.includes("tawk.to")],
    ["WhatsApp chat", "Live chat", h => h.includes("wa.me/") || h.includes("api.whatsapp.com")],
    ["Cloudflare", "CDN", (h, x) => /cloudflare/.test(x.server || "") || !!x["cf-ray"] || h.includes("/cdn-cgi/")],
    ["Vercel", "Hosting", (h, x) => !!x["x-vercel-id"] || /vercel/.test(x.server || "")],
    ["Netlify", "Hosting", (h, x) => /netlify/.test(x.server || "") || !!x["x-nf-request-id"]],
    ["LiteSpeed", "Web server", (h, x) => /litespeed/.test(x.server || "")],
    ["Nginx", "Web server", (h, x) => /nginx/.test(x.server || "")],
    ["Apache", "Web server", (h, x) => /apache/.test(x.server || "")],
    ["PHP", "Language", (h, x) => /php/.test(x["x-powered-by"] || "")],
    ["Google Fonts", "Fonts", h => h.includes("fonts.googleapis.com")],
    ["Font Awesome", "Fonts", h => h.includes("font-awesome") || h.includes("fontawesome")],
  ];

  function bgTech(doc, headers = {}, globals = {}) {
    const html = (doc.documentElement?.outerHTML || "").slice(0, 2_000_000).toLowerCase();
    const x = { ...headers, generator: (doc.querySelector('meta[name="generator" i]')?.getAttribute("content") || "").toLowerCase() };
    const found = [];
    for (const [name, category, test] of TECH) { try { if (test(html, x, globals)) found.push({ name, category }); } catch { /* ignore */ } }
    if (x.generator && !found.some(f => x.generator.includes(f.name.toLowerCase().split(" ")[0]))) found.unshift({ name: doc.querySelector('meta[name="generator" i]').getAttribute("content").slice(0, 40), category: "Generator" });
    return found;
  }

  // Each check: group, status (pass | warn | fail), title, detail, fix, weight.
  function bgAnalyze(d) {
    const c = [];
    const add = (group, status, title, detail, fix, weight = 2) => c.push({ group, status, title, detail, fix, weight });
    const tl = d.title.length, dl = d.description.length;
    if (!tl) add("Meta", "fail", "Page title", "Missing", "Add a <title> of 30–60 characters with your main keyword first.", 5);
    else add("Meta", tl >= 30 && tl <= 60 ? "pass" : "warn", "Page title", `${tl} characters`, tl < 30 ? "Make it longer (30–60 characters) and more descriptive." : tl > 60 ? "Shorten it to 60 characters so Google doesn't cut it off." : "", 4);
    if (!dl) add("Meta", "fail", "Meta description", "Missing", "Write a 120–160 character description that makes people want to click.", 4);
    else add("Meta", dl >= 70 && dl <= 160 ? "pass" : "warn", "Meta description", `${dl} characters`, dl < 70 ? "Make it longer (120–160 characters)." : dl > 160 ? "Shorten it to about 160 characters." : "", 3);
    const noindex = /noindex/.test(d.robots) || /noindex/.test(d.headers?.xRobots || "");
    add("Indexing", noindex ? "fail" : "pass", "Indexable", noindex ? `noindex (${/noindex/.test(d.robots) ? "meta tag" : "X-Robots-Tag header"})` : "Search engines may index this page", noindex ? "Remove noindex if this page should appear in Google." : "", 6);
    if (!d.canonical) add("Indexing", "warn", "Canonical tag", "Missing", "Add <link rel=\"canonical\"> pointing to the preferred URL.", 3);
    else {
      const relative = !/^https?:\/\//i.test(d.canonical);
      const self = d.canonicalAbs.replace(/\/$/, "") === (d.headers?.finalUrl || d.url).split("#")[0].replace(/\/$/, "");
      add("Indexing", relative ? "warn" : "pass", "Canonical tag", self ? "Points to this page" : `Points to ${d.canonicalAbs}`, relative ? "Use an absolute URL (https://…) in the canonical tag." : "", 3);
    }
    if (d.headers?.status) add("Indexing", d.headers.status < 300 ? "pass" : d.headers.status < 400 ? "warn" : "fail", "HTTP status", `${d.headers.status}${d.headers.redirected ? " (after a redirect)" : ""}`, d.headers.status >= 400 ? "This URL returns an error; fix or redirect it." : d.headers.redirected ? "Link to the final URL directly to skip the redirect." : "", 5);
    if (d.robotsTxt) add("Indexing", d.robotsTxt.blocked ? "fail" : d.robotsTxt.exists ? "pass" : "warn", "robots.txt", d.robotsTxt.blocked ? "Blocks this page" : d.robotsTxt.exists ? "Found, page allowed" : "Not found", d.robotsTxt.blocked ? "Allow this path in robots.txt if it should rank." : d.robotsTxt.exists ? "" : "Add a robots.txt with a Sitemap: line.", 3);
    if (d.sitemap) add("Indexing", d.sitemap.exists ? "pass" : "warn", "XML sitemap", d.sitemap.exists ? `${d.sitemap.url}${d.sitemap.count ? ` · ${d.sitemap.count} URLs` : ""}` : "Not found", d.sitemap.exists ? "" : "Create a sitemap.xml and submit it in Search Console.", 3);
    const h1 = d.h1.length;
    add("Content", h1 === 1 ? "pass" : h1 ? "warn" : "fail", "H1 heading", h1 === 1 ? d.h1[0] : h1 ? `${h1} H1 tags` : "Missing", h1 === 1 ? "" : h1 ? "Use exactly one H1 for the main topic." : "Add one H1 that says what the page is about.", 4);
    let skipped = false; for (let i = 1; i < d.headings.length; i++) if (d.headings[i].level - d.headings[i - 1].level > 1) skipped = true;
    add("Content", skipped ? "warn" : "pass", "Heading order", skipped ? "Some levels are skipped (e.g. H2 → H4)" : "Logical order", skipped ? "Keep headings in order (H1 → H2 → H3)." : "", 1);
    add("Content", d.wordCount >= 300 ? "pass" : "warn", "Word count", `${d.wordCount.toLocaleString()} words`, d.wordCount < 300 ? "Thin content: add useful text (300+ words for most pages)." : "", 2);
    if (d.images.total) add("Images", d.images.noAlt ? "warn" : "pass", "Image alt text", d.images.noAlt ? `${d.images.noAlt} of ${d.images.total} images have no alt` : `All ${d.images.total} images have alt`, d.images.noAlt ? "Add short, descriptive alt text to every meaningful image." : "", 3);
    if (d.images.total) add("Images", d.images.noSize > d.images.total / 2 ? "warn" : "pass", "Image sizes", `${d.images.noSize} without width/height`, d.images.noSize > d.images.total / 2 ? "Set width and height on images to stop layout shift (CLS)." : "", 1);
    add("Links", d.links.internal >= 3 ? "pass" : "warn", "Internal links", `${d.links.internal} internal · ${d.links.external} external`, d.links.internal < 3 ? "Link to related pages on your site to help users and crawlers." : "", 2);
    if (d.broken) add("Links", d.broken.length ? "fail" : "pass", "Broken links", d.broken.length ? `${d.broken.length} broken` : "None found", d.broken.length ? "Fix or remove the broken links listed below." : "", 4);
    add("Mobile", d.viewport ? "pass" : "fail", "Mobile viewport", d.viewport || "Missing", d.viewport ? "" : 'Add <meta name="viewport" content="width=device-width, initial-scale=1">.', 4);
    add("Mobile", d.lang ? "pass" : "warn", "Language", d.lang || "Missing lang attribute", d.lang ? "" : 'Add lang="en" (or your language) to the <html> tag.', 1);
    add("Rich results", d.schema.length ? "pass" : "warn", "Structured data", d.schema.length ? d.schema.slice(0, 6).join(", ") : "None found", d.schema.length ? "" : "Add JSON-LD schema (Organization, Article, Product, FAQ…) for rich results.", 3);
    const og = d.og.title && d.og.image;
    add("Social", og ? "pass" : "warn", "Open Graph", og ? "Title and image set" : "Missing og:title or og:image", og ? "" : "Add og:title, og:description and og:image so links look good on WhatsApp and Facebook.", 2);
    add("Social", d.twitter.card ? "pass" : "warn", "Twitter card", d.twitter.card || "Missing", d.twitter.card ? "" : 'Add <meta name="twitter:card" content="summary_large_image">.', 1);
    add("Security", /^https:/.test(d.headers?.finalUrl || d.url) ? "pass" : "fail", "HTTPS", /^https:/.test(d.headers?.finalUrl || d.url) ? "Secure" : "Not secure", /^https:/.test(d.headers?.finalUrl || d.url) ? "" : "Move the site to HTTPS.", 4);
    add("Security", d.favicon ? "pass" : "warn", "Favicon", d.favicon ? "Found" : "Missing", d.favicon ? "" : "Add a favicon; Google shows it in mobile results.", 1);
    const total = c.reduce((s, x) => s + x.weight, 0);
    const got = c.reduce((s, x) => s + (x.status === "pass" ? x.weight : x.status === "warn" ? x.weight / 2 : 0), 0);
    return { score: Math.round((got / total) * 100), checks: c };
  }

  // Robots.txt rules for user-agent * (simple, longest-match allow/disallow).
  function bgRobotsBlocks(robots, path) {
    let active = false; const rules = [];
    for (const raw of robots.split(/\r?\n/)) {
      const line = raw.replace(/#.*/, "").trim(); if (!line) continue;
      const [k, ...v] = line.split(":"); const key = k.trim().toLowerCase(); const val = v.join(":").trim();
      if (key === "user-agent") active = val === "*";
      else if (active && (key === "allow" || key === "disallow") && val) rules.push({ allow: key === "allow", path: val });
    }
    let best = null;
    for (const r of rules) {
      const re = new RegExp("^" + r.path.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\\\$$/, "$"));
      if (re.test(path) && (!best || r.path.length > best.path.length || (r.path.length === best.path.length && r.allow))) best = r;
    }
    return !!best && !best.allow;
  }

  globalThis.bgCollect = bgCollect;
  globalThis.bgTech = bgTech;
  globalThis.bgAnalyze = bgAnalyze;
  globalThis.bgRobotsBlocks = bgRobotsBlocks;
})();
