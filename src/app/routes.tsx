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
import { BILLING_EMAIL, PRICE_MONTHLY, PRICE_MONTHLY_REGULAR, PRICE_YEARLY, SUPPORT_EMAIL, SUPPORT_PHONE, SUPPORT_PHONE_HREF, YEARLY_SAVING } from "../lib/site";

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
  pro_until: string | null;
  runs_today: number;
  last_run_date: string | null;
};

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

function Badge({ plan }: { plan: "free" | "pro" }) {
  return (
    <span className={`plan-badge ${plan}`}>
      {plan === "pro" && <Crown size={12} />} {plan.toUpperCase()}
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
          <p>YouTube discovery and 3× faster runs are now included with Pro.</p>
          <Link to="/pricing">See what’s new <ArrowRight /></Link>
        </div>
        <div className="urgency-bar">
          <strong><Clock3 /> Launch offer</strong>
          <p>Save ₹{YEARLY_SAVING} with Pro Yearly and keep unlimited runs all year.</p>
          <Link to="/pricing">View yearly plan <ArrowRight /></Link>
        </div>
      </div>
      <div className="container nav-row">
        <BrandLockup />
        <nav className={open ? "nav-links open" : "nav-links"}>
          {menus.map(menu => <button key={menu.name} className={activeMenu === menu.name ? "active" : ""} onClick={() => setActiveMenu(activeMenu === menu.name ? "" : menu.name)} aria-expanded={activeMenu === menu.name}>{menu.name}<ChevronDown /></button>)}
          <NavLink to="/pricing">Pricing</NavLink>
          <NavLink to="/blog">Blog</NavLink>
          <div className="nav-mobile-actions">
            <Link className="button button-secondary full" to={session ? "/account" : "/login"}>{session ? "Account" : "Log in"}</Link>
            <strong className="nav-tools-title">Free SEO tools</strong>
            {toolsMenu.links.slice(0, 4).concat([toolsMenu.links[toolsMenu.links.length - 1]]).map(([label, href]) => <Link className="nav-tools-link" to={href} key={href}>{label} <ArrowRight /></Link>)}
          </div>
        </nav>
        <div className="nav-actions">
          <ThemeButton />
          <Link className="button button-secondary desktop-action" to={session ? "/account" : "/login"}>
            {session ? "Account" : "Log in"}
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
          <Link to="/pricing">Pro Monthly</Link>
          <Link to="/pricing">Pro Yearly</Link>
          <Link to="/pricing#compare">Free vs Pro</Link>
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
  ["Will these backlinks improve my rankings?", "There are no ranking guarantees. Most links come from public lookup, stats, WHOIS, SEO, and archive pages and are nofollow. They can help crawlers discover a URL, but quality content and authoritative links matter more."],
  ["Is this safe to use?", "Backlink Generator loads one public lookup URL at a time and never hides activity. Use it as a discovery aid, not as a replacement for a thoughtful SEO strategy."],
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
    items: ["2,500+ link library", "Unlimited Pro runs"],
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
            <h1 className="eyebrow"><Sparkles size={15} /> FREE BACKLINK GENERATOR · 100 FREE LINKS</h1>
            <p>Submit your URL to WHOIS, site stats and SEO lookup pages so search engines find it. 100 free links with a free account.</p>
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
                <span><CheckCircle2 /> {profile?.plan === "pro" ? "2,500+ link sources" : "No credit card · Pro for unlimited"}</span>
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
            <article><strong>2,500+</strong><span>Pro link library</span><p>Website and YouTube discovery.</p></article>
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
              ["02", "Refresh after a redesign", "Run your updated URL through public stats, archive, WHOIS, and SEO lookup destinations.", "Full visibility"],
              ["03", "Support content launches", "Use keyword-aware template patterns to organize a repeatable discovery workflow.", "Reusable settings"],
              ["04", "Promote a YouTube video", "Give Pro videos their own validated discovery run using watch or youtu.be links.", "Pro YouTube mode"],
              ["05", "Document every run", "Search completed results and export a clean CSV or TXT report for your records.", "Instant exports"],
            ].map(([number, title, body, metric]) => <article key={number}><span>{number}</span><div><h3>{title}</h3><p>{body}</p></div><strong>{metric}</strong><ArrowRight /></article>)}
          </div>
        </div>
      </section>

      <section className="section tinted">
        <div className="container split-heading">
          <div><span className="eyebrow">SIMPLE PRICING</span><h2>Start free. Go further with Pro.</h2></div>
          <Link className="text-link" to="/pricing">Compare all features <ArrowRight size={16} /></Link>
        </div>
        <div className="container pricing-preview">
          <article className="price-card">
            <Badge plan="free" /><h3>Free</h3><div className="price">₹0 <small>forever</small></div>
            <ul><li><Check /> 100 links per run</li><li><Check /> 1 free run (free account)</li><li><Check /> Website URLs</li><li><Check /> CSV export</li></ul>
            <Link className="button button-secondary full" to="/generator">Start free</Link>
          </article>
          <article className="price-card featured">
            <span className="popular">MOST POPULAR</span><Badge plan="pro" /><h3>Pro</h3><div className="price">{PRICE_MONTHLY_REGULAR && <s className="was-price">₹{PRICE_MONTHLY_REGULAR}</s>}₹{PRICE_MONTHLY} <small>/ month</small></div>
            <ul><li><Check /> Full 2,500+ link library</li><li><Check /> Unlimited runs</li><li><Check /> YouTube mode</li><li><Check /> History and priority speed</li></ul>
            <Link className="button button-gold full" to="/pricing">Unlock Pro <Crown size={16} /></Link>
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
      <section className="company-stats"><div className="container"><article><strong>100</strong><span>free links per run</span></article><article><strong>1</strong><span>free run with a free account</span></article><article><strong>2,500+</strong><span>Pro template capacity</span></article><article><strong>7 days</strong><span>refund policy</span></article></div></section>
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
            <section id="plans"><span className="eyebrow">PLANS & BILLING</span>{[["What is included for free?", "Free users get 100 website links per run and CSV or TXT exports, with no card details. A free account gets one free run, ever; after that, Pro gives unlimited runs. The live activity log, run controls and Tranco ranks are included too — the free plan is the full workflow, just capped in volume and source count."], ["What does Pro unlock?", "Pro unlocks the full active template library of 2,500+ backlink sources, YouTube mode for video URLs, unlimited runs per day, faster run speed, and saved run history across sessions. It is a one-time pass with no auto-renewal: when it expires the account simply returns to the free plan, and nothing is charged again unless you buy another pass."], ["What is the refund policy?", "A first-time Pro purchase can be refunded in full if you request it within seven days of payment. Email support with the address used at checkout and the refund is processed back to the original payment method. The policy covers the first payment only, so renewals and repeat passes are not refundable."]].map(([q, a]) => <Faq key={q} q={q} a={a} />)}</section>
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
      ["Information we process", "For signed-in accounts, Backlink Generator processes an email address, plan status, run limits, and completed run records. Tool settings stay in your browser. To enforce free limits and the audit preview cap, we store an anonymous random device ID in a cookie (lp_did) and a one-way hash of the IP address; neither identifies a person, and they are used only for those limits and aggregate stats. The free run is limited to one per account and device, and accounts made with temporary email addresses can't get it."],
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
async function payWithRazorpay(period: "monthly" | "yearly"): Promise<"paid" | "dismissed"> {
  const [order] = await Promise.all([
    api<{ orderId: string; keyId: string; amount: number; currency: string; description: string; email: string }>("/create-checkout", { method: "POST", body: JSON.stringify({ period }) }),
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

export function UpgradeModal({ onClose, title, copy }: { onClose: () => void; title?: string; copy?: string }) {
  const { session, profile } = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const isPro = profile?.plan === "pro";

  const checkout = async (period: "monthly" | "yearly") => {
    if (!session) {
      try { localStorage.setItem("linkpulse-upgrade-intent", "1"); } catch { /* Storage can be blocked. */ }
      onClose();
      return navigate("/login?mode=signup");
    }
    setBusy(period); setError("");
    try {
      if ((await payWithRazorpay(period)) === "paid") {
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

  const discount = PRICE_MONTHLY_REGULAR ? Math.round((1 - PRICE_MONTHLY / PRICE_MONTHLY_REGULAR) * 100) : 0;
  const options = [
    { period: "monthly" as const, name: "Pro Monthly", price: PRICE_MONTHLY, was: PRICE_MONTHLY_REGULAR, suffix: "/ 30 days", note: "One-time payment, no auto-renewal", badge: discount ? `−${discount}%` : "" },
    { period: "yearly" as const, name: "Pro Yearly", price: PRICE_YEARLY, was: null, suffix: "/ 365 days", note: `≈ ₹${Math.round(PRICE_YEARLY / 12)}/month · save ₹${YEARLY_SAVING}`, badge: "", best: true },
  ];
  const perks = ["2,500+ link sources (free gets 100)", "Unlimited runs, 3× faster", "YouTube backlink mode", "Unlimited SEO audits + PDF reports"];

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="completion-modal upgrade-modal" role="dialog" aria-modal="true" aria-labelledby="upgrade-title">
        <Button variant="ghost" className="modal-close" onClick={onClose} aria-label="Close"><X /></Button>
        <div className="upgrade-hero">
          <div className="upgrade-hero-top">
            <span className="completion-icon"><Crown /></span>
            {discount > 0 && !isPro && <span className="upgrade-ribbon"><Sparkles /> LAUNCH OFFER · SAVE {discount}%</span>}
          </div>
          <h2 id="upgrade-title">{title ?? (isPro ? "Extend your Pro access" : "Upgrade to Pro")}</h2>
          <p>{copy ?? "2,500+ link sources, YouTube mode, unlimited runs, unlimited website audits with PDF reports, and run history."}{isPro && profile?.pro_until ? ` Your Pro runs until ${new Date(profile.pro_until).toLocaleDateString()}; new time is added on top.` : ""}</p>
        </div>
        <ul className="upgrade-perks">{perks.map(perk => <li key={perk}><Check /> {perk}</li>)}</ul>
        <div className="upgrade-options">
          {options.map(option => (
            <button key={option.period} type="button" className={option.best ? "upgrade-option best" : "upgrade-option"} onClick={() => checkout(option.period)} disabled={!!busy}>
              {option.best && <em>BEST VALUE</em>}
              {option.badge && <i className="upgrade-off">{option.badge}</i>}
              <strong>{option.name}</strong>
              <span className="upgrade-price">{option.was && <s className="was-price">₹{option.was}</s>}₹{option.price.toLocaleString("en-IN")} <small>{option.suffix}</small></span>
              <small>{option.note}</small>
              <span className="upgrade-cta">{busy === option.period ? <><LoaderCircle className="spin" /> Opening…</> : <>Get {option.period === "yearly" ? "1 year" : "30 days"} <ArrowRight /></>}</span>
            </button>
          ))}
        </div>
        {discount > 0 && !isPro && <p className="upgrade-urgency"><Clock3 /> Launch price · returns to ₹{PRICE_MONTHLY_REGULAR} after the offer</p>}
        {error && <div className="form-message">{error}</div>}
        <div className="upgrade-trust"><span><ShieldCheck /> Secure Razorpay checkout</span><span><CheckCircle2 /> One-time payment</span><span><Clock3 /> 7-day refund</span></div>
      </section>
    </div>
  );
}

function AppShell({ children }: { children: ReactNode }) {
  const { profile } = useAuth();
  const [open, setOpen] = useState(false);
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const location = useLocation();
  useEffect(() => setOpen(false), [location.pathname]);
  const openUpgrade = () => { setOpen(false); setUpgradeOpen(true); };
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
  return (
    <UpgradeContext.Provider value={openUpgrade}>
    <div className="app-shell">
      <aside className={open ? "sidebar open" : "sidebar"}>
        <div className="sidebar-head"><Logo /><Button variant="ghost" className="sidebar-close" onClick={() => setOpen(false)}><X /></Button></div>
        <nav>
          <NavLink to="/generator"><LayoutDashboard /> Generator</NavLink>
          <NavLink to="/history"><HistoryIcon /> History {profile?.plan !== "pro" && <LockKeyhole size={14} />}</NavLink>
          <a href="#upgrade" onClick={event => { event.preventDefault(); openUpgrade(); }}><Crown /> {profile?.plan === "pro" ? "Extend Pro" : "Upgrade to Pro"}</a>
          <NavLink to="/account"><UserRound /> Account</NavLink>        </nav>
        <div className="sidebar-upgrade">
          <span><Sparkles size={17} /></span><strong>Unlock every link</strong><p>2,500+ links, YouTube mode and unlimited runs.</p>
          <Button type="button" variant="gold" className="full" onClick={openUpgrade}>{profile?.plan === "pro" ? "Extend Pro" : "Upgrade to Pro"}</Button>
        </div>
        <div className="sidebar-profile"><span>{profile?.email?.[0]?.toUpperCase()}</span><div><strong>{profile?.email}</strong><Badge plan={profile?.plan ?? "free"} /></div></div>
      </aside>
      <div className="app-main">
        <header className="app-header">
          <Button variant="ghost" className="menu-button app-menu" onClick={() => setOpen(true)}><Menu /></Button>
          <div><strong>{pageTitle(location.pathname)}</strong><span>Turn public lookup pages into discovery signals</span></div>
          <div><ThemeButton />{profile?.plan !== "pro" && <Button type="button" variant="gold" className="header-upgrade" onClick={openUpgrade}><Crown size={15} /> Upgrade</Button>}<Badge plan={profile?.plan ?? "free"} /></div>
        </header>
        <main className="app-content">{children}</main>
      </div>
      {open && <button className="sidebar-scrim" onClick={() => setOpen(false)} aria-label="Close sidebar" />}
      {upgradeOpen && <UpgradeModal onClose={() => setUpgradeOpen(false)} />}
    </div>
    </UpgradeContext.Provider>
  );
}

function pageTitle(path: string) {
  if (path.includes("history")) return "Run history";
  if (path.includes("pricing")) return "Plans & pricing";
  if (path.includes("account")) return "Account";
  if (path.includes("admin")) return "Admin";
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
      if (typeof saved.shuffle === "boolean") setShuffle(saved.shuffle);
    } catch { /* Ignore inaccessible or malformed local storage. */ }
  }, []);

  useEffect(() => {
    try { localStorage.setItem("linkpulse-settings", JSON.stringify({ url, mode, speed, shuffle })); } catch { /* Storage can be blocked. */ }
  }, [url, mode, speed, shuffle]);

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

  const generate = async () => {
    const validation = validate();
    if (validation) return setError(validation);
    if (type === "youtube" && !pro) return setError("YouTube mode is available on Pro.");
    if (!session) return askToSignIn();
    if (!pro && usage?.remaining === 0) return blockedByLimit();
    setError("");
    setResults([]);
    try {
      const data = await api<{ links: string[]; ranks?: (number | null)[]; available: number; usage?: Usage }>("/get-templates", {
        method: "POST",
        body: JSON.stringify({ targetUrl: url, type, shuffle, keyword, siteCategory: category }),
      });
      if (!data.links.length) throw new Error("No active templates are available.");
      setLinks(data.links);
      setRanks(data.ranks ?? []);
      setAvailable(data.available);
      if (data.usage) setUsage(data.usage);
      if (session) refresh();
      started.current = Date.now();
      setElapsed(0);
      setStatus("running");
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
      const next = links[results.length];
      if (mode === "tab") popup.current = window.open(next, "linkpulse-reusable-tab");
      const domain = new URL(next).hostname.replace("www.", "");
      setResults(current => [...current, { id: current.length + 1, url: next, domain, rank: ranks[current.length] ?? null, status: "sent", time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }) }]);
      setElapsed(Math.floor((Date.now() - started.current) / 1000));
    }, delay);
    return () => { if (timer.current) window.clearTimeout(timer.current); };
  }, [status, results, links, ranks, speed, mode]);

  useEffect(() => {
    if (status === "running" && links.length && results.length === links.length) {
      setStatus("finished");
      if (session) {
        api("/runs", { method: "POST", body: JSON.stringify({ targetUrl: url, linksTotal: links.length, linksSuccess: results.filter(r => r.status === "sent").length }) }).then(refresh).catch(() => undefined);
      }
    }
  }, [results.length, links.length, status, session]);

  const stop = () => {
    setStatus("finished");
    if (popup.current && !popup.current.closed) popup.current.close();
  };

  const progress = links.length ? Math.round((results.length / links.length) * 100) : 0;
  const currentUrl = links[results.length] || results.at(-1)?.url;
  const remaining = Math.max(links.length - results.length, 0);
  const perItem = speed === "slow" ? 3 : speed === "fast" ? .8 : 1.5;
  const runsLeft = usage?.remaining ?? 1;

  return (
    <div className="dashboard-stack">
      <div className="dashboard-intro">
        <div><h1>Generate discovery backlinks</h1><p>{pro ? "Unlimited runs across the full library of 2,500+ link sources." : session ? "Your first run of 100 links is free. After that, Pro gives unlimited runs and 2,500+ links." : "Sign in free to get your first 100 backlinks. After that, Pro gives unlimited runs and 2,500+ links."}</p></div>
        {!pro && <div className="runs-left"><span><Zap size={17} /></span><div><strong>{runsLeft ? "1 free run" : "Free run used"}</strong><small>{!runsLeft ? <button type="button" className="link-button" onClick={() => setGate(true)}>See Pro plans</button> : session ? "Ready to use" : <button type="button" className="link-button" onClick={askToSignIn}>Sign in to start</button>}</small></div></div>}
      </div>

      <section className="panel generator-panel">
        <div className="tabs">
          <button className={type === "website" ? "active" : ""} onClick={() => setType("website")}><Globe2 /> Website</button>
          <button className={type === "youtube" ? "active" : ""} onClick={() => pro ? setType("youtube") : setError("Upgrade to Pro to unlock YouTube mode.")}><Youtube /> YouTube video {!pro && <span><LockKeyhole size={12} /> PRO</span>}</button>
        </div>
        <div className="url-row">
          <div className="url-field"><Globe2 /><input value={url} onChange={e => setUrl(e.target.value)} placeholder={type === "youtube" ? "https://youtube.com/watch?v=..." : "https://yourwebsite.com"} aria-label="Target URL" /></div>
          <Button className="generate-button" onClick={generate} disabled={status === "running" || status === "paused"}><Sparkles /> Generate backlinks</Button>
        </div>
        {error && <div className="inline-error"><CircleHelp /> {error}</div>}
        <div className="options-grid">
          <fieldset><legend>Loading mode</legend><label className={mode === "iframe" ? "option active" : "option"}><input type="radio" checked={mode === "iframe"} onChange={() => setMode("iframe")} /><span><LayoutDashboard /></span><div><strong>In this page</strong><small>Loads in the background</small></div></label><label className={mode === "tab" ? "option active" : "option"}><input type="radio" checked={mode === "tab"} onChange={() => setMode("tab")} /><span><ExternalLink /></span><div><strong>Reusable tab</strong><small>One named browser tab</small></div></label></fieldset>
          <fieldset><legend>Speed</legend><div className="segmented">{[["slow", "Slow", "3s"], ["normal", "Normal", "1.5s"], ["fast", "Fast", "0.8s"]].map(([value, label, sub]) => <button key={value} className={speed === value ? "active" : ""} onClick={() => value === "fast" && !pro ? setError("Fast speed is a Pro feature.") : setSpeed(value)}>{label}<small>{sub} {value === "fast" && !pro && <LockKeyhole size={10} />}</small></button>)}</div></fieldset>
          <fieldset><legend>Order</legend><label className="toggle-row"><span><Shuffle /> Shuffle links<small>Vary the order each run</small></span><input type="checkbox" checked={shuffle} onChange={e => setShuffle(e.target.checked)} /><i /></label></fieldset>
        </div>
      </section>

      {(status !== "idle" || results.length > 0) && (
        <section className="panel progress-panel">
          <div className="panel-title"><div><span className={`run-state ${status}`} /> <strong>{status === "finished" ? "Run complete" : status === "paused" ? "Run paused" : "Generating backlinks"}</strong></div><div className="run-controls">{status === "running" && <Button variant="secondary" onClick={() => setStatus("paused")}><Pause /> Pause</Button>}{status === "paused" && <Button variant="secondary" onClick={() => setStatus("running")}><Play /> Resume</Button>}{status !== "finished" && <Button variant="ghost" onClick={stop}><Square /> Stop</Button>}</div></div>
          <div className="progress-meta"><div><strong>{results.length} <span>/ {links.length} links</span></strong><small>{progress}% complete</small></div><div><span>Elapsed <strong>{formatTime(elapsed)}</strong></span><span>ETA <strong>{formatTime(Math.round(remaining * perItem))}</strong></span></div></div>
          <div className="progress-track"><span style={{ width: `${progress}%` }} /></div>
          <div className="stat-strip"><div><CheckCircle2 /><span>Sent<strong>{results.filter(r => r.status === "sent").length}</strong></span></div><div><XCircle /><span>Failed<strong>{results.filter(r => r.status === "failed").length}</strong></span></div><div><Clock3 /><span>Remaining<strong>{remaining}</strong></span></div></div>
          <div className="live-grid">
            {/* Each destination is requested in an off-screen frame; the activity log below records it. */}
            {mode === "iframe" && currentUrl && <iframe className="background-loader" key={currentUrl} src={currentUrl} title="Backlink destination loading in the background" aria-hidden="true" tabIndex={-1} sandbox="allow-scripts allow-same-origin" />}
            <div className="log-card"><div className="log-head"><strong>Live activity</strong><span>{results.length} events</span></div><div className="log-list">{results.length === 0 && <div className="empty-log"><LoaderCircle className="spin" /> Waiting for the first link…</div>}{[...results].reverse().map(row => <div className="log-row" key={row.id}><span className={`status-icon ${row.status === "sent" ? "success" : "failed"}`}>{row.status === "sent" ? <Check /> : <X />}</span><div><strong>{row.domain} <RankBadge rank={row.rank} /></strong><a href={row.url} target="_blank" rel="noreferrer">{row.url}</a></div><time>{row.time}</time></div>)}</div></div>
          </div>
        </section>
      )}

      {status === "finished" && !pro && <div className="upgrade-banner"><span><Crown /></span><div><strong>You generated {results.length} of {available} available links</strong><p>Unlock the remaining {Math.max(available - results.length, 0)} with Pro, plus YouTube mode and unlimited runs.</p></div><Link className="button button-gold" to="/pricing">Unlock all links <ArrowRight /></Link></div>}

      {results.length > 0 && <Results results={results} />}
      {status === "finished" && !pro && results.length >= 100 && <CompletionModal results={results} />}
      {signIn && <SignInGate title="Sign in to get 100 free backlinks" copy="Create your free account to start. Your first run of 100 links begins as soon as you're in, with the URL you entered." next="/generator" onClose={() => setSignIn(false)} />}
      {gate && <UpgradeModal title="You've used your free run" copy="Pick a Pro pass to keep going: unlimited runs, 2,500+ link sources, YouTube mode, unlimited website audits with PDF reports, and run history." onClose={() => setGate(false)} />}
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

function CompletionModal({ results }: { results: Result[] }) {
  const openUpgrade = useUpgrade();
  const [open, setOpen] = useState(true);
  if (!open) return null;
  return (
    <div className="modal-backdrop" role="presentation">
      <section className="completion-modal" role="dialog" aria-modal="true" aria-labelledby="completion-title">
        <Button variant="ghost" className="modal-close" onClick={() => setOpen(false)} aria-label="Close"><X /></Button>
        <span className="completion-icon"><Sparkles /></span>
        <Badge plan="free" />
        <h2 id="completion-title">Your 100 free backlinks are done!</h2>
        <p>That was your free run. Pro unlocks 2,400+ more link sources, unlimited runs, YouTube mode and 3× faster speed.</p>
        <div className="completion-summary"><span><CheckCircle2 /> 100 links sent</span><span><Clock3 /> Report ready</span></div>
        <Button type="button" variant="gold" className="button-large full" onClick={() => { setOpen(false); openUpgrade(); }}>See Pro plans (from ₹{PRICE_MONTHLY}) <Crown /></Button>
        <Button variant="secondary" className="full" onClick={() => downloadResults(results, "csv")}><Download /> Download your 100-link CSV</Button>
        <small>One-time payment, no auto-renewal. 7-day refund on your first Pro payment.</small>
      </section>
    </div>
  );
}

function Results({ results }: { results: Result[] }) {
  const [query, setQuery] = useState("");
  const filtered = results.filter(r => r.domain.includes(query.toLowerCase()));
  const download = (kind: "csv" | "txt") => {
    downloadResults(results, kind);
  };
  return (
    <section className="panel results-panel">
      <div className="results-head"><div><h2>Results</h2><p>{results.length} processed links ready to export.</p></div><div><Button variant="secondary" onClick={() => navigator.clipboard.writeText(results.map(r => r.url).join("\n"))}><Copy /> Copy all</Button><Button variant="secondary" onClick={() => download("csv")}><Download /> CSV</Button><Button variant="secondary" onClick={() => download("txt")}><FileDown /> TXT</Button></div></div>
      <div className="results-layout">
        <div className="results-table-wrap">
          <div className="table-search"><Search /><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search domains…" /></div>
          <table><thead><tr><th>Status</th><th>Rank</th><th>Domain & URL</th><th>Time</th><th /></tr></thead><tbody>{filtered.map(row => <tr key={row.id}><td><span className="status-pill"><Check /> Sent</span></td><td><RankBadge rank={row.rank} /></td><td><strong>{row.domain}</strong><a href={row.url} target="_blank" rel="noreferrer">{row.url}</a></td><td>{row.time}</td><td><Button variant="ghost" className="icon-button" onClick={() => navigator.clipboard.writeText(row.url)} aria-label={`Copy ${row.domain}`}><Copy /></Button></td></tr>)}</tbody></table>
        </div>

      </div>
    </section>
  );
}

const plans = [
  { name: "Free", price: "₹0", suffix: "forever", copy: "For trying Backlink Generator once with a free account.", features: ["100 links, 1 free run", "No credit card needed", "1 full website audit", "Website URLs", "CSV and TXT export"], action: "Start free", period: "free" },
  { name: "Pro Monthly", price: `₹${PRICE_MONTHLY}`, was: PRICE_MONTHLY_REGULAR, suffix: "/ month", copy: "30 days of full Pro access for a one-time payment. No auto-renewal.", features: ["Full 2,500+ link list", "Unlimited runs", "Unlimited website audits + PDF reports", "YouTube backlinks", "Run history", "Priority speed"], action: "Choose monthly", period: "monthly" },
  { name: "Pro Yearly", price: `₹${PRICE_YEARLY}`, suffix: "/ year", copy: "365 days of full Pro access for a one-time payment. The best value.", features: ["Everything in Pro", `Save ₹${YEARLY_SAVING} each year`, "Unlimited website audits + PDF reports", "YouTube backlinks", "Run history", "Priority speed"], action: "Choose yearly", period: "yearly" },
];

function Pricing() {
  const { session } = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const checkout = async (period: string) => {
    if (period === "free") return navigate("/generator");
    if (!session) return navigate("/login");
    setBusy(period); setError("");
    try {
      if ((await payWithRazorpay(period as "monthly" | "yearly")) === "paid") { window.location.assign("/account?payment=success"); return; }
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Checkout unavailable."); }
    setBusy("");
  };
  return (
    <div className="pricing-page">
      <section className="pricing-hero"><span className="eyebrow"><Crown /> PRICING</span><h1>A simple plan for every stage.</h1><p>Start free and upgrade when you need the full library, YouTube mode, and unlimited runs.</p></section>
      {error && <div className="pricing-error">{error}</div>}
      <div className="container plan-grid">
        {plans.map((plan, index) => <article className={`plan-card ${index === 1 ? "recommended" : ""}`} key={plan.name}>{index === 1 && <span className="recommended-label">MOST POPULAR</span>}<div className="plan-card-top"><Badge plan={index ? "pro" : "free"} /><h2>{plan.name}</h2><p>{plan.copy}</p></div><div className="price">{"was" in plan && plan.was && <s className="was-price">₹{plan.was}</s>}{plan.price} <small>{plan.suffix}</small></div><Button variant={index ? "gold" : "secondary"} className="full" onClick={() => checkout(plan.period)} disabled={busy === plan.period}>{busy === plan.period && <LoaderCircle className="spin" />}{plan.action}</Button><ul>{plan.features.map(f => <li key={f}><CheckCircle2 /> {f}</li>)}</ul></article>)}
      </div>
      <p className="refund-note"><ShieldCheck /> 7-day refund policy. Contact us within seven days of your first payment.</p>
      <section className="container comparison" id="compare"><div><span className="eyebrow">COMPARE PLANS</span><h2>Everything you need to choose.</h2></div><table><thead><tr><th>Feature</th><th>Free</th><th>Pro</th></tr></thead><tbody>{[["Links per run", "100", "2,500+"], ["Runs", "1 free run (lifetime)", "Unlimited"], ["Website mode", "Yes", "Yes"], ["YouTube mode", "—", "Yes"], ["Exports", "CSV / TXT", "CSV / TXT"], ["Run history", "—", "Yes"], ["Fast speed", "—", "Yes"]].map(row => <tr key={row[0]}>{row.map((cell, i) => <td key={i}>{i > 0 && cell === "Yes" ? <CheckCircle2 className="check-cell" /> : cell}</td>)}</tr>)}</tbody></table></section>
      <section className="honesty container"><ShieldCheck /><div><h3>A clear promise, not a ranking guarantee.</h3><p>Backlink Generator links are mostly nofollow links from public lookup pages. They can help search engines discover a site, but they do not guarantee higher rankings.</p></div></section>
    </div>
  );
}

function HistoryPage() {
  const [runs, setRuns] = useState<Array<{ id: string; target_url: string; links_total: number; links_success: number; created_at: string }>>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => { api<{ runs: typeof runs }>("/runs").then(data => setRuns(data.runs)).finally(() => setLoading(false)); }, []);
  return (
    <div className="dashboard-stack"><div className="dashboard-intro"><div><h1>Run history</h1><p>Review and re-download your completed Pro runs.</p></div></div><section className="panel"><div className="history-list">{loading && <div className="empty-state"><LoaderCircle className="spin" /> Loading history…</div>}{!loading && !runs.length && <div className="empty-state"><HistoryIcon /><h3>No completed runs yet</h3><p>Your completed generator runs will appear here.</p><Link className="button button-primary" to="/generator">Start a run</Link></div>}{runs.map(run => <div className="history-row" key={run.id}><span><Globe2 /></span><div><strong>{run.target_url}</strong><small>{new Date(run.created_at).toLocaleString()}</small></div><div><strong>{run.links_success}/{run.links_total}</strong><small>links sent</small></div><Button variant="secondary"><Download /> Download</Button></div>)}</div></section></div>
  );
}

type Purchase = { id: string; period: string; amount: number; currency: string; razorpay_payment_id: string | null; paid_at: string | null; created_at: string };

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
      <div><h2>Purchase history</h2><p>Your Pro payments and receipts.</p></div>
      <div className="purchase-list">
        {purchases === null && <div className="empty-state"><LoaderCircle className="spin" /> Loading purchases…</div>}
        {failed && <div className="form-message">Could not load your purchases. Please refresh.</div>}
        {purchases && !failed && !purchases.length && <p className="purchase-empty">No purchases yet. When you upgrade to Pro, your receipts will show up here.</p>}
        {purchases?.map(p => (
          <div className="purchase-row" key={p.id}>
            <div><strong>Pro {p.period === "yearly" ? "Yearly" : "Monthly"}</strong><small>{new Date(p.paid_at ?? p.created_at).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}{p.razorpay_payment_id ? ` · ${p.razorpay_payment_id}` : ""}</small></div>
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
    if (payment === "success") { setMessage("Payment received. Welcome to Backlink Generator Pro!"); refresh(); setPurchaseKey(k => k + 1); }
    if (payment === "failed") setMessage("The payment was not completed. You have not been charged for Pro.");
    if (payment) window.history.replaceState(null, "", "/account");
  }, []);
  const signOut = async () => { await supabase.auth.signOut(); navigate("/"); };
  return (
    <div className="dashboard-stack"><div className="dashboard-intro"><div><h1>Account settings</h1><p>Manage your profile, plan, and account security.</p></div></div>
      {message && <div className="inline-error"><CircleHelp /> {message}</div>}
      <section className="panel account-section"><div><h2>Profile</h2><p>Your sign-in details.</p></div><div className="account-fields"><label>Email address<input value={profile?.email ?? ""} disabled /></label><Button variant="secondary" onClick={signOut}><LogOut /> Sign out</Button></div></section>
      <section className="panel account-section"><div><h2>Subscription</h2><p>Manage billing and your current plan.</p></div><div className="subscription-box"><div><Badge plan={profile?.plan ?? "free"} /><strong>{profile?.plan === "pro" ? "Backlink Generator Pro" : "Backlink Generator Free"}</strong><span>{profile?.plan === "pro" && profile.pro_until ? `Pro until ${new Date(profile.pro_until).toLocaleDateString()}` : "Upgrade any time"}</span></div>{profile?.plan === "pro" ? <Button type="button" variant="secondary" onClick={openUpgrade}>Extend Pro</Button> : <Button type="button" variant="gold" onClick={openUpgrade}>Upgrade to Pro</Button>}</div></section>
      <section className="panel account-section danger-zone"><div><h2>Delete account</h2><p>Permanently delete your account and run history.</p></div><Button variant="danger" onClick={() => setMessage("Please contact support to verify account deletion.")}><Trash2 /> Delete account</Button></section>
      <PurchaseHistory reloadKey={purchaseKey} />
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
    case "/generator": page = <Generator />; layout = "app"; break;
    case "/history": page = <RequireAuth pro><HistoryPage /></RequireAuth>; layout = "app"; break;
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
