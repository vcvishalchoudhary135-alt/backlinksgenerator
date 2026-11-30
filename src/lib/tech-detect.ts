// Technology detection for the Website Audit, shared with the Chrome extension
// (generated from chrome-extension/collect.js: keep the two in sync). Logos: devicon (original
// logos) where available, otherwise the product's own favicon.
/* eslint-disable @typescript-eslint/no-explicit-any */
type Test = (h: string, x: Record<string, string>, g: Record<string, any>) => unknown;

const TECH: [string, string, Test][] = [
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

const TECH_SITE: Record<string, string> = {"WordPress": "wordpress.org", "WooCommerce": "woocommerce.com", "Shopify": "shopify.com", "Wix": "wix.com", "Squarespace": "squarespace.com", "Webflow": "webflow.com", "Blogger": "blogger.com", "Ghost": "ghost.org", "Joomla": "joomla.org", "Drupal": "drupal.org", "Magento": "magento.com", "HubSpot CMS": "hubspot.com", "Elementor": "elementor.com", "Divi": "elegantthemes.com", "Yoast SEO": "yoast.com", "Rank Math": "rankmath.com", "Next.js": "nextjs.org", "Nuxt": "nuxt.com", "Gatsby": "gatsbyjs.com", "React": "react.dev", "Vue.js": "vuejs.org", "Angular": "angular.dev", "Svelte": "svelte.dev", "jQuery": "jquery.com", "Bootstrap": "getbootstrap.com", "Tailwind CSS": "tailwindcss.com", "Google Analytics (GA4)": "analytics.google.com", "Google Tag Manager": "tagmanager.google.com", "Meta Pixel": "meta.com", "Microsoft Clarity": "clarity.microsoft.com", "Hotjar": "hotjar.com", "Google AdSense": "adsense.google.com", "Razorpay": "razorpay.com", "Stripe": "stripe.com", "PayPal": "paypal.com", "Intercom": "intercom.com", "Tawk.to": "tawk.to", "WhatsApp chat": "whatsapp.com", "Cloudflare": "cloudflare.com", "Vercel": "vercel.com", "Netlify": "netlify.com", "LiteSpeed": "litespeedtech.com", "Nginx": "nginx.org", "Apache": "apache.org", "PHP": "php.net", "Google Fonts": "fonts.google.com", "Font Awesome": "fontawesome.com", "Instamojo": "instamojo.com", "PayU": "payu.in", "Cashfree": "cashfree.com", "PhonePe": "phonepe.com", "Paytm": "paytm.com", "CCAvenue": "ccavenue.com", "Juspay": "juspay.in", "GoKwik": "gokwik.co", "Shopflo": "shopflo.com", "Dukaan": "mydukaan.io", "Bikayi": "bikayi.com", "Zoho Sites": "zoho.com", "GoDaddy Website Builder": "godaddy.com", "Hostinger Website Builder": "hostinger.com", "Weebly": "weebly.com", "Duda": "duda.co", "Framer": "framer.com", "OpenCart": "opencart.com", "PrestaShop": "prestashop.com", "BigCommerce": "bigcommerce.com", "Astro": "astro.build", "Laravel": "laravel.com", "ASP.NET": "dotnet.microsoft.com", "Express": "expressjs.com", "Alpine.js": "alpinejs.dev", "Swiper": "swiperjs.com", "Owl Carousel": "owlcarousel2.github.io", "Firebase": "firebase.google.com", "WP Rocket": "wp-rocket.me", "LiteSpeed Cache": "litespeedtech.com", "Contact Form 7": "contactform7.com", "WPForms": "wpforms.com", "Jetpack": "jetpack.com", "WPBakery": "wpbakery.com", "All in One SEO": "aioseo.com", "Astra theme": "wpastra.com", "GeneratePress": "generatepress.com", "CookieYes": "cookieyes.com", "Zoho SalesIQ": "zoho.com", "Freshchat": "freshworks.com", "Tidio": "tidio.com", "Crisp": "crisp.chat", "Interakt": "interakt.shop", "Wati": "wati.io", "LimeChat": "limechat.ai", "CleverTap": "clevertap.com", "MoEngage": "moengage.com", "WebEngage": "webengage.com", "LeadSquared": "leadsquared.com", "HubSpot": "hubspot.com", "OneSignal": "onesignal.com", "Mailchimp": "mailchimp.com", "Google Ads": "ads.google.com", "LinkedIn Insight": "linkedin.com", "TikTok Pixel": "tiktok.com", "reCAPTCHA": "google.com/recaptcha", "hCaptcha": "hcaptcha.com", "Google Maps": "maps.google.com", "YouTube embed": "youtube.com", "Vimeo": "vimeo.com", "Elfsight": "elfsight.com", "Calendly": "calendly.com", "Trustpilot": "trustpilot.com", "Judge.me": "judge.me", "Weglot": "weglot.com", "GTranslate": "gtranslate.io", "Amazon CloudFront": "aws.amazon.com", "Akamai": "akamai.com", "BunnyCDN": "bunny.net", "Fastly": "fastly.com", "Hostinger": "hostinger.com", "cPanel": "cpanel.net", "Microsoft IIS": "iis.net", "GitHub Pages": "github.com", "Firebase Hosting": "firebase.google.com"};
const DEVICON: Record<string, string> = {"HTML5": "html5/html5-original", "CSS3": "css3/css3-original", "JavaScript": "javascript/javascript-original", "WordPress": "wordpress/wordpress-plain", "WooCommerce": "woocommerce/woocommerce-original", "Next.js": "nextjs/nextjs-original", "Nuxt": "nuxtjs/nuxtjs-original", "Gatsby": "gatsby/gatsby-original", "React": "react/react-original", "Vue.js": "vuejs/vuejs-original", "Angular": "angularjs/angularjs-original", "Svelte": "svelte/svelte-original", "jQuery": "jquery/jquery-original", "Bootstrap": "bootstrap/bootstrap-original", "Tailwind CSS": "tailwindcss/tailwindcss-original", "Drupal": "drupal/drupal-original", "Joomla": "joomla/joomla-original", "Magento": "magento/magento-original", "Nginx": "nginx/nginx-original", "Apache": "apache/apache-original", "PHP": "php/php-original", "Laravel": "laravel/laravel-original", "Express": "express/express-original", "Firebase": "firebase/firebase-original", "Firebase Hosting": "firebase/firebase-original", "Astro": "astro/astro-original", "Alpine.js": "alpinejs/alpinejs-original", "Vercel": "vercel/vercel-original", "Netlify": "netlify/netlify-original", "Cloudflare": "cloudflare/cloudflare-original", "ASP.NET": "dot-net/dot-net-original", "Microsoft IIS": "windows11/windows11-original", "GitHub Pages": "github/github-original", "Amazon CloudFront": "amazonwebservices/amazonwebservices-original-wordmark"};

export type Tech = { name: string; category: string; logo: string; site: string };

const logoFor = (name: string) => DEVICON[name]
  ? `https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/${DEVICON[name]}.svg`
  : TECH_SITE[name] ? `https://www.google.com/s2/favicons?domain=${encodeURIComponent(TECH_SITE[name].split("/")[0])}&sz=64` : "";

// html: the page HTML; headers: response headers (any case); cookieNames: from Set-Cookie.
export function detectTech(html: string, headers: Record<string, string>, cookieNames: string[] = []): Tech[] {
  const h = html.slice(0, 2_000_000).toLowerCase();
  const x: Record<string, string> = {};
  for (const [k, v] of Object.entries(headers)) x[k.toLowerCase()] = String(v).toLowerCase();
  x.generator = (h.match(/<meta[^>]+name=["']generator["'][^>]*content=["']([^"']*)/) || h.match(/<meta[^>]+content=["']([^"']*)["'][^>]*name=["']generator["']/) || [])[1] || "";
  const g = { cookies: cookieNames.map(c => `${c.toLowerCase()}=`).join("; ") };
  const found: Tech[] = [];
  const add = (name: string, category: string) => { if (!found.some(f => f.name === name)) found.push({ name, category, logo: logoFor(name), site: TECH_SITE[name] || "" }); };
  // The web's own building blocks, shown first.
  if (/<!doctype html>/i.test(html.slice(0, 500))) add("HTML5", "Languages");
  if (h.includes("<style") || /rel=["']?stylesheet/.test(h)) add("CSS3", "Languages");
  if (h.includes("<script")) add("JavaScript", "Languages");
  for (const [name, category, test] of TECH) { try { if (test(h, x, g)) add(name, category); } catch { /* ignore */ } }
  return found;
}
