"use client";

import NextLink from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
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
  Shuffle,
  Sparkles,
  Square,
  Sun,
  Trash2,
  Upload,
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
import { api, supabase } from "../lib/supabase";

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

type Result = {
  id: number;
  url: string;
  domain: string;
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
    return supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
      if (!next) setProfile(null);
    }).data.subscription.unsubscribe;
  }, []);

  return (
    <AuthContext.Provider value={{ session, profile, loading, refresh }}>
      {children}
    </AuthContext.Provider>
  );
}

function useAuth() {
  return useContext(AuthContext);
}

const seoByPath: Record<string, { title: string; description: string }> = {
  "/": { title: "LinkPulse – Generate 100 Free Discovery Backlinks", description: "Generate up to 100 public discovery backlinks without signing up. Watch every destination load and export transparent results." },
  "/platform": { title: "Backlink Discovery Platform | LinkPulse", description: "Explore LinkPulse URL validation, visible generation, live activity, run controls, and backlink reporting capabilities." },
  "/solutions": { title: "Backlink Discovery Solutions | LinkPulse", description: "Transparent backlink discovery workflows for website launches, content updates, YouTube videos, and agency reporting." },
  "/resources": { title: "SEO Discovery Resources | LinkPulse", description: "Practical guides for public lookup backlinks, transparent generation, YouTube discovery, and responsible SEO expectations." },
  "/company": { title: "About LinkPulse | Transparent Backlink Discovery", description: "Learn why LinkPulse is built around visible automation, honest SEO claims, clear controls, and useful free access." },
  "/about": { title: "About LinkPulse | Transparent Backlink Discovery", description: "Learn why LinkPulse is built around visible automation, honest SEO claims, clear controls, and useful free access." },
  "/faq": { title: "LinkPulse Help Center and FAQ", description: "Answers about free backlink runs, Pro plans, YouTube mode, exports, privacy, billing, and responsible SEO expectations." },
  "/contact": { title: "Contact LinkPulse", description: "Contact LinkPulse for product questions, billing support, refunds, template imports, and product feedback." },
  "/privacy": { title: "Privacy Policy | LinkPulse", description: "Read how LinkPulse processes account information, guest browser data, run records, and subscription information." },
  "/terms": { title: "Terms of Service | LinkPulse", description: "Review the LinkPulse terms for permitted use, subscriptions, availability, and backlink ranking expectations." },
  "/refund-policy": { title: "7-Day Refund Policy | LinkPulse", description: "Review LinkPulse refund eligibility, cancellation guidance, and how to request a first-payment refund." },
  "/pricing": { title: "LinkPulse Pricing – Free, Monthly and Yearly Pro", description: "Compare LinkPulse Free and Pro plans, including 500+ links, YouTube mode, unlimited runs, history, and faster generation." },
  "/login": { title: "Sign In or Create an Account | LinkPulse", description: "Sign in to LinkPulse to access Pro backlink generation, account settings, subscriptions, and run history." },
  "/generator": { title: "Free Backlink Generator | LinkPulse", description: "Generate up to 100 free public discovery backlinks with visible loading, instant controls, live progress, and CSV exports." },
  "/history": { title: "Backlink Run History | LinkPulse", description: "Review completed LinkPulse Pro backlink generation runs and download prior reports." },
  "/account": { title: "LinkPulse Account and Subscription", description: "Manage your LinkPulse account, plan, subscription, renewal date, and account controls." },
  "/admin": { title: "LinkPulse Administration", description: "Manage LinkPulse templates, user plans, and product activity." },
};

function SeoManager() {
  const location = useLocation();
  useEffect(() => {
    const seo = seoByPath[location.pathname] ?? { title: "LinkPulse", description: "Transparent public backlink discovery." };
    document.title = seo.title;
    const setMeta = (selector: string, attribute: string, value: string, content: string) => {
      let element = document.head.querySelector<HTMLMetaElement>(selector);
      if (!element) {
        element = document.createElement("meta");
        element.setAttribute(attribute, value);
        document.head.appendChild(element);
      }
      element.content = content;
    };
    setMeta('meta[name="description"]', "name", "description", seo.description);
    setMeta('meta[property="og:title"]', "property", "og:title", seo.title);
    setMeta('meta[property="og:description"]', "property", "og:description", seo.description);
    setMeta('meta[property="og:type"]', "property", "og:type", "website");
    setMeta('meta[name="twitter:card"]', "name", "twitter:card", "summary_large_image");
    setMeta('meta[name="robots"]', "name", "robots", location.pathname === "/admin" ? "noindex,nofollow" : "index,follow");
    let canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement("link");
      canonical.rel = "canonical";
      document.head.appendChild(canonical);
    }
    canonical.href = `${window.location.origin}${location.pathname}`;
  }, [location.pathname]);
  return null;
}

function Logo() {
  return (
    <Link className="logo" to="/" aria-label="LinkPulse home">
      <span className="logo-mark"><Activity size={20} /></span>
      <span>Link<span>Pulse</span></span>
    </Link>
  );
}

function BrandLockup() {
  return (
    <div className="brand-lockup">
      <Logo />
      <span className="google-compatibility">
        <i aria-hidden="true">G</i>
        Built for Google Search discovery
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
  const menus = [
    { name: "Platform", summary: "Explore the complete LinkPulse workflow.", links: [["Platform overview", "/platform", "One workflow from URL to report"], ["URL intelligence", "/platform#capabilities", "Validate website and YouTube targets"], ["Visible generation", "/platform#workflow", "Watch each destination load"], ["Reports and exports", "/platform#reporting", "Search, copy, CSV, and TXT"], ["Run controls", "/platform#workflow", "Pause, resume, and stop instantly"], ["Speed and ordering", "/platform#capabilities", "Control pacing and shuffle links"], ["YouTube mode", "/solutions#youtube", "Pro video discovery workflows"], ["Template security", "/privacy", "Protected server-side delivery"]] },
    { name: "Solutions", summary: "Discovery patterns for different growth teams.", links: [["New website launches", "/solutions#launch", "Build initial public discovery paths"], ["Content refreshes", "/solutions#refresh", "Repeat discovery after major changes"], ["YouTube discovery", "/solutions#youtube", "Validated Pro video workflows"], ["Agency reporting", "/solutions#agencies", "Clear client-ready run records"], ["SaaS teams", "/solutions#launch", "Support a new product launch"], ["E-commerce", "/solutions#refresh", "Refresh changing store pages"], ["Publishers", "/solutions#launch", "Support new editorial content"], ["Local business", "/solutions#refresh", "Refresh public business URLs"]] },
    { name: "Resources", summary: "Learn responsible backlink discovery.", links: [["Resource center", "/resources", "Guides and product education"], ["SEO fundamentals", "/resources#seo", "Understand public lookup links"], ["Help center", "/faq", "Product and billing answers"], ["Pricing guide", "/pricing", "Compare Free and Pro"], ["Privacy guide", "/privacy", "Data processing and controls"], ["Refund guide", "/refund-policy", "Understand the seven-day policy"], ["Contact support", "/contact", "Ask a product or billing question"], ["Responsible use", "/terms", "Review service terms"]] },
    { name: "Company", summary: "Learn how and why LinkPulse is built.", links: [["About LinkPulse", "/company", "Our approach and principles"], ["Contact", "/contact", "Product and billing support"], ["Privacy", "/privacy", "How information is processed"], ["Terms", "/terms", "Rules for responsible use"], ["Our principles", "/company#principles", "Transparency and user control"], ["Refund policy", "/refund-policy", "Seven-day first-payment policy"], ["Security model", "/privacy#security", "RLS and protected templates"], ["Help center", "/faq", "Common questions and answers"]] },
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
          <p>Save $49 with Pro Yearly and keep unlimited runs all year.</p>
          <Link to="/pricing">View yearly plan <ArrowRight /></Link>
        </div>
      </div>
      <div className="container nav-row">
        <BrandLockup />
        <nav className={open ? "nav-links open" : "nav-links"}>
          {menus.map(menu => <button key={menu.name} className={activeMenu === menu.name ? "active" : ""} onClick={() => setActiveMenu(activeMenu === menu.name ? "" : menu.name)} aria-expanded={activeMenu === menu.name}>{menu.name}<ChevronDown /></button>)}
          <NavLink to="/pricing">Pricing</NavLink>
        </nav>
        <div className="nav-actions">
          <ThemeButton />
          <Link className="button button-secondary desktop-action" to={session ? "/account" : "/login"}>
            {session ? "Account" : "Log in"}
          </Link>
          <Link className="button button-primary desktop-action" to="/generator">
            Start free <ArrowRight />
          </Link>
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
      {activeMenu && <div className="mega-drawer">
        <div className="container">
          <div className="mega-intro"><span>EXPLORE {activeMenu.toUpperCase()}</span><h2>{menus.find(menu => menu.name === activeMenu)?.summary}</h2><Link to={`/${activeMenu.toLowerCase()}`}>View all {activeMenu.toLowerCase()} <ArrowRight /></Link></div>
          <div className="mega-links">{menus.find(menu => menu.name === activeMenu)?.links.map(([label, href, description], index) => <Link to={href} key={label}><span>0{index + 1}</span><div><strong>{label}</strong><small>{description}</small></div><ArrowRight /></Link>)}</div>
          <div className="mega-promo"><span><Sparkles /></span><small>START WITHOUT SIGNING UP</small><strong>Generate your first 100 links free.</strong><Link className="button button-primary" to="/generator">Open generator</Link></div>
        </div>
      </div>}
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
          <Link to="/history">Run history</Link>
          <Link to="/account">Account</Link>
          <Link to="/faq">FAQ</Link>
        </div>
        <div>
          <strong>Solutions</strong>
          <Link to="/solutions#launch">Website launches</Link>
          <Link to="/solutions#refresh">Content refreshes</Link>
          <Link to="/solutions#youtube">YouTube discovery</Link>
          <Link to="/solutions#agencies">Agency reporting</Link>
          <Link to="/platform#reporting">CSV reporting</Link>
        </div>
        <div>
          <strong>Resources</strong>
          <Link to="/resources">Resource center</Link>
          <Link to="/resources#seo">SEO fundamentals</Link>
          <Link to="/faq">Help center</Link>
          <Link to="/refund-policy">Refund help</Link>
          <Link to="/contact">Support</Link>
        </div>
        <div>
          <strong>Company</strong>
          <Link to="/company">About</Link>
          <Link to="/contact">Contact</Link>
          <Link to="/company#principles">Principles</Link>
          <a href="mailto:hello@linkpulse.app">Email us</a>
        </div>
        <div>
          <strong>Compare</strong>
          <Link to="/pricing">Free plan</Link>
          <Link to="/pricing">Pro Monthly</Link>
          <Link to="/pricing">Pro Yearly</Link>
          <Link to="/platform">Free vs Pro</Link>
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
          <article><span><Crown /></span><strong>STRIPE-HOSTED</strong><small>BILLING</small></article>
          <article><span><MousePointerIcon /></span><strong>USER-INITIATED</strong><small>RUNS</small></article>
          <article><span><Activity /></span><strong>VISIBLE</strong><small>ACTIVITY</small></article>
        </div>
        <small className="trust-note">Safeguard indicators describe product architecture and are not third-party certification marks.</small>
      </div>
      <div className="container footer-bottom">
        <span>© 2026 LinkPulse</span>
        <span>Built for responsible site discovery</span>
      </div>
    </footer>
  );
}

function Root({ children }: { children: ReactNode }) {
  return (
    <AuthProvider>
      <SeoManager />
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

const faqItems = [
  ["Will these backlinks improve my rankings?", "There are no ranking guarantees. Most links come from public lookup, stats, WHOIS, SEO, and archive pages and are nofollow. They can help crawlers discover a URL, but quality content and authoritative links matter more."],
  ["Is this safe to use?", "LinkPulse loads one public lookup URL at a time and never hides activity. Use it as a discovery aid, not as a replacement for a thoughtful SEO strategy."],
  ["What does the free plan include?", "Free accounts receive up to 100 website links per run, three runs per day, and CSV exports."],
  ["Can I use YouTube URLs?", "YouTube mode is included with Pro. LinkPulse validates watch and youtu.be links, then uses the extracted video ID."],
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
    body: "Choose visible panel or reusable-tab loading, tune the pace, and shuffle the sequence to match your workflow.",
    items: ["Visible loading controls", "Saved run preferences"],
    accent: "One clear configuration",
  },
  {
    label: "GENERATE",
    title: "Watch every link",
    feature: "Transparent Automation",
    body: "Follow each public lookup page in real time with instant pause, resume, and stop controls.",
    items: ["Live destination preview", "Immediate run controls"],
    accent: "Nothing runs hidden",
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
    items: ["500+ link library", "Unlimited Pro runs"],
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

  const previewDomain = useMemo(() => {
    try { return new URL(targetUrl).hostname.replace("www.", ""); }
    catch { return "yourwebsite.com"; }
  }, [targetUrl]);
  const guestRunsToday = useMemo(() => {
    if (typeof window === "undefined") return 0;
    try {
      const usage = JSON.parse(localStorage.getItem("linkpulse-guest-usage") || "{}");
      return usage.date === new Date().toISOString().slice(0, 10) ? usage.runs || 0 : 0;
    } catch { return 0; }
  }, []);
  const stage = explorerStages[explorerTab];

  return (
    <>
      <section className="hero">
        <div className="hero-glow" />
        <div className="container hero-grid">
          <div className="hero-copy">
            <span className="eyebrow"><Sparkles size={15} /> DISCOVERY AUTOMATION, BUILT FOR CLARITY</span>
            <h1>The simplest way to get your site <span>discovered.</span></h1>
            <p>Generate 100 free discovery backlinks across public lookup platforms. No signup, no hidden tabs, and no black-box promises.</p>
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
                <span><Zap /> Runs remaining today: <strong>{Math.max(3 - (profile?.runs_today ?? guestRunsToday), 0)}/3 free runs</strong></span>
                <span><CheckCircle2 /> No signup or credit card required</span>
              </div>
            </form>
            <p className="hero-disclaimer"><ShieldCheck /> Links are public indexing and lookup-page mentions designed to support search-engine discovery. Rankings are never guaranteed.</p>
            <div className="hero-proof">
              <div><strong>100</strong><span>free links per run</span></div>
              <i />
              <div><strong>3</strong><span>free runs every day</span></div>
              <i />
              <div><strong>0</strong><span>hidden processes</span></div>
            </div>
          </div>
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
            <div className="visual-count"><strong>100</strong><span>public discovery opportunities ready</span></div>
            {[
              ["stats.example.com", "Site statistics"],
              ["whois.example.com", "Domain lookup"],
              ["seo.example.com", "SEO analysis"],
              ["archive.example.com", "Public archive"],
            ].map(([domain, state], index) => (
              <div className="visual-row" key={domain}>
                <span className="status-icon success"><Check size={13} /></span>
                <span><strong>{domain}</strong>{keyword && <small>“{keyword}”</small>}</span>
                <small>{state}</small>
              </div>
            ))}
            <div className="visual-pulse"><Activity size={19} /> Ready when you click start</div>
          </div>
        </div>
      </section>

      <section className="proof-strip" aria-label="LinkPulse use cases">
        <div className="container">
          <span>Built for modern growth teams</span>
          <div><strong>SaaS</strong><strong>E-commerce</strong><strong>Agencies</strong><strong>Publishers</strong><strong>Local business</strong></div>
        </div>
      </section>

      {profile?.plan !== "pro" && <section className="ad-section"><div className="ad ad-wide"><span>ADVERTISEMENT</span>728 × 90</div></section>}

      <section className="platform-section" id="platform">
        <div className="container">
          <div className="platform-heading">
            <span className="eyebrow">THE LINKPULSE WORKFLOW</span>
            <h2>One platform. Every stage of discovery.</h2>
            <p>Move from a raw URL to a clear, exportable backlink report with full visibility at every step.</p>
          </div>
          <div className="lifecycle-tabs" role="tablist" aria-label="LinkPulse workflow stages">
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
                <strong>LinkPulse workspace</strong>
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
            <h2>From URL to discovery in three steps</h2>
            <p>No hidden tabs, no mystery automation. You stay in control from start to finish.</p>
          </div>
          <div className="steps-grid">
            {[
              [Link2, "01", "Paste your URL", "Enter a website URL. Pro users can also paste a YouTube video link."],
              [Settings2, "02", "Choose your pace", "Pick a visible iframe or reusable tab, then set a comfortable speed."],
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
          <div className="impact-heading"><span className="eyebrow">THE LINKPULSE IMPACT</span><h2>Built for clarity. Measured in outcomes.</h2><p>Transparent product limits, no inflated SEO claims, and a workflow you can inspect from start to finish.</p></div>
          <div className="impact-grid">
            <article><strong>100</strong><span>free links per run</span><p>No signup required to start.</p></article>
            <article><strong>3×</strong><span>faster Pro speed</span><p>Move from 1.5s to 0.8s pacing.</p></article>
            <article><strong>500+</strong><span>Pro link library</span><p>Website and YouTube discovery.</p></article>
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
            <Badge plan="free" /><h3>Free</h3><div className="price">$0 <small>forever</small></div>
            <ul><li><Check /> 100 links per run</li><li><Check /> 3 runs per day</li><li><Check /> Website URLs</li><li><Check /> CSV export</li></ul>
            <Link className="button button-secondary full" to="/generator">Start free</Link>
          </article>
          <article className="price-card featured">
            <span className="popular">MOST POPULAR</span><Badge plan="pro" /><h3>Pro</h3><div className="price">$9 <small>/ month</small></div>
            <ul><li><Check /> Full 500+ link library</li><li><Check /> Unlimited runs</li><li><Check /> YouTube mode</li><li><Check /> History and priority speed</li></ul>
            <Link className="button button-gold full" to="/pricing">Unlock Pro <Crown size={16} /></Link>
          </article>
        </div>
      </section>

      <section className="section" id="faq">
        <div className="container faq-layout">
          <div><span className="eyebrow">FAQ</span><h2>Questions, answered honestly.</h2><p>Backlinks should never be a black box. Here’s exactly what LinkPulse does.</p></div>
          <div className="faq-list">
            {faqItems.map(([q, a], index) => <Faq key={q} q={q} a={a} initiallyOpen={index === 0} />)}
          </div>
        </div>
      </section>

      <section className="resources-section" id="resources">
        <div className="container">
          <div className="resources-heading"><div><span className="eyebrow">LATEST THINKING</span><h2>Practical guidance for responsible discovery.</h2></div><Link to="/resources">Explore all resources <ArrowRight /></Link></div>
          <div className="resource-grid">
            <article><span>GUIDE</span><div className="resource-art purple"><Link2 /></div><h3>What discovery backlinks can—and cannot—do for SEO</h3><Link to="/resources">Read the guide <ArrowRight /></Link></article>
            <article><span>PLAYBOOK</span><div className="resource-art green"><Youtube /></div><h3>A transparent workflow for launching YouTube content</h3><Link to="/pricing">Explore YouTube Pro <ArrowRight /></Link></article>
            <article><span>PRODUCT</span><div className="resource-art dark"><BarChart3 /></div><h3>How to read and export your LinkPulse run results</h3><Link to="/generator">Start a free run <ArrowRight /></Link></article>
          </div>
        </div>
      </section>

      <section className="final-cta">
        <div className="container">
          <div><span className="eyebrow">START WITH 100 FREE LINKS</span><h2>Make your next discovery run visible from the start.</h2><p>No signup required. Paste your URL and follow every destination live.</p></div>
          <form onSubmit={startFromHero}><input type="url" value={targetUrl} onChange={event => setTargetUrl(event.target.value)} placeholder="https://yourwebsite.com" required /><Button>Start free <ArrowRight /></Button></form>
        </div>
      </section>

      <button className="chat-widget" onClick={() => setChatOpen(!chatOpen)} aria-label="Open LinkPulse help">{chatOpen ? <X /> : <MessageCircle />}</button>
      {chatOpen && <aside className="chat-popover"><div><span><Activity /></span><div><strong>LinkPulse help</strong><small>Usually replies instantly</small></div></div><p>Ready to create your first 100 discovery links?</p><Link className="button button-primary full" to="/generator">Open generator <ArrowRight /></Link><Link to="/faq" onClick={() => setChatOpen(false)}>Browse common questions</Link></aside>}
    </>
  );
}

function Faq({ q, a, initiallyOpen = false }: { q: string; a: string; initiallyOpen?: boolean }) {
  const [open, setOpen] = useState(initiallyOpen);
  return (
    <div className="faq-item">
      <button onClick={() => setOpen(!open)} aria-expanded={open}>{q}<ChevronDown className={open ? "rotate" : ""} /></button>
      {open && <p>{a}</p>}
    </div>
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
      <InnerHero eyebrow="LINKPULSE PLATFORM" title="One transparent workflow from URL to report." description="Configure, run, monitor, and export public discovery links without hidden automation or inflated promises.">
        <Link className="button button-primary button-large" to="/generator">Start 100 links free <ArrowRight /></Link>
        <Link className="button button-secondary button-large" to="/pricing">Compare plans</Link>
      </InnerHero>
      <section className="inner-section" id="capabilities">
        <div className="container">
          <div className="inner-section-heading"><span className="eyebrow">PLATFORM CAPABILITIES</span><h2>Everything needed for a controlled discovery run.</h2><p>Each capability is designed around visibility, deliberate user action, and usable output.</p></div>
          <div className="capability-grid">
            {[
              [Globe2, "URL intelligence", "Validate HTTP, HTTPS, YouTube watch, and youtu.be URLs before a run starts."],
              [Settings2, "Flexible configuration", "Choose a visible panel or reusable tab, set the pace, and shuffle the sequence."],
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
            <div className="showcase-visual"><div className="showcase-window"><div><i /><i /><i /><small>linkpulse.app</small></div><section><span><Activity /></span><h4>{stage.accent}</h4><p>{stage.body}</p><div className="showcase-progress"><i /></div><small>Ready to continue</small></section></div></div>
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
      <InnerHero eyebrow="SOLUTIONS" title="Discovery workflows for every stage of growth." description="Whether a domain is brand new or an established content engine, LinkPulse keeps public lookup generation simple and observable.">
        <Link className="button button-primary button-large" to="/generator">Start free <ArrowRight /></Link>
      </InnerHero>
      <section className="inner-section">
        <div className="container solution-stack">
          {[
            ["01", "New website launches", "Create initial public lookup mentions after a new domain goes live.", ["No signup for the first 100 links", "Visible one-at-a-time loading", "Immediate CSV report"], Globe2],
            ["02", "Content and product updates", "Repeat a controlled discovery workflow after major content, URL, or brand changes.", ["Saved local preferences", "Keyword-aware patterns", "Shuffle for varied ordering"], RefreshCw],
            ["03", "YouTube video discovery", "Use a validated video ID across supported public video lookup templates with Pro.", ["Watch and youtu.be validation", "Full Pro template library", "Unlimited daily runs"], Youtube],
            ["04", "Agency reporting", "Give clients a clear record of every public destination processed in a run.", ["Searchable result table", "CSV and TXT exports", "Pro run history"], BarChart3],
          ].map(([number, title, body, benefits, Icon], index) => {
            const I = Icon as typeof Globe2;
            const ids = ["launch", "refresh", "youtube", "agencies"];
            return <article className="solution-row" id={ids[index]} key={title as string}><div><span>{number as string}</span><h2>{title as string}</h2><p>{body as string}</p>{(benefits as string[]).map(item => <small key={item}><CheckCircle2 /> {item}</small>)}<Link className="text-link" to={index === 2 ? "/pricing" : "/generator"}>{index === 2 ? "Explore Pro" : "Try it free"} <ArrowRight /></Link></div><div className={`solution-visual tone-${index + 1}`}><span><I /></span><div><small>LINKPULSE WORKFLOW</small><strong>{title as string}</strong><p>{body as string}</p><i /></div></div></article>;
          })}
        </div>
      </section>
      <MarketingCta />
    </div>
  );
}

const resourceItems = [
  ["SEO FUNDAMENTALS", "What public discovery links actually do", "Learn how public lookup pages can support discovery without promising ranking improvements.", Link2],
  ["GETTING STARTED", "Your first transparent backlink run", "A practical walkthrough of URL validation, visible loading, controls, and exports.", Play],
  ["YOUTUBE", "Preparing a video URL for discovery", "Understand supported YouTube formats and how LinkPulse safely extracts a video ID.", Youtube],
  ["REPORTING", "Reading your run results", "Interpret sent, failed, and remaining counters and export a useful report.", BarChart3],
  ["STRATEGY", "Free versus Pro workflows", "Choose the right limits, speed, history, and template access for your needs.", Crown],
  ["TRUST", "Why LinkPulse avoids ranking guarantees", "A clear explanation of nofollow mentions, public lookup pages, and responsible expectations.", ShieldCheck],
];

function ResourcesPage() {
  const [filter, setFilter] = useState("ALL");
  const categories = ["ALL", "SEO FUNDAMENTALS", "GETTING STARTED", "YOUTUBE", "REPORTING"];
  const visible = filter === "ALL" ? resourceItems : resourceItems.filter(item => item[0] === filter);
  return (
    <div className="inner-page">
      <InnerHero eyebrow="RESOURCE CENTER" title="Straightforward guidance for responsible discovery." description="Practical product education and honest SEO context, without shortcuts or ranking guarantees.">
        <Link className="button button-primary button-large" to="/generator">Put it into practice <ArrowRight /></Link>
      </InnerHero>
      <section className="inner-section" id="seo">
        <div className="container">
          <div className="resource-filters">{categories.map(category => <button className={filter === category ? "active" : ""} onClick={() => setFilter(category)} key={category}>{category}</button>)}</div>
          <div className="resource-library">
            {visible.map(([category, title, body, Icon], index) => {
              const I = Icon as typeof Link2;
              return <article key={title as string}><div className={`library-art art-${(index % 3) + 1}`}><span>0{index + 1}</span><I /></div><small>{category as string}</small><h2>{title as string}</h2><p>{body as string}</p><Link to="/faq">Read article <ArrowRight /></Link></article>;
            })}
          </div>
        </div>
      </section>
      <section className="newsletter-section"><div className="container"><div><span className="eyebrow">PRODUCT UPDATES</span><h2>Get clear, useful LinkPulse updates.</h2><p>Occasional product news and discovery guidance. No noise.</p></div><form onSubmit={event => event.preventDefault()}><input type="email" placeholder="you@company.com" required /><Button>Subscribe <ArrowRight /></Button></form></div></section>
    </div>
  );
}

function CompanyPage() {
  return (
    <div className="inner-page" id="about">
      <InnerHero eyebrow="ABOUT LINKPULSE" title="Discovery automation should never be a black box." description="LinkPulse is built around a simple principle: users should understand what is loading, why it is loading, and what the result means.">
        <Link className="button button-primary button-large" to="/contact">Contact us <ArrowRight /></Link>
        <Link className="button button-secondary button-large" to="/generator">Try LinkPulse</Link>
      </InnerHero>
      <section className="inner-section">
        <div className="container company-story">
          <div><span className="eyebrow">OUR APPROACH</span><h2>Clear controls. Honest claims. Useful output.</h2></div>
          <div><p>Many backlink tools hide activity behind vague progress states or overstate what generated links can accomplish. LinkPulse takes the opposite approach.</p><p>Every destination is shown as it loads. Runs begin only after a deliberate click. Free users can test the workflow without creating an account, and plan limits are explained before an upgrade.</p></div>
        </div>
      </section>
      <section className="inner-section soft" id="principles">
        <div className="container">
          <div className="inner-section-heading centered"><span className="eyebrow">OUR PRINCIPLES</span><h2>How we make product decisions.</h2></div>
          <div className="principles-grid">
            {[
              [ShieldCheck, "Transparency first", "Show every destination, status, limitation, and material product action."],
              [MousePointerIcon, "User initiated", "Never auto-run hidden processes or open unexpected popups."],
              [BarChart3, "Evidence over hype", "Report observable results without promising search-ranking outcomes."],
              [Users, "Useful at every tier", "Make the free experience genuinely useful before asking for an upgrade."],
            ].map(([Icon, title, body]) => {
              const I = Icon as typeof ShieldCheck;
              return <article key={title as string}><I /><h3>{title as string}</h3><p>{body as string}</p></article>;
            })}
          </div>
        </div>
      </section>
      <section className="company-stats"><div className="container"><article><strong>100</strong><span>free links per run</span></article><article><strong>3</strong><span>free daily runs</span></article><article><strong>500+</strong><span>Pro template capacity</span></article><article><strong>7 days</strong><span>refund policy</span></article></div></section>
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
      <InnerHero eyebrow="HELP CENTER" title="Answers without the fine print." description="Understand LinkPulse plans, generation behavior, exports, and realistic SEO expectations." />
      <section className="inner-section">
        <div className="container faq-page-layout">
          <aside><strong>Browse topics</strong><a href="#product">Product</a><a href="#plans">Plans & billing</a><a href="#seo">SEO expectations</a><a href="#privacy">Privacy & control</a></aside>
          <div>
            <section id="product"><span className="eyebrow">PRODUCT</span>{[faqItems[2], faqItems[3], ["Does LinkPulse run in the background?", "No. A run starts only after your click, and the current destination remains visible. Pause, resume, and stop controls respond immediately."], ["What can I export?", "Completed results can be copied or downloaded as CSV and TXT files."]].map(([q, a], index) => <Faq key={q} q={q} a={a} initiallyOpen={index === 0} />)}</section>
            <section id="plans"><span className="eyebrow">PLANS & BILLING</span>{[["What is included for free?", "Free users get up to 100 website links per run, three runs each day, and CSV or TXT exports without signing up."], ["What does Pro unlock?", "Pro includes the full active template library, YouTube mode, unlimited runs, fast speed, history, and no ads."], ["What is the refund policy?", "First-time Pro purchases can be refunded when requested within seven days."]].map(([q, a]) => <Faq key={q} q={q} a={a} />)}</section>
            <section id="seo"><span className="eyebrow">SEO EXPECTATIONS</span>{[faqItems[0], faqItems[1]].map(([q, a]) => <Faq key={q} q={q} a={a} />)}</section>
            <section id="privacy"><span className="eyebrow">PRIVACY & CONTROL</span>{[["Are raw templates exposed?", "No. The server returns only URL-filled templates allowed for the current plan."], ["What is stored for guest users?", "Guest settings and daily run counts are stored locally in the browser. Account history is saved only for signed-in users."]].map(([q, a]) => <Faq key={q} q={q} a={a} />)}</section>
          </div>
        </div>
      </section>
    </div>
  );
}

function ContactPage() {
  const [sent, setSent] = useState(false);
  return (
    <div className="inner-page">
      <InnerHero eyebrow="CONTACT" title="How can we help?" description="Ask a product question, request billing help, or share feedback with the LinkPulse team." />
      <section className="inner-section">
        <div className="container contact-layout">
          <div className="contact-details"><span className="eyebrow">GET IN TOUCH</span><h2>Start a conversation.</h2><p>We aim to respond to product and billing questions within two business days.</p><article><span><MessageCircle /></span><div><strong>General support</strong><a href="mailto:hello@linkpulse.app">hello@linkpulse.app</a></div></article><article><span><Crown /></span><div><strong>Billing and refunds</strong><a href="mailto:billing@linkpulse.app">billing@linkpulse.app</a></div></article><small>Do not send passwords, payment card details, or other sensitive information.</small></div>
          <form className="contact-form" onSubmit={event => { event.preventDefault(); setSent(true); }}>
            {sent ? <div className="contact-success"><CheckCircle2 /><h3>Message ready</h3><p>This preview form does not transmit personal data. Email hello@linkpulse.app to contact the team.</p><Button variant="secondary" type="button" onClick={() => setSent(false)}>Send another</Button></div> : <>
              <div className="form-two"><label>First name<input required placeholder="Alex" /></label><label>Last name<input required placeholder="Morgan" /></label></div>
              <label>Work email<input type="email" required placeholder="alex@company.com" /></label>
              <label>Topic<select defaultValue="Product question"><option>Product question</option><option>Billing and refund</option><option>Template import</option><option>Feedback</option></select></label>
              <label>Message<textarea required placeholder="Tell us how we can help…" rows={6} /></label>
              <Button className="full">Prepare message <ArrowRight /></Button>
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
    intro: "This policy describes the information LinkPulse processes and the controls available to you.",
    sections: [
      ["Information we process", "For signed-in accounts, LinkPulse processes an email address, plan status, run limits, and completed run records. Guest settings and run counts are stored locally in your browser."],
      ["How information is used", "Information is used to authenticate accounts, enforce plan limits, deliver allowed templates, provide run history, and administer subscriptions."],
      ["Service providers", "Supabase provides authentication and database infrastructure. Stripe provides subscription billing when configured. LinkPulse does not store complete payment-card details."],
      ["Your choices", "You can sign out, clear guest data through browser storage controls, export run results, or request account deletion through the account page or support."],
      ["Security", "Row Level Security restricts profile and run records to their owners. Raw templates are delivered only through protected server functions."],
    ],
  },
  terms: {
    eyebrow: "TERMS OF SERVICE",
    title: "Fair terms for responsible use.",
    intro: "By using LinkPulse, you agree to use the service lawfully and understand the limits of public discovery links.",
    sections: [
      ["Permitted use", "You may use LinkPulse to submit URLs you own or are authorized to promote to supported public lookup destinations."],
      ["Prohibited use", "Do not use the service to target unlawful content, bypass access controls, disrupt third-party services, or misrepresent generated links."],
      ["No ranking guarantee", "LinkPulse does not promise search-engine ranking improvements. Generated destinations are mostly public lookup pages and may use nofollow links."],
      ["Availability", "Template availability, third-party page behavior, and successful iframe rendering can change without notice."],
      ["Subscriptions", "Pro subscriptions renew according to the billing period selected at checkout until canceled through the customer portal."],
    ],
  },
  refund: {
    eyebrow: "REFUND POLICY",
    title: "A straightforward seven-day policy.",
    intro: "We want first-time Pro customers to have enough time to confirm that LinkPulse fits their workflow.",
    sections: [
      ["Eligibility", "You may request a refund within seven calendar days of your first Pro payment. Renewal payments are generally not eligible unless required by law."],
      ["How to request a refund", "Email billing@linkpulse.app from the address associated with your account and include the approximate payment date."],
      ["Processing", "Approved refunds are returned to the original payment method. Bank processing times vary and are outside LinkPulse’s control."],
      ["Subscription cancellation", "Canceling prevents future renewal but does not automatically refund an earlier charge. Submit a separate refund request when eligible."],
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
  return <section className="marketing-cta"><div className="container"><div><span className="eyebrow">START FREE</span><h2>See every link as it happens.</h2><p>Generate up to 100 public discovery links without creating an account.</p></div><Link className="button button-primary button-large" to="/generator">Open generator <ArrowRight /></Link></div></section>;
}

function Login() {
  const navigate = useNavigate();
  const [signup, setSignup] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    setBusy(true);
    const result = signup
      ? await supabase.auth.signUp({ email, password })
      : await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (result.error) return setError(result.error.message);
    if (signup && !result.data.session) setError("Check your email to confirm your account.");
    else navigate("/generator");
  };

  const google = async () => {
    await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/generator` },
    });
  };

  return (
    <div className="auth-page">
      <div className="auth-brand"><Logo /><ThemeButton /></div>
      <div className="auth-card">
        <span className="auth-icon"><Link2 /></span>
        <h1>{signup ? "Create your account" : "Welcome back"}</h1>
        <p>{signup ? "Start generating discovery links in minutes." : "Sign in to continue to your generator."}</p>
        <Button variant="secondary" className="full google-button" onClick={google}>
          <span className="google-g">G</span> Continue with Google
        </Button>
        <div className="divider"><span>or continue with email</span></div>
        <form onSubmit={submit}>
          <label>Email address<input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@company.com" required /></label>
          <label>Password<input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="At least 6 characters" minLength={6} required /></label>
          {error && <div className="form-message">{error}</div>}
          <Button className="full" disabled={busy}>{busy && <LoaderCircle className="spin" />} {signup ? "Create account" : "Sign in"} <ArrowRight size={17} /></Button>
        </form>
        <p className="auth-switch">{signup ? "Already have an account?" : "New to LinkPulse?"} <button onClick={() => { setSignup(!signup); setError(""); }}>{signup ? "Sign in" : "Create one"}</button></p>
        <small>By continuing, you agree to our Terms and Privacy Policy.</small>
      </div>
    </div>
  );
}

function RequireAuth({ children, pro = false }: { children: ReactNode; pro?: boolean }) {
  const { session, profile, loading } = useAuth();
  if (loading) return <div className="page-loader"><LoaderCircle className="spin" /> Loading LinkPulse…</div>;
  if (!session) return <Navigate to="/login" replace />;
  if (pro && profile?.plan !== "pro") return <Navigate to="/pricing" replace />;
  return children;
}

function AppShell({ children }: { children: ReactNode }) {
  const { profile } = useAuth();
  const [open, setOpen] = useState(false);
  const location = useLocation();
  useEffect(() => setOpen(false), [location.pathname]);
  return (
    <div className="app-shell">
      <aside className={open ? "sidebar open" : "sidebar"}>
        <div className="sidebar-head"><Logo /><Button variant="ghost" className="sidebar-close" onClick={() => setOpen(false)}><X /></Button></div>
        <nav>
          <NavLink to="/generator"><LayoutDashboard /> Generator</NavLink>
          <NavLink to="/history"><HistoryIcon /> History {profile?.plan !== "pro" && <LockKeyhole size={14} />}</NavLink>
          <NavLink to="/pricing"><Crown /> Upgrade to Pro</NavLink>
          <NavLink to="/account"><UserRound /> Account</NavLink>
          {profile?.email === (process.env.NEXT_PUBLIC_ADMIN_EMAIL || "admin@linkpulse.app") && <NavLink to="/admin"><ShieldCheck /> Admin</NavLink>}
        </nav>
        <div className="sidebar-upgrade">
          <span><Sparkles size={17} /></span><strong>Unlock every link</strong><p>500+ links, YouTube mode and unlimited runs.</p>
          <Link className="button button-gold full" to="/pricing">Upgrade to Pro</Link>
        </div>
        <div className="sidebar-profile"><span>{profile?.email?.[0]?.toUpperCase()}</span><div><strong>{profile?.email}</strong><Badge plan={profile?.plan ?? "free"} /></div></div>
      </aside>
      <div className="app-main">
        <header className="app-header">
          <Button variant="ghost" className="menu-button app-menu" onClick={() => setOpen(true)}><Menu /></Button>
          <div><strong>{pageTitle(location.pathname)}</strong><span>Turn public lookup pages into discovery signals</span></div>
          <div><ThemeButton /><Badge plan={profile?.plan ?? "free"} /></div>
        </header>
        <main className="app-content">{children}</main>
      </div>
      {open && <button className="sidebar-scrim" onClick={() => setOpen(false)} aria-label="Close sidebar" />}
    </div>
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
  const { profile, session, refresh } = useAuth();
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
  const [results, setResults] = useState<Result[]>([]);
  const [error, setError] = useState("");
  const [elapsed, setElapsed] = useState(0);
  const [guestRuns, setGuestRuns] = useState(0);
  const timer = useRef<number | null>(null);
  const started = useRef(0);
  const popup = useRef<Window | null>(null);
  const autoStart = useRef(false);
  const autoStarted = useRef(false);

  useEffect(() => {
    try {
      const guestUsage = JSON.parse(localStorage.getItem("linkpulse-guest-usage") || "{}");
      const today = new Date().toISOString().slice(0, 10);
      setGuestRuns(guestUsage.date === today ? guestUsage.runs || 0 : 0);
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
    if (!session && guestRuns >= 3) return setError("You have used all 3 free runs for today. Sign up or come back tomorrow.");
    setError("");
    setResults([]);
    try {
      const data = await api<{ links: string[] }>("/get-templates", {
        method: "POST",
        body: JSON.stringify({ targetUrl: url, type, shuffle, keyword, siteCategory: category }),
      });
      if (!data.links.length) throw new Error("No active templates are available.");
      setLinks(data.links);
      if (!session) {
        const nextRuns = guestRuns + 1;
        setGuestRuns(nextRuns);
        try {
          localStorage.setItem("linkpulse-guest-usage", JSON.stringify({
            date: new Date().toISOString().slice(0, 10),
            runs: nextRuns,
          }));
        } catch { /* Guest limits still remain visible during this session. */ }
      }
      started.current = Date.now();
      setElapsed(0);
      setStatus("running");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not start this run.");
    }
  };

  useEffect(() => {
    if (autoStart.current && !autoStarted.current && url) {
      autoStarted.current = true;
      generate();
    }
  }, [url]);

  useEffect(() => {
    if (status !== "running" || results.length >= links.length) return;
    const delay = speed === "slow" ? 3000 : speed === "fast" ? 800 : 1500;
    timer.current = window.setTimeout(() => {
      const next = links[results.length];
      if (mode === "tab") popup.current = window.open(next, "linkpulse-reusable-tab");
      const domain = new URL(next).hostname.replace("www.", "");
      setResults(current => [...current, { id: current.length + 1, url: next, domain, status: "sent", time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }) }]);
      setElapsed(Math.floor((Date.now() - started.current) / 1000));
    }, delay);
    return () => { if (timer.current) window.clearTimeout(timer.current); };
  }, [status, results, links, speed, mode]);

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
  const runsLeft = Math.max(3 - (session ? profile?.runs_today ?? 0 : guestRuns), 0);

  return (
    <div className="dashboard-stack">
      <div className="dashboard-intro">
        <div><h1>Generate discovery backlinks</h1><p>Enter a URL and create up to 100 free links—no signup required.</p></div>
        {!pro && <div className="runs-left"><span><Zap size={17} /></span><div><strong>{runsLeft}/3 runs left</strong><small>Resets daily</small></div></div>}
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
          <fieldset><legend>Loading mode</legend><label className={mode === "iframe" ? "option active" : "option"}><input type="radio" checked={mode === "iframe"} onChange={() => setMode("iframe")} /><span><LayoutDashboard /></span><div><strong>Visible panel</strong><small>Watch each URL load</small></div></label><label className={mode === "tab" ? "option active" : "option"}><input type="radio" checked={mode === "tab"} onChange={() => setMode("tab")} /><span><ExternalLink /></span><div><strong>Reusable tab</strong><small>One named browser tab</small></div></label></fieldset>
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
            <div className="preview-card"><div><span><span className="live-dot" /> LIVE PREVIEW</span><small>Now loading: {currentUrl ? new URL(currentUrl).hostname : "Waiting"}</small></div>{mode === "iframe" && currentUrl ? <iframe key={currentUrl} src={currentUrl} title="Currently loading backlink destination" sandbox="allow-scripts allow-same-origin" /> : <div className="tab-preview"><ExternalLink /><strong>Reusable tab mode</strong><span>URLs open in one browser tab after your click.</span></div>}</div>
            <div className="log-card"><div className="log-head"><strong>Live activity</strong><span>{results.length} events</span></div><div className="log-list">{results.length === 0 && <div className="empty-log"><LoaderCircle className="spin" /> Waiting for the first link…</div>}{[...results].reverse().map(row => <div className="log-row" key={row.id}><span className={`status-icon ${row.status === "sent" ? "success" : "failed"}`}>{row.status === "sent" ? <Check /> : <X />}</span><div><strong>{row.domain}</strong><a href={row.url} target="_blank" rel="noreferrer">{row.url}</a></div><time>{row.time}</time></div>)}</div></div>
          </div>
        </section>
      )}

      {status === "finished" && !pro && <div className="upgrade-banner"><span><Crown /></span><div><strong>You generated {results.length} of 540 available links</strong><p>Unlock the remaining {Math.max(540 - results.length, 0)} with Pro, plus YouTube mode and unlimited runs.</p></div><Link className="button button-gold" to="/pricing">Unlock all links <ArrowRight /></Link></div>}

      {results.length > 0 && <Results results={results} showAd={!pro} />}
      {status === "finished" && !pro && results.length >= 100 && <CompletionModal results={results} />}
    </div>
  );
}

function formatTime(seconds: number) {
  return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}

function downloadResults(results: Result[], kind: "csv" | "txt") {
  const content = kind === "csv"
    ? `status,domain,url,time\n${results.map(row => `${row.status},${row.domain},"${row.url}",${row.time}`).join("\n")}`
    : results.map(row => row.url).join("\n");
  const blob = new Blob([content], { type: "text/plain" });
  const anchor = document.createElement("a");
  anchor.href = URL.createObjectURL(blob);
  anchor.download = `linkpulse-results.${kind}`;
  anchor.click();
  URL.revokeObjectURL(anchor.href);
}

function CompletionModal({ results }: { results: Result[] }) {
  const [open, setOpen] = useState(true);
  if (!open) return null;
  return (
    <div className="modal-backdrop" role="presentation">
      <section className="completion-modal" role="dialog" aria-modal="true" aria-labelledby="completion-title">
        <Button variant="ghost" className="modal-close" onClick={() => setOpen(false)} aria-label="Close"><X /></Button>
        <span className="completion-icon"><Sparkles /></span>
        <Badge plan="free" />
        <h2 id="completion-title">100 free backlinks created successfully!</h2>
        <p>Want 440+ more backlinks, YouTube video rank boosts, and 3× faster speed?</p>
        <div className="completion-summary"><span><CheckCircle2 /> 100 links sent</span><span><Clock3 /> Report ready</span></div>
        <Link className="button button-gold button-large full" to="/pricing">Upgrade to Pro ($9/mo) <Crown /></Link>
        <Button variant="secondary" className="full" onClick={() => downloadResults(results, "csv")}><Download /> Download free 100 CSV report</Button>
        <small>7-day refund policy on your first Pro payment.</small>
      </section>
    </div>
  );
}

function Results({ results, showAd }: { results: Result[]; showAd: boolean }) {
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
          <table><thead><tr><th>Status</th><th>Domain & URL</th><th>Time</th><th /></tr></thead><tbody>{filtered.map(row => <tr key={row.id}><td><span className="status-pill"><Check /> Sent</span></td><td><strong>{row.domain}</strong><a href={row.url} target="_blank" rel="noreferrer">{row.url}</a></td><td>{row.time}</td><td><Button variant="ghost" className="icon-button" onClick={() => navigator.clipboard.writeText(row.url)} aria-label={`Copy ${row.domain}`}><Copy /></Button></td></tr>)}</tbody></table>
        </div>
        {showAd && <div className="ad ad-square"><span>ADVERTISEMENT</span>300 × 250<small>Upgrade to Pro to remove ads</small></div>}
      </div>
    </section>
  );
}

const plans = [
  { name: "Free", price: "$0", suffix: "forever", copy: "For trying LinkPulse and occasional discovery runs.", features: ["100 links per run", "3 runs per day", "Website URLs", "CSV and TXT export"], action: "Start free", period: "free" },
  { name: "Pro Monthly", price: "$9", suffix: "/ month", copy: "Full access with the flexibility of monthly billing.", features: ["Full 500+ link list", "Unlimited runs", "YouTube backlinks", "Run history", "Priority speed", "No ads"], action: "Choose monthly", period: "monthly" },
  { name: "Pro Yearly", price: "$59", suffix: "/ year", copy: "The best value for ongoing discovery workflows.", features: ["Everything in Pro", "Save $49 each year", "YouTube backlinks", "Run history", "Priority speed", "No ads"], action: "Choose yearly", period: "yearly" },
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
      const { url } = await api<{ url: string }>("/create-checkout", { method: "POST", body: JSON.stringify({ period }) });
      window.location.href = url;
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Checkout unavailable."); }
    finally { setBusy(""); }
  };
  return (
    <div className="pricing-page">
      <section className="pricing-hero"><span className="eyebrow"><Crown /> PRICING</span><h1>A simple plan for every stage.</h1><p>Start free and upgrade when you need the full library, YouTube mode, and unlimited runs.</p></section>
      {error && <div className="pricing-error">{error} Stripe can be enabled by adding the billing secrets in Supabase.</div>}
      <div className="container plan-grid">
        {plans.map((plan, index) => <article className={`plan-card ${index === 1 ? "recommended" : ""}`} key={plan.name}>{index === 1 && <span className="recommended-label">MOST POPULAR</span>}<div className="plan-card-top"><Badge plan={index ? "pro" : "free"} /><h2>{plan.name}</h2><p>{plan.copy}</p></div><div className="price">{plan.price} <small>{plan.suffix}</small></div><Button variant={index ? "gold" : "secondary"} className="full" onClick={() => checkout(plan.period)} disabled={busy === plan.period}>{busy === plan.period && <LoaderCircle className="spin" />}{plan.action}</Button><ul>{plan.features.map(f => <li key={f}><CheckCircle2 /> {f}</li>)}</ul></article>)}
      </div>
      <p className="refund-note"><ShieldCheck /> 7-day refund policy. Contact us within seven days of your first payment.</p>
      <section className="container comparison"><div><span className="eyebrow">COMPARE PLANS</span><h2>Everything you need to choose.</h2></div><table><thead><tr><th>Feature</th><th>Free</th><th>Pro</th></tr></thead><tbody>{[["Links per run", "100", "500+"], ["Daily runs", "3", "Unlimited"], ["Website mode", "Yes", "Yes"], ["YouTube mode", "—", "Yes"], ["Exports", "CSV / TXT", "CSV / TXT"], ["Run history", "—", "Yes"], ["Fast speed", "—", "Yes"], ["Ads", "2 placements", "None"]].map(row => <tr key={row[0]}>{row.map((cell, i) => <td key={cell}>{i > 0 && cell === "Yes" ? <CheckCircle2 className="check-cell" /> : cell}</td>)}</tr>)}</tbody></table></section>
      <section className="honesty container"><ShieldCheck /><div><h3>A clear promise, not a ranking guarantee.</h3><p>LinkPulse links are mostly nofollow links from public lookup pages. They can help search engines discover a site, but they do not guarantee higher rankings.</p></div></section>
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

function Account() {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const [message, setMessage] = useState("");
  const portal = async () => {
    try { const { url } = await api<{ url: string }>("/create-portal", { method: "POST" }); window.location.href = url; }
    catch (cause) { setMessage(cause instanceof Error ? cause.message : "Portal unavailable."); }
  };
  const signOut = async () => { await supabase.auth.signOut(); navigate("/"); };
  return (
    <div className="dashboard-stack"><div className="dashboard-intro"><div><h1>Account settings</h1><p>Manage your profile, plan, and account security.</p></div></div>
      {message && <div className="inline-error"><CircleHelp /> {message}</div>}
      <section className="panel account-section"><div><h2>Profile</h2><p>Your sign-in details.</p></div><div className="account-fields"><label>Email address<input value={profile?.email ?? ""} disabled /></label><Button variant="secondary" onClick={signOut}><LogOut /> Sign out</Button></div></section>
      <section className="panel account-section"><div><h2>Subscription</h2><p>Manage billing and your current plan.</p></div><div className="subscription-box"><div><Badge plan={profile?.plan ?? "free"} /><strong>{profile?.plan === "pro" ? "LinkPulse Pro" : "LinkPulse Free"}</strong><span>{profile?.plan === "pro" && profile.pro_until ? `Renews ${new Date(profile.pro_until).toLocaleDateString()}` : "Upgrade any time"}</span></div>{profile?.plan === "pro" ? <Button variant="secondary" onClick={portal}>Manage subscription <ExternalLink /></Button> : <Link className="button button-gold" to="/pricing">Upgrade to Pro</Link>}</div></section>
      <section className="panel account-section danger-zone"><div><h2>Delete account</h2><p>Permanently delete your account and run history.</p></div><Button variant="danger" onClick={() => setMessage("Please contact support to verify account deletion.")}><Trash2 /> Delete account</Button></section>
    </div>
  );
}

type Template = { id: string; name: string; template: string; category: string; type: string; tier: string; active: boolean };

function Admin() {
  const [templates, setTemplates] = useState<Template[]>([]);
  const [stats, setStats] = useState({ users: 0, proUsers: 0, runsToday: 0 });
  const [error, setError] = useState("");
  const load = () => api<{ templates: Template[]; stats: typeof stats }>("/admin").then(data => { setTemplates(data.templates); setStats(data.stats); }).catch(e => setError(e.message));
  useEffect(() => {
    load();
  }, []);
  const toggle = async (template: Template, patch: Partial<Template>) => { await api(`/admin/templates/${template.id}`, { method: "PUT", body: JSON.stringify(patch) }); load(); };
  const importFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]; if (!file) return;
    const text = await file.text();
    try {
      const rows = file.name.endsWith(".json") ? JSON.parse(text) : text.trim().split("\n").slice(1).map(line => { const [name, template, category, type, tier, active] = line.split(","); return { name, template, category, type, tier, active: active !== "false" }; });
      await api("/admin/templates/import", { method: "POST", body: JSON.stringify({ templates: rows }) }); load();
    } catch { setError("Could not parse that file. Check its JSON or CSV format."); }
  };
  const exportJson = () => { const blob = new Blob([JSON.stringify(templates, null, 2)], { type: "application/json" }); const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "linkpulse-templates.json"; a.click(); };
  return (
    <div className="dashboard-stack"><div className="dashboard-intro"><div><h1>Admin overview</h1><p>Manage templates and monitor product activity.</p></div><div className="admin-actions"><label className="button button-secondary"><Upload /> Import JSON / CSV<input type="file" accept=".json,.csv" onChange={importFile} hidden /></label><Button variant="secondary" onClick={exportJson}><Download /> Export JSON</Button></div></div>{error && <div className="inline-error"><CircleHelp /> {error}</div>}
      <div className="admin-stats"><article><span><Users /></span><div><small>Total users</small><strong>{stats.users}</strong></div></article><article><span><Crown /></span><div><small>Pro users</small><strong>{stats.proUsers}</strong></div></article><article><span><Activity /></span><div><small>Runs today</small><strong>{stats.runsToday}</strong></div></article><article><span><BarChart3 /></span><div><small>Revenue</small><strong>—</strong></div></article></div>
      <section className="panel admin-table"><div className="results-head"><div><h2>Templates</h2><p>{templates.length} lookup templates in the library.</p></div></div><div className="table-scroll"><table><thead><tr><th>Name</th><th>Category</th><th>Type</th><th>Tier</th><th>Active</th></tr></thead><tbody>{templates.map(t => <tr key={t.id}><td><strong>{t.name}</strong><small>{t.template}</small></td><td>{t.category}</td><td>{t.type}</td><td><select value={t.tier} onChange={e => toggle(t, { tier: e.target.value })}><option value="free">Free</option><option value="pro">Pro</option></select></td><td><label className="mini-toggle"><input type="checkbox" checked={t.active} onChange={e => toggle(t, { active: e.target.checked })} /><i /></label></td></tr>)}</tbody></table></div></section>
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
    case "/resources": page = <ResourcesPage />; break;
    case "/company":
    case "/about": page = <CompanyPage />; break;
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
    case "/admin": page = <RequireAuth><Admin /></RequireAuth>; layout = "app"; break;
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
