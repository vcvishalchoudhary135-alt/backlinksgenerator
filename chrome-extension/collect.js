// Shared SEO engine for the popup and the full report.
//   bgCollect(doc, url)         → page facts from any Document (the live page or fetched HTML)
//   bgTech(doc, headers, globs) → technologies detected from HTML, response headers and page globals
//   bgAnalyze(data)             → { score, checks[] } with plain-English fixes
// Everything runs locally; nothing is sent anywhere.
(() => {
  const text = el => (el?.textContent || "").replace(/\s+/g, " ").trim();
  // Link text as people see it: on the live page use the rendered text (line breaks between blocks become spaces);
  // on fetched HTML join the text pieces with spaces, but keep split digits together ("0" + "1" → "01").
  const spaced = el => {
    if (el.ownerDocument.defaultView && typeof el.innerText === "string" && el.isConnected && el.getClientRects?.().length) return el.innerText.replace(/\s+/g, " ").trim();
    let out = ""; const w = el.ownerDocument.createTreeWalker(el, 4);
    for (let n = w.nextNode(); n; n = w.nextNode()) { const t = n.nodeValue.replace(/\s+/g, " ").trim(); if (!t) continue; out += out && !(/\d$/.test(out) && /^\d/.test(t)) ? ` ${t}` : t; }
    return out;
  };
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
      return { href, text: spaced(a).slice(0, 80), rel: (a.getAttribute("rel") || "").toLowerCase(), internal };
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
    // Visible text only (skip scripts, styles and templates; DOMParser documents aren't rendered).
    const parts = [];
    const walker = doc.createTreeWalker(doc.body || doc.documentElement, 4 /* SHOW_TEXT */);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) if (!n.parentElement?.closest("script,style,noscript,template,svg")) parts.push(n.nodeValue);
    const bodyText = parts.join(" ").replace(/\s+/g, " ").trim();
    const words = bodyText.toLowerCase().match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) || [];
    const html = doc.documentElement.outerHTML || "";
    const https = base.protocol === "https:";
    const insecure = https ? [...doc.querySelectorAll("img[src],script[src],iframe[src],link[rel~=stylesheet][href],video[src],audio[src],source[src]")]
      .map(e => e.getAttribute("src") || e.getAttribute("href")).filter(s => /^http:\/\//i.test(s || "")) : [];
    const jsonLd = [...doc.querySelectorAll('script[type="application/ld+json"]')].slice(0, 10).map(s => s.textContent.trim().slice(0, 30000));
    // Standard pages linked from this page (footer/header links).
    const PAGES = { about: /about|who-we-are|our-story/, contact: /contact|get-in-touch/, privacy: /privacy/, terms: /terms|conditions|\btos\b/,
      refund: /refund|return|cancell?ation/, shipping: /shipping|delivery/, disclaimer: /disclaimer/, cookies: /cookie/, faq: /\bfaqs?\b|frequently/, blog: /\/blog|\/news|\/articles|\bblog\b/ };
    const standardPages = {};
    for (const [k, re] of Object.entries(PAGES)) {
      const path = l => l.href.toLowerCase().replace(/^https?:\/\/[^/]+/, "").replace(/[?#].*/, "");
      const hit = links.find(l => l.internal && re.test(path(l))) || links.find(l => l.internal && l.text.length <= 30 && re.test(l.text.toLowerCase()));
      standardPages[k] = hit ? hit.href : "";
    }
    // Cookie / privacy consent banner.
    const CMP = [["OneTrust", "#onetrust-banner-sdk,#onetrust-consent-sdk,[class*=optanon]"], ["Cookiebot", "#CybotCookiebotDialog,[id^=Cybot]"], ["CookieYes", ".cky-consent-container,#cookie-law-info-bar,[class*=cky-]"],
      ["Complianz", ".cmplz-cookiebanner,#cmplz-cookiebanner-container"], ["Osano", ".osano-cm-window"], ["Termly", "#termly-code-snippet-support,[class*=termly]"], ["Iubenda", "#iubenda-cs-banner,[class*=iubenda]"],
      ["Google consent", ".fc-consent-root"], ["Usercentrics", "#usercentrics-root"], ["Consent banner", ".consent-banner,.consent-reopen,[aria-label*=\"privacy settings\" i],[aria-label*=\"cookie settings\" i],[aria-label*=\"privacy choices\" i],[id*=cookie i][id*=banner i],[class*=cookie i][class*=banner i],[id*=cookie-consent i],[class*=cookie-consent i],[class*=cookieconsent i],[id*=consent-banner i],[class*=consent-banner i],[class*=gdpr i]"]];
    let consent = "";
    for (const [name, sel] of CMP) { try { if (doc.querySelector(sel)) { consent = name; break; } } catch { /* ignore */ } }
    if (!consent) { const lower = html.toLowerCase(); for (const [name, key] of [["OneTrust", "cdn.cookielaw.org"], ["Cookiebot", "consent.cookiebot.com"], ["CookieYes", "cdn-cookieyes.com"], ["Termly", "app.termly.io"], ["Iubenda", "iubenda.com"], ["Complianz", "complianz"], ["Usercentrics", "usercentrics"]]) if (lower.includes(key)) { consent = name; break; } }
    if (!consent && /we use cookies|accept (all )?cookies|cookie (settings|preferences|policy)|this (website|site) uses cookies/i.test(bodyText.slice(-4000) + bodyText.slice(0, 2000))) consent = "Cookie notice in text";
    // AEO signals.
    const ld = jsonLd.join(" ");
    const pick = re => (ld.match(re) || [])[1] || "";
    const author = attr(doc, 'meta[name="author" i]', "content") || pick(/"author"\s*:\s*(?:\[\s*)?\{[^}]*?"name"\s*:\s*"([^"]+)"/) || pick(/"author"\s*:\s*"([^"]+)"/) || text(doc.querySelector('[rel="author"],[itemprop="author"],.author-name,.byline,.author')).slice(0, 60);
    const dates = {
      published: attr(doc, 'meta[property="article:published_time" i]', "content") || pick(/"datePublished"\s*:\s*"([^"]+)"/) || doc.querySelector("time[datetime]")?.getAttribute("datetime") || "",
      modified: attr(doc, 'meta[property="article:modified_time" i]', "content") || attr(doc, 'meta[property="og:updated_time" i]', "content") || pick(/"dateModified"\s*:\s*"([^"]+)"/),
    };
    const questionHeadings = headings.filter(h => h.level >= 2 && (/\?$/.test(h.text) || /^(what|how|why|when|where|who|which|can|is|are|does|do|should|will)\b/i.test(h.text))).length;
    const lists = [...doc.querySelectorAll("main ul, main ol, article ul, article ol, .content ul, .content ol")].filter(l => l.children.length >= 3).length || [...doc.querySelectorAll("ul, ol")].filter(l => l.children.length >= 3 && !l.closest("nav,header,footer")).length;
    const tables = [...doc.querySelectorAll("table")].filter(t => t.rows.length >= 2 && !t.closest("nav,footer")).length;
    return {
      standardPages, consent, author, dates, questionHeadings, lists, tables,
      imageList: images.slice(0, 120).map((im, i) => ({ i, src: abs(im.currentSrc || im.getAttribute("src") || im.getAttribute("data-src") || ""), alt: im.hasAttribute("alt") ? im.getAttribute("alt") : null,
        w: im.getAttribute("width") || "", h: im.getAttribute("height") || "", nw: im.naturalWidth || 0, nh: im.naturalHeight || 0, lazy: im.getAttribute("loading") === "lazy" })),
      keywords: bgKeywords(words),
      firstWords: words.slice(0, 100).join(" "),
      fullText: words.join(" ").slice(0, 400000),
      imageAlts: images.map(i => (i.getAttribute("alt") || "").toLowerCase()).filter(Boolean).slice(0, 300),
      h2: headings.filter(h => h.level === 2).map(h => h.text),
      doctype: !!doc.doctype || /^\s*<!doctype/i.test(html),
      htmlSize: html.length,
      textRatio: html.length ? Math.round((bodyText.length / html.length) * 100) : 0,
      mixedContent: insecure.slice(0, 20), mixedCount: insecure.length,
      httpLinks: https ? links.filter(l => l.internal && /^http:/i.test(l.href)).length : 0,
      jsonLd,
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
    ["Magento", "E-commerce", h => h.includes("magento") || h.includes("mage/cookies") || /\/static\/version\d+\/frontend\//.test(h)],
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
    // Indian payments and checkout
    ["Instamojo", "Payments", (h, x, g) => g.Instamojo || h.includes("instamojo.com")],
    ["PayU", "Payments", h => h.includes("payu.in") || h.includes("payu.com") || h.includes("payubiz")],
    ["Cashfree", "Payments", h => h.includes("cashfree.com")],
    ["PhonePe", "Payments", h => h.includes("mercury.phonepe.com") || h.includes("phonepe.com/checkout")],
    ["Paytm", "Payments", h => h.includes("securegw.paytm.in") || h.includes("paytmpayments")],
    ["CCAvenue", "Payments", h => h.includes("ccavenue.com")],
    ["Juspay", "Payments", (h, x, g) => g.Juspay || h.includes("juspay.in")],
    ["GoKwik", "Checkout", h => h.includes("gokwik")],
    ["Shopflo", "Checkout", h => h.includes("shopflo")],
    // Store and site builders
    ["Dukaan", "E-commerce", h => h.includes("mydukaan.io")],
    ["Bikayi", "E-commerce", h => h.includes("bikayi.com")],
    ["Zoho Sites", "Site builder", (h, x) => /zoho/.test(x.generator || "") || h.includes("zohositescontent")],
    ["GoDaddy Website Builder", "Site builder", (h, x, g) => /go daddy|godaddy|starfield/.test(x.generator || "") || /(^|;\s*)dps_site_id=/.test(g.cookies || "") || h.includes("img1.wsimg.com")],
    ["Hostinger Website Builder", "Site builder", h => h.includes("zyrosite.com") || h.includes("zyro.com")],
    ["Weebly", "Site builder", h => h.includes("editmysite.com") || h.includes("weebly.com")],
    ["Duda", "Site builder", h => h.includes("multiscreensite.com") || h.includes("dudamobile")],
    ["Framer", "Site builder", (h, x, g) => g.Framer || h.includes("framerusercontent.com")],
    ["OpenCart", "E-commerce", (h, x, g) => /(^|;\s*)ocsessid=/.test(g.cookies || "") || h.includes("catalog/view/theme")],
    ["PrestaShop", "E-commerce", (h, x, g) => g.prestashop || /prestashop/.test(x.generator || "")],
    ["BigCommerce", "E-commerce", (h, x, g) => g.BCData || h.includes("bigcommerce.com")],
    ["Astro", "Framework", (h, x) => h.includes("/_astro/") || /astro/.test(x.generator || "")],
    ["Laravel", "Framework", (h, x, g) => /(^|;\s*)(laravel_session|xsrf-token)=/.test(g.cookies || "")],
    ["ASP.NET", "Framework", (h, x) => !!x["x-aspnet-version"] || /asp\.net/.test(x["x-powered-by"] || "") || h.includes("__viewstate")],
    ["Express", "Framework", (h, x) => /express/.test(x["x-powered-by"] || "")],
    ["Alpine.js", "JavaScript library", (h, x, g) => g.Alpine || h.includes("x-data=")],
    ["Swiper", "JavaScript library", h => h.includes("swiper-wrapper") || /swiper(-bundle)?(\.min)?\.js/.test(h)],
    ["Owl Carousel", "JavaScript library", h => h.includes("owl.carousel") || h.includes("owl-carousel")],
    ["Firebase", "Backend", h => h.includes("firebasejs") || h.includes("firebaseapp.com")],
    // WordPress plugins and themes
    ["WP Rocket", "Performance", h => h.includes("wp-rocket") || h.includes("data-rocket")],
    ["LiteSpeed Cache", "Performance", (h, x) => !!x["x-litespeed-cache"] || h.includes("litespeed-cache")],
    ["Contact Form 7", "WordPress plugin", h => h.includes("contact-form-7") || h.includes("wpcf7")],
    ["WPForms", "WordPress plugin", h => h.includes("wpforms")],
    ["Jetpack", "WordPress plugin", h => h.includes("/plugins/jetpack/") || h.includes("stats.wp.com")],
    ["WPBakery", "Page builder", h => h.includes("js_composer") || h.includes("vc_row")],
    ["All in One SEO", "SEO plugin", h => h.includes("aioseo")],
    ["Astra theme", "WordPress theme", h => h.includes("/themes/astra") || h.includes("astra-theme")],
    ["GeneratePress", "WordPress theme", h => h.includes("/themes/generatepress")],
    ["CookieYes", "Cookie consent", h => h.includes("cookieyes") || h.includes("cookie-law-info")],
    // Chat, WhatsApp and marketing
    ["Zoho SalesIQ", "Live chat", h => h.includes("salesiq.zoho")],
    ["Freshchat", "Live chat", h => h.includes("freshchat.com") || h.includes("freshworks")],
    ["Tidio", "Live chat", h => h.includes("code.tidio.co")],
    ["Crisp", "Live chat", (h, x, g) => g.crisp || h.includes("client.crisp.chat")],
    ["Interakt", "WhatsApp marketing", h => h.includes("interakt.ai") || h.includes("interakt.shop")],
    ["Wati", "WhatsApp marketing", h => h.includes("wati.io") || h.includes("wati_options")],
    ["LimeChat", "WhatsApp marketing", h => h.includes("limechat.ai")],
    ["CleverTap", "Marketing automation", (h, x, g) => g.clevertap || h.includes("clevertap")],
    ["MoEngage", "Marketing automation", (h, x, g) => g.Moengage || h.includes("moengage")],
    ["WebEngage", "Marketing automation", (h, x, g) => g.webengage || h.includes("webengage")],
    ["LeadSquared", "CRM", h => h.includes("leadsquared")],
    ["HubSpot", "CRM", h => h.includes("js.hs-scripts.com") || h.includes("hs-analytics")],
    ["OneSignal", "Push notifications", h => h.includes("onesignal.com")],
    ["Mailchimp", "Email marketing", h => h.includes("chimpstatic.com") || h.includes("mc-embedded-subscribe")],
    // Ads and pixels
    ["Google Ads", "Advertising", h => h.includes("googleadservices.com") || /['"]aw-\d{6,}/.test(h)],
    ["LinkedIn Insight", "Advertising", h => h.includes("snap.licdn.com") || h.includes("_linkedin_partner_id")],
    ["TikTok Pixel", "Advertising", (h, x, g) => g.ttq || h.includes("analytics.tiktok.com")],
    // Widgets
    ["reCAPTCHA", "Security", h => h.includes("recaptcha") || h.includes("g-recaptcha")],
    ["hCaptcha", "Security", h => h.includes("hcaptcha.com")],
    ["Google Maps", "Maps", h => h.includes("google.com/maps/embed") || h.includes("maps.googleapis.com")],
    ["YouTube embed", "Video", h => h.includes("youtube.com/embed") || h.includes("youtube-nocookie.com")],
    ["Vimeo", "Video", h => h.includes("player.vimeo.com")],
    ["Elfsight", "Widgets", h => h.includes("elfsight")],
    ["Calendly", "Scheduling", h => h.includes("calendly.com")],
    ["Trustpilot", "Reviews", h => h.includes("trustpilot.com")],
    ["Judge.me", "Reviews", h => h.includes("judge.me")],
    ["Weglot", "Translation", (h, x) => h.includes("weglot") || !!x["weglot-translated"]],
    ["GTranslate", "Translation", h => h.includes("gtranslate")],
    // Hosting, CDN and servers (headers)
    ["Amazon CloudFront", "CDN", (h, x) => !!x["x-amz-cf-id"] || /cloudfront/.test(x.via || "")],
    ["Akamai", "CDN", (h, x) => Object.keys(x).some(k => k.startsWith("x-akamai")) || /akamai/.test(x.server || "")],
    ["BunnyCDN", "CDN", (h, x) => /bunnycdn/.test(x.server || "") || h.includes(".b-cdn.net")],
    ["Fastly", "CDN", (h, x) => !!x["x-fastly-request-id"] || /fastly/.test(x["x-served-by"] || "") || /varnish/.test(x.via || "")],
    ["Hostinger", "Hosting", (h, x) => /hostinger/.test(x.platform || "") || /hostinger/.test(x["x-powered-by"] || "")],
    ["cPanel", "Hosting panel", (h, x) => /cpsrvd/.test(x.server || "")],
    ["Microsoft IIS", "Web server", (h, x) => /iis/.test(x.server || "")],
    ["GitHub Pages", "Hosting", (h, x) => /github\.com/.test(x.server || "") || !!x["x-github-request-id"]],
    ["Firebase Hosting", "Hosting", (h, x) => /firebase/.test(x.server || "") || !!x["x-firebase-hosting"]],
  ];

  // Keyword density: top 1-, 2- and 3-word phrases, ignoring common stop words.
  const STOP = new Set("a an the and or but if of to in on at by for with from as is are was were be been being it its this that these those i you he she we they them our your their my me us do does did not no yes so than then there here what which who whom how when where why can could will would should may might must just also very more most other some such only own same too all any both each few into over under again further once about above below up down out off between through during before after while because until against s t don now get got has have had am hi hello per via etc".split(" "));
  function bgKeywords(words) {
    const total = words.length;
    const top = n => {
      const count = new Map();
      for (let i = 0; i + n <= words.length; i++) {
        const g = words.slice(i, i + n);
        if (STOP.has(g[0]) || STOP.has(g[n - 1]) || g.some(w => w.length < 2 || /^\d+$/.test(w))) continue;
        const k = g.join(" "); count.set(k, (count.get(k) || 0) + 1);
      }
      return [...count].filter(([, c]) => c >= 2).sort((a, b) => b[1] - a[1]).slice(0, 15)
        .map(([phrase, c]) => ({ phrase, count: c, density: total ? +((c * n / total) * 100).toFixed(2) : 0 }));
    };
    return { total, one: top(1), two: top(2), three: top(3) };
  }

  // Target keyword grader: where the keyword appears and whether it's overused.
  function bgGrade(d, keyword) {
    const k = keyword.toLowerCase().trim().replace(/\s+/g, " ");
    if (!k) return null;
    const has = s => String(s || "").toLowerCase().replace(/\s+/g, " ").includes(k);
    const slug = (() => { try { return decodeURIComponent(new URL(d.url).pathname).toLowerCase().replace(/[-_/]+/g, " "); } catch { return ""; } })();
    const words = k.split(" ").length;
    const body = (d.keywords?.total || 0);
    const esc = k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const hits = ((d.fullText || "").match(new RegExp(`(^|[^\\p{L}\\p{N}])${esc}(?=$|[^\\p{L}\\p{N}])`, "gu")) || []).length;
    const density = body ? +((hits * words / body) * 100).toFixed(2) : 0;
    const checks = [
      ["In the title", has(d.title), "Put the keyword near the start of the title.", 5],
      ["Title starts with it", d.title.toLowerCase().indexOf(k) > -1 && d.title.toLowerCase().indexOf(k) < 20, "Move the keyword towards the start of the title.", 2],
      ["In the H1", d.h1.some(has), "Use the keyword in the main H1 heading.", 4],
      ["In the URL", slug.includes(k), "Use the keyword in the URL slug (e.g. /best-running-shoes).", 3],
      ["In the meta description", has(d.description), "Mention the keyword in the meta description.", 3],
      ["In the first 100 words", has(d.firstWords), "Use the keyword early in the page text.", 3],
      ["In an H2 subheading", (d.h2 || []).some(has), "Use the keyword (or a variant) in at least one H2.", 2],
      ["In image alt text", (d.imageAlts || []).some(has), "Describe at least one image with the keyword in its alt text.", 2],
      ["Used enough", hits >= 2, `Only ${hits} use${hits === 1 ? "" : "s"} in the text: use it naturally a few more times.`, 2],
      ["Not overused", density <= 3.5, `Density is ${density}%: reduce repetition to look natural.`, 3],
    ];
    const total = checks.reduce((s, c) => s + c[3], 0), got = checks.reduce((s, c) => s + (c[1] ? c[3] : 0), 0);
    return { score: Math.round((got / total) * 100), hits, density, checks: checks.map(([title, ok, fix]) => ({ title, ok, fix })) };
  }

  // Official site of each technology (its favicon is shown as the logo).
  const TECH_SITE = {"WordPress": "wordpress.org", "WooCommerce": "woocommerce.com", "Shopify": "shopify.com", "Wix": "wix.com", "Squarespace": "squarespace.com", "Webflow": "webflow.com", "Blogger": "blogger.com", "Ghost": "ghost.org", "Joomla": "joomla.org", "Drupal": "drupal.org", "Magento": "magento.com", "HubSpot CMS": "hubspot.com", "Elementor": "elementor.com", "Divi": "elegantthemes.com", "Yoast SEO": "yoast.com", "Rank Math": "rankmath.com", "Next.js": "nextjs.org", "Nuxt": "nuxt.com", "Gatsby": "gatsbyjs.com", "React": "react.dev", "Vue.js": "vuejs.org", "Angular": "angular.dev", "Svelte": "svelte.dev", "jQuery": "jquery.com", "Bootstrap": "getbootstrap.com", "Tailwind CSS": "tailwindcss.com", "Google Analytics (GA4)": "analytics.google.com", "Google Tag Manager": "tagmanager.google.com", "Meta Pixel": "meta.com", "Microsoft Clarity": "clarity.microsoft.com", "Hotjar": "hotjar.com", "Google AdSense": "adsense.google.com", "Razorpay": "razorpay.com", "Stripe": "stripe.com", "PayPal": "paypal.com", "Intercom": "intercom.com", "Tawk.to": "tawk.to", "WhatsApp chat": "whatsapp.com", "Cloudflare": "cloudflare.com", "Vercel": "vercel.com", "Netlify": "netlify.com", "LiteSpeed": "litespeedtech.com", "Nginx": "nginx.org", "Apache": "apache.org", "PHP": "php.net", "Google Fonts": "fonts.google.com", "Font Awesome": "fontawesome.com", "Instamojo": "instamojo.com", "PayU": "payu.in", "Cashfree": "cashfree.com", "PhonePe": "phonepe.com", "Paytm": "paytm.com", "CCAvenue": "ccavenue.com", "Juspay": "juspay.in", "GoKwik": "gokwik.co", "Shopflo": "shopflo.com", "Dukaan": "mydukaan.io", "Bikayi": "bikayi.com", "Zoho Sites": "zoho.com", "GoDaddy Website Builder": "godaddy.com", "Hostinger Website Builder": "hostinger.com", "Weebly": "weebly.com", "Duda": "duda.co", "Framer": "framer.com", "OpenCart": "opencart.com", "PrestaShop": "prestashop.com", "BigCommerce": "bigcommerce.com", "Astro": "astro.build", "Laravel": "laravel.com", "ASP.NET": "dotnet.microsoft.com", "Express": "expressjs.com", "Alpine.js": "alpinejs.dev", "Swiper": "swiperjs.com", "Owl Carousel": "owlcarousel2.github.io", "Firebase": "firebase.google.com", "WP Rocket": "wp-rocket.me", "LiteSpeed Cache": "litespeedtech.com", "Contact Form 7": "contactform7.com", "WPForms": "wpforms.com", "Jetpack": "jetpack.com", "WPBakery": "wpbakery.com", "All in One SEO": "aioseo.com", "Astra theme": "wpastra.com", "GeneratePress": "generatepress.com", "CookieYes": "cookieyes.com", "Zoho SalesIQ": "zoho.com", "Freshchat": "freshworks.com", "Tidio": "tidio.com", "Crisp": "crisp.chat", "Interakt": "interakt.shop", "Wati": "wati.io", "LimeChat": "limechat.ai", "CleverTap": "clevertap.com", "MoEngage": "moengage.com", "WebEngage": "webengage.com", "LeadSquared": "leadsquared.com", "HubSpot": "hubspot.com", "OneSignal": "onesignal.com", "Mailchimp": "mailchimp.com", "Google Ads": "ads.google.com", "LinkedIn Insight": "linkedin.com", "TikTok Pixel": "tiktok.com", "reCAPTCHA": "google.com/recaptcha", "hCaptcha": "hcaptcha.com", "Google Maps": "maps.google.com", "YouTube embed": "youtube.com", "Vimeo": "vimeo.com", "Elfsight": "elfsight.com", "Calendly": "calendly.com", "Trustpilot": "trustpilot.com", "Judge.me": "judge.me", "Weglot": "weglot.com", "GTranslate": "gtranslate.io", "Amazon CloudFront": "aws.amazon.com", "Akamai": "akamai.com", "BunnyCDN": "bunny.net", "Fastly": "fastly.com", "Hostinger": "hostinger.com", "cPanel": "cpanel.net", "Microsoft IIS": "iis.net", "GitHub Pages": "github.com", "Firebase Hosting": "firebase.google.com"};

  function bgTech(doc, headers = {}, globals = {}) {
    const html = (doc.documentElement?.outerHTML || "").slice(0, 2_000_000).toLowerCase();
    const x = { ...Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), String(v).toLowerCase()])), generator: (doc.querySelector('meta[name="generator" i]')?.getAttribute("content") || "").toLowerCase() };
    const found = [];
    for (const [name, category, test] of TECH) { try { if (test(html, x, globals)) found.push({ name, category, site: TECH_SITE[name] || "" }); } catch { /* ignore */ } }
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
    if (/^https:/.test(d.headers?.finalUrl || d.url)) {
      add("Security", d.mixedCount ? "fail" : "pass", "Mixed content", d.mixedCount ? `${d.mixedCount} file${d.mixedCount > 1 ? "s" : ""} loaded over http://` : "All files load over HTTPS", d.mixedCount ? "Load every image, script and stylesheet over https:// (browsers block or warn on http)." : "", 3);
      if (d.httpLinks) add("Security", "warn", "Links to http:// pages", `${d.httpLinks} internal links use http://`, "Change internal links to https:// to avoid redirects.", 1);
      if (d.headers && "hsts" in d.headers) add("Security", d.headers.hsts ? "pass" : "warn", "HSTS header", d.headers.hsts ? "Set" : "Missing", d.headers.hsts ? "" : "Add a Strict-Transport-Security header so browsers always use HTTPS.", 1);
    }
    try {
      const u = new URL(d.headers?.finalUrl || d.url), path = decodeURIComponent(u.pathname);
      const bad = [path.includes("_") && "underscores", u.href.length > 100 && `${u.href.length} characters long`, [...u.searchParams].length > 2 && "many parameters", /[A-Z]/.test(path) && "capital letters"].filter(Boolean);
      add("URL", bad.length ? "warn" : "pass", "URL structure", bad.length ? `Has ${bad.join(", ")}` : "Short and clean", bad.length ? "Use short, lowercase URLs with hyphens between words." : "", 1);
    } catch { /* ignore */ }
    add("Technical", d.doctype ? "pass" : "warn", "Doctype", d.doctype ? "<!DOCTYPE html>" : "Missing", d.doctype ? "" : "Start the page with <!DOCTYPE html> so browsers don't use quirks mode.", 1);
    add("Technical", d.textRatio >= 10 ? "pass" : "warn", "Text-to-HTML ratio", `${d.textRatio}% text`, d.textRatio < 10 ? "Very little text compared with code: add content or trim heavy markup." : "", 1);
    add("Technical", d.htmlSize <= 600000 ? "pass" : "warn", "HTML size", `${Math.round(d.htmlSize / 1024)} KB`, d.htmlSize > 600000 ? "The HTML is very large: remove inline data and unused markup." : "", 1);
    const sp = d.standardPages || {};
    add("Trust", sp.privacy ? "pass" : "warn", "Privacy policy", sp.privacy ? "Linked" : "No privacy policy link found", sp.privacy ? "" : "Link a Privacy Policy in the footer (required by Google Ads, payment gateways and India's DPDP Act).", 2);
    add("Trust", sp.contact ? "pass" : "warn", "Contact page", sp.contact ? "Linked" : "Not found", sp.contact ? "" : "Add a Contact page with email, phone and address.", 2);
    add("Trust", sp.about ? "pass" : "warn", "About page", sp.about ? "Linked" : "Not found", sp.about ? "" : "Add an About page: who you are builds trust with users and Google.", 1);
    add("Trust", sp.terms ? "pass" : "warn", "Terms & conditions", sp.terms ? "Linked" : "Not found", sp.terms ? "" : "Add Terms & Conditions (needed for payments and ads approval).", 1);
    add("Trust", d.consent ? "pass" : "warn", "Cookie consent banner", d.consent || "None found", d.consent ? "" : "If you use analytics or ads, show a cookie/consent banner (required in EU/UK; DPDP Act in India).", 1);
    add("Security", d.favicon ? "pass" : "warn", "Favicon", d.favicon ? "Found" : "Missing", d.favicon ? "" : "Add a favicon; Google shows it in mobile results.", 1);
    const total = c.reduce((s, x) => s + x.weight, 0);
    const got = c.reduce((s, x) => s + (x.status === "pass" ? x.weight : x.status === "warn" ? x.weight / 2 : 0), 0);
    return { score: Math.round((got / total) * 100), checks: c };
  }

  // robots.txt: groups of User-agent lines + rules. A bot uses its own group if one names it,
  // otherwise the * group. Longest matching path wins; Allow wins a tie.
  function robotsGroups(robots) {
    const groups = []; let cur = null, lastWasAgent = false;
    for (const raw of robots.split(/\r?\n/)) {
      const line = raw.replace(/#.*/, "").trim(); if (!line) continue;
      const i = line.indexOf(":"); if (i < 0) continue;
      const key = line.slice(0, i).trim().toLowerCase(), val = line.slice(i + 1).trim();
      if (key === "user-agent") {
        if (!cur || !lastWasAgent) { cur = { agents: [], rules: [] }; groups.push(cur); }
        cur.agents.push(val.toLowerCase()); lastWasAgent = true;
      } else {
        lastWasAgent = false;
        if (cur && (key === "allow" || key === "disallow")) cur.rules.push({ allow: key === "allow", path: val });
      }
    }
    return groups;
  }
  function bgRobotsBlocks(robots, path, agent = "*") {
    const groups = robotsGroups(robots), a = agent.toLowerCase();
    let pick = groups.filter(g => g.agents.includes(a));
    if (!pick.length) pick = groups.filter(g => g.agents.includes("*"));
    const rules = pick.flatMap(g => g.rules).filter(r => r.path);
    let best = null;
    for (const r of rules) {
      const re = new RegExp("^" + r.path.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\\\$$/, "$"));
      if (re.test(path) && (!best || r.path.length > best.path.length || (r.path.length === best.path.length && r.allow))) best = r;
    }
    return !!best && !best.allow;
  }

  // AI crawlers: "search" bots fetch pages to cite in answers; "training" bots collect training data.
  const AI_BOTS = [
    ["OAI-SearchBot", "ChatGPT search", "search"], ["ChatGPT-User", "ChatGPT (user visits)", "search"], ["PerplexityBot", "Perplexity", "search"],
    ["Claude-SearchBot", "Claude search", "search"], ["Claude-User", "Claude (user visits)", "search"], ["Googlebot", "Google (AI Overviews)", "search"], ["Bingbot", "Bing / Copilot", "search"],
    ["GPTBot", "OpenAI training", "training"], ["ClaudeBot", "Anthropic training", "training"], ["Google-Extended", "Gemini training", "training"],
    ["Applebot-Extended", "Apple AI training", "training"], ["CCBot", "Common Crawl", "training"], ["Bytespider", "ByteDance", "training"], ["meta-externalagent", "Meta AI", "training"],
  ];
  function bgAiBots(robots, path) {
    const SITES = {"OAI-SearchBot": "chatgpt.com", "ChatGPT-User": "chatgpt.com", "PerplexityBot": "perplexity.ai", "Claude-SearchBot": "claude.ai", "Claude-User": "claude.ai", "Googlebot": "google.com", "Bingbot": "bing.com", "GPTBot": "openai.com", "ClaudeBot": "anthropic.com", "Google-Extended": "gemini.google.com", "Applebot-Extended": "apple.com", "CCBot": "commoncrawl.org", "Bytespider": "bytedance.com", "meta-externalagent": "meta.com"};
    return AI_BOTS.map(([agent, label, kind]) => ({ agent, label, kind, site: SITES[agent] || "", blocked: robots ? bgRobotsBlocks(robots, path, agent) : false }));
  }

  // AEO / AI readiness: can AI answer engines read, understand and quote this page?
  function bgAeo(d) {
    const c = [];
    const add = (status, title, detail, fix, weight = 2) => c.push({ group: "AI", status, title, detail, fix, weight });
    const bots = d.aiBots || [];
    const blockedSearch = bots.filter(b => b.kind === "search" && b.blocked);
    const blockedTraining = bots.filter(b => b.kind === "training" && b.blocked);
    if (bots.length) {
      add(blockedSearch.length ? "fail" : "pass", "AI search crawlers allowed", blockedSearch.length ? `Blocked: ${blockedSearch.map(b => b.label).join(", ")}` : "ChatGPT, Perplexity, Claude, Google and Bing can read this page",
        blockedSearch.length ? "Allow these bots in robots.txt; they fetch pages to cite in AI answers." : "", 5);
      add("pass", "AI training crawlers", blockedTraining.length ? `Blocked (your choice): ${blockedTraining.map(b => b.label).join(", ")}` : "All allowed", "", 1);
    }
    if (d.llms) add(d.llms.exists ? "pass" : "warn", "llms.txt file", d.llms.exists ? `Found (${d.llms.lines} lines)` : "Not found",
      d.llms.exists ? "" : "Optional: add /llms.txt with a short summary of your site and links to key pages for AI tools.", 1);
    if (typeof d.rawWords === "number" && d.wordCount > 50) {
      const share = Math.round((d.rawWords / d.wordCount) * 100);
      add(share >= 60 ? "pass" : "fail", "Content visible without JavaScript", `${Math.min(100, share)}% of the text is in the HTML`, share >= 60 ? "" : "Most AI crawlers don't run JavaScript: render the main content on the server.", 4);
    }
    const nosnippet = /nosnippet|max-snippet\s*:\s*0/i.test(`${d.robots} ${d.headers?.xRobots || ""}`);
    add(nosnippet ? "fail" : "pass", "Snippets allowed", nosnippet ? "nosnippet / max-snippet:0 is set" : "Search and AI can quote this page", nosnippet ? "Remove nosnippet so Google AI Overviews and others can quote you." : "", 3);
    const answerTypes = d.schema.filter(t => /^(FAQPage|HowTo|QAPage|Article|BlogPosting|NewsArticle|Product|Recipe|Course|Event|LocalBusiness|Service|WebApplication|SoftwareApplication|MobileApplication|WebPage|AboutPage|ContactPage|CollectionPage)$/i.test(t));
    add(answerTypes.length ? "pass" : "warn", "Structured data for answers", answerTypes.length ? answerTypes.join(", ") : "No FAQ, Article, Product or similar schema", answerTypes.length ? "" : "Add JSON-LD (FAQPage, Article, Product, LocalBusiness…) so AI understands the page.", 3);
    const entity = d.schema.some(t => /^(Organization|Corporation|LocalBusiness|Person|WebSite)$/i.test(t));
    add(entity ? "pass" : "warn", "Brand / author entity", entity ? "Organization or Person schema found" : "No Organization or Person schema", entity ? "" : "Add Organization schema (name, logo, sameAs links to your social profiles).", 2);
    add(d.questionHeadings ? "pass" : "warn", "Question-style headings", d.questionHeadings ? `${d.questionHeadings} heading${d.questionHeadings > 1 ? "s" : ""} phrased as questions` : "None", d.questionHeadings ? "" : "Use headings that match how people ask (\"How much does X cost?\") and answer right below.", 2);
    add(d.lists + d.tables ? "pass" : "warn", "Lists and tables", `${d.lists} list${d.lists === 1 ? "" : "s"}, ${d.tables} table${d.tables === 1 ? "" : "s"}`, d.lists + d.tables ? "" : "Add bullet lists, steps or comparison tables; AI answers often quote them.", 1);
    // Author and date matter for articles and posts, not for home, tool or product pages.
    const isArticle = d.schema.some(t => /^(Article|BlogPosting|NewsArticle|Report|ScholarlyArticle|TechArticle)$/i.test(t)) || /article/i.test(d.og?.type || "") || /\/(blog|news|articles?|posts?|guides?)\//i.test(d.url);
    if (isArticle) {
    add(d.author ? "pass" : "warn", "Author shown", d.author || "No author found", d.author ? "" : "Show who wrote or reviewed the page (author name + bio) for trust.", 2);
    add(d.dates.modified || d.dates.published ? "pass" : "warn", "Published / updated date", d.dates.modified ? `Updated ${d.dates.modified.slice(0, 10)}` : d.dates.published ? `Published ${d.dates.published.slice(0, 10)}` : "No date found",
      d.dates.modified || d.dates.published ? "" : "Show a \"last updated\" date (and dateModified in schema); AI prefers fresh content.", 2);
    }
    add(d.wordCount >= 300 ? "pass" : "warn", "Enough content to quote", `${d.wordCount.toLocaleString()} words`, d.wordCount >= 300 ? "" : "Thin pages are rarely cited: add clear, factual answers.", 2);
    const total = c.reduce((s, x) => s + x.weight, 0);
    const got = c.reduce((s, x) => s + (x.status === "pass" ? x.weight : x.status === "warn" ? x.weight / 2 : 0), 0);
    return { score: total ? Math.round((got / total) * 100) : 0, checks: c };
  }

  globalThis.bgCollect = bgCollect;
  globalThis.bgTech = bgTech;
  globalThis.bgAnalyze = bgAnalyze;
  globalThis.bgRobotsBlocks = bgRobotsBlocks;
  globalThis.bgGrade = bgGrade;
  globalThis.bgAeo = bgAeo;
  globalThis.bgAiBots = bgAiBots;
})();
