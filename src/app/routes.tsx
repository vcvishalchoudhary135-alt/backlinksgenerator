"use client";

import NextLink from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  Briefcase,
  Cloud,
  Globe,
  ArrowRight,
  BarChart3,
  Check,
  CheckCircle2,
  ChevronDown,
  CircleHelp,
  Clock3,
  Copy,
  Crown,
  Download,
  ExternalLink,
  FileDown,
  Globe2,
  History as HistoryIcon,
  LayoutDashboard,
  Link2,
  LoaderCircle,
  LockKeyhole,
  LogOut,
  Menu,
  Newspaper,
  MessageCircle,
  Moon,
  Paperclip,
  Pause,
  Play,
  RefreshCw,
  Search,
  Send,
  Settings2,
  ShieldCheck,
  ShoppingCart,
  Shuffle,
  Sparkles,
  Square,
  Store,
  Sun,
  Trash2,
  UserRound,
  Users,
  Video as Youtube,
  X,
  XCircle,
  Zap,
} from "lucide-react";
import {
  ComponentProps,
  createContext,
  FormEvent,
  ReactNode,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { Session } from "@supabase/supabase-js";
import { isDisposableEmail } from "../lib/disposable-emails";
import { api, supabase } from "../lib/supabase";
import { BILLING_EMAIL, FOUNDER, FREE_LINKS, LIBRARY_LABEL, MID_LINKS_LABEL, PLANS, PRICE_MONTHLY, SUPPORT_EMAIL, SUPPORT_PHONE, SUPPORT_PHONE_HREF, TRIAL_DAYS } from "../lib/site";
import type { Tier } from "../lib/site";
import { QUESTIONS } from "../lib/onboarding";
import type { OnboardingAnswers } from "../lib/onboarding";
import { AreaChart, BarList, ColumnChart } from "./admin/charts";

type LinkProps = Omit<ComponentProps<typeof NextLink>, "href"> & { to: string };

function Link({ to, ...props }: LinkProps) {
  return <NextLink href={to} {...props} />;
}

function NavLink({ to, className = "", ...props }: LinkProps) {
  const pathname = usePathname();
  const active = pathname === to || (to !== "/" && pathname.startsWith(to));
  return <NextLink href={to} className={`${className} ${active ? "active" : ""}`.trim()} {...props} />;
}

function useLocation() {
  return { pathname: usePathname() };
}

function useNavigate() {
  const router = useRouter();
  return (to: string) => router.push(to);
}

function Navigate({ to, replace = false }: { to: string; replace?: boolean }) {
  const router = useRouter();
  useEffect(() => {
    if (replace) router.replace(to);
    else router.push(to);
  }, [replace, router, to]);
  return null;
}

type Profile = {
  id: string;
  email: string;
  plan: "free" | "pro";
  // Which paid plan; only meaningful while plan is "pro".
  tier?: Tier;
  pro_until: string | null;
  runs_today: number;
  last_run_date: string | null;
};

// "free", "mid" or "pro" for badges and copy.
function planKey(profile: Profile | null): "free" | Tier {
  return profile?.plan === "pro" ? (profile.tier === "mid" ? "mid" : "pro") : "free";
}

function planName(profile: Profile | null) {
  const key = planKey(profile);
  return key === "free" ? "Free" : PLANS[key].name;
}

// Free runs left, from /api/get-templates (see src/lib/server/tool-quota.ts).
type Usage = { pro: boolean; signedIn: boolean; scope: "guest" | "daily" | "pro"; limit: number; used: number; remaining: number | null };

type Result = {
  id: number;
  url: string;
  domain: string;
  rank: number | null;
  status: "sent" | "failed";
  time: string;
};

type AuthValue = {
  session: Session | null;
  profile: Profile | null;
  loading: boolean;
  refresh: () => Promise<void>;
};

const AuthContext = createContext<AuthValue>({
  session: null,
  profile: null,
  loading: true,
  refresh: async () => undefined,
});

function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = async () => {
    const current = (await supabase.auth.getSession()).data.session;
    setSession(current);
    if (current) {
      try {
        const data = await api<{ profile: Profile }>("/profile");
        setProfile(data.profile);
      } catch {
        setProfile({
          id: current.user.id,
          email: current.user.email ?? "",
          plan: "free",
          pro_until: null,
          runs_today: 0,
          last_run_date: null,
        });
      }
    } else {
      setProfile(null);
    }
    setLoading(false);
  };

  useEffect(() => {
    refresh();
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      setSession(next);
      if (!next) setProfile(null);
      // Load the profile after sign-in (password, OTP, or Google redirect).
      // Deferred so we never call Supabase from inside its own auth callback.
      else if (event === "SIGNED_IN") setTimeout(() => { refresh(); }, 0);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  return (
    <AuthContext.Provider value={{ session, profile, loading, refresh }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}

function Logo() {
  return (
    <Link className="logo" to="/" aria-label="Backlink Generator home">
      <span className="logo-mark"><Activity size={20} /></span>
      <span>Backlink <span>Generator</span></span>
    </Link>
  );
}

function GoogleLogo({ size = 18 }: { size?: number }) {
  return (
    <svg className="google-logo" viewBox="0 0 48 48" width={size} height={size} aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
    </svg>
  );
}

const audiences = [
  { name: "SaaS", Icon: Cloud },
  { name: "E-commerce", Icon: ShoppingCart },
  { name: "Agencies", Icon: Briefcase },
  { name: "Publishers", Icon: Newspaper },
  { name: "Local business", Icon: Store },
];

function BrandLockup() {
  return (
    <div className="brand-lockup">
      <Logo />
      <span className="google-compatibility">
        <GoogleLogo size={14} /> Google Partner
      </span>
    </div>
  );
}

function Button({
  children,
  variant = "primary",
  className = "",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger" | "gold";
}) {
  return (
    <button className={`button button-${variant} ${className}`} {...props}>
      {children}
    </button>
  );
}

function Badge({ plan }: { plan: "free" | Tier }) {
  return (
    <span className={`plan-badge ${plan === "free" ? "free" : "pro"}`}>
      {plan !== "free" && <Crown size={12} />} {plan === "free" ? "FREE" : PLANS[plan].short}
    </span>
  );
}

function ThemeButton() {
  const [dark, setDark] = useState(
    () => typeof window !== "undefined" && localStorage.getItem("linkpulse-theme") === "dark",
  );
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    localStorage.setItem("linkpulse-theme", dark ? "dark" : "light");
  }, [dark]);
  return (
    <Button
      variant="ghost"
      className="icon-button"
      onClick={() => setDark(!dark)}
      aria-label={`Use ${dark ? "light" : "dark"} theme`}
    >
      {dark ? <Sun size={19} /> : <Moon size={19} />}
    </Button>
  );
}

function PublicHeader() {
  const { session } = useAuth();
  const [open, setOpen] = useState(false);
  const [activeMenu, setActiveMenu] = useState("");
  const location = useLocation();
  useEffect(() => {
    setOpen(false);
    setActiveMenu("");
  }, [location.pathname]);
  // Opened from the "Free SEO tools" button in the header actions, not from the nav row.
  const toolsMenu = { name: "Free SEO tools", href: "/free-seo-tools", summary: "Free SEO checkers and generators. Checkers need no signup.", links: [["Backlink generator", "/generator", "100 free discovery backlinks per run"], ["Website audit", "/website-audit", "SEO score with 65+ checks and fixes"], ["DA PA checker", "/domain-authority-checker", "Moz DA, PA and Spam Score for 10 sites"], ["Backlink & link checker", "/link-checker", "Internal, external, nofollow and broken links"], ["YouTube backlink generator", "/youtube-backlink-generator", "Discovery links for your videos"], ["How to check domain authority", "/blog/check-domain-authority-free", "Free DA alternatives explained"], ["How to check page links", "/blog/check-internal-external-links", "Find broken and nofollow links"], ["How to check your backlinks", "/blog/how-to-check-backlinks-free", "Free backlink checkers, step by step"], ["All free SEO tools", "/free-seo-tools", "Every tool and guide in one place"]] };
  const menus = [
    { name: "Platform", summary: "Explore the complete Backlink Generator workflow.", links: [["Platform overview", "/platform", "One workflow from URL to report"], ["URL intelligence", "/platform#capabilities", "Validate website and YouTube targets"], ["Live activity log", "/platform#workflow", "See each destination as it is sent"], ["Reports and exports", "/platform#reporting", "Search, copy, CSV, and TXT"], ["Run controls", "/platform#workflow", "Pause, resume, and stop instantly"], ["Speed and ordering", "/platform#capabilities", "Control pacing and shuffle links"], ["YouTube backlink generator", "/youtube-backlink-generator", "Pro video discovery workflows"], ["Template security", "/privacy", "Protected server-side delivery"]] },
    { name: "Solutions", summary: "Discovery patterns for different growth teams.", links: [["New website launches", "/solutions#launch", "Build initial public discovery paths"], ["Content refreshes", "/solutions#refresh", "Repeat discovery after major changes"], ["YouTube discovery", "/youtube-backlink-generator", "Validated Pro video workflows"], ["Agency reporting", "/solutions#agencies", "Clear client-ready run records"], ["SaaS teams", "/solutions#launch", "Support a new product launch"], ["E-commerce", "/solutions#refresh", "Refresh changing store pages"], ["Publishers", "/solutions#launch", "Support new editorial content"], ["Local business", "/solutions#refresh", "Refresh public business URLs"]] },
    { name: "Resources", summary: "Learn responsible backlink discovery.", links: [["Blog", "/blog", "Guides, comparisons and SEO basics"], ["Best free backlink generators", "/blog/best-free-backlink-generators", "Top 5 tools compared"], ["Help center", "/faq", "Product and billing answers"], ["Pricing guide", "/pricing", "Compare Free and Pro"], ["Privacy guide", "/privacy", "Data processing and controls"], ["Refund guide", "/refund-policy", "Understand the seven-day policy"], ["Contact support", "/contact", "Ask a product or billing question"], ["Responsible use", "/terms", "Review service terms"]] },
    { name: "Company", summary: "Learn how and why Backlink Generator is built.", links: [["About Backlink Generator", "/company", "Our approach and principles"], ["Contact", "/contact", "Product and billing support"], ["Privacy", "/privacy", "How information is processed"], ["Terms", "/terms", "Rules for responsible use"], ["Our principles", "/company#principles", "Transparency and user control"], ["Refund policy", "/refund-policy", "Seven-day first-payment policy"], ["Security model", "/privacy#security", "RLS and protected templates"], ["Help center", "/faq", "Common questions and answers"]] },
  ];
  return (
    <header className="site-header">
      <div className="top-rails">
        <div className="announcement-bar">
          <span>New</span>
          <p>New plans: Mid Ranker and Pro Ranker, with saved sites and weekly runs.</p>
          <Link to="/pricing">See the plans <ArrowRight /></Link>
        </div>
        <div className="urgency-bar">
          <strong><Clock3 /> Yearly saving</strong>
          <p>Pro Ranker Yearly is ₹{PLANS.pro.yearly.toLocaleString("en-IN")}: save ₹{(PLANS.pro.monthly * 12 - PLANS.pro.yearly).toLocaleString("en-IN")} compared with monthly.</p>
          <Link to="/pricing">View yearly plans <ArrowRight /></Link>
        </div>
      </div>
      <div className="container nav-row">
        <BrandLockup />
        <nav className={open ? "nav-links open" : "nav-links"}>
          {menus.map(menu => <button key={menu.name} className={activeMenu === menu.name ? "active" : ""} onClick={() => setActiveMenu(activeMenu === menu.name ? "" : menu.name)} aria-expanded={activeMenu === menu.name}>{menu.name}<ChevronDown /></button>)}
          <NavLink to="/pricing">Pricing</NavLink>
          <NavLink to="/blog">Blog</NavLink>
          <div className="nav-mobile-actions">
            <Link className="button button-secondary full" to={session ? "/dashboard" : "/login"}>{session ? "Dashboard" : "Log in"}</Link>
            <strong className="nav-tools-title">Free SEO tools</strong>
            {toolsMenu.links.slice(0, 4).concat([toolsMenu.links[toolsMenu.links.length - 1]]).map(([label, href]) => <Link className="nav-tools-link" to={href} key={href}>{label} <ArrowRight /></Link>)}
          </div>
        </nav>
        <div className="nav-actions">
          <ThemeButton />
          <Link className="button button-secondary desktop-action" to={session ? "/dashboard" : "/login"}>
            {session ? "Dashboard" : "Log in"}
          </Link>
          <button type="button" className={`button button-primary desktop-action tools-menu-button ${activeMenu === toolsMenu.name ? "active" : ""}`} onClick={() => setActiveMenu(activeMenu === toolsMenu.name ? "" : toolsMenu.name)} aria-expanded={activeMenu === toolsMenu.name}>
            Free SEO tools <ChevronDown />
          </button>
          <Button
            variant="ghost"
            className="menu-button"
            onClick={() => setOpen(!open)}
            aria-label="Toggle menu"
          >
            {open ? <X /> : <Menu />}
          </Button>
        </div>
      </div>
      {/* Every menu is rendered (hidden until opened) so its links are present in the page HTML for crawlers. */}
      {[...menus, toolsMenu].map(menu => <div className="mega-drawer" key={menu.name} hidden={activeMenu !== menu.name}>
        <div className="container">
          <div className="mega-intro"><span>EXPLORE {menu.name.toUpperCase()}</span><p className="mega-summary">{menu.summary}</p><Link to={menu === toolsMenu ? toolsMenu.href : menu.name === "Resources" ? "/blog" : `/${menu.name.toLowerCase()}`}>View all {menu.name.toLowerCase()} <ArrowRight /></Link></div>
          <div className="mega-links">{menu.links.map(([label, href, description], index) => <Link to={href} key={label}><span>0{index + 1}</span><div><strong>{label}</strong><small>{description}</small></div><ArrowRight /></Link>)}</div>
          <div className="mega-promo"><span><Sparkles /></span><small>FREE ACCOUNT, NO CREDIT CARD</small><strong>Sign up free, get 100 links.</strong><Link className="button button-primary" to="/generator">Open generator</Link></div>
        </div>
      </div>)}
    </header>
  );
}

function Footer() {
  return (
    <footer>
      <div className="container footer-grid">
        <div>
          <BrandLockup />
          <p>Discovery links, made transparent.</p>
          <Link className="button button-primary" to="/generator">Start 100 links free <ArrowRight /></Link>
        </div>
        <div>
          <strong>Product</strong>
          <Link to="/generator">Generator</Link>
          <Link to="/platform">Platform</Link>
          <Link to="/pricing">Pricing</Link>
          <Link to="/free-seo-tools">Free SEO tools</Link>
          <Link to="/website-audit">Website audit</Link>
          <Link to="/link-checker">Link checker</Link>
          <Link to="/domain-authority-checker">DA PA checker</Link>
          <Link to="/faq">FAQ</Link>
        </div>
        <div>
          <strong>Solutions</strong>
          <Link to="/solutions#launch">Website launches</Link>
          <Link to="/solutions#refresh">Content refreshes</Link>
          <Link to="/youtube-backlink-generator">YouTube backlink generator</Link>
          <Link to="/solutions#agencies">Agency reporting</Link>
          <Link to="/platform#reporting">CSV reporting</Link>
        </div>
        <div>
          <strong>Resources</strong>
          <Link to="/blog">Blog</Link>
          <Link to="/blog/best-free-backlink-generators">Best free backlink generators</Link>
          <Link to="/blog/get-website-indexed-faster">Get indexed faster</Link>
          <Link to="/blog/check-internal-external-links">Check page links</Link>
          <Link to="/blog/check-domain-authority-free">Check domain authority</Link>
          <Link to="/faq">Help center</Link>
          <Link to="/refund-policy">Refund help</Link>
          <Link to="/contact">Support</Link>
        </div>
        <div>
          <strong>Company</strong>
          <Link to="/company">About</Link>
          <Link to="/contact">Contact</Link>
          <Link to="/company#principles">Principles</Link>
          <a href={`mailto:${SUPPORT_EMAIL}`}>Email us</a>
          <a href={SUPPORT_PHONE_HREF}>{SUPPORT_PHONE}</a>
        </div>
        <div>
          <strong>Compare</strong>
          <Link to="/pricing">Free plan</Link>
          <Link to="/pricing">{PLANS.mid.name}</Link>
          <Link to="/pricing">{PLANS.pro.name}</Link>
          <Link to="/pricing#compare">Compare plans</Link>
        </div>
        <div>
          <strong>Legal</strong>
          <Link to="/privacy">Privacy</Link>
          <Link to="/terms">Terms</Link>
          <Link to="/refund-policy">Refund policy</Link>
          <Link to="/faq#privacy">Data controls</Link>
        </div>
      </div>
      <div className="container trust-strip">
        <div className="trust-heading"><span>TRUST & SAFEGUARDS</span><p>Architecture designed around privacy, control, and transparent execution.</p></div>
        <div className="trust-marks">
          <article><span><ShieldCheck /></span><strong>PRIVACY</strong><small>CONTROLS</small></article>
          <article><span><LockKeyhole /></span><strong>ROW LEVEL</strong><small>SECURITY</small></article>
          <article><span><Crown /></span><strong>RAZORPAY-HOSTED</strong><small>BILLING</small></article>
          <article><span><MousePointerIcon /></span><strong>USER-INITIATED</strong><small>RUNS</small></article>
          <article><span><Activity /></span><strong>VISIBLE</strong><small>ACTIVITY</small></article>
        </div>
        <small className="trust-note">Safeguard indicators describe product architecture and are not third-party certification marks.</small>
      </div>
      <div className="container footer-bottom">
        <span>© 2026 Backlink Generator</span>
        <span>Built for responsible site discovery</span>
      </div>
    </footer>
  );
}

function Root({ children }: { children: ReactNode }) {
  return (
    <AuthProvider>
      {children}
    </AuthProvider>
  );
}

function MarketingLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <PublicHeader />
      <main>{children}</main>
      <Footer />
    </>
  );
}

// Header, footer, and auth context for server-rendered marketing pages outside the catch-all route.
export function MarketingShell({ children }: { children: ReactNode }) {
  return (
    <Root>
      <MarketingLayout>{children}</MarketingLayout>
    </Root>
  );
}

const faqItems = [
  ["Will these backlinks improve my rankings?", "There are no ranking guarantees. Most links come from public lookup, search, stats, WHOIS, SEO and archive pages and are nofollow. They can help crawlers discover a URL, but quality content and authoritative links matter more."],
  ["Is this safe to use?", "Backlink Generator loads one public lookup URL at a time and never hides activity. Use it as a discovery aid, not as a replacement for a thoughtful SEO strategy."],
  ["How is this different from a backlink service?", "A backlink service has people place links by hand, which takes days or weeks and is priced per link. Backlink Generator is software: one click submits your URL to up to 1 lakh+ public lookup and search pages, and you watch every link load in a live log. Those links are mostly nofollow discovery mentions, so they help search engines find your site rather than replacing editorial links you earn over time."],
  ["What does the free plan include?", "The free plan includes 100 discovery backlinks per run and CSV or TXT export of every result, with no credit card. Sign in free with Google or email for one free run, ever; after that, Pro gives unlimited runs. Each row shows the destination page and the Tranco popularity rank of the linking domain, so you can judge the quality yourself. Most of these links are nofollow discovery mentions: they help search engines find your URL, and they do not guarantee a ranking change."],
  ["Can I use YouTube URLs?", "Yes, with Pro. YouTube mode accepts both watch links and youtu.be short links, validates them, and extracts the video ID before the run starts. The run then submits that video URL to the same kind of public lookup pages a website run uses, and the live log and CSV export work identically. Website runs on the free plan do not accept YouTube URLs."],
];

const explorerStages = [
  {
    label: "DISCOVER",
    title: "Plan with confidence",
    feature: "Intelligent URL Discovery",
    body: "Validate your target, understand the free link opportunity, and prepare a transparent run before anything starts loading.",
    items: ["URL and protocol validation", "Keyword-aware templates"],
    accent: "100 free opportunities mapped",
  },
  {
    label: "CONFIGURE",
    title: "Control every detail",
    feature: "Interactive Run Design",
    body: "Choose in-page or reusable-tab loading, tune the pace, and shuffle the sequence to match your workflow.",
    items: ["Loading mode controls", "Saved run preferences"],
    accent: "One clear configuration",
  },
  {
    label: "GENERATE",
    title: "Follow every link",
    feature: "Transparent Automation",
    body: "See each public lookup page in a live activity log with instant pause, resume, and stop controls.",
    items: ["Live activity log", "Immediate run controls"],
    accent: "Every link logged live",
  },
  {
    label: "ANALYZE",
    title: "Measure the outcome",
    feature: "Live Result Intelligence",
    body: "Track sent, failed, and remaining links in a searchable activity log with elapsed time and ETA.",
    items: ["Real-time status events", "Searchable run results"],
    accent: "Every event accounted for",
  },
  {
    label: "GROW",
    title: "Scale when ready",
    feature: "Pro Discovery Workflows",
    body: "Move from 100 free links to the full library, YouTube discovery, run history, and faster execution.",
    items: [`${LIBRARY_LABEL} link library`, "Unlimited paid runs"],
    accent: "One workflow from free to Pro",
  },
];

function Landing() {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const [targetUrl, setTargetUrl] = useState("");
  const [keyword, setKeyword] = useState("");
  const [category, setCategory] = useState("SaaS");
  const [formError, setFormError] = useState("");
  const [explorerTab, setExplorerTab] = useState(0);
  const [chatOpen, setChatOpen] = useState(false);

  const startFromHero = (event: FormEvent) => {
    event.preventDefault();
    try {
      const parsed = new URL(targetUrl);
      if (!["http:", "https:"].includes(parsed.protocol)) throw new Error();
    } catch {
      setFormError("Enter a complete website URL beginning with http:// or https://.");
      return;
    }
    setFormError("");
    try {
      localStorage.setItem("linkpulse-hero-intent", JSON.stringify({
        url: targetUrl,
        keyword,
        category,
        autoStart: true,
      }));
    } catch { /* The generator still works when storage is unavailable. */ }
    navigate("/generator");
  };

  const stageRef = useRef<HTMLDivElement>(null);
  const [previewCount, setPreviewCount] = useState(0);
  useEffect(() => {
    // Count the preview up to 100 once on load.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setPreviewCount(100); return; }
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const progress = Math.min((now - start) / 1400, 1);
      setPreviewCount(Math.round(100 * (1 - Math.pow(1 - progress, 3))));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);
  // Tilt the preview card toward the pointer.
  const tiltPreview = (event: React.PointerEvent<HTMLDivElement>) => {
    const stage = stageRef.current;
    if (!stage || event.pointerType === "touch") return;
    const box = stage.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width - 0.5;
    const y = (event.clientY - box.top) / box.height - 0.5;
    stage.style.setProperty("--ry", `${(x * 14).toFixed(2)}deg`);
    stage.style.setProperty("--rx", `${(-y * 12).toFixed(2)}deg`);
  };
  const resetPreviewTilt = () => {
    stageRef.current?.style.setProperty("--ry", "0deg");
    stageRef.current?.style.setProperty("--rx", "0deg");
  };
  const previewDomain = useMemo(() => {
    try { return new URL(targetUrl).hostname.replace("www.", ""); }
    catch { return "yourwebsite.com"; }
  }, [targetUrl]);
  const stage = explorerStages[explorerTab];

  return (
    <>
      <section className="hero">
        <div className="hero-glow" />
        <div className="container hero-grid">
          <div className="hero-copy">
            <h1 className="eyebrow"><Sparkles size={15} /> 1 LAKH+ BACKLINKS IN ONE CLICK · START FREE</h1>
            <p>Backlink services place links by hand over days or weeks. Paste your URL and submit it to {LIBRARY_LABEL} public lookup and search pages in one click, so search engines can find it. 100 free links with a free account.</p>
            <form className="hero-form" onSubmit={startFromHero}>
              <div className="hero-input-grid">
                <label>Target website URL
                  <span className="hero-input"><Globe2 /><input type="url" value={targetUrl} onChange={event => setTargetUrl(event.target.value)} placeholder="https://yourwebsite.com" required /></span>
                </label>
                <label>Target keyword / anchor text
                  <span className="hero-input"><Search /><input value={keyword} onChange={event => setKeyword(event.target.value)} placeholder="e.g., Best SEO Tool" /></span>
                </label>
              </div>
              <label>Site category
                <span className="hero-select"><LayoutDashboard /><select value={category} onChange={event => setCategory(event.target.value)}><option>SaaS</option><option>E-commerce</option><option>Blog</option><option>Local Business</option></select><ChevronDown /></span>
              </label>
              {formError && <div className="hero-form-error"><CircleHelp /> {formError}</div>}
              <Button className="button-large full">Start building 100 free backlinks <ArrowRight /></Button>
              <div className="hero-form-meta">
                {profile?.plan === "pro"
                  ? <span><Zap /> Pro: <strong>unlimited runs</strong></span>
                  : <span><Zap /> 100 free links: <strong>free account</strong></span>}
                <span><CheckCircle2 /> {profile?.plan === "pro" ? `${planName(profile)} plan` : "No credit card · paid plans for more"}</span>
              </div>
            </form>
            <p className="hero-disclaimer"><ShieldCheck /> Links are public indexing and lookup-page mentions designed to support search-engine discovery. Rankings are never guaranteed.</p>
            <div className="hero-proof">
              <div><strong>100</strong><span>free links per run</span></div>
              <i />
              <div><strong>1</strong><span>free run with a free account</span></div>
              <i />
              <div><strong>1</strong><span>live log of every link</span></div>
            </div>
          </div>
          <div className="hero-stage" ref={stageRef} onPointerMove={tiltPreview} onPointerLeave={resetPreviewTilt}>
          <div className="hero-float">
          <div className="hero-visual">
            <div className="visual-top">
              <div><span className="live-dot" /> Live backlink preview</div>
              <span>100 FREE</span>
            </div>
            <div className="preview-target">
              <span><Globe2 /></span>
              <div><small>TARGET WEBSITE</small><strong>{previewDomain}</strong></div>
              <CheckCircle2 />
            </div>
            <div className="visual-count"><strong>{previewCount}</strong><span>public discovery opportunities ready</span></div>
            {[
              ["stats.example.com", "Site statistics"],
              ["whois.example.com", "Domain lookup"],
              ["seo.example.com", "SEO analysis"],
              ["archive.example.com", "Public archive"],
            ].map(([domain, state], index) => (
              <div className="visual-row" key={domain} style={{ "--i": index } as React.CSSProperties}>
                <span className="status-icon success"><Check size={13} /></span>
                <span><strong>{domain}</strong>{keyword && <small>“{keyword}”</small>}</span>
                <small>{state}</small>
              </div>
            ))}
            <div className="visual-pulse"><Activity size={19} /> Ready when you click start</div>
          </div>
          <span className="hero-floor" aria-hidden="true" />
          </div>
          </div>
        </div>
      </section>

      <section className="proof-strip" aria-label="Backlink Generator use cases">
        <div className="container">
          <span>Built for modern growth teams</span>
          <div className="proof-marquee">
            <div className="proof-track">
              {[0, 1, 2, 3].map(copy => (
                <ul key={copy} aria-hidden={copy > 0 || undefined}>
                  {audiences.map(({ name, Icon }) => <li key={name}><span><Icon /></span><strong>{name}</strong></li>)}
                </ul>
              ))}
            </div>
          </div>
        </div>
      </section>


      <section className="platform-section" id="platform">
        <div className="container">
          <div className="platform-heading">
            <span className="eyebrow">THE BACKLINK GENERATOR WORKFLOW</span>
            <h2>One platform. Every stage of discovery.</h2>
            <p>Move from a raw URL to a clear, exportable backlink report with full visibility at every step.</p>
          </div>
          <div className="lifecycle-tabs" role="tablist" aria-label="Backlink Generator workflow stages">
            {explorerStages.map((item, index) => (
              <button key={item.label} className={explorerTab === index ? "active" : ""} onClick={() => setExplorerTab(index)} role="tab" aria-selected={explorerTab === index}>
                {index === 0 && <LayoutDashboard />}
                {index === 1 && <Settings2 />}
                {index === 2 && <Zap />}
                {index === 3 && <BarChart3 />}
                {index === 4 && <Crown />}
                {item.label}
              </button>
            ))}
          </div>
          <div className="platform-canvas">
            <div className="platform-copy">
              <span>0{explorerTab + 1}</span>
              <h3>{stage.title}</h3>
              <article>
                <strong>{stage.feature}</strong>
                <p>{stage.body}</p>
                <small><CheckCircle2 /> {stage.accent}</small>
              </article>
              {stage.items.map(item => <button key={item} onClick={() => undefined}>{item}<ArrowRight /></button>)}
            </div>
            <div className="product-mockup">
              <div className="mock-topbar">
                <span className="mock-dots"><i /><i /><i /></span>
                <strong>Backlink Generator workspace</strong>
                <span className="mock-live"><i /> LIVE</span>
              </div>
              <div className="mock-body">
                <aside>
                  <span className="active"><Activity /></span><span><Globe2 /></span><span><Link2 /></span><span><BarChart3 /></span><span><Settings2 /></span>
                </aside>
                <div className="mock-tree">
                  <small>DISCOVERY MAP</small>
                  <strong>{stage.label.toLowerCase()}</strong>
                  {["Website target", "Public lookups", "Live results", "Export report"].map((item, index) => <div className={index === explorerTab % 4 ? "active" : ""} key={item}><span>{index + 1}</span>{item}{index === 1 && <i>12</i>}</div>)}
                </div>
                <div className="mock-chat">
                  <div className="mock-chat-head"><div><span><Sparkles /></span><strong>Pulse assistant</strong></div><small>Online</small></div>
                  <div className="mock-messages">
                    <p>How can I prepare this discovery run?</p>
                    <p className="agent">I validated the URL and mapped the available public lookup pages. You can start with 100 free links.</p>
                    <div className="mock-result"><CheckCircle2 /><span><strong>{stage.accent}</strong><small>Ready for the next stage</small></span></div>
                  </div>
                  <div className="mock-input"><Paperclip /><span>Ask about this run…</span><button><Send /></button></div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="section" id="how-it-works">
        <div className="container">
          <div className="section-heading">
            <span className="eyebrow">HOW IT WORKS</span>
            <h2>How the backlink generator works, in three steps</h2>
            <p>No mystery automation. Every link is logged live, and you stay in control from start to finish.</p>
          </div>
          <div className="steps-grid">
            {[
              [Link2, "01", "Paste your URL", "Enter a website URL. Pro users can also paste a YouTube video link."],
              [Settings2, "02", "Choose your pace", "Pick in-page or reusable-tab loading, then set a comfortable speed."],
              [BarChart3, "03", "Watch and export", "Follow every link live, review results, then export CSV or TXT."],
            ].map(([Icon, number, title, body]) => {
              const I = Icon as typeof Link2;
              return <article className="step-card" key={title as string}><span className="step-number">{number as string}</span><span className="step-icon"><I /></span><h3>{title as string}</h3><p>{body as string}</p></article>;
            })}
          </div>
        </div>
      </section>

      <section className="impact-section">
        <div className="container">
          <div className="impact-heading"><span className="eyebrow">THE BACKLINK GENERATOR IMPACT</span><h2>Built for clarity. Measured in outcomes.</h2><p>Transparent product limits, no inflated SEO claims, and a workflow you can inspect from start to finish.</p></div>
          <div className="impact-grid">
            <article><strong>100</strong><span>free links per run</span><p>Free account, no credit card.</p></article>
            <article><strong>3×</strong><span>faster Pro speed</span><p>Move from 1.5s to 0.8s pacing.</p></article>
            <article><strong>{LIBRARY_LABEL}</strong><span>link library</span><p>Website and YouTube discovery.</p></article>
            <article><strong>100%</strong><span>visible workflow</span><p>Pause, resume, or stop instantly.</p></article>
          </div>
        </div>
      </section>

      <section className="use-cases-section" id="use-cases">
        <div className="container">
          <div className="use-cases-heading"><span className="eyebrow">REAL-WORLD WORKFLOWS</span><h2>Discovery that fits the way you grow.</h2></div>
          <div className="use-case-list">
            {[
              ["01", "Launch a new website", "Create initial public lookup mentions and give crawlers more paths to discover a new domain.", "100 free links"],
              ["02", "Refresh after a redesign", "Run your updated URL through public stats, archive, WHOIS, search and SEO lookup destinations.", "Full visibility"],
              ["03", "Support content launches", "Use keyword-aware template patterns to organize a repeatable discovery workflow.", "Reusable settings"],
              ["04", "Promote a YouTube video", "Give Pro videos their own validated discovery run using watch or youtu.be links.", "Pro YouTube mode"],
              ["05", "Document every run", "Search completed results and export a clean CSV or TXT report for your records.", "Instant exports"],
            ].map(([number, title, body, metric]) => <article key={number}><span>{number}</span><div><h3>{title}</h3><p>{body}</p></div><strong>{metric}</strong><ArrowRight /></article>)}
          </div>
        </div>
      </section>

      <section className="section tinted">
        <div className="container split-heading">
          <div><span className="eyebrow">SIMPLE PRICING</span><h2>Start free. Grow with Mid or Pro Ranker.</h2></div>
          <Link className="text-link" to="/pricing">Compare all features <ArrowRight size={16} /></Link>
        </div>
        <div className="container pricing-preview">
          <article className="price-card">
            <Badge plan="free" /><h3>Free</h3><div className="price">₹0 <small>forever</small></div>
            <ul><li><Check /> 100 links per run</li><li><Check /> 1 free run (free account)</li><li><Check /> Website URLs</li><li><Check /> CSV export</li></ul>
            <Link className="button button-secondary full" to="/generator">Start free</Link>
          </article>
          <article className="price-card">
            <Badge plan="mid" /><h3>{PLANS.mid.name}</h3><div className="price">₹{PLANS.mid.monthly} <small>/ 30 days</small></div>
            <ul><li><Check /> Up to {MID_LINKS_LABEL} links per run</li><li><Check /> Unlimited runs</li><li><Check /> YouTube mode</li><li><Check /> Saved sites + weekly runs</li></ul>
            <Link className="button button-secondary full" to="/pricing">Choose {PLANS.mid.name}</Link>
          </article>
          <article className="price-card featured">
            <span className="popular">MOST POPULAR</span><Badge plan="pro" /><h3>{PLANS.pro.name}</h3><div className="price">₹{PLANS.pro.monthly} <small>/ 30 days</small></div>
            <ul><li><Check /> Full {LIBRARY_LABEL} link library</li><li><Check /> Unlimited runs</li><li><Check /> YouTube mode</li><li><Check /> Saved sites, weekly runs + reports</li></ul>
            <Link className="button button-gold full" to="/pricing">Choose {PLANS.pro.name} <Crown size={16} /></Link>
          </article>
        </div>
      </section>

      <section className="section" id="faq">
        <div className="container faq-layout">
          <div><span className="eyebrow">FAQ</span><h2>Backlink generator questions, answered honestly.</h2><p>Backlinks should never be a black box. Here’s exactly what Backlink Generator does.</p></div>
          <div className="faq-list">
            {faqItems.map(([q, a], index) => <Faq key={q} q={q} a={a} initiallyOpen={index === 0} />)}
          </div>
        </div>
      </section>

      <section className="resources-section" id="resources">
        <div className="container">
          <div className="resources-heading"><div><span className="eyebrow">FROM THE BLOG</span><h2>Practical guidance for responsible discovery.</h2></div><Link to="/blog">Read the blog <ArrowRight /></Link></div>
          <div className="resource-grid">
            <article><span>COMPARISON</span><div className="resource-art purple"><BarChart3 /></div><h3>Top 5 best free backlink generators in 2026</h3><Link to="/blog/best-free-backlink-generators">Read the comparison <ArrowRight /></Link></article>
            <article><span>GUIDE</span><div className="resource-art green"><Link2 /></div><h3>What discovery backlinks can, and cannot, do for SEO</h3><Link to="/blog/what-are-discovery-backlinks">Read the guide <ArrowRight /></Link></article>
            <article><span>COMPARISON</span><div className="resource-art dark"><Youtube /></div><h3>Top 3 YouTube backlink generators compared</h3><Link to="/blog/best-youtube-backlink-generators">Read the comparison <ArrowRight /></Link></article>
          </div>
        </div>
      </section>

      <section className="final-cta">
        <div className="container">
          <div><span className="eyebrow">START WITH 100 FREE LINKS</span><h2>Make your next discovery run visible from the start.</h2><p>Sign up free, no credit card. Paste your URL and follow every destination live.</p></div>
          <form onSubmit={startFromHero}><input type="url" value={targetUrl} onChange={event => setTargetUrl(event.target.value)} placeholder="https://yourwebsite.com" required /><Button>Start free <ArrowRight /></Button></form>
        </div>
      </section>

      <button className="chat-widget" onClick={() => setChatOpen(!chatOpen)} aria-label="Open Backlink Generator help">{chatOpen ? <X /> : <MessageCircle />}</button>
      {chatOpen && <aside className="chat-popover"><div><span><Activity /></span><div><strong>Backlink Generator help</strong><small>Quick answers and next steps</small></div></div><p>Ready to create your first 100 discovery links?</p><Link className="button button-primary full" to="/generator">Open generator <ArrowRight /></Link><Link to="/faq" onClick={() => setChatOpen(false)}>Browse common questions</Link></aside>}
    </>
  );
}

// Native disclosure keeps every answer in the server-rendered HTML for search engines.
function Faq({ q, a, initiallyOpen = false }: { q: string; a: string; initiallyOpen?: boolean }) {
  return (
    <details className="faq-item" open={initiallyOpen}>
      <summary>{q}<ChevronDown /></summary>
      <p>{a}</p>
    </details>
  );
}

function InnerHero({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow: string;
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <section className="inner-hero">
      <div className="inner-orb one" /><div className="inner-orb two" />
      <div className="container">
        <span className="eyebrow">{eyebrow}</span>
        <h1>{title}</h1>
        <p>{description}</p>
        {children && <div className="inner-hero-actions">{children}</div>}
      </div>
    </section>
  );
}

function PlatformPage() {
  const [active, setActive] = useState(0);
  const stage = explorerStages[active];
  return (
    <div className="inner-page">
      <InnerHero eyebrow="BACKLINK GENERATOR PLATFORM" title="One transparent workflow from URL to report." description="Configure, run, monitor, and export public discovery links without hidden automation or inflated promises.">
        <Link className="button button-primary button-large" to="/generator">Start 100 links free <ArrowRight /></Link>
        <Link className="button button-secondary button-large" to="/pricing">Compare plans</Link>
      </InnerHero>
      <section className="inner-section" id="capabilities">
        <div className="container">
          <div className="inner-section-heading"><span className="eyebrow">PLATFORM CAPABILITIES</span><h2>Everything needed for a controlled discovery run.</h2><p>Each capability is designed around visibility, deliberate user action, and usable output.</p></div>
          <div className="capability-grid">
            {[
              [Globe2, "URL intelligence", "Validate HTTP, HTTPS, YouTube watch, and youtu.be URLs before a run starts."],
              [Settings2, "Flexible configuration", "Choose in-page or reusable-tab loading, set the pace, and shuffle the sequence."],
              [Activity, "Live execution", "See the current destination, elapsed time, ETA, and every activity event."],
              [Pause, "Instant control", "Pause, resume, or stop a run immediately without background execution."],
              [BarChart3, "Result intelligence", "Search successful and failed links, then inspect each destination."],
              [Download, "Portable reports", "Copy results or download clean CSV and TXT files for your records."],
            ].map(([Icon, title, body], index) => {
              const I = Icon as typeof Globe2;
              return <article key={title as string}><span>0{index + 1}</span><I /><h3>{title as string}</h3><p>{body as string}</p></article>;
            })}
          </div>
        </div>
      </section>
      <section className="inner-section soft" id="workflow">
        <div className="container">
          <div className="inner-section-heading centered"><span className="eyebrow">EXPLORE THE WORKFLOW</span><h2>Five stages. One continuous experience.</h2></div>
          <div className="inner-tabs">
            {explorerStages.map((item, index) => <button className={active === index ? "active" : ""} key={item.label} onClick={() => setActive(index)}>{item.label}</button>)}
          </div>
          <div className="feature-showcase" id="reporting">
            <div><span>0{active + 1}</span><h3>{stage.title}</h3><p>{stage.body}</p><ul><li><CheckCircle2 /> {stage.feature}</li>{stage.items.map(item => <li key={item}><CheckCircle2 /> {item}</li>)}</ul><Link className="text-link" to="/generator">Try this workflow <ArrowRight /></Link></div>
            <div className="showcase-visual"><div className="showcase-window"><div><i /><i /><i /><small>backlinkgenerator.in</small></div><section><span><Activity /></span><h4>{stage.accent}</h4><p>{stage.body}</p><div className="showcase-progress"><i /></div><small>Ready to continue</small></section></div></div>
          </div>
        </div>
      </section>
      <MarketingCta />
    </div>
  );
}

function SolutionsPage() {
  return (
    <div className="inner-page">
      <InnerHero eyebrow="SOLUTIONS" title="Discovery workflows for every stage of growth." description="Whether a domain is brand new or an established content engine, Backlink Generator keeps public lookup generation simple and observable.">
        <Link className="button button-primary button-large" to="/generator">Start free <ArrowRight /></Link>
      </InnerHero>
      <section className="inner-section">
        <div className="container solution-stack">
          {[
            ["01", "New website launches", "Create initial public lookup mentions after a new domain goes live.", ["100 free links with a free account", "Live one-at-a-time activity log", "Immediate CSV report"], Globe2],
            ["02", "Content and product updates", "Repeat a controlled discovery workflow after major content, URL, or brand changes.", ["Saved local preferences", "Keyword-aware patterns", "Shuffle for varied ordering"], RefreshCw],
            ["03", "YouTube video discovery", "Use a validated video ID across supported public video lookup templates with Pro.", ["Watch and youtu.be validation", "Full Pro template library", "Unlimited daily runs"], Youtube],
            ["04", "Agency reporting", "Give clients a clear record of every public destination processed in a run.", ["Searchable result table", "CSV and TXT exports", "Pro run history"], BarChart3],
          ].map(([number, title, body, benefits, Icon], index) => {
            const I = Icon as typeof Globe2;
            const ids = ["launch", "refresh", "youtube", "agencies"];
            return <article className="solution-row" id={ids[index]} key={title as string}><div><span>{number as string}</span><h2>{title as string}</h2><p>{body as string}</p>{(benefits as string[]).map(item => <small key={item}><CheckCircle2 /> {item}</small>)}<Link className="text-link" to={index === 2 ? "/pricing" : "/generator"}>{index === 2 ? "Explore Pro" : "Try it free"} <ArrowRight /></Link></div><div className={`solution-visual tone-${index + 1}`}><span><I /></span><div><small>BACKLINK GENERATOR WORKFLOW</small><strong>{title as string}</strong><p>{body as string}</p><i /></div></div></article>;
          })}
        </div>
      </section>
      <MarketingCta />
    </div>
  );
}

function CompanyPage() {
  return (
    <div className="inner-page" id="about">
      <InnerHero eyebrow="ABOUT BACKLINK GENERATOR" title="Discovery automation should never be a black box." description="Backlink Generator is built around a simple principle: users should understand what is loading, why it is loading, and what the result means.">
        <Link className="button button-primary button-large" to="/contact">Contact us <ArrowRight /></Link>
        <Link className="button button-secondary button-large" to="/generator">Try Backlink Generator</Link>
      </InnerHero>
      <section className="inner-section">
        <div className="container company-story">
          <div><span className="eyebrow">OUR APPROACH</span><h2>Clear controls. Honest claims. Useful output.</h2></div>
          <div><p>Many backlink tools hide activity behind vague progress states or overstate what generated links can accomplish. Backlink Generator takes the opposite approach.</p><p>Every destination is shown as it loads. Runs begin only after a deliberate click. Free accounts can test the workflow once, with no credit card, and plan limits are explained before an upgrade.</p></div>
        </div>
      </section>
      <section className="inner-section soft" id="principles">
        <div className="container">
          <div className="inner-section-heading centered"><span className="eyebrow">OUR PRINCIPLES</span><h2>How we make product decisions.</h2></div>
          <div className="principles-grid">
            {[
              [ShieldCheck, "Transparency first", "Show every destination, status, limitation, and material product action."],
              [MousePointerIcon, "User initiated", "Runs only start when you click, and never open unexpected popups."],
              [BarChart3, "Evidence over hype", "Report observable results without promising search-ranking outcomes."],
              [Users, "Useful at every tier", "Make the free experience genuinely useful before asking for an upgrade."],
            ].map(([Icon, title, body]) => {
              const I = Icon as typeof ShieldCheck;
              return <article key={title as string}><I /><h3>{title as string}</h3><p>{body as string}</p></article>;
            })}
          </div>
        </div>
      </section>
      <section className="company-stats"><div className="container"><article><strong>100</strong><span>free links per run</span></article><article><strong>1</strong><span>free run with a free account</span></article><article><strong>{LIBRARY_LABEL}</strong><span>link sources</span></article><article><strong>7 days</strong><span>refund policy</span></article></div></section>
      <MarketingCta />
    </div>
  );
}

function MousePointerIcon() {
  return <ExternalLink />;
}

function FaqPage() {
  return (
    <div className="inner-page">
      <InnerHero eyebrow="HELP CENTER" title="Answers without the fine print." description="Understand Backlink Generator plans, generation behavior, exports, and realistic SEO expectations." />
      <section className="inner-section">
        <div className="container faq-page-layout">
          <aside><strong>Browse topics</strong><a href="#product">Product</a><a href="#plans">Plans & billing</a><a href="#seo">SEO expectations</a><a href="#privacy">Privacy & control</a></aside>
          <div>
            <section id="product"><span className="eyebrow">PRODUCT</span>{[faqItems[2], faqItems[3], ["Does Backlink Generator run in the background?", "No. A run starts only after you click, and the destination currently being processed stays visible on screen the whole time. Pause, resume and stop respond immediately, so you can halt a run at any point. Nothing is queued, hidden or continued after you close the tab — what you see in the live log is the entire activity."], ["What can I export?", "Every completed run can be copied to the clipboard or downloaded as a CSV or TXT file. The export lists each destination URL, its status, and the Tranco popularity rank of the linking domain, which makes it usable as a client-ready report. Exports are available on the free plan as well as Pro, with no watermark or row limit."]].map(([q, a], index) => <Faq key={q} q={q} a={a} initiallyOpen={index === 0} />)}</section>
            <section id="plans"><span className="eyebrow">PLANS & BILLING</span>{[["What is included for free?", "Free users get 100 website links per run and CSV or TXT exports, with no card details. A free account gets one free run, ever; after that, Pro gives unlimited runs. The live activity log, run controls and Tranco ranks are included too — the free plan is the full workflow, just capped in volume and source count."], ["What do the paid plans unlock?", "Mid Ranker gives up to 50,000 links per run and Pro Ranker the full library of 1 lakh+ backlink sources. Both add YouTube mode for video URLs, unlimited runs per day, saved sites with weekly runs, faster run speed, and saved run history across sessions. It is a one-time pass with no auto-renewal: when it expires the account simply returns to the free plan, and nothing is charged again unless you buy another pass."], ["What is the refund policy?", "A first-time Pro purchase can be refunded in full if you request it within seven days of payment. Email support with the address used at checkout and the refund is processed back to the original payment method. The policy covers the first payment only, so renewals and repeat passes are not refundable."]].map(([q, a]) => <Faq key={q} q={q} a={a} />)}</section>
            <section id="seo"><span className="eyebrow">SEO EXPECTATIONS</span>{[faqItems[0], faqItems[1]].map(([q, a]) => <Faq key={q} q={q} a={a} />)}</section>
            <section id="privacy"><span className="eyebrow">PRIVACY & CONTROL</span>{[["Are raw templates exposed?", "No. Backlink templates never reach the browser in raw form — the server fills each one with your target URL and returns only the finished links your current plan is allowed to use. That keeps the source library protected while still letting you see and export every destination the run actually visits."], ["What is stored for guest users?", "Guests can use the link and authority checkers and preview the website audit. To enforce limits, including the audit preview cap, we store an anonymous random device ID in a cookie (lp_did) and a one-way hash of your IP address; tool settings stay in your own browser. Neither identifies you as a person; they are used only to enforce limits and for aggregate stats. Run history is saved server-side only for signed-in accounts, where it is protected by row-level security so one account cannot read another account’s runs."]].map(([q, a]) => <Faq key={q} q={q} a={a} />)}</section>
          </div>
        </div>
      </section>
    </div>
  );
}

function ContactPage() {
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    setBusy(true); setError("");
    try {
      await api("/contact", { method: "POST", body: JSON.stringify(Object.fromEntries(new FormData(form))) });
      form.reset();
      setSent(true);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not send your message."); }
    finally { setBusy(false); }
  };
  return (
    <div className="inner-page">
      <InnerHero eyebrow="CONTACT" title="How can we help?" description="Ask a product question, request billing help, or share feedback with the Backlink Generator team." />
      <section className="inner-section">
        <div className="container contact-layout">
          <div className="contact-details"><span className="eyebrow">GET IN TOUCH</span><h2>Start a conversation.</h2><p>We aim to respond to product and billing questions within two business days.</p><article><span><MessageCircle /></span><div><strong>General support</strong><a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a></div></article><article><span><Crown /></span><div><strong>Billing and refunds</strong><a href={`mailto:${BILLING_EMAIL}`}>{BILLING_EMAIL}</a></div></article><article><span><Send /></span><div><strong>Phone / WhatsApp</strong><a href={SUPPORT_PHONE_HREF}>{SUPPORT_PHONE}</a></div></article><small>Do not send passwords, payment card details, or other sensitive information.</small></div>
          <form className="contact-form" onSubmit={submit}>
            {sent ? <div className="contact-success"><CheckCircle2 /><h3>Message sent</h3><p>Thanks for reaching out. We’ll reply to your email within two business days.</p><Button variant="secondary" type="button" onClick={() => setSent(false)}>Send another</Button></div> : <>
              <div className="form-two"><label>First name<input name="firstName" required placeholder="Alex" /></label><label>Last name<input name="lastName" required placeholder="Morgan" /></label></div>
              <label>Work email<input name="email" type="email" required placeholder="alex@company.com" /></label>
              <label>Topic<select name="topic" defaultValue="Product question"><option>Product question</option><option>Billing and refund</option><option>Template import</option><option>Feedback</option></select></label>
              <label>Message<textarea name="message" required placeholder="Tell us how we can help…" rows={6} /></label>
              {error && <div className="form-message">{error}</div>}
              <Button className="full" disabled={busy}>{busy && <LoaderCircle className="spin" />} Send message <ArrowRight /></Button>
            </>}
          </form>
        </div>
      </section>
    </div>
  );
}

const legalCopy = {
  privacy: {
    eyebrow: "PRIVACY POLICY",
    title: "Privacy, explained clearly.",
    intro: "This policy describes the information Backlink Generator processes and the controls available to you.",
    sections: [
      ["Information we process", "For signed-in accounts, Backlink Generator processes an email address, plan status, run limits, and completed run records. Tool settings stay in your browser. To enforce free limits and the audit preview cap, we store an anonymous random device ID in a cookie (lp_did) and a one-way hash of the IP address; neither identifies a person, and they are used only for those limits and aggregate stats. The free run is limited to one per account and device, and accounts made with temporary email addresses can't get it. For signed-in accounts we also keep a short description of the device you were last active on (browser, operating system and device type, such as \"Chrome · Windows · Desktop\") so our support team can help with account issues; we do not store your full browser details or IP address with your account."],
      ["How information is used", "Information is used to authenticate accounts, enforce plan limits, deliver allowed templates, provide run history, and administer subscriptions."],
      ["Service providers", "Supabase provides authentication and database infrastructure. Razorpay processes Pro payments. Backlink Generator does not store complete payment-card details."],
      ["Your choices", "You can sign out, clear guest settings and the device cookie through browser controls, export run results, or request account deletion through the account page or support."],
      ["Security", "Row Level Security restricts profile and run records to their owners. Raw templates are delivered only through protected server functions."],
    ],
  },
  terms: {
    eyebrow: "TERMS OF SERVICE",
    title: "Fair terms for responsible use.",
    intro: "By using Backlink Generator, you agree to use the service lawfully and understand the limits of public discovery links.",
    sections: [
      ["Permitted use", "You may use Backlink Generator to submit URLs you own or are authorized to promote to supported public lookup destinations."],
      ["Prohibited use", "Do not use the service to target unlawful content, bypass access controls, disrupt third-party services, or misrepresent generated links."],
      ["No ranking guarantee", "Backlink Generator does not promise search-engine ranking improvements. Generated destinations are mostly public lookup pages and may use nofollow links."],
      ["Availability", "Template availability, third-party page behavior, and successful iframe rendering can change without notice."],
      ["Pro passes", "Pro is a one-time payment for 30 or 365 days of access. It does not renew automatically; buy again to extend."],
    ],
  },
  refund: {
    eyebrow: "REFUND POLICY",
    title: "A straightforward seven-day policy.",
    intro: "We want first-time Pro customers to have enough time to confirm that Backlink Generator fits their workflow.",
    sections: [
      ["Eligibility", "You may request a refund within seven calendar days of your first Pro payment. Later Pro passes are generally not eligible unless required by law."],
      ["How to request a refund", `Email ${BILLING_EMAIL} from the address associated with your account and include the approximate payment date.`],
      ["Processing", "Approved refunds are returned to the original payment method. Bank processing times vary and are outside Backlink Generator’s control."],
      ["No automatic renewal", "Pro passes do not renew, so there is nothing to cancel. Submit a refund request when eligible."],
    ],
  },
};

function LegalPage({ type }: { type: keyof typeof legalCopy }) {
  const content = legalCopy[type];
  return (
    <div className="inner-page legal-page">
      <InnerHero eyebrow={content.eyebrow} title={content.title} description={content.intro} />
      <section className="inner-section"><div className="container legal-layout"><aside><strong>Last updated</strong><span>October 3, 2026</span><Link to="/contact">Contact support <ArrowRight /></Link></aside><article>{content.sections.map(([title, body], index) => <section id={title.toLowerCase().replace(/\s+/g, "-")} key={title}><span>0{index + 1}</span><div><h2>{title}</h2><p>{body}</p></div></section>)}</article></div></section>
    </div>
  );
}

function MarketingCta() {
  return <section className="marketing-cta"><div className="container"><div><span className="eyebrow">START FREE</span><h2>See every link as it happens.</h2><p>Sign up free and get up to 100 discovery links, no credit card.</p></div><Link className="button button-primary button-large" to="/generator">Open generator <ArrowRight /></Link></div></section>;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function validateEmail(value: string) {
  const v = value.trim();
  if (!v) return "Enter your email address.";
  if (!EMAIL_PATTERN.test(v)) return "Enter a valid email address, like you@company.com.";
  return "";
}

function validatePassword(value: string, isSignup: boolean) {
  if (!value) return "Enter your password.";
  if (!isSignup) return "";
  if (value.length < 8) return "Use at least 8 characters.";
  if (!/[A-Za-z]/.test(value) || !/\d/.test(value)) return "Include at least one letter and one number.";
  return "";
}

function friendlyAuthError(message: string) {
  if (/invalid login credentials/i.test(message)) return "Incorrect email or password.";
  if (/email not confirmed/i.test(message)) return "Please confirm your email first. Check your inbox for the link.";
  if (/already registered|already been registered/i.test(message)) return "An account with this email already exists. Try signing in.";
  if (/after \d+ seconds?/i.test(message)) return "Please wait a moment before requesting another code.";
  if (/rate limit|too many/i.test(message)) return "Our email sending limit was reached. Try again in a few minutes, or sign in with Google or a password.";
  if (/token has expired|invalid.*(token|otp)|otp.*(expired|invalid)/i.test(message)) return "That code is invalid or has expired. Request a new one.";
  return message;
}

// Only same-site paths, so ?next= can't send people to another website.
function safeNext(value: string | null) {
  return value && /^\/(?![/\\])/.test(value) ? value : "/generator";
}

// Sign-in popup shown before a guest's free run. `next` is where they land after signing in.
export function SignInGate({ title, copy, next, onClose }: { title: string; copy: string; next: string; onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  const google = async () => {
    setBusy(true);
    setError("");
    const { error: oauthError } = await supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: `${window.location.origin}${next}` } });
    if (oauthError) { setError(oauthError.message); setBusy(false); }
  };
  const target = encodeURIComponent(next);
  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="completion-modal signin-gate" role="dialog" aria-modal="true" aria-labelledby="signin-gate-title">
        <Button variant="ghost" className="modal-close" onClick={onClose} aria-label="Close"><X /></Button>
        <span className="completion-icon"><Sparkles /></span>
        <h2 id="signin-gate-title">{title}</h2>
        <p>{copy}</p>
        <ul className="signin-gate-perks"><li><Check /> Takes 10 seconds</li><li><Check /> No credit card</li><li><Check /> Results saved to your account</li></ul>
        <button type="button" className="button button-large full signin-google" onClick={google} disabled={busy}>{busy ? <LoaderCircle className="spin" /> : <GoogleLogo />} Continue with Google</button>
        <Link className="button button-secondary full" to={`/login?mode=signup&next=${target}`}>Use my email instead</Link>
        {error && <div className="form-message">{error}</div>}
        <small>Already have an account? <Link to={`/login?next=${target}`}>Sign in</Link></small>
      </section>
    </div>
  );
}

function Login() {
  const navigate = useNavigate();
  const { session, loading: authLoading } = useAuth();
  const [signup, setSignup] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [method, setMethod] = useState<"password" | "otp">("password");
  const [otpSent, setOtpSent] = useState(false);
  const [code, setCode] = useState("");
  const [cooldown, setCooldown] = useState(0);

  // Supabase allows one OTP email per 60 seconds, so count down before resend.
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown(c => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const reset = () => { setError(""); setNotice(""); };

  // Links like /login?mode=signup&next=/website-audit open on "Create account" and return there after.
  const [next, setNext] = useState("/generator");
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("mode") === "signup") setSignup(true);
    setNext(safeNext(params.get("next")));
  }, []);

  const errors = {
    // OTP sign-in also creates accounts, so throwaway addresses are refused for both.
    email: validateEmail(email) || (isDisposableEmail(email) ? "Please use a permanent email address. Temporary inboxes can't get free runs." : ""),
    password: validatePassword(password, signup),
    confirm: signup && confirm !== password ? "Passwords do not match." : "",
    code: code.length < 6 ? "Enter the code from your email (at least 6 digits)." : "",
  };
  const touch = (...names: string[]) => setTouched(t => ({ ...t, ...Object.fromEntries(names.map(n => [n, true])) }));
  const show = (name: keyof typeof errors) => (touched[name] ? errors[name] : "");
  const blur = (name: string) => () => touch(name);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    reset();
    touch("email", "password", "confirm");
    if (errors.email || errors.password || errors.confirm) return;
    setBusy(true);
    try {
      const cleanEmail = email.trim().toLowerCase();
      const result = signup
        ? await supabase.auth.signUp({ email: cleanEmail, password })
        : await supabase.auth.signInWithPassword({ email: cleanEmail, password });
      if (result.error) return setError(friendlyAuthError(result.error.message));
      if (signup && !result.data.session) setNotice("Check your email to confirm your account, then sign in.");
      else navigate(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const sendOtp = async (event?: FormEvent) => {
    event?.preventDefault();
    if (cooldown > 0) return;
    reset();
    touch("email");
    if (errors.email) return;
    setBusy(true);
    try {
      const cleanEmail = email.trim().toLowerCase();
      const { error: otpError } = await supabase.auth.signInWithOtp({
        email: cleanEmail,
        options: { shouldCreateUser: true },
      });
      if (otpError) {
        // "For security purposes, you can only request this after N seconds."
        const wait = otpError.message.match(/after (\d+) seconds?/i);
        const limited = otpError.status === 429 || /rate.?limit|too many/i.test(`${otpError.code ?? ""} ${otpError.message}`);
        if (wait) setCooldown(Number(wait[1]));
        else if (limited) setCooldown(60);
        return setError(friendlyAuthError(otpError.message));
      }
      setCooldown(60);
      setOtpSent(true);
      setNotice(`We sent a code to ${cleanEmail}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send the code. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const verifyOtp = async (event: FormEvent) => {
    event.preventDefault();
    reset();
    touch("code");
    if (errors.code) return;
    setBusy(true);
    try {
      const { error: verifyError } = await supabase.auth.verifyOtp({ email: email.trim().toLowerCase(), token: code, type: "email" });
      if (verifyError) return setError(friendlyAuthError(verifyError.message));
      navigate(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not verify the code. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const google = async () => {
    reset();
    setBusy(true);
    try {
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: `${window.location.origin}${next}` },
      });
      if (oauthError) { setError(oauthError.message); setBusy(false); }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Google sign-in failed. Please try again.");
      setBusy(false);
    }
  };

  const switchMethod = (next: "password" | "otp") => {
    setMethod(next); setOtpSent(false); setCode(""); setTouched({}); reset();
  };

  // Already signed in (including a returning Google redirect): skip the login page.
  if (session) return <Navigate to={next} replace />;
  if (authLoading) return <div className="page-loader"><LoaderCircle className="spin" /> Loading Backlink Generator…</div>;

  return (
    <div className="auth-page">
      <aside className="auth-visual" aria-hidden="true">
        <div className="auth-visual-glow" />
        <div className="auth-orbit">
          <span className="auth-node n1"><Link2 size={18} /></span>
          <span className="auth-node n2"><Globe size={18} /></span>
          <span className="auth-node n3"><Activity size={18} /></span>
          <span className="auth-node n4"><Sparkles size={18} /></span>
          <span className="auth-core"><Link2 size={34} /></span>
        </div>
        <div className="auth-visual-copy">
          <h2>Every link, discovered.</h2>
          <p>Generate public discovery backlinks and watch them go live in real time.</p>
        </div>
      </aside>
      <div className="auth-panel">
      <div className="auth-brand"><Logo /><ThemeButton /></div>
      <div className="auth-card">
        <h1>{signup ? "Create your account" : "Welcome back"}</h1>
        <p>{signup ? "Start generating discovery links in minutes." : "Sign in to continue to your generator."}</p>
        <Button type="button" variant="secondary" className="full google-button" onClick={google} disabled={busy}>
          <GoogleLogo /> Continue with Google
        </Button>
        <div className="divider"><span>or continue with email</span></div>
        {method === "password" ? (
          <form onSubmit={submit} noValidate>
            <label>Email address<input type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} onBlur={blur("email")} aria-invalid={!!show("email")} placeholder="you@company.com" />{show("email") && <span className="field-error">{show("email")}</span>}</label>
            <label>Password<input type="password" autoComplete={signup ? "new-password" : "current-password"} value={password} onChange={e => setPassword(e.target.value)} onBlur={blur("password")} aria-invalid={!!show("password")} placeholder={signup ? "8+ characters, letters and numbers" : "Your password"} />{show("password") && <span className="field-error">{show("password")}</span>}</label>
            {signup && <label>Confirm password<input type="password" autoComplete="new-password" value={confirm} onChange={e => setConfirm(e.target.value)} onBlur={blur("confirm")} aria-invalid={!!show("confirm")} placeholder="Re-enter your password" />{show("confirm") && <span className="field-error">{show("confirm")}</span>}</label>}
            {error && <div className="form-message">{error}</div>}
            {notice && <div className="form-message">{notice}</div>}
            <Button className="full" disabled={busy}>{busy && <LoaderCircle className="spin" />} {signup ? "Create account" : "Sign in"} <ArrowRight size={17} /></Button>
          </form>
        ) : !otpSent ? (
          <form onSubmit={sendOtp} noValidate>
            <label>Email address<input type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} onBlur={blur("email")} aria-invalid={!!show("email")} placeholder="you@company.com" />{show("email") && <span className="field-error">{show("email")}</span>}</label>
            {error && <div className="form-message">{error}</div>}
            <Button className="full" disabled={busy || cooldown > 0}>{busy && <LoaderCircle className="spin" />} {cooldown > 0 ? `Try again in ${cooldown}s` : "Email me a code"} <ArrowRight size={17} /></Button>
          </form>
        ) : (
          <form onSubmit={verifyOtp} noValidate>
            <label>Verification code<input inputMode="numeric" autoComplete="one-time-code" value={code} onChange={e => setCode(e.target.value.replace(/\D/g, "").slice(0, 8))} onBlur={blur("code")} aria-invalid={!!show("code")} placeholder="Enter the code from your email" />{show("code") && <span className="field-error">{show("code")}</span>}</label>
            {error && <div className="form-message">{error}</div>}
            {notice && <div className="form-message">{notice}</div>}
            <Button className="full" disabled={busy}>{busy && <LoaderCircle className="spin" />} Verify and sign in <ArrowRight size={17} /></Button>
            <p className="auth-switch"><button type="button" disabled={busy || cooldown > 0} onClick={() => sendOtp()}>{cooldown > 0 ? `Resend code in ${cooldown}s` : "Resend code"}</button></p>
          </form>
        )}
        <p className="auth-switch">
          <button type="button" onClick={() => switchMethod(method === "password" ? "otp" : "password")}>
            {method === "password" ? "Sign in with a one-time code instead" : "Use a password instead"}
          </button>
        </p>
        {method === "password" && (
          <p className="auth-switch">{signup ? "Already have an account?" : "New to Backlink Generator?"} <button type="button" onClick={() => { setSignup(!signup); setTouched({}); setConfirm(""); reset(); }}>{signup ? "Sign in" : "Create one"}</button></p>
        )}
        <small>By continuing, you agree to our Terms and Privacy Policy.</small>
      </div>
      </div>
    </div>
  );
}

function RequireAuth({ children, pro = false }: { children: ReactNode; pro?: boolean }) {
  const { session, profile, loading } = useAuth();
  if (loading) return <div className="page-loader"><LoaderCircle className="spin" /> Loading Backlink Generator…</div>;
  if (!session) return <Navigate to="/login" replace />;
  if (pro && profile?.plan !== "pro") return <Navigate to="/pricing" replace />;
  return children;
}

type RazorpayResponse = { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string };
type RazorpayInstance = { open: () => void; on: (event: string, handler: (response: { error?: { description?: string } }) => void) => void };
declare global { interface Window { Razorpay?: new (options: Record<string, unknown>) => RazorpayInstance } }

function loadRazorpayScript() {
  return new Promise<void>((resolve, reject) => {
    if (window.Razorpay) return resolve();
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Could not load the payment window. Check your connection and try again."));
    document.body.appendChild(script);
  });
}

// Opens Razorpay checkout as a popup on this page. Resolves "paid" after the server
// has verified the payment, or "dismissed" if the buyer closed the popup.
async function payWithRazorpay(tier: Tier, period: "monthly" | "yearly" | "trial"): Promise<"paid" | "dismissed"> {
  const [order] = await Promise.all([
    api<{ orderId: string; keyId: string; amount: number; currency: string; description: string; email: string }>("/create-checkout", { method: "POST", body: JSON.stringify({ tier, period }) }),
    loadRazorpayScript(),
  ]);
  return new Promise((resolve, reject) => {
    const checkout = new window.Razorpay!({
      key: order.keyId,
      order_id: order.orderId,
      amount: order.amount,
      currency: order.currency,
      name: "Backlink Generator",
      description: order.description,
      prefill: { email: order.email },
      theme: { color: "#6047f5" },
      handler: async (response: RazorpayResponse) => {
        try {
          await api("/razorpay/verify", { method: "POST", body: JSON.stringify(response) });
          resolve("paid");
        } catch (cause) { reject(cause); }
      },
      modal: { ondismiss: () => resolve("dismissed") },
    });
    checkout.on("payment.failed", response => reject(new Error(response.error?.description || "The payment failed. You have not been charged.")));
    checkout.open();
  });
}

// Lets any button inside the dashboard open the upgrade popup.
const UpgradeContext = createContext<() => void>(() => undefined);
const useUpgrade = () => useContext(UpgradeContext);

const TIER_PERKS: Record<Tier, string[]> = {
  mid: [`Up to ${MID_LINKS_LABEL} links per run (free gets ${FREE_LINKS})`, "Unlimited runs, 3× faster", "YouTube backlink mode", "Saved sites with weekly runs"],
  pro: [`Every link: the full ${LIBRARY_LABEL} library`, "Unlimited runs, 3× faster", "YouTube backlink mode", "Saved sites, weekly runs + progress emails"],
};

// A real person behind the site, with ways to reach them. Hidden until FOUNDER.name is set in src/lib/site.ts.
function FounderNote() {
  if (!FOUNDER.name) return null;
  return (
    <div className="founder-note">
      {FOUNDER.photo ? <img src={FOUNDER.photo} alt={FOUNDER.name} width={44} height={44} /> : <span>{FOUNDER.name.replace(/^the /i, "")[0]?.toUpperCase()}</span>}
      <div>
        <strong>Built and run by {FOUNDER.name}{FOUNDER.city ? ` in ${FOUNDER.city}` : ""}</strong>
        <small>{FOUNDER.role ? `${FOUNDER.role} · ` : ""}Questions before you buy? <a href={SUPPORT_PHONE_HREF}>{SUPPORT_PHONE}</a> or <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a></small>
      </div>
    </div>
  );
}

export function UpgradeModal({ onClose, title, copy }: { onClose: () => void; title?: string; copy?: string }) {
  const { session, profile } = useAuth();
  const navigate = useNavigate();
  const current = planKey(profile);
  // Pro Ranker members only extend Pro Ranker; everyone else starts on the bigger plan.
  const [tier, setTier] = useState<Tier>(current === "mid" ? "mid" : "pro");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const isPaid = current !== "free";

  const checkout = async (period: "monthly" | "yearly" | "trial") => {
    if (!session) {
      try { localStorage.setItem("linkpulse-upgrade-intent", "1"); } catch { /* Storage can be blocked. */ }
      onClose();
      return navigate("/login?mode=signup");
    }
    setBusy(period); setError("");
    try {
      if ((await payWithRazorpay(period === "trial" ? "mid" : tier, period)) === "paid") {
        window.location.assign("/account?payment=success");
        return;
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Checkout unavailable. Please try again.");
    }
    setBusy("");
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const plan = PLANS[tier];
  const saving = plan.monthly * 12 - plan.yearly;
  const options = [
    { period: "monthly" as const, name: `${plan.name} Monthly`, price: plan.monthly, suffix: "/ 30 days", note: "One-time payment, no auto-renewal" },
    { period: "yearly" as const, name: `${plan.name} Yearly`, price: plan.yearly, suffix: "/ 365 days", note: `≈ ₹${Math.round(plan.yearly / 12)}/month · save ₹${saving.toLocaleString("en-IN")}`, best: true },
  ];
  const tiers: Tier[] = current === "pro" ? ["pro"] : ["mid", "pro"];

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="completion-modal upgrade-modal" role="dialog" aria-modal="true" aria-labelledby="upgrade-title">
        <Button variant="ghost" className="modal-close" onClick={onClose} aria-label="Close"><X /></Button>
        <div className="upgrade-hero">
          <div className="upgrade-hero-top"><span className="completion-icon"><Crown /></span></div>
          <h2 id="upgrade-title">{title ?? (isPaid ? `Extend or upgrade your ${planName(profile)} plan` : "Choose your plan")}</h2>
          <p>{copy ?? "More links per run, YouTube mode, unlimited runs, saved sites with weekly runs, and unlimited website audits with PDF reports."}{isPaid && profile?.pro_until ? ` Your plan runs until ${new Date(profile.pro_until).toLocaleDateString()}; new time is added on top.` : ""}</p>
        </div>
        {tiers.length > 1 && (
          <div className="segmented upgrade-tiers" role="group" aria-label="Plan">
            {tiers.map(key => <button key={key} type="button" className={tier === key ? "active" : ""} onClick={() => setTier(key)}>{PLANS[key].name}<small>{PLANS[key].links ? `${PLANS[key].links!.toLocaleString("en-IN")} links` : `${LIBRARY_LABEL} links`}</small></button>)}
          </div>
        )}
        <ul className="upgrade-perks">{TIER_PERKS[tier].map(perk => <li key={perk}><Check /> {perk}</li>)}</ul>
        <div className="upgrade-options">
          {options.map(option => (
            <button key={option.period} type="button" className={option.best ? "upgrade-option best" : "upgrade-option"} onClick={() => checkout(option.period)} disabled={!!busy}>
              {option.best && <em>BEST VALUE</em>}
              <strong>{option.name}</strong>
              <span className="upgrade-price">₹{option.price.toLocaleString("en-IN")} <small>{option.suffix}</small></span>
              <small>{option.note}</small>
              <span className="upgrade-cta">{busy === option.period ? <><LoaderCircle className="spin" /> Opening…</> : <>Get {option.period === "yearly" ? "1 year" : "30 days"} <ArrowRight /></>}</span>
            </button>
          ))}
        </div>
        {!isPaid && PLANS.mid.trial && (
          <button type="button" className="upgrade-trial" onClick={() => checkout("trial")} disabled={!!busy}>
            <span><Zap /></span>
            <div><strong>Not sure yet? Try {PLANS.mid.name} for {TRIAL_DAYS} days</strong><small>Just ₹{PLANS.mid.trial}, one time. Up to {MID_LINKS_LABEL} links per run, unlimited runs. First purchase only.</small></div>
            {busy === "trial" ? <LoaderCircle className="spin" /> : <strong className="upgrade-trial-price">₹{PLANS.mid.trial}</strong>}
          </button>
        )}
        {error && <div className="form-message">{error}</div>}
        <div className="upgrade-trust"><span><ShieldCheck /> Secure Razorpay checkout</span><span><CheckCircle2 /> One-time payment</span><span><Clock3 /> 7-day refund</span></div>
        <div className="upgrade-pay-methods" aria-label="Payment methods"><span>UPI</span><span>RuPay</span><span>Visa</span><span>Mastercard</span><span>Net banking</span><span>Wallets</span><em>Secured by Razorpay</em></div>
        <FounderNote />

        <div className="upgrade-after">
          <strong>What happens after you pay</strong>
          <ol>
            <li>Pay with UPI, card or net banking on Razorpay. Your plan turns on instantly.</li>
            <li>Run as many times as you like. Every site is saved with its links and SEO score.</li>
            <li>No auto-renewal. Not happy? Email us within 7 days of your first payment for a refund.</li>
          </ol>
          <small>Questions before you buy? <a href={`mailto:${BILLING_EMAIL}`}>{BILLING_EMAIL}</a> · <a href={SUPPORT_PHONE_HREF}>{SUPPORT_PHONE}</a> · <Link to="/refund-policy" onClick={onClose}>Refund policy</Link></small>
        </div>
      </section>
    </div>
  );
}

function AppShell({ children }: { children: ReactNode }) {
  const { profile, session } = useAuth();
  // New accounts answer a few questions once; "Skip" counts as answered.
  const [onboardingClosed, setOnboardingClosed] = useState(false);
  // Read during render, before the generator consumes it: a run that starts by itself after
  // sign-up isn't interrupted; the questions wait for the next page.
  const [autoRun] = useState(() => { try { return JSON.parse(localStorage.getItem("linkpulse-hero-intent") || "{}").autoStart === true; } catch { return false; } });
  const pathname = usePathname();
  const needsOnboarding = !!session && !!profile && !session.user.user_metadata?.onboarding && !onboardingClosed && !(autoRun && pathname === "/generator");
  const [open, setOpen] = useState(false);
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const location = useLocation();
  const navigate = useNavigate();
  useEffect(() => { setOpen(false); setMenuOpen(false); }, [location.pathname]);
  // Close the account menu on an outside click.
  useEffect(() => {
    if (!menuOpen) return;
    const close = (event: MouseEvent) => { if (!menuRef.current?.contains(event.target as Node)) setMenuOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [menuOpen]);
  const openUpgrade = () => { setOpen(false); setUpgradeOpen(true); };
  const upgradeLabel = planKey(profile) === "pro" ? "Extend plan" : planKey(profile) === "mid" ? "Upgrade plan" : "See plans";
  // A guest who picked a plan was sent to sign up first; reopen the plans once they're in.
  useEffect(() => {
    if (!profile || profile.plan === "pro") return;
    try {
      if (localStorage.getItem("linkpulse-upgrade-intent")) {
        localStorage.removeItem("linkpulse-upgrade-intent");
        setUpgradeOpen(true);
      }
    } catch { /* Storage can be blocked. */ }
  }, [profile]);
  const paid = profile?.plan === "pro";
  const runsToday = profile?.runs_today ?? 0;
  // Free accounts get one run ever (src/lib/server/tool-quota.ts); the server says if it's used.
  const [freeRunUsed, setFreeRunUsed] = useState(false);
  useEffect(() => {
    if (!profile || paid) return;
    api<Usage>("/get-templates").then(usage => setFreeRunUsed(usage.remaining === 0)).catch(() => undefined);
  }, [profile?.id, paid, location.pathname]);
  const signOut = async () => { setMenuOpen(false); await supabase.auth.signOut(); navigate("/"); };
  return (
    <UpgradeContext.Provider value={openUpgrade}>
    <div className="app-shell dash-shell">
      <div className="dash-ambient" aria-hidden="true" />
      <aside className={open ? "sidebar dash-sidebar open" : "sidebar dash-sidebar"}>
        <div className="sidebar-head"><div className="dash-brand"><Logo /><small>Dashboard</small></div><Button variant="ghost" className="sidebar-close" onClick={() => setOpen(false)}><X /></Button></div>
        <nav className="dash-nav">
          <NavLink to="/dashboard"><LayoutDashboard /> Overview</NavLink>
          <NavLink to="/generator"><Zap /> Generator</NavLink>
          <NavLink to="/sites"><Globe /> My sites</NavLink>
          <NavLink to="/analytics"><BarChart3 /> Analytics</NavLink>
          <NavLink to="/history"><HistoryIcon /> History</NavLink>
          <a href="#upgrade" onClick={event => { event.preventDefault(); openUpgrade(); }}><Crown /> {upgradeLabel}</a>
          <NavLink to="/account"><UserRound /> Account</NavLink>
        </nav>
        <div className="dash-plan-card">
          <div className="dash-plan-row"><span>Plan</span><Badge plan={planKey(profile)} /></div>
          <div className="dash-plan-usage"><span>{paid ? "Today" : "Free run"}</span><strong>{paid ? `${runsToday} runs · unlimited` : freeRunUsed ? "Used" : "1 ready to use"}</strong></div>
          {paid && profile?.pro_until && <small>Active until {new Date(profile.pro_until).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}</small>}
          {planKey(profile) !== "pro" && <Button type="button" variant="gold" className="full" onClick={openUpgrade}><Sparkles size={15} /> {planKey(profile) === "mid" ? "Unlock every link" : `Get up to ${LIBRARY_LABEL} links`}</Button>}
          {planKey(profile) === "pro" && <Button type="button" variant="secondary" className="full" onClick={openUpgrade}><Crown size={15} /> Extend plan</Button>}
        </div>
      </aside>
      <div className="app-main">
        <header className="app-header">
          <Button variant="ghost" className="menu-button app-menu" onClick={() => setOpen(true)}><Menu /></Button>
          <div><strong>{pageTitle(location.pathname)}</strong><span>Turn public lookup pages into discovery signals</span></div>
          <div>
            <ThemeButton />
            {!paid && <Button type="button" variant="gold" className="header-upgrade" onClick={openUpgrade}><Crown size={15} /> Upgrade</Button>}
            <div className="dash-profile" ref={menuRef}>
              <button type="button" className="dash-profile-button" onClick={() => setMenuOpen(!menuOpen)} aria-expanded={menuOpen} aria-label="Account menu">
                <span className="dash-avatar">{profile?.email?.[0]?.toUpperCase()}</span>
                <span className="dash-profile-text"><strong>{profile?.email?.split("@")[0]}</strong><small>{planName(profile)} plan</small></span>
                <ChevronDown className={menuOpen ? "open" : ""} />
              </button>
              {menuOpen && (
                <div className="dash-menu" role="menu">
                  <div className="dash-menu-head"><strong>{profile?.email?.split("@")[0]}</strong><small>{profile?.email}</small></div>
                  <Link to="/dashboard" role="menuitem"><LayoutDashboard /> Overview</Link>
                  <Link to="/account" role="menuitem"><UserRound /> Account</Link>
                  <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); openUpgrade(); }}><Crown /> Plans & billing</button>
                  <hr />
                  <button type="button" role="menuitem" className="danger" onClick={signOut}><LogOut /> Sign out</button>
                </div>
              )}
            </div>
          </div>
        </header>
        <main className="app-content">{children}</main>
      </div>
      {open && <button className="sidebar-scrim" onClick={() => setOpen(false)} aria-label="Close sidebar" />}
      {upgradeOpen && <UpgradeModal onClose={() => setUpgradeOpen(false)} />}
      {needsOnboarding && !upgradeOpen && <Onboarding onDone={() => setOnboardingClosed(true)} />}
    </div>
    </UpgradeContext.Provider>
  );
}

function pageTitle(path: string) {
  if (path.includes("history")) return "Run history";
  if (path.includes("sites")) return "My sites";
  if (path.includes("analytics")) return "Analytics";
  if (path.includes("pricing")) return "Plans & pricing";
  if (path.includes("account")) return "Account";
  if (path.includes("admin")) return "Admin";
  if (path === "/dashboard") return "Overview";
  return "Backlink generator";
}

function Generator() {
  const { profile, session, refresh, loading: authLoading } = useAuth();
  const pro = profile?.plan === "pro";
  const [type, setType] = useState<"website" | "youtube">("website");
  const [url, setUrl] = useState("");
  const [keyword, setKeyword] = useState("");
  const [category, setCategory] = useState("");
  const [mode, setMode] = useState<"iframe" | "tab">("iframe");
  const [speed, setSpeed] = useState("normal");
  const [shuffle, setShuffle] = useState(true);
  const [status, setStatus] = useState<"idle" | "running" | "paused" | "finished">("idle");
  const [links, setLinks] = useState<string[]>([]);
  const [ranks, setRanks] = useState<(number | null)[]>([]);
  const [results, setResults] = useState<Result[]>([]);
  const [error, setError] = useState("");
  const [elapsed, setElapsed] = useState(0);
  const [usage, setUsage] = useState<Usage | null>(null);
  const [gate, setGate] = useState(false);
  const [signIn, setSignIn] = useState(false);
  const [available, setAvailable] = useState(0);
  // Paid plans pick how many links a run uses (0 = the plan maximum).
  const [runSize, setRunSize] = useState(5000);
  // Paid runs load several links at once in background frames; tab mode stays one at a time.
  const parallel = pro && mode === "iframe" ? 5 : 1;
  // The saved run behind this session. offset = links it had already sent
  // before this session (non-zero when resuming); results hold only this session's.
  const [runId, setRunId] = useState<string | null>(null);
  const [offset, setOffset] = useState(0);
  const [unfinished, setUnfinished] = useState<RunSummary[]>([]);
  const savedDone = useRef(0);
  const openUpgrade = useUpgrade();
  const timer = useRef<number | null>(null);
  const started = useRef(0);
  const popup = useRef<Window | null>(null);
  const autoStart = useRef(false);
  const autoStarted = useRef(false);

  useEffect(() => {
    try {
      const intent = JSON.parse(localStorage.getItem("linkpulse-hero-intent") || "{}");
      const saved = JSON.parse(localStorage.getItem("linkpulse-settings") || "{}");
      if (intent.url) {
        setUrl(intent.url);
        setKeyword(intent.keyword || "");
        setCategory(intent.category || "");
        setMode("iframe");
        autoStart.current = intent.autoStart === true;
        localStorage.removeItem("linkpulse-hero-intent");
      } else if (saved.url) setUrl(saved.url);
      if (saved.mode) setMode(saved.mode);
      if (saved.speed) setSpeed(saved.speed);
      if (typeof saved.runSize === "number") setRunSize(saved.runSize);
      if (typeof saved.shuffle === "boolean") setShuffle(saved.shuffle);
    } catch { /* Ignore inaccessible or malformed local storage. */ }
  }, []);

  useEffect(() => {
    try { localStorage.setItem("linkpulse-settings", JSON.stringify({ url, mode, speed, shuffle, runSize })); } catch { /* Storage can be blocked. */ }
  }, [url, mode, speed, shuffle, runSize]);

  // Unfinished runs that can be resumed, shown above the form.
  const loadUnfinished = () => { if (session) api<{ runs: RunSummary[] }>("/runs?unfinished=1").then(data => setUnfinished(data.runs)).catch(() => undefined); };
  useEffect(() => { if (status === "idle" || status === "finished") loadUnfinished(); }, [session?.access_token, status]);

  // Runs left, counted on the server per account, device and IP.
  useEffect(() => {
    api<Usage>("/get-templates").then(setUsage).catch(() => undefined);
  }, [session?.access_token, profile?.plan]);

  // The free run is used: show the plans.
  const blockedByLimit = () => setGate(true);
  // Guests sign in first. The URL they typed is kept, and the run starts on its own after login.
  const askToSignIn = () => {
    try { localStorage.setItem("linkpulse-hero-intent", JSON.stringify({ url, keyword, category, autoStart: true })); } catch { /* Storage can be blocked. */ }
    setSignIn(true);
  };

  const validate = () => {
    try {
      const parsed = new URL(url);
      if (!["http:", "https:"].includes(parsed.protocol)) throw new Error();
      if (type === "youtube" && !(parsed.hostname.includes("youtube.com") && parsed.searchParams.get("v") || parsed.hostname === "youtu.be" && parsed.pathname.length > 1)) {
        return "Use a valid YouTube watch or youtu.be link.";
      }
      return "";
    } catch { return "Enter a complete URL beginning with http:// or https://."; }
  };

  // Saves how far the run has got, so it can be resumed later. keepalive lets
  // the save finish while the tab is closing.
  const saveProgress = (state: "running" | "paused" | "stopped", done: number, keepalive = false) => {
    if (!runId) return;
    savedDone.current = done;
    api(`/runs/${runId}`, { method: "PATCH", body: JSON.stringify({ done, status: state }), keepalive }).catch(() => undefined);
  };

  const startRun = (data: { links: string[]; ranks?: (number | null)[]; available: number; runId?: string | null; offset?: number }) => {
    setLinks(data.links);
    setRanks(data.ranks ?? []);
    setAvailable(data.available);
    setRunId(data.runId ?? null);
    setOffset(data.offset ?? 0);
    savedDone.current = data.offset ?? 0;
    setResults([]);
    started.current = Date.now();
    setElapsed(0);
    setStatus("running");
  };

  const resumeRun = async (id: string) => {
    setError("");
    try {
      const data = await api<{ links: string[]; ranks: (number | null)[]; available: number; runId: string; offset: number; targetUrl: string; type: "website" | "youtube" }>("/get-templates", { method: "POST", body: JSON.stringify({ resumeRunId: id }) });
      setUrl(data.targetUrl);
      setType(data.type);
      setUnfinished(list => list.filter(run => run.id !== id));
      startRun(data);
    } catch (cause) {
      if ((cause as { status?: number }).status === 402) return openUpgrade();
      setError(cause instanceof Error ? cause.message : "Could not resume this run.");
      loadUnfinished();
    }
  };

  // "Resume" pressed on the History page.
  useEffect(() => {
    if (authLoading || !session) return;
    try {
      const id = localStorage.getItem("linkpulse-resume-run");
      if (id) { localStorage.removeItem("linkpulse-resume-run"); resumeRun(id); }
    } catch { /* Storage can be blocked. */ }
  }, [authLoading, session?.access_token]);

  const generate = async () => {
    const validation = validate();
    if (validation) return setError(validation);
    if (type === "youtube" && !pro) return setError("YouTube mode is available on Mid Ranker and Pro Ranker.");
    if (!session) return askToSignIn();
    if (!pro && usage?.remaining === 0) return blockedByLimit();
    setError("");
    setResults([]);
    try {
      const data = await api<{ links: string[]; ranks?: (number | null)[]; available: number; usage?: Usage; runId?: string | null }>("/get-templates", {
        method: "POST",
        body: JSON.stringify({ targetUrl: url, type, shuffle, keyword, siteCategory: category, limit: pro ? runSize : undefined }),
      });
      if (!data.links.length) throw new Error("No active templates are available.");
      if (data.usage) setUsage(data.usage);
      if (session) refresh();
      startRun(data);
    } catch (cause) {
      if ((cause as { status?: number }).status === 401) return askToSignIn();
      if ((cause as { status?: number }).status === 402) {
        api<Usage>("/get-templates").then(setUsage).catch(() => undefined);
        return blockedByLimit();
      }
      setError(cause instanceof Error ? cause.message : "Could not start this run.");
    }
  };

  useEffect(() => {
    // Wait for the session to load, so a user returning from sign-in isn't asked again.
    if (autoStart.current && !autoStarted.current && url && !authLoading) {
      autoStarted.current = true;
      generate();
    }
  }, [url, authLoading]);

  useEffect(() => {
    if (status !== "running" || results.length >= links.length) return;
    const delay = speed === "slow" ? 3000 : speed === "fast" ? 800 : 1500;
    timer.current = window.setTimeout(() => {
      const time = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
      if (mode === "tab") popup.current = window.open(links[results.length], "linkpulse-reusable-tab");
      setResults(current => {
        const batch = links.slice(current.length, current.length + parallel).map((next, i) => ({ id: offset + current.length + i + 1, url: next, domain: new URL(next).hostname.replace("www.", ""), rank: ranks[current.length + i] ?? null, status: "sent" as const, time }));
        return [...current, ...batch];
      });
      setElapsed(Math.floor((Date.now() - started.current) / 1000));
    }, delay);
    return () => { if (timer.current) window.clearTimeout(timer.current); };
  }, [status, results, links, ranks, speed, mode, parallel, offset]);

  // Save progress every 25 links.
  useEffect(() => {
    if (status === "running" && offset + results.length - savedDone.current >= 25) saveProgress("running", offset + results.length);
  }, [results.length, status]);

  // Closing or leaving the tab pauses the run where it is.
  const live = useRef({ runId, done: 0, status });
  live.current = { runId, done: offset + results.length, status };
  useEffect(() => {
    const onHide = () => {
      const { runId: id, done, status: state } = live.current;
      if (id && (state === "running" || state === "paused")) api(`/runs/${id}`, { method: "PATCH", body: JSON.stringify({ done, status: "paused" }), keepalive: true }).catch(() => undefined);
    };
    window.addEventListener("pagehide", onHide);
    return () => { window.removeEventListener("pagehide", onHide); onHide(); };
  }, []);

  useEffect(() => {
    if (status === "running" && links.length && results.length === links.length) {
      setStatus("finished");
      if (session && runId) {
        api(`/runs/${runId}`, { method: "PATCH", body: JSON.stringify({ done: offset + links.length, status: "running" }) }).then(refresh).catch(() => undefined);
      } else if (session) {
        api("/runs", { method: "POST", body: JSON.stringify({ targetUrl: url, type, linksTotal: links.length, linksSuccess: results.filter(r => r.status === "sent").length }) }).then(refresh).catch(() => undefined);
      }
    }
  }, [results.length, links.length, status, session]);

  const pause = () => { setStatus("paused"); saveProgress("paused", offset + results.length); };
  const stop = () => {
    if (results.length < links.length) saveProgress("stopped", offset + results.length);
    setStatus("finished");
    if (popup.current && !popup.current.closed) popup.current.close();
  };

  // Totals for the whole run, including links sent before a resume.
  const done = offset + results.length;
  const total = offset + links.length;
  const progress = total ? Math.round((done / total) * 100) : 0;
  const remaining = Math.max(total - done, 0);
  const perItem = (speed === "slow" ? 3 : speed === "fast" ? .8 : 1.5) / parallel;
  // The links loading right now: one in the free plan, a batch of PARALLEL on paid plans.
  const loadingNow = mode === "iframe" ? (results.length < links.length ? links.slice(results.length, results.length + parallel) : results.slice(-parallel).map(r => r.url)) : [];
  const maxRun = planKey(profile) === "mid" ? PLANS.mid.links! : null;
  const runSizes = [1000, 5000, 25000, 50000, 0].filter(size => size === 0 ? !maxRun : size <= (maxRun ?? Infinity));
  const runsLeft = usage?.remaining ?? 1;

  return (
    <div className="dashboard-stack">
      <div className="dashboard-intro">
        <div><h1>Generate discovery backlinks</h1><p>{pro ? (planKey(profile) === "mid" ? `Unlimited runs with up to ${MID_LINKS_LABEL} links each. Every site you run is saved under My sites.` : `Unlimited runs across the full ${LIBRARY_LABEL} link library. Every site you run is saved under My sites.`) : session ? `Your first run of ${FREE_LINKS} links is free. After that, Mid Ranker and Pro Ranker give unlimited runs with far more links.` : `Sign in free to get your first ${FREE_LINKS} backlinks. After that, Mid Ranker and Pro Ranker give unlimited runs with far more links.`}</p></div>
        {!pro && <div className="runs-left"><span><Zap size={17} /></span><div><strong>{runsLeft ? "1 free run" : "Free run used"}</strong><small>{!runsLeft ? <button type="button" className="link-button" onClick={() => setGate(true)}>See Pro plans</button> : session ? "Ready to use" : <button type="button" className="link-button" onClick={askToSignIn}>Sign in to start</button>}</small></div></div>}
      </div>

      {status !== "running" && status !== "paused" && unfinished.length > 0 && (
        <section className="panel resume-panel">
          <div className="resume-head"><HistoryIcon /><strong>Unfinished runs</strong><small>Pick up where you left off. Links already sent are not repeated.</small></div>
          {unfinished.slice(0, 3).map(run => (
            <div className="resume-row" key={run.id}>
              <div><strong>{run.target_url}</strong><small>{run.links_success.toLocaleString()} added · {run.left.toLocaleString()} left · {new Date(run.updated_at).toLocaleString()}</small><i className="progress-track"><span style={{ width: `${Math.round((run.links_success / Math.max(1, run.links_total)) * 100)}%` }} /></i></div>
              <Button variant="secondary" onClick={() => resumeRun(run.id)}><Play /> Resume</Button>
            </div>
          ))}
        </section>
      )}

      <section className="panel generator-panel">
        <div className="tabs">
          <button className={type === "website" ? "active" : ""} onClick={() => setType("website")}><Globe2 /> Website</button>
          <button className={type === "youtube" ? "active" : ""} onClick={() => pro ? setType("youtube") : setError("Upgrade to Mid Ranker or Pro Ranker to unlock YouTube mode.")}><Youtube /> YouTube video {!pro && <span><LockKeyhole size={12} /> PRO</span>}</button>
        </div>
        <div className="url-row">
          <div className="url-field"><Globe2 /><input value={url} onChange={e => setUrl(e.target.value)} placeholder={type === "youtube" ? "https://youtube.com/watch?v=..." : "https://yourwebsite.com"} aria-label="Target URL" /></div>
          <Button className="generate-button" onClick={generate} disabled={status === "running" || status === "paused"}><Sparkles /> Generate backlinks</Button>
        </div>
        {error && <div className="inline-error"><CircleHelp /> {error}</div>}
        <div className="options-grid">
          <fieldset><legend>Loading mode</legend><label className={mode === "iframe" ? "option active" : "option"}><input type="radio" checked={mode === "iframe"} onChange={() => setMode("iframe")} /><span><LayoutDashboard /></span><div><strong>In this page</strong><small>Loads in the background</small></div></label><label className={mode === "tab" ? "option active" : "option"}><input type="radio" checked={mode === "tab"} onChange={() => setMode("tab")} /><span><ExternalLink /></span><div><strong>Reusable tab</strong><small>One named browser tab</small></div></label></fieldset>
          <fieldset><legend>Speed</legend><div className="segmented">{[["slow", "Slow", "3s"], ["normal", "Normal", "1.5s"], ["fast", "Fast", "0.8s"]].map(([value, label, sub]) => <button key={value} className={speed === value ? "active" : ""} onClick={() => value === "fast" && !pro ? setError("Fast speed comes with Mid Ranker and Pro Ranker.") : setSpeed(value)}>{label}<small>{sub} {value === "fast" && !pro && <LockKeyhole size={10} />}</small></button>)}</div></fieldset>
          {pro && <fieldset><legend>Run size</legend><select className="run-size" value={runSize} onChange={e => setRunSize(Number(e.target.value))} aria-label="Links per run">{runSizes.map(size => <option key={size} value={size}>{size ? `${size.toLocaleString("en-IN")} links` : `All links (${LIBRARY_LABEL})`}</option>)}</select></fieldset>}
          <fieldset><legend>Order</legend><label className="toggle-row"><span><Shuffle /> Shuffle links<small>Vary the order each run</small></span><input type="checkbox" checked={shuffle} onChange={e => setShuffle(e.target.checked)} /><i /></label></fieldset>
        </div>
      </section>

      {(status !== "idle" || results.length > 0) && (
        <section className="panel progress-panel">
          <div className="panel-title"><div><span className={`run-state ${status}`} /> <strong>{status === "finished" ? "Run complete" : status === "paused" ? "Run paused" : "Generating backlinks"}</strong></div><div className="run-controls">{status === "running" && <Button variant="secondary" onClick={pause}><Pause /> Pause</Button>}{status === "paused" && <Button variant="secondary" onClick={() => setStatus("running")}><Play /> Resume</Button>}{status !== "finished" && <Button variant="ghost" onClick={stop}><Square /> Stop</Button>}</div></div>
          <div className="progress-meta"><div><strong>{done.toLocaleString()} <span>/ {total.toLocaleString()} links</span></strong><small>{progress}% complete{offset ? ` · resumed at ${offset.toLocaleString()}` : ""}</small></div><div><span>Elapsed <strong>{formatTime(elapsed)}</strong></span><span>ETA <strong>{formatTime(Math.round(remaining * perItem))}</strong></span></div></div>
          <div className="progress-track"><span style={{ width: `${progress}%` }} /></div>
          <div className="stat-strip"><div><CheckCircle2 /><span>Sent<strong>{results.filter(r => r.status === "sent").length}</strong></span></div><div><XCircle /><span>Failed<strong>{results.filter(r => r.status === "failed").length}</strong></span></div><div><Clock3 /><span>Remaining<strong>{remaining.toLocaleString()}</strong></span></div></div>
          {status === "finished" && remaining > 0 && runId && <div className="run-saved"><HistoryIcon /> Run saved at {done.toLocaleString()} of {total.toLocaleString()} links. <button type="button" className="link-button" onClick={() => resumeRun(runId)}>Resume now</button> or later from History.</div>}
          <div className="live-grid">
            {/* Each destination is requested in an off-screen frame; the activity log below records it. */}
            {loadingNow.map(link => <iframe className="background-loader" key={link} src={link} title="Backlink destination loading in the background" aria-hidden="true" tabIndex={-1} sandbox="allow-scripts allow-same-origin" />)}
            <div className="log-card"><div className="log-head"><strong>Live activity</strong><span>{results.length} events</span></div><div className="log-list">{results.length === 0 && <div className="empty-log"><LoaderCircle className="spin" /> Waiting for the first link…</div>}{[...results].reverse().map(row => <div className="log-row" key={row.id}><span className={`status-icon ${row.status === "sent" ? "success" : "failed"}`}>{row.status === "sent" ? <Check /> : <X />}</span><div><strong>{row.domain} <RankBadge rank={row.rank} /></strong><a href={row.url} target="_blank" rel="noreferrer">{row.url}</a></div><time>{row.time}</time></div>)}</div></div>
          </div>
        </section>
      )}

      {status === "finished" && !pro && <div className="upgrade-banner"><span><Crown /></span><div><strong>You generated {results.length} of {available} available links</strong><p>Unlock the remaining {Math.max(available - results.length, 0)} with Mid Ranker or Pro Ranker, plus YouTube mode, unlimited runs and weekly runs for your sites.</p></div><Link className="button button-gold" to="/pricing">See plans <ArrowRight /></Link></div>}

      {results.length > 0 && <Results results={results} target={url} autoVerify={status === "finished"} />}
      {status === "finished" && !pro && results.length >= 100 && <CompletionModal results={results} url={url} available={available} />}
      {signIn && <SignInGate title="Sign in to get 100 free backlinks" copy="Create your free account to start. Your first run of 100 links begins as soon as you're in, with the URL you entered." next="/generator" onClose={() => setSignIn(false)} />}
      {gate && <UpgradeModal title="You've used your free run" copy="Pick a plan to keep going: unlimited runs with far more links, YouTube mode, saved sites with weekly runs, and unlimited website audits with PDF reports." onClose={() => setGate(false)} />}
    </div>
  );
}

// Tranco popularity rank of the link's domain; lower is stronger.
function RankBadge({ rank }: { rank: number | null }) {
  if (!rank) return <span className="rank-badge unranked" title="Not in the top 1 million sites">Unranked</span>;
  const tier = rank <= 1000 ? "top" : rank <= 100_000 ? "high" : "mid";
  return <span className={`rank-badge ${tier}`} title={`#${rank.toLocaleString()} most popular website (Tranco)`}>#{rank.toLocaleString()}</span>;
}

function formatTime(seconds: number) {
  return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}

function downloadResults(results: Result[], kind: "csv" | "txt") {
  const content = kind === "csv"
    ? `status,rank,domain,url,time\n${results.map(row => `${row.status},${row.rank ?? ""},${row.domain},"${row.url}",${row.time}`).join("\n")}`
    : results.map(row => row.url).join("\n");
  const blob = new Blob([content], { type: "text/plain" });
  const anchor = document.createElement("a");
  anchor.href = URL.createObjectURL(blob);
  anchor.download = `backlink-generator-results.${kind}`;
  anchor.click();
  URL.revokeObjectURL(anchor.href);
}

// Shown after the free run: what the run did, what happens next, and what a paid run would add.
function CompletionModal({ results, url, available }: { results: Result[]; url: string; available: number }) {
  const openUpgrade = useUpgrade();
  const navigate = useNavigate();
  const [open, setOpen] = useState(true);
  if (!open) return null;
  const host = (() => { try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return "your site"; } })();
  const ranked = results.filter(r => r.rank).sort((a, b) => a.rank! - b.rank!);
  const top100k = ranked.filter(r => r.rank! <= 100_000).length;
  const strongest = [...new Set(ranked.map(r => r.domain))].slice(0, 3);
  const checkScore = () => {
    // The audit page runs this URL on its own for signed-in users (src/app/website-audit/audit-tool.tsx).
    try { localStorage.setItem("linkpulse-audit-intent", url); } catch { /* Storage can be blocked. */ }
    setOpen(false);
    navigate("/website-audit");
  };
  return (
    <div className="modal-backdrop" role="presentation">
      <section className="completion-modal completion-results" role="dialog" aria-modal="true" aria-labelledby="completion-title">
        <Button variant="ghost" className="modal-close" onClick={() => setOpen(false)} aria-label="Close"><X /></Button>
        <span className="completion-icon"><Sparkles /></span>
        <h2 id="completion-title">{results.length} public pages now point to {host}</h2>
        <p>Each one is a lookup or SEO page about your site. Search engines crawl these pages and follow the path to {host}, so it gets discovered sooner.</p>

        <div className="completion-proof">
          <div><strong>{results.length}</strong><small>links sent</small></div>
          <div><strong>{top100k}</strong><small>from top 100K sites</small></div>
          <div><strong>{ranked.length}</strong><small>from ranked sites</small></div>
        </div>
        {strongest.length > 0 && <p className="completion-strongest">Strongest sources: <strong>{strongest.join(", ")}</strong></p>}

        <ol className="completion-next">
          <li><strong>Next few days</strong><span>Google and Bing usually crawl pages like these within days to a few weeks.</span></li>
          <li><strong>Check your SEO score</strong><span>Your free website audit gives a score out of 100 and a list of fixes. <button type="button" className="link-button" onClick={checkScore}>Run it now</button></span></li>
          <li><strong>Keep it going</strong><span>One run is a start. Sites keep getting crawled when new links keep appearing every week.</span></li>
        </ol>

        <div className="completion-compare">
          <div><small>Free run</small><strong>{results.length}</strong><span>links, once</span></div>
          <div><small>{PLANS.mid.name}</small><strong>{Math.min(PLANS.mid.links!, available || PLANS.mid.links!).toLocaleString("en-IN")}</strong><span>links every run</span></div>
          <div className="best"><small>{PLANS.pro.name}</small><strong>{available > FREE_LINKS ? available.toLocaleString("en-IN") : LIBRARY_LABEL}</strong><span>links every run + weekly</span></div>
        </div>

        <Button type="button" variant="gold" className="button-large full" onClick={() => { setOpen(false); openUpgrade(); }}>Send more links to {host} (from ₹{PRICE_MONTHLY}) <Crown /></Button>
        <Button variant="secondary" className="full" onClick={() => downloadResults(results, "csv")}><Download /> Download your {results.length}-link CSV</Button>
        <small>One-time payment, no auto-renewal. 7-day refund on your first payment.</small>
      </section>
    </div>
  );
}

type LiveCheck = "live" | "unconfirmed" | "unreachable";
const LIVE_LABELS: Record<LiveCheck, string> = { live: "Live", unconfirmed: "Loaded", unreachable: "Can't check" };
const LIVE_HINTS: Record<LiveCheck, string> = {
  live: "The page loaded and shows your domain.",
  unconfirmed: "The page loaded, but your domain isn't in its HTML. Many lookup pages fill in with JavaScript, so open it to see.",
  unreachable: "The site blocked our check, failed or timed out. It may still work in your browser.",
};
// Links verified per run: a sample, so big paid runs don't fetch thousands of pages.
const VERIFY_SAMPLE = 100;
const VERIFY_BATCH = 20;

function Results({ results, target, autoVerify = false }: { results: Result[]; target: string; autoVerify?: boolean }) {
  const [query, setQuery] = useState("");
  const [checks, setChecks] = useState<Record<string, LiveCheck>>({});
  const [verifying, setVerifying] = useState(false);
  const [verifyError, setVerifyError] = useState("");
  const started = useRef(false);
  const filtered = results.filter(r => r.domain.includes(query.toLowerCase()));
  const download = (kind: "csv" | "txt") => {
    downloadResults(results, kind);
  };

  // Loads each lookup page on the server and looks for the user's domain in it.
  const verify = async () => {
    const sample = results.slice(0, VERIFY_SAMPLE).map(r => r.url);
    setVerifying(true); setVerifyError(""); setChecks({});
    try {
      for (let i = 0; i < sample.length; i += VERIFY_BATCH) {
        const data = await api<{ results: { url: string; status: LiveCheck }[] }>("/tools/verify-links", { method: "POST", body: JSON.stringify({ target, urls: sample.slice(i, i + VERIFY_BATCH) }) });
        setChecks(current => ({ ...current, ...Object.fromEntries(data.results.map(r => [r.url, r.status])) }));
      }
    } catch (cause) {
      setVerifyError(cause instanceof Error ? cause.message : "Could not check the links.");
    }
    setVerifying(false);
  };
  useEffect(() => {
    if (autoVerify && !started.current && results.length) { started.current = true; verify(); }
  }, [autoVerify, results.length]);

  const checked = Object.values(checks);
  const sampleSize = Math.min(results.length, VERIFY_SAMPLE);
  const sampleUrls = useMemo(() => new Set(results.slice(0, VERIFY_SAMPLE).map(r => r.url)), [results]);
  const targetHost = (() => { try { return new URL(target).hostname.replace(/^www\./, ""); } catch { return "your site"; } })();
  const count = (status: LiveCheck) => checked.filter(s => s === status).length;
  return (
    <section className="panel results-panel">
      <div className="results-head"><div><h2>Results</h2><p>{results.length} processed links ready to export.</p></div><div><Button variant="secondary" onClick={() => navigator.clipboard.writeText(results.map(r => r.url).join("\n"))}><Copy /> Copy all</Button><Button variant="secondary" onClick={() => download("csv")}><Download /> CSV</Button><Button variant="secondary" onClick={() => download("txt")}><FileDown /> TXT</Button></div></div>
      <div className="verify-bar">
        <span className="verify-icon"><ShieldCheck /></span>
        <div>
          {checked.length ? (
            <><strong>{count("live")} pages confirmed showing {targetHost}</strong><small>{checked.length} checked{results.length > VERIFY_SAMPLE ? ` (the first ${VERIFY_SAMPLE})` : ""} · {count("unconfirmed")} loaded without showing it in the HTML · {count("unreachable")} block automated checks but may still open in your browser</small></>
          ) : (
            <><strong>Verify your links</strong><small>We load each page and check that it shows your site, so you can see the proof yourself.</small></>
          )}
          {(verifying || checked.length > 0) && <i className="progress-track"><span style={{ width: `${(checked.length / Math.max(1, sampleSize)) * 100}%` }} /></i>}
          {verifyError && <small className="verify-error">{verifyError}</small>}
        </div>
        <Button variant="secondary" onClick={verify} disabled={verifying}>{verifying ? <><LoaderCircle className="spin" /> Checking {checked.length}/{sampleSize}…</> : <><RefreshCw /> {checked.length ? "Check again" : "Verify now"}</>}</Button>
      </div>
      <div className="results-layout">
        <div className="results-table-wrap">
          <div className="table-search"><Search /><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search domains…" /></div>
          <table><thead><tr><th>Status</th><th>Live check</th><th>Rank</th><th>Domain & URL</th><th>Time</th><th /></tr></thead><tbody>{filtered.map(row => { const live = checks[row.url]; return <tr key={row.id}><td><span className="status-pill"><Check /> Sent</span></td><td>{live ? <span className={`live-pill ${live}`} title={LIVE_HINTS[live]}>{LIVE_LABELS[live]}</span> : <span className="live-pill pending">{verifying && sampleUrls.has(row.url) ? "Checking…" : "–"}</span>}</td><td><RankBadge rank={row.rank} /></td><td><strong>{row.domain}</strong><a href={row.url} target="_blank" rel="noreferrer">{row.url}</a></td><td>{row.time}</td><td><Button variant="ghost" className="icon-button" onClick={() => navigator.clipboard.writeText(row.url)} aria-label={`Copy ${row.domain}`}><Copy /></Button></td></tr>; })}</tbody></table>
        </div>

      </div>
    </section>
  );
}

const PLAN_CARDS: { key: "free" | Tier; copy: string; features: string[] }[] = [
  { key: "free", copy: "For trying Backlink Generator once with a free account.", features: [`${FREE_LINKS} links, 1 free run`, "No credit card needed", "1 full website audit", "Website URLs", "CSV and TXT export"] },
  { key: "mid", copy: "For growing sites that want regular, bigger runs.", features: [`Up to ${MID_LINKS_LABEL} links per run`, "Unlimited runs", "YouTube backlinks", "Saved sites + weekly runs", "Growth chart and audit score tracking", "Unlimited website audits + PDF reports"] },
  { key: "pro", copy: "Every link in the library on every run. The best value for serious growth.", features: [`Every link: the full ${LIBRARY_LABEL} library`, "Unlimited runs", "YouTube backlinks", "Saved sites + weekly runs", "Weekly progress email", "Unlimited website audits + PDF reports"] },
];

function Pricing() {
  const { session } = useAuth();
  const navigate = useNavigate();
  const [period, setPeriod] = useState<"monthly" | "yearly">("monthly");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const checkout = async (key: "free" | Tier | "trial") => {
    if (key === "free") return navigate("/generator");
    if (!session) return navigate("/login");
    setBusy(key); setError("");
    try {
      if ((await payWithRazorpay(key === "trial" ? "mid" : key, key === "trial" ? "trial" : period)) === "paid") { window.location.assign("/account?payment=success"); return; }
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Checkout unavailable."); }
    setBusy("");
  };
  const yes = "Yes";
  return (
    <div className="pricing-page">
      <section className="pricing-hero"><span className="eyebrow"><Crown /> PRICING</span><h1>A simple plan for every stage.</h1><p>Start free, then pick Mid Ranker or Pro Ranker for more links, YouTube mode, unlimited runs and weekly runs for your sites.</p>
        <div className="segmented pricing-period" role="group" aria-label="Billing period">
          <button className={period === "monthly" ? "active" : ""} onClick={() => setPeriod("monthly")}>Monthly<small>30 days</small></button>
          <button className={period === "yearly" ? "active" : ""} onClick={() => setPeriod("yearly")}>Yearly<small>save up to {Math.round((1 - PLANS.pro.yearly / (PLANS.pro.monthly * 12)) * 100)}%</small></button>
        </div>
      </section>
      {error && <div className="pricing-error">{error}</div>}
      <div className="container plan-grid">
        {PLAN_CARDS.map(card => {
          const paid = card.key !== "free";
          const plan = paid ? PLANS[card.key as Tier] : null;
          const price = plan ? plan[period] : 0;
          return (
            <article className={`plan-card ${card.key === "pro" ? "recommended" : ""}`} key={card.key}>
              {card.key === "pro" && <span className="recommended-label">MOST POPULAR</span>}
              <div className="plan-card-top"><Badge plan={card.key} /><h2>{plan ? plan.name : "Free"}</h2><p>{card.copy}</p></div>
              <div className="price">₹{price.toLocaleString("en-IN")} <small>{plan ? (period === "monthly" ? "/ 30 days" : "/ 365 days") : "forever"}</small></div>
              {plan && period === "yearly" && <small className="plan-saving">≈ ₹{Math.round(plan.yearly / 12)}/month · save ₹{(plan.monthly * 12 - plan.yearly).toLocaleString("en-IN")} a year</small>}
              <Button variant={card.key === "pro" ? "gold" : "secondary"} className="full" onClick={() => checkout(card.key)} disabled={busy === card.key}>{busy === card.key && <LoaderCircle className="spin" />}{plan ? `Choose ${plan.name}` : "Start free"}</Button>
              <ul>{card.features.map(f => <li key={f}><CheckCircle2 /> {f}</li>)}</ul>
            </article>
          );
        })}
      </div>
      <p className="refund-note"><ShieldCheck /> One-time payments, no auto-renewal. 7-day refund policy: contact us within seven days of your first payment.</p>
      <div className="container pricing-trust">
        {PLANS.mid.trial && (
          <button type="button" className="upgrade-trial" onClick={() => checkout("trial")} disabled={busy === "trial"}>
            <span><Zap /></span>
            <div><strong>Not sure yet? Try {PLANS.mid.name} for {TRIAL_DAYS} days</strong><small>₹{PLANS.mid.trial}, one time. Up to {MID_LINKS_LABEL} links per run, unlimited runs. First purchase only.</small></div>
            {busy === "trial" ? <LoaderCircle className="spin" /> : <strong className="upgrade-trial-price">₹{PLANS.mid.trial}</strong>}
          </button>
        )}
        <div className="upgrade-pay-methods" aria-label="Payment methods"><span>UPI</span><span>RuPay</span><span>Visa</span><span>Mastercard</span><span>Net banking</span><span>Wallets</span><em>Secured by Razorpay</em></div>
        <div className="what-you-get">
          <div><strong><CheckCircle2 /> What you get</strong><p>Public lookup and SEO-checker pages that mention your URL, so search engines discover and crawl your site sooner. Every link is listed live and checked after the run.</p></div>
          <div><strong><XCircle /> What it isn't</strong><p>Not guest posts or paid placements on blogs. It doesn't guarantee rankings by itself; Google says new pages can take several hours to several weeks to be indexed.</p></div>
        </div>
        <FounderNote />
      </div>
      <section className="container comparison" id="compare"><div><span className="eyebrow">COMPARE PLANS</span><h2>Everything you need to choose.</h2></div><table><thead><tr><th>Feature</th><th>Free</th><th>{PLANS.mid.name}</th><th>{PLANS.pro.name}</th></tr></thead><tbody>{[
        ["Price", "₹0", `₹${PLANS.mid.monthly} / 30 days`, `₹${PLANS.pro.monthly} / 30 days`],
        ["Yearly price", "—", `₹${PLANS.mid.yearly.toLocaleString("en-IN")}`, `₹${PLANS.pro.yearly.toLocaleString("en-IN")}`],
        ["Links per run", String(FREE_LINKS), `Up to ${MID_LINKS_LABEL}`, `All (${LIBRARY_LABEL})`],
        ["Runs", "1 free run (lifetime)", "Unlimited", "Unlimited"],
        ["YouTube mode", "—", yes, yes],
        ["Saved sites + weekly runs", "—", yes, yes],
        ["Growth chart + audit score tracking", "—", yes, yes],
        ["Weekly progress email", "—", yes, yes],
        ["Run history", "—", yes, yes],
        ["Fast speed", "—", yes, yes],
        ["Exports", "CSV / TXT", "CSV / TXT", "CSV / TXT"],
      ].map(row => <tr key={row[0]}>{row.map((cell, i) => <td key={i}>{i > 0 && cell === yes ? <CheckCircle2 className="check-cell" /> : cell}</td>)}</tr>)}</tbody></table></section>
      <section className="honesty container"><ShieldCheck /><div><h3>A clear promise, not a ranking guarantee.</h3><p>Backlink Generator links are mostly nofollow links from public lookup and search pages. They can help search engines discover a site, but they do not guarantee higher rankings.</p></div></section>
    </div>
  );
}

type Analytics = {
  days: number;
  kpis: { linksTotal: number; linksWindow: number; runsWindow: number; avgPerRun: number; completion: number; linksLeft: number; sites: number; streak: number };
  daily: { date: string; links: number; runs: number }[];
  cumulative: { date: string; value: number }[];
  bySite: { label: string; value: number }[];
  byType: { label: string; value: number }[];
  byStatus: { label: string; value: number }[];
  bySource: { label: string; value: number }[];
  scores: { host: string; points: { date: string; score: number }[] }[];
};

// One site's SEO score over time: a small line on a fixed 0-100 scale, so sites compare at a glance.
function ScoreSpark({ points }: { points: { date: string; score: number }[] }) {
  const width = 160, height = 44, pad = 4;
  const x = (i: number) => pad + (points.length > 1 ? (i / (points.length - 1)) * (width - pad * 2) : (width - pad * 2) / 2);
  const y = (score: number) => height - pad - (score / 100) * (height - pad * 2);
  const line = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.score).toFixed(1)}`).join(" ");
  return (
    <svg className="score-spark" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`SEO score ${points.map(p => p.score).join(", ")}`}>
      <path d={line} className="ad-line" />
      {points.map((p, i) => <circle key={p.date} cx={x(i)} cy={y(p.score)} r={i === points.length - 1 ? 3.5 : 2} className="ad-dot"><title>{`${new Date(p.date).toLocaleDateString()}: ${p.score}/100`}</title></circle>)}
    </svg>
  );
}

function ChartPanel({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return <section className="panel chart-panel"><div className="chart-panel-head"><h2>{title}</h2><p>{subtitle}</p></div>{children}</section>;
}

function AnalyticsPage() {
  const [days, setDays] = useState(30);
  const [data, setData] = useState<Analytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    setLoading(true); setError("");
    api<Analytics>(`/analytics?days=${days}`).then(setData).catch(cause => setError(cause instanceof Error ? cause.message : "Could not load analytics.")).finally(() => setLoading(false));
  }, [days]);

  const k = data?.kpis;
  return (
    <div className="dashboard-stack">
      <div className="dashboard-intro"><div><h1>Analytics</h1><p>Your links, runs and site growth over time.</p></div></div>
      <div className="analytics-filters">
        <div className="segmented analytics-range" role="group" aria-label="Date range">
          {[7, 30, 90].map(range => <button key={range} className={days === range ? "active" : ""} onClick={() => setDays(range)}>Last {range} days</button>)}
        </div>
        {loading && data && <span className="analytics-loading"><LoaderCircle className="spin" /> Updating…</span>}
      </div>
      {error && <div className="inline-error"><CircleHelp /> {error}</div>}
      {!data && loading && <section className="panel"><div className="empty-state"><LoaderCircle className="spin" /> Loading analytics…</div></section>}
      {data && k && (
        <>
          <section className="sites-stats analytics-kpis">
            <div className="panel"><Link2 /><span>Links added (all time)<strong>{k.linksTotal.toLocaleString("en-IN")}</strong></span></div>
            <div className="panel"><Zap /><span>Links, last {data.days} days<strong>{k.linksWindow.toLocaleString("en-IN")}</strong></span></div>
            <div className="panel"><Play /><span>Runs, last {data.days} days<strong>{k.runsWindow.toLocaleString("en-IN")}</strong></span></div>
            <div className="panel"><BarChart3 /><span>Average per run<strong>{k.avgPerRun.toLocaleString("en-IN")}</strong></span></div>
            <div className="panel"><CheckCircle2 /><span>Runs completed<strong>{k.completion}%</strong></span></div>
            <div className="panel"><Clock3 /><span>Links left to resume<strong>{k.linksLeft.toLocaleString("en-IN")}</strong></span></div>
            <div className="panel"><Globe /><span>Saved sites<strong>{k.sites}</strong></span></div>
            <div className="panel"><Sparkles /><span>Week streak<strong>{k.streak} {k.streak === 1 ? "week" : "weeks"}</strong></span></div>
          </section>

          <div className="analytics-grid">
            <ChartPanel title="Total links over time" subtitle="Running total of links added"><AreaChart data={data.cumulative} label="Total links" /></ChartPanel>
            <ChartPanel title="Links per day" subtitle={`Links added each day, last ${data.days} days`}><ColumnChart data={data.daily.map(d => ({ date: d.date, value: d.links }))} label="Links" format={value => value.toLocaleString("en-IN")} /></ChartPanel>
            <ChartPanel title="Runs per day" subtitle="Runs started each day"><ColumnChart data={data.daily.map(d => ({ date: d.date, value: d.runs }))} label="Runs" /></ChartPanel>
            <ChartPanel title="Links by site" subtitle="All-time links for your top 10 sites"><BarList rows={data.bySite} empty="No saved sites yet." /></ChartPanel>
            <ChartPanel title="Run status" subtitle={`Runs in the last ${data.days} days`}><BarList rows={data.byStatus} empty="No runs in this period." /></ChartPanel>
            <ChartPanel title="Website vs YouTube" subtitle={`Links by type, last ${data.days} days`}><BarList rows={data.byType} empty="No links in this period." /></ChartPanel>
            <ChartPanel title="Your runs vs weekly runs" subtitle={`Links by source, last ${data.days} days`}><BarList rows={data.bySource} empty="No links in this period." /></ChartPanel>
            <ChartPanel title="SEO score trend" subtitle="Weekly audit score per site (0–100)">
              {data.scores.length ? <ul className="score-list">{data.scores.map(site => <li key={site.host}><span>{site.host}</span><ScoreSpark points={site.points} /><strong>{site.points.at(-1)?.score ?? "–"}</strong></li>)}</ul> : <p className="ad-empty">Scores appear after the first weekly run of a saved site.</p>}
            </ChartPanel>
          </div>
        </>
      )}
    </div>
  );
}

type RunSummary = { id: string; target_url: string; type: "website" | "youtube"; links_total: number; links_success: number; left: number; status: "running" | "paused" | "stopped" | "done"; created_at: string; updated_at: string };

const RUN_STATUS: Record<RunSummary["status"], string> = { running: "Running", paused: "Paused", stopped: "Stopped", done: "Complete" };

function HistoryPage() {
  const navigate = useNavigate();
  const [runs, setRuns] = useState<RunSummary[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => { api<{ runs: RunSummary[] }>("/runs").then(data => setRuns(data.runs)).finally(() => setLoading(false)); }, []);
  const resume = (run: RunSummary) => {
    try { localStorage.setItem("linkpulse-resume-run", run.id); } catch { /* Storage can be blocked. */ }
    navigate("/generator");
  };
  const added = runs.reduce((sum, run) => sum + run.links_success, 0);
  const left = runs.reduce((sum, run) => sum + run.left, 0);
  return (
    <div className="dashboard-stack">
      <div className="dashboard-intro"><div><h1>Run history</h1><p>Every run with the links it added and what is left. Unfinished runs can be resumed where they stopped.</p></div></div>
      {runs.length > 0 && <section className="sites-stats history-stats">
        <div className="panel"><Link2 /><span>Links added<strong>{added.toLocaleString("en-IN")}</strong></span></div>
        <div className="panel"><Clock3 /><span>Links left<strong>{left.toLocaleString("en-IN")}</strong></span></div>
        <div className="panel"><Zap /><span>Runs<strong>{runs.length}</strong></span></div>
      </section>}
      <section className="panel"><div className="history-list">
        {loading && <div className="empty-state"><LoaderCircle className="spin" /> Loading history…</div>}
        {!loading && !runs.length && <div className="empty-state"><HistoryIcon /><h3>No runs yet</h3><p>Your generator runs will appear here.</p><Link className="button button-primary" to="/generator">Start a run</Link></div>}
        {runs.map(run => (
          <div className="history-row" key={run.id}>
            <span>{run.type === "youtube" ? <Youtube /> : <Globe2 />}</span>
            <div><strong>{run.target_url}</strong><small>{new Date(run.created_at).toLocaleString()} · <em className={`run-status ${run.status}`}>{RUN_STATUS[run.status]}</em></small><i className="progress-track"><span style={{ width: `${Math.round((run.links_success / Math.max(1, run.links_total)) * 100)}%` }} /></i></div>
            <div><strong>{run.links_success.toLocaleString()}/{run.links_total.toLocaleString()}</strong><small>{run.left ? `${run.left.toLocaleString()} left` : "links sent"}</small></div>
            {run.left > 0 ? <Button variant="secondary" onClick={() => resume(run)}><Play /> Resume</Button> : <span className="history-done"><CheckCircle2 /></span>}
          </div>
        ))}
      </div></section>
    </div>
  );
}

type SavedSite = {
  id: string; url: string; host: string; type: "website" | "youtube"; links_total: number; runs: number;
  last_run_at: string | null; weekly: boolean; audit_score: number | null; audit_checked_at: string | null; created_at: string;
  growth: { date: string; added: number; total: number; weekly: boolean }[];
  scores: { date: string; score: number }[];
};
type SitesData = { sites: SavedSite[]; ready: boolean; streak: number; linksTotal: number; milestones: { value: number; reached: boolean }[] };

const shortNumber = (value: number) => value >= 100_000 ? `${+(value / 100_000).toFixed(1)}L` : value >= 1000 ? `${+(value / 1000).toFixed(1)}K` : String(value);

// Cumulative links over time for one site, as a small area chart.
function GrowthChart({ points }: { points: SavedSite["growth"] }) {
  if (points.length < 2) return <div className="growth-empty">{points.length ? "The chart fills in after your next run." : "No runs yet."}</div>;
  const width = 320, height = 90, pad = 4;
  const max = Math.max(...points.map(p => p.total), 1);
  const x = (i: number) => pad + (i / (points.length - 1)) * (width - pad * 2);
  const y = (v: number) => height - pad - (v / max) * (height - pad * 2);
  const line = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.total).toFixed(1)}`).join(" ");
  return (
    <svg className="growth-chart" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" role="img" aria-label={`Links grew from ${points[0].total} to ${points.at(-1)!.total} over ${points.length} runs`}>
      <path d={`${line} L${x(points.length - 1)},${height - pad} L${x(0)},${height - pad} Z`} className="growth-area" />
      <path d={line} className="growth-line" />
      {points.map((p, i) => <circle key={p.date} cx={x(i)} cy={y(p.total)} r={p.weekly ? 3 : 2} className={p.weekly ? "growth-dot weekly" : "growth-dot"}><title>{`${new Date(p.date).toLocaleDateString()}: +${p.added.toLocaleString()} (${p.total.toLocaleString()} total)${p.weekly ? " · weekly run" : ""}`}</title></circle>)}
    </svg>
  );
}

function SitesPage() {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const openUpgrade = useUpgrade();
  const [data, setData] = useState<SitesData | null>(null);
  const [error, setError] = useState("");
  const paid = profile?.plan === "pro";

  const load = () => api<SitesData>("/sites").then(setData).catch(cause => setError(cause instanceof Error ? cause.message : "Could not load your sites."));
  useEffect(() => { load(); }, []);

  const toggleWeekly = async (site: SavedSite) => {
    if (!paid) return openUpgrade();
    setData(current => current && { ...current, sites: current.sites.map(s => s.id === site.id ? { ...s, weekly: !site.weekly } : s) });
    try { await api(`/sites/${site.id}`, { method: "PATCH", body: JSON.stringify({ weekly: !site.weekly }) }); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Could not update the site."); load(); }
  };
  const remove = async (site: SavedSite) => {
    if (!window.confirm(`Remove ${site.host} from My sites? Its runs stay in your history.`)) return;
    try { await api(`/sites/${site.id}`, { method: "DELETE" }); load(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Could not remove the site."); }
  };
  const runNow = (site: SavedSite) => {
    try { localStorage.setItem("linkpulse-hero-intent", JSON.stringify({ url: site.url, autoStart: false })); } catch { /* Storage can be blocked. */ }
    navigate("/generator");
  };

  const next = data?.milestones.find(m => !m.reached);
  const previous = data?.milestones.filter(m => m.reached).at(-1)?.value ?? 0;
  const toNext = data && next ? Math.min(100, Math.round(((data.linksTotal - previous) / (next.value - previous)) * 100)) : 100;

  return (
    <div className="dashboard-stack">
      <div className="dashboard-intro"><div><h1>My sites</h1><p>Every site you run is saved here with its links, growth and SEO score.{paid ? " Weekly runs add new links to each site every week." : " Paid plans add a fresh run to each site every week."}</p></div></div>
      {error && <div className="inline-error"><CircleHelp /> {error}</div>}
      {!data && !error && <section className="panel"><div className="empty-state"><LoaderCircle className="spin" /> Loading your sites…</div></section>}
      {data && (
        <>
          <section className="sites-stats">
            <div className="panel"><Link2 /><span>Links added<strong>{data.linksTotal.toLocaleString("en-IN")}</strong></span></div>
            <div className="panel"><Globe /><span>Saved sites<strong>{data.sites.length}</strong></span></div>
            <div className="panel"><Zap /><span>Week streak<strong>{data.streak} {data.streak === 1 ? "week" : "weeks"}</strong></span></div>
            <div className="panel milestone-next"><Sparkles /><span>{next ? <>Next milestone<strong>{shortNumber(next.value)} links</strong></> : <>All milestones<strong>reached</strong></>}<i className="progress-track"><span style={{ width: `${toNext}%` }} /></i></span></div>
          </section>
          <section className="panel milestones" aria-label="Milestones">
            {data.milestones.map(m => <span key={m.value} className={m.reached ? "milestone reached" : "milestone"} title={m.reached ? "Reached" : `${(m.value - data.linksTotal).toLocaleString("en-IN")} links to go`}>{m.reached ? <CheckCircle2 /> : <LockKeyhole />} {shortNumber(m.value)}</span>)}
            {data.streak >= 4 && <span className="milestone reached streak"><Zap /> {data.streak}-week streak</span>}
          </section>
          {!data.ready && <div className="inline-error"><CircleHelp /> Saved sites are being set up. Your next run will appear here.</div>}
          {!data.sites.length && <section className="panel"><div className="empty-state"><Globe /><h3>No saved sites yet</h3><p>Run the generator for your website and it will be saved here automatically.</p><Link className="button button-primary" to="/generator">Start a run</Link></div></section>}
          <div className="sites-grid">
            {data.sites.map(site => {
              const scores = site.scores;
              const change = scores.length > 1 ? scores.at(-1)!.score - scores.at(-2)!.score : null;
              const due = site.last_run_at ? new Date(new Date(site.last_run_at).getTime() + 7 * 86_400_000) : null;
              return (
                <article className="panel site-card" key={site.id}>
                  <div className="site-card-head">
                    <span className="site-icon">{site.type === "youtube" ? <Youtube /> : <Globe2 />}</span>
                    <div><strong>{site.host}</strong><a href={site.url} target="_blank" rel="noreferrer">{site.url}</a></div>
                    <Button variant="ghost" className="icon-button" onClick={() => remove(site)} aria-label={`Remove ${site.host}`}><Trash2 /></Button>
                  </div>
                  <div className="site-metrics">
                    <div><small>Links added</small><strong>{site.links_total.toLocaleString("en-IN")}</strong></div>
                    <div><small>Runs</small><strong>{site.runs}</strong></div>
                    <div><small>SEO score</small><strong>{site.audit_score ?? "–"}{change ? <em className={change > 0 ? "up" : "down"}>{change > 0 ? "+" : ""}{change}</em> : null}</strong></div>
                  </div>
                  <GrowthChart points={site.growth} />
                  <div className="site-card-foot">
                    <label className="toggle-row"><span><RefreshCw /> Weekly run<small>{!paid ? "Paid plans only" : site.weekly ? (due && due > new Date() ? `Next after ${due.toLocaleDateString()}` : "Due this week") : "Off"}</small></span><input type="checkbox" checked={paid && site.weekly} onChange={() => toggleWeekly(site)} /><i /></label>
                    <Button variant="secondary" onClick={() => runNow(site)}><Play /> Run now</Button>
                  </div>
                  <small className="site-last">{site.last_run_at ? `Last run ${new Date(site.last_run_at).toLocaleString()}` : "Not run yet"}{site.audit_checked_at ? ` · audited ${new Date(site.audit_checked_at).toLocaleDateString()}` : ""}</small>
                </article>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

type Purchase = { id: string; period: string; tier?: Tier; amount: number; currency: string; razorpay_payment_id: string | null; paid_at: string | null; created_at: string };

function PurchaseHistory({ reloadKey }: { reloadKey: number }) {
  const [purchases, setPurchases] = useState<Purchase[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setFailed(false);
    api<{ payments: Purchase[] }>("/payments").then(data => setPurchases(data.payments)).catch(() => { setFailed(true); setPurchases([]); });
  }, [reloadKey]);
  const money = (p: Purchase) => new Intl.NumberFormat("en-IN", { style: "currency", currency: p.currency }).format(p.amount / 100);
  return (
    <section className="panel account-section purchase-section">
      <div><h2>Purchase history</h2><p>Your plan payments and receipts.</p></div>
      <div className="purchase-list">
        {purchases === null && <div className="empty-state"><LoaderCircle className="spin" /> Loading purchases…</div>}
        {failed && <div className="form-message">Could not load your purchases. Please refresh.</div>}
        {purchases && !failed && !purchases.length && <p className="purchase-empty">No purchases yet. When you buy a plan, your receipts will show up here.</p>}
        {purchases?.map(p => (
          <div className="purchase-row" key={p.id}>
            <div><strong>{PLANS[p.tier === "mid" ? "mid" : "pro"].name} {p.period === "yearly" ? "Yearly" : p.period === "trial" ? `${TRIAL_DAYS}-day pass` : "Monthly"}</strong><small>{new Date(p.paid_at ?? p.created_at).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}{p.razorpay_payment_id ? ` · ${p.razorpay_payment_id}` : ""}</small></div>
            <div><strong>{money(p)}</strong><span className="purchase-paid">Paid</span></div>
          </div>
        ))}
      </div>
    </section>
  );
}

function Account() {
  const { profile, refresh } = useAuth();
  const navigate = useNavigate();
  const openUpgrade = useUpgrade();
  const [message, setMessage] = useState("");
  const [purchaseKey, setPurchaseKey] = useState(0);
  useEffect(() => {
    const payment = new URLSearchParams(window.location.search).get("payment");
    if (payment === "success") { setMessage("Payment received. Your new plan is active!"); refresh(); setPurchaseKey(k => k + 1); }
    if (payment === "failed") setMessage("The payment was not completed. You have not been charged.");
    if (payment) window.history.replaceState(null, "", "/account");
  }, []);
  const signOut = async () => { await supabase.auth.signOut(); navigate("/"); };
  return (
    <div className="dashboard-stack"><div className="dashboard-intro"><div><h1>Account settings</h1><p>Manage your profile, plan, and account security.</p></div></div>
      {message && <div className="inline-error"><CircleHelp /> {message}</div>}
      <section className="panel account-section"><div><h2>Profile</h2><p>Your sign-in details.</p></div><div className="account-fields"><label>Email address<input value={profile?.email ?? ""} disabled /></label><Button variant="secondary" onClick={signOut}><LogOut /> Sign out</Button></div></section>
      <section className="panel account-section"><div><h2>Subscription</h2><p>Manage billing and your current plan.</p></div><div className="subscription-box"><div><Badge plan={planKey(profile)} /><strong>Backlink Generator {planName(profile)}</strong><span>{profile?.plan === "pro" && profile.pro_until ? `Active until ${new Date(profile.pro_until).toLocaleDateString()}` : "Upgrade any time"}</span></div>{profile?.plan === "pro" ? <Button type="button" variant="secondary" onClick={openUpgrade}>{planKey(profile) === "mid" ? "Extend or upgrade" : "Extend plan"}</Button> : <Button type="button" variant="gold" onClick={openUpgrade}>See plans</Button>}</div></section>
      <section className="panel account-section danger-zone"><div><h2>Delete account</h2><p>Permanently delete your account and run history.</p></div><Button variant="danger" onClick={() => setMessage("Please contact support to verify account deletion.")}><Trash2 /> Delete account</Button></section>
      <PurchaseHistory reloadKey={purchaseKey} />
    </div>
  );
}

// The personal plan shown at the end of onboarding, by goal.
const GOAL_PLANS: Record<string, { title: string; steps: string[] }> = {
  indexing: { title: "Get your pages found faster", steps: ["Run the generator on your homepage or newest page.", "Check the live log: every public page that mentions you is listed.", "In 1–2 weeks, look in Google Search Console for new crawls of that page."] },
  ranking: { title: "Build toward better rankings", steps: ["Run your free website audit and fix the top issues first.", "Run the generator so search engines discover your pages sooner.", "Discovery links help Google find you; rankings also need good content, so keep publishing."] },
  traffic: { title: "Grow your traffic", steps: ["Run the generator on the page you most want visitors to see.", "Run the website audit and fix what slows your site down.", "Repeat for each new post or product page you publish."] },
  views: { title: "Get your videos discovered", steps: ["Start with your website or channel page on the free run.", "YouTube mode (paid plans) sends a video link to video-friendly lookup pages.", "Run each new video as soon as it's published."] },
  clients: { title: "Run SEO for your clients", steps: ["Try the free run on one client site.", "Download the CSV to show clients every link the run added.", "Paid plans save each client site and run it again every week."] },
};
const TRUST_ANSWERS: Record<string, string> = {
  proof: "Every link appears in the live log as it's sent. Open any of them to check it yourself, or download the full list as CSV.",
  results: "Your free run is enough to see search engines crawl the new pages. Paid plans are only worth it once you've seen that.",
  price: `Mid Ranker starts at ₹${PLANS.mid.monthly} for 30 days, one-time. It doesn't renew on its own.`,
  person: `Talk to us before you buy: ${SUPPORT_PHONE} or ${SUPPORT_EMAIL}.`,
  refund: "Your first payment has a 7-day refund. Just email us.",
  more: `Mid Ranker sends up to ${MID_LINKS_LABEL} links per run, and Pro Ranker sends the full ${LIBRARY_LABEL} library.`,
};

// Asked once after signup. Answers go on the user's own metadata, so they need no table,
// and the admin Onboarding tab summarises them.
function Onboarding({ onDone }: { onDone: () => void }) {
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<OnboardingAnswers>({ trust: [] });
  const [saving, setSaving] = useState(false);
  const total = QUESTIONS.length;
  const question = QUESTIONS[step];
  const done = step >= total;

  const save = async (final: OnboardingAnswers) => {
    setSaving(true);
    try { await supabase.auth.updateUser({ data: { onboarding: { ...final, at: new Date().toISOString() } } }); } catch { /* Not critical: the user can still continue. */ }
    setSaving(false);
  };
  const pick = (value: string) => {
    if (!question) return;
    if (question.multi) {
      const list = answers.trust ?? [];
      return setAnswers({ ...answers, trust: list.includes(value) ? list.filter(v => v !== value) : [...list, value] });
    }
    const next = { ...answers, [question.key]: value };
    setAnswers(next);
    if (step === total - 1) save(next);
    setStep(step + 1);
  };
  const skip = async () => { await save({ skipped: true }); onDone(); };
  const finish = () => {
    const url = answers.url ? (/^https?:\/\//i.test(answers.url) ? answers.url : `https://${answers.url}`) : "";
    const audit = answers.goal === "ranking" && !!url;
    try {
      if (url) localStorage.setItem("linkpulse-hero-intent", JSON.stringify({ url, autoStart: false }));
      if (audit) localStorage.setItem("linkpulse-audit-intent", url);
    } catch { /* Storage can be blocked. */ }
    onDone();
    navigate(audit ? "/website-audit" : "/generator");
  };
  const plan = GOAL_PLANS[answers.goal ?? "indexing"] ?? GOAL_PLANS.indexing;

  return (
    <div className="modal-backdrop onboarding-backdrop" role="presentation">
      <section className="onboarding" role="dialog" aria-modal="true" aria-labelledby="onboarding-title">
        <div className="onboarding-top">
          <div className="onboarding-progress" aria-hidden="true"><span style={{ width: `${(Math.min(step, total) / total) * 100}%` }} /></div>
          {!done && <button type="button" className="link-button" onClick={skip} disabled={saving}>Skip</button>}
        </div>

        {!done && question && (
          <>
            <small className="onboarding-count">Question {step + 1} of {total}</small>
            <h2 id="onboarding-title">{question.title}</h2>
            <p>{question.help}</p>
            {step === 0 && (
              <label className="onboarding-url"><Globe2 /><input value={answers.url ?? ""} onChange={e => setAnswers({ ...answers, url: e.target.value.trim() })} placeholder="https://yourwebsite.com (optional)" aria-label="Your website URL" /></label>
            )}
            <div className="onboarding-options">
              {question.options.map(([value, label]) => {
                const selected = question.multi ? answers.trust?.includes(value) : answers[question.key as "site"] === value;
                return <button key={value} type="button" className={selected ? "selected" : ""} onClick={() => pick(value)} aria-pressed={!!selected}>{question.multi && <span className="onboarding-check">{selected && <Check />}</span>}{label}{!question.multi && <ArrowRight />}</button>;
              })}
            </div>
            {question.multi && (
              <>
                <textarea className="onboarding-text" rows={2} value={answers.blocker ?? ""} onChange={e => setAnswers({ ...answers, blocker: e.target.value.slice(0, 500) })} placeholder="Anything else that would stop you from buying? (optional)" />
                <Button type="button" className="full" onClick={() => setStep(step + 1)}>Continue <ArrowRight /></Button>
              </>
            )}
            {step > 0 && <button type="button" className="link-button onboarding-back" onClick={() => setStep(step - 1)}>Back</button>}
          </>
        )}

        {done && (
          <>
            <span className="completion-icon"><Sparkles /></span>
            <h2 id="onboarding-title">Your plan: {plan.title}</h2>
            <ol className="onboarding-plan">{plan.steps.map(text => <li key={text}>{text}</li>)}</ol>
            {(answers.trust ?? []).filter(key => TRUST_ANSWERS[key]).length > 0 && (
              <div className="onboarding-trust">
                <strong>You asked, here's the honest answer</strong>
                {(answers.trust ?? []).filter(key => TRUST_ANSWERS[key]).map(key => <p key={key}><CheckCircle2 /> {TRUST_ANSWERS[key]}</p>)}
              </div>
            )}
            <Button type="button" variant="gold" className="button-large full" onClick={finish} disabled={saving}>{answers.goal === "ranking" && answers.url ? "Run my free audit" : "Start my free run"} <ArrowRight /></Button>
            <button type="button" className="link-button" onClick={onDone}>Go to my dashboard</button>
          </>
        )}
      </section>
    </div>
  );
}

// Dashboard home: totals, recent runs, saved sites and shortcuts in one place.
function DashboardHome() {
  const { profile } = useAuth();
  const openUpgrade = useUpgrade();
  const [sites, setSites] = useState<SitesData | null>(null);
  const [runs, setRuns] = useState<RunSummary[] | null>(null);
  useEffect(() => {
    api<SitesData>("/sites").then(setSites).catch(() => setSites({ sites: [], ready: false, streak: 0, linksTotal: 0, milestones: [] }));
    api<{ runs: RunSummary[] }>("/runs").then(data => setRuns(data.runs)).catch(() => setRuns([]));
  }, []);

  const name = profile?.email?.split("@")[0] ?? "there";
  const paid = profile?.plan === "pro";
  const linksTotal = sites?.linksTotal ?? runs?.reduce((sum, run) => sum + run.links_success, 0) ?? 0;
  const left = runs?.reduce((sum, run) => sum + run.left, 0) ?? 0;
  const stats = [
    { label: "Links added", value: linksTotal.toLocaleString("en-IN"), note: "all time", Icon: Link2, tone: "blue" },
    { label: "Saved sites", value: String(sites?.sites.length ?? "–"), note: paid ? "weekly runs on" : "saved after each run", Icon: Globe, tone: "green" },
    { label: "Runs", value: String(runs?.length ?? "–"), note: left ? `${left.toLocaleString("en-IN")} links left to resume` : "all runs complete", Icon: Zap, tone: "gold" },
    { label: "Week streak", value: `${sites?.streak ?? 0}`, note: (sites?.streak ?? 0) === 1 ? "week in a row" : "weeks in a row", Icon: Sparkles, tone: "red" },
  ];
  // The "How it works" guide shows until the user hides it; the banner button brings it back.
  const [guideOpen, setGuideOpen] = useState(false);
  useEffect(() => {
    try { setGuideOpen(localStorage.getItem("linkpulse-guide-hidden") !== "1"); } catch { setGuideOpen(true); }
  }, []);
  const toggleGuide = (open: boolean) => {
    setGuideOpen(open);
    try { if (open) localStorage.removeItem("linkpulse-guide-hidden"); else localStorage.setItem("linkpulse-guide-hidden", "1"); } catch { /* Storage can be blocked. */ }
  };

  // Proof from the user's own data: the site whose SEO score rose the most.
  const best = sites?.sites
    .filter(site => site.scores.length > 1)
    .map(site => ({ host: site.host, from: site.scores[0].score, to: site.scores.at(-1)!.score }))
    .sort((a, b) => (b.to - b.from) - (a.to - a.from))[0];
  const hints: Record<string, string> = {
    "Links added": "Public pages that now mention or link to your site. Search engines use them to discover and crawl you.",
    "Saved sites": "Every site you run is saved, so you can track its links and SEO score over time.",
    Runs: "Each run sends your URL to the link library. Unfinished runs can be resumed from History.",
    "Week streak": "Weeks in a row with at least one run. Steady new links keep search engines coming back.",
  };

  const nextStep = runs === null || sites === null ? null
    : !runs.length ? { title: "Start your first run", copy: `Paste your URL and click start. It takes about a minute and adds up to ${paid ? LIBRARY_LABEL : FREE_LINKS} links.`, cta: "Start a run", to: "/generator" }
    : sites.sites.some(site => site.type === "website") && !sites.sites.some(site => site.audit_score !== null) ? { title: "Check your SEO score", copy: "Run the free website audit to get a score out of 100 and a list of fixes. Then watch it change as links grow.", cta: "Run the audit", to: "/website-audit" }
    : !paid ? { title: "Turn on weekly runs", copy: "Paid plans add fresh links to every saved site each week, so search engines keep finding you.", cta: "See plans", to: "" }
    : sites.sites.some(site => !site.weekly) ? { title: "Turn on weekly runs", copy: "Some of your sites don't have weekly runs on. Switch them on in My sites.", cta: "Open My sites", to: "/sites" }
    : { title: "Promote another page", copy: "Run the generator for a new blog post, product page or video to get it discovered too.", cta: "Start a run", to: "/generator" };

  const tools = [
    { label: "Backlink generator", copy: "Start a new run", to: "/generator", Icon: Zap },
    { label: "Website audit", copy: "SEO score with 65+ checks", to: "/website-audit", Icon: ShieldCheck },
    { label: "DA PA checker", copy: "Moz authority for 10 sites", to: "/domain-authority-checker", Icon: BarChart3 },
    { label: "Link checker", copy: "Broken and nofollow links", to: "/link-checker", Icon: Link2 },
  ];

  return (
    <div className="dashboard-stack">
      <section className="dash-welcome">
        <div>
          <span className="dash-welcome-tag"><Sparkles /> {planName(profile)} plan</span>
          <h1>Welcome back, {name}</h1>
          <p>{paid ? "Your saved sites get fresh links every week. Start a run any time to add more." : runs?.length ? `You've used your free run of ${FREE_LINKS} links. Mid Ranker and Pro Ranker give unlimited runs with up to ${LIBRARY_LABEL} links each.` : `Your first run of ${FREE_LINKS} links is free. After that, paid plans give unlimited runs with up to ${LIBRARY_LABEL} links each.`}</p>
          {linksTotal > 0 && sites && <p className="dash-proof"><CheckCircle2 /> Your {sites.sites.length === 1 ? "site has" : `${sites.sites.length} sites have`} received {linksTotal.toLocaleString("en-IN")} discovery links so far{best && best.to > best.from ? `, and ${best.host}'s SEO score went from ${best.from} to ${best.to}` : ""}.</p>}
        </div>
        <div className="dash-welcome-actions">
          <Link className="button button-gold button-large" to="/generator"><Play /> Start a run</Link>
          {!paid && <button type="button" className="button button-secondary button-large" onClick={openUpgrade}><Crown /> See plans</button>}
          {!guideOpen && <button type="button" className="button button-secondary button-large" onClick={() => toggleGuide(true)}><CircleHelp /> How it works</button>}
        </div>
      </section>

      {nextStep && (
        <section className="panel dash-next">
          <span className="dash-next-icon"><ArrowRight /></span>
          <div><small>Next step</small><strong>{nextStep.title}</strong><p>{nextStep.copy}</p></div>
          {nextStep.to ? <Link className="button button-primary" to={nextStep.to}>{nextStep.cta}</Link> : <button type="button" className="button button-primary" onClick={openUpgrade}>{nextStep.cta}</button>}
        </section>
      )}

      {guideOpen && (
        <section className="panel dash-guide" aria-labelledby="dash-guide-title">
          <div className="dash-card-head">
            <div><h2 id="dash-guide-title">How Backlink Generator helps your site</h2><p>What a run does, in three steps</p></div>
            <button type="button" className="button button-ghost" onClick={() => toggleGuide(false)}><Check /> Got it</button>
          </div>
          <ol className="dash-steps">
            <li><span className="dash-stat-icon blue"><Link2 /></span><strong>1. You paste your URL</strong><p>We send it to up to {LIBRARY_LABEL} public lookup and search pages, like site-info, whois and SEO checker pages.</p></li>
            <li><span className="dash-stat-icon green"><Globe2 /></span><strong>2. They create a page about your site</strong><p>Each of those sites makes a public page that mentions or links to your URL. You can see every one in the live log.</p></li>
            <li><span className="dash-stat-icon gold"><Search /></span><strong>3. Search engines find you</strong><p>Google and Bing crawl those pages, follow the path to your site and discover it sooner.</p></li>
          </ol>
          <div className="dash-benefits">
            <div><Zap /><strong>Faster discovery</strong><small>New sites and pages get found and crawled sooner.</small></div>
            <div><Shuffle /><strong>More crawl paths</strong><small>Search engines get more roads leading to your site.</small></div>
            <div><Clock3 /><strong>No manual work</strong><small>One click instead of submitting to hundreds of sites by hand.</small></div>
            <div><FileDown /><strong>Nothing hidden</strong><small>See every link live and export the full list as CSV.</small></div>
          </div>
          <p className="dash-expect"><CircleHelp /> <span><strong>What to expect:</strong> these are discovery links. They help search engines find and crawl your pages, but they don't guarantee rankings by themselves. For the best results, pair them with good content and fix the issues in your <Link to="/website-audit">website audit</Link>.</span></p>
        </section>
      )}

      <section className="dash-stats">
        {stats.map(({ label, value, note, Icon, tone }) => (
          <article className="panel dash-stat" key={label}>
            <span className={`dash-stat-icon ${tone}`}><Icon /></span>
            <span className="dash-hint" tabIndex={0} aria-label={hints[label]} data-hint={hints[label]}><CircleHelp /></span>
            <strong>{value}</strong>
            <small>{label}</small>
            <em>{note}</em>
          </article>
        ))}
      </section>

      <div className="dash-grid">
        <section className="panel dash-card">
          <div className="dash-card-head"><div><h2>Recent runs</h2><p>Your latest generator runs</p></div><Link className="text-link" to="/history">View all <ArrowRight /></Link></div>
          {runs === null && <div className="empty-state"><LoaderCircle className="spin" /> Loading runs…</div>}
          {runs?.length === 0 && <div className="empty-state"><HistoryIcon /><h3>No runs yet</h3><p>Paste your URL in the generator to add your first links.</p><Link className="button button-primary" to="/generator">Start a run</Link></div>}
          <div className="dash-list">
            {runs?.slice(0, 5).map(run => (
              <div className="dash-list-row" key={run.id}>
                <span className="dash-list-icon">{run.type === "youtube" ? <Youtube /> : <Globe2 />}</span>
                <div><strong>{run.target_url.replace(/^https?:\/\/(www\.)?/, "")}</strong><small>{new Date(run.created_at).toLocaleString()}</small></div>
                <div className="dash-list-end"><strong>{run.links_success.toLocaleString("en-IN")}</strong><em className={`run-status ${run.status}`}>{RUN_STATUS[run.status]}</em></div>
              </div>
            ))}
          </div>
        </section>

        <div className="dash-side">
          <section className="dash-plan-hero">
            <h3>{planName(profile)} plan</h3>
            <div><span>Links per run</span><strong>{planKey(profile) === "free" ? FREE_LINKS : planKey(profile) === "mid" ? MID_LINKS_LABEL : LIBRARY_LABEL}</strong></div>
            <div><span>Runs</span><strong>{paid ? "Unlimited" : "1 free run"}</strong></div>
            <div><span>YouTube mode</span><strong>{paid ? "Included" : "Paid plans"}</strong></div>
            <div><span>Weekly runs</span><strong>{paid ? "On" : "Paid plans"}</strong></div>
            {paid && profile?.pro_until && <small>Active until {new Date(profile.pro_until).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}</small>}
            <button type="button" className="button button-gold full" onClick={openUpgrade}><Crown /> {paid ? "Extend or upgrade" : "Upgrade plan"}</button>
          </section>

          <section className="panel dash-card">
            <div className="dash-card-head"><div><h2>Free SEO tools</h2><p>Check your site between runs</p></div></div>
            <div className="dash-tools">
              {tools.map(({ label, copy, to, Icon }) => <Link key={to} to={to}><span><Icon /></span><div><strong>{label}</strong><small>{copy}</small></div><ArrowRight /></Link>)}
            </div>
          </section>
        </div>
      </div>

      <section className="panel dash-card">
        <div className="dash-card-head"><div><h2>My sites</h2><p>Links and SEO score for each saved site</p></div><Link className="text-link" to="/sites">Manage sites <ArrowRight /></Link></div>
        {sites === null && <div className="empty-state"><LoaderCircle className="spin" /> Loading sites…</div>}
        {sites?.sites.length === 0 && <p className="dash-empty">Sites you run in the generator are saved here automatically.</p>}
        <div className="dash-sites">
          {sites?.sites.slice(0, 6).map(site => (
            <div className="dash-site" key={site.id}>
              <span className="dash-list-icon">{site.type === "youtube" ? <Youtube /> : <Globe2 />}</span>
              <div><strong>{site.host}</strong><small>{site.runs} {site.runs === 1 ? "run" : "runs"} · {site.last_run_at ? `last ${new Date(site.last_run_at).toLocaleDateString()}` : "not run yet"}</small></div>
              <div className="dash-list-end"><strong>{site.links_total.toLocaleString("en-IN")}</strong><small>SEO {site.audit_score ?? "–"}</small></div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function NotFound() {
  return <div className="not-found"><span>404</span><h1>That page has gone off-link.</h1><p>Let’s get you back to something useful.</p><Link className="button button-primary" to="/">Return home</Link></div>;
}

export default function SiteApp() {
  const pathname = usePathname();
  let page: ReactNode;
  let layout: "marketing" | "app" | "standalone" = "marketing";

  switch (pathname) {
    case "/": page = <Landing />; break;
    case "/platform": page = <PlatformPage />; break;
    case "/solutions": page = <SolutionsPage />; break;
    case "/company": page = <CompanyPage />; break;
    case "/faq": page = <FaqPage />; break;
    case "/contact": page = <ContactPage />; break;
    case "/privacy": page = <LegalPage type="privacy" />; break;
    case "/terms": page = <LegalPage type="terms" />; break;
    case "/refund-policy": page = <LegalPage type="refund" />; break;
    case "/pricing": page = <Pricing />; break;
    case "/login": page = <Login />; layout = "standalone"; break;
    case "/dashboard": page = <RequireAuth><DashboardHome /></RequireAuth>; layout = "app"; break;
    case "/generator": page = <Generator />; layout = "app"; break;
    case "/history": page = <RequireAuth><HistoryPage /></RequireAuth>; layout = "app"; break;
    case "/sites": page = <RequireAuth><SitesPage /></RequireAuth>; layout = "app"; break;
    case "/analytics": page = <RequireAuth><AnalyticsPage /></RequireAuth>; layout = "app"; break;
    case "/account": page = <RequireAuth><Account /></RequireAuth>; layout = "app"; break;
    default: page = <NotFound />; layout = "standalone";
  }

  return (
    <Root>
      {layout === "marketing" && <MarketingLayout>{page}</MarketingLayout>}
      {layout === "app" && <AppShell>{page}</AppShell>}
      {layout === "standalone" && page}
    </Root>
  );
}
