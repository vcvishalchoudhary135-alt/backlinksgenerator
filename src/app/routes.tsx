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
  ChevronLeft,
  ChevronRight,
  Bug,
  Gift,
  LifeBuoy,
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
  Lightbulb,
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
  Pencil,
  Play,
  Plus,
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
  Bot as BotIcon,
  Clock as ClockIcon,
  Gauge as GaugeIcon,
  Mail as MailIcon,
  Wrench as WrenchIcon,
} from "lucide-react";
import {
  ComponentProps,
  createContext,
  FormEvent,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import type { Session } from "@supabase/supabase-js";
import { isDisposableEmail } from "../lib/disposable-emails";
import { api, supabase } from "../lib/supabase";
import { BILLING_EMAIL, DEFAULT_PERIOD, FOUNDER, GOOGLE_PARTNER_URL, FREE_LINKS, LIBRARY_LABEL, perMonth, periodLength, periodPrice, PLAN_DAYS, PLANS, PRICE_MONTHLY, SITE_NAME, SUPPORT_EMAIL, SUPPORT_PHONE, SUPPORT_PHONE_HREF, TIERS, toTier, YEARLY_SAVING } from "../lib/site";
import type { BillingPeriod, Tier } from "../lib/site";
import { onboardingDone, QUESTIONS } from "../lib/onboarding";
import { saveToolIntent } from "../lib/tool-intent";
import type { OnboardingAnswers, Question } from "../lib/onboarding";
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

// "free" or the paid tier, for badges and copy.
function planKey(profile: Profile | null): "free" | Tier {
  return profile?.plan === "pro" ? toTier(profile.tier) : "free";
}

// "Up to 10,000 links per run" style line for a paid tier.
const tierLinks = (tier: Tier) => (PLANS[tier].links ? `Up to ${PLANS[tier].linksLabel} links per run` : `Every link: the full ${LIBRARY_LABEL} library`);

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

// partner: the larger logo with the "Google Partner" line (owner has Google Partners status).
// The badge links to the Partner profile when GOOGLE_PARTNER_URL is set in src/lib/site.ts.
function Logo({ partner = false }: { partner?: boolean }) {
  return (
    <Link className={partner ? "logo logo-partner" : "logo"} to="/" aria-label="Backlink Generator home">
      <span className="logo-mark"><Activity size={20} /></span>
      {partner ? (
        <span className="logo-text">
          <span className="logo-name">Backlink <span>Generator</span></span>
          <small className="logo-badge"><GoogleLogo size={13} /> Google Partner</small>
        </span>
      ) : <span>Backlink <span>Generator</span></span>}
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
      <Logo partner />
      {GOOGLE_PARTNER_URL && <a className="partner-profile-link" href={GOOGLE_PARTNER_URL} target="_blank" rel="noopener">View our Google Partner profile</a>}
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
  const toolsMenu = { name: "Free SEO tools", href: "/free-seo-tools", summary: "Free SEO checkers and generators. Results open in your free dashboard.", links: [["Backlink generator", "/generator", "3 free discovery backlinks every day"], ["Website audit", "/website-audit", "SEO score with 65+ checks and fixes"], ["DA PA checker", "/domain-authority-checker", "Moz DA, PA and Spam Score for 10 sites"], ["Backlink & link checker", "/link-checker", "Internal, external, nofollow and broken links"], ["YouTube backlink generator", "/youtube-backlink-generator", "Discovery links for your videos"], ["How to check domain authority", "/blog/check-domain-authority-free", "Free DA alternatives explained"], ["How to check page links", "/blog/check-internal-external-links", "Find broken and nofollow links"], ["How to check your backlinks", "/blog/how-to-check-backlinks-free", "Free backlink checkers, step by step"], ["All free SEO tools", "/free-seo-tools", "Every tool and guide in one place"]] };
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
          <p>New plans from ₹{PRICE_MONTHLY}: {TIERS.map(t => PLANS[t].name).join(", ")}, with saved sites and weekly runs.</p>
          <Link to="/pricing">See the plans <ArrowRight /></Link>
        </div>
        <div className="urgency-bar">
          <strong><Clock3 /> Start at ₹{PRICE_MONTHLY}</strong>
          <p>{PLANS.lite.name} gives {PLANS.lite.linksLabel} links per run for ₹{PLANS.lite.monthly}. One-time {PLAN_DAYS}-day pass, no auto-renewal.</p>
          <Link to="/pricing">Compare plans <ArrowRight /></Link>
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
          <div className="mega-promo"><span><Sparkles /></span><small>FREE ACCOUNT, NO CREDIT CARD</small><strong>Sign up free, get 3 links every day.</strong><Link className="button button-primary" to="/generator">Open generator</Link></div>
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
          <p className="footer-tagline"><strong>Discovery links, made transparent.</strong> Backlink Generator sends your website or YouTube video to public lookup, WHOIS and SEO pages so Google and Bing find it sooner, and shows you every link live. Start with 3 free backlinks every day, plus a free SEO audit, DA/PA checker and broken link checker. No credit card needed.</p>
          <Link className="button button-primary" to="/generator">Start free <ArrowRight /></Link>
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
          <Link to="/website-indexing-tool">Website indexing tool</Link>
          <Link to="/chrome-extension">Chrome extension</Link>
          <Link to="/submit-website-to-search-engines">Submit website to search engines</Link>
          <Link to="/backlinks-for-new-website">Backlinks for a new website</Link>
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
          {TIERS.map(t => <Link key={t} to="/pricing">{PLANS[t].name}</Link>)}
          <Link to="/pricing#compare">Compare plans</Link>
        </div>
        <div>
          <strong>Legal</strong>
          <Link to="/privacy">Privacy</Link>
          <Link to="/terms">Terms</Link>
          <Link to="/refund-policy">Refund policy</Link>
          <Link to="/shipping-policy">Shipping policy</Link>
          <Link to="/cookie-policy">Cookie policy</Link>
          <Link to="/disclaimer">Disclaimer</Link>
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
// An SEO tool inside the dashboard (src/app/tools/*): sidebar, header and sign-in required.
const TOOL_ICONS = { audit: ShieldCheck, authority: Activity, links: Link2 } as const;
const TOOL_VISUALS: Record<keyof typeof TOOL_ICONS, ReactNode> = {
  audit: null,
  authority: (
    <BannerCard title="example.com" example>
      <div className="bcard-meters">
        {[["Domain Authority", 42], ["Page Authority", 38], ["OpenPageRank", 51]].map(([label, value]) => <div key={label}><span>{label}</span><i><b style={{ width: `${value}%` }} /></i><strong>{label === "OpenPageRank" ? `${Number(value) / 10}/10` : value}</strong></div>)}
      </div>
      <div className="bcard-foot"><span>Spam score 1%</span><span>Tranco #48,210</span></div>
    </BannerCard>
  ),
  links: (
    <BannerCard title="example.com/blog" example>
      <div className="bcard-stats"><div><strong>124</strong><span>links</span></div><div className="bad"><strong>3</strong><span>broken</span></div><div><strong>18</strong><span>nofollow</span></div></div>
      <ul className="bcard-links">
        <li><span>/pricing</span><b className="live">200 OK</b></li>
        <li><span>/old-guide</span><b className="bad">404</b></li>
        <li><span>twitter.com/…</span><b className="sent">nofollow</b></li>
      </ul>
    </BannerCard>
  ),
};
export function DashboardToolPage({ title, copy, tool, banner = true, guests = false, children }: { title: string; copy: string; tool: keyof typeof TOOL_ICONS; banner?: boolean; guests?: boolean; children: ReactNode }) {
  const body = (
    <div className="dashboard-stack ws-tool">
      {banner && <PageHeader minimal icon={TOOL_ICONS[tool]} eyebrow="SEO tool" title={title} copy={copy} visual={TOOL_VISUALS[tool]} />}
      {children}
    </div>
  );
  // guests: the page opens for signed-out visitors too (the tool shows its own sign-in popup).
  return (
    <Root>
      <AppShell>
        {guests ? body : <RequireAuth>{body}</RequireAuth>}
      </AppShell>
    </Root>
  );
}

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
  ["What does the free plan include?", "The free plan includes 3 discovery backlinks every day and CSV or TXT export of every result, with no credit card. Sign in free with Google or email for 3 free links every day; Pro gives unlimited runs. Each row shows the destination page and the Tranco popularity rank of the linking domain, so you can judge the quality yourself. Most of these links are nofollow discovery mentions: they help search engines find your URL, and they do not guarantee a ranking change."],
  ["Can I use YouTube URLs?", "Yes, with Pro. YouTube mode accepts both watch links and youtu.be short links, validates them, and extracts the video ID before the run starts. The run then submits that video URL to the same kind of public lookup pages a website run uses, and the live log and CSV export work identically. Website runs on the free plan do not accept YouTube URLs."],
];

const explorerStages = [
  {
    label: "DISCOVER",
    title: "Plan with confidence",
    feature: "Intelligent URL Discovery",
    body: "Validate your target, understand the free link opportunity, and prepare a transparent run before anything starts loading.",
    items: ["URL and protocol validation", "Keyword-aware templates"],
    accent: "3 free links every day",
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
    body: "Move from 3 free links a day to the full library, YouTube discovery, run history, and faster execution.",
    items: [`${LIBRARY_LABEL} link library`, "Unlimited paid runs"],
    accent: "One workflow from free to Pro",
  },
];

function Landing() {
  // Real sign-up count for the homepage stat (rounded down, cached for an hour).
  const [userCount, setUserCount] = useState(0);
  useEffect(() => { fetch("/api/public/stats").then(r => r.ok ? r.json() : null).then(d => { if (d?.users >= 20) setUserCount(d.users); }).catch(() => undefined); }, []);
  const { profile } = useAuth();
  const navigate = useNavigate();
  const [targetUrl, setTargetUrl] = useState("");
  const [keyword, setKeyword] = useState("");
  const [category, setCategory] = useState("SaaS");
  const [formError, setFormError] = useState("");
  const [explorerTab, setExplorerTab] = useState(0);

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
            <h1 className="eyebrow"><Sparkles size={15} /> FREE BACKLINK GENERATOR · 1 LAKH+ BACKLINKS IN ONE CLICK</h1>
            <p>Backlink services place links by hand over days or weeks. This free backlink generator submits your URL to {LIBRARY_LABEL} public lookup and search pages in one click.</p>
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
              <Button className="button-large full">Start building free backlinks <ArrowRight /></Button>
              <div className="hero-form-meta">
                {profile?.plan === "pro"
                  ? <span><Zap /> Pro: <strong>unlimited runs</strong></span>
                  : <span><Zap /> 3 free links a day: <strong>free account</strong></span>}
                <span><CheckCircle2 /> {profile?.plan === "pro" ? `${planName(profile)} plan` : "No credit card · paid plans for more"}</span>
              </div>
            </form>
            <p className="hero-disclaimer"><ShieldCheck /> Links are public indexing and lookup-page mentions designed to support search-engine discovery. Rankings are never guaranteed.</p>
            <div className="hero-proof">
              <div><strong>{userCount ? `${userCount}+` : "3"}</strong><span>{userCount ? "website owners signed up" : "free links every day"}</span></div>
              <i />
              <div><strong>3</strong><span>free links a day with a free account</span></div>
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
                    <p className="agent">I validated the URL and mapped the available public lookup pages. You can start with 3 free links today.</p>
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
            <article><strong>3</strong><span>free links every day</span><p>Free account, no credit card.</p></article>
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
              ["01", "Launch a new website", "Create initial public lookup mentions and give crawlers more paths to discover a new domain.", "3 free links a day"],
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
          <div><span className="eyebrow">SIMPLE PRICING</span><h2>Start free. Plans from ₹{PRICE_MONTHLY}.</h2></div>
          <Link className="text-link" to="/pricing">Compare all features <ArrowRight size={16} /></Link>
        </div>
        <div className="container pricing-preview">
          <article className="price-card">
            <Badge plan="free" /><h3>Free</h3><div className="price">₹0 <small>forever</small></div>
            <ul><li><Check /> 3 links every day</li><li><Check /> Free account, no card</li><li><Check /> Website URLs</li><li><Check /> CSV export</li></ul>
            <Link className="button button-secondary full" to="/generator">Start free</Link>
          </article>
          {TIERS.map(t => (
            <article className={`price-card${t === POPULAR_TIER ? " featured" : ""}`} key={t}>
              {t === POPULAR_TIER && <span className="popular">MOST POPULAR</span>}<Badge plan={t} /><h3>{PLANS[t].name}</h3><div className="price">₹{PLANS[t].monthly.toLocaleString("en-IN")} <small>/ {PLAN_DAYS} days</small><span className="price-sub">or ₹{PLANS[t].yearly.toLocaleString("en-IN")} / year ({YEARLY_SAVING})</span></div>
              <ul><li><Check /> {tierLinks(t)}</li><li><Check /> Unlimited runs</li><li><Check /> YouTube mode</li><li><Check /> Saved sites + weekly runs</li></ul>
              <Link className={`button ${t === POPULAR_TIER ? "button-gold" : "button-secondary"} full`} to="/pricing">Choose {PLANS[t].name}</Link>
            </article>
          ))}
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
        <Link className="button button-primary button-large" to="/generator">Start free <ArrowRight /></Link>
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
            ["01", "New website launches", "Create initial public lookup mentions after a new domain goes live.", ["3 free links a day with a free account", "Live one-at-a-time activity log", "Immediate CSV report"], Globe2],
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
      <section className="company-stats"><div className="container"><article><strong>3</strong><span>free links a day with a free account</span></article><article><strong>₹99</strong><span>paid plans from, 30 days</span></article><article><strong>{LIBRARY_LABEL}</strong><span>link sources</span></article><article><strong>7 days</strong><span>refund policy</span></article></div></section>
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
            <section id="plans"><span className="eyebrow">PLANS & BILLING</span>{[["What is included for free?", "Free users get 3 website links every day per run and CSV or TXT exports, with no card details. A free account gets 3 free links every day; Pro gives unlimited runs. The live activity log, run controls and Tranco ranks are included too — the free plan is the full workflow, just capped in volume and source count."], ["What do the paid plans unlock?", `${PLANS.lite.name} (₹${PLANS.lite.monthly}) gives up to ${PLANS.lite.linksLabel} links per run, ${PLANS.mid.name} (₹${PLANS.mid.monthly}) up to ${PLANS.mid.linksLabel}, and ${PLANS.pro.name} (₹${PLANS.pro.monthly.toLocaleString("en-IN")}) the full library of ${LIBRARY_LABEL} backlink sources. All of them add YouTube mode for video URLs, unlimited runs per day, saved sites with weekly runs, faster run speed, and saved run history across sessions. It is a one-time pass with no auto-renewal: when it expires the account simply returns to the free plan, and nothing is charged again unless you buy another pass.`], ["What is the refund policy?", "A first-time paid purchase can be refunded in full if you request it within seven days of payment. Email support with the address used at checkout and the refund is processed back to the original payment method. The policy covers the first payment only, so renewals and repeat passes are not refundable."]].map(([q, a]) => <Faq key={q} q={q} a={a} />)}</section>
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
      ["Information we process", "For signed-in accounts, Backlink Generator processes an email address, plan status, run limits, and completed run records. Tool settings stay in your browser. To enforce free limits and the audit preview cap, we store an anonymous random device ID in a cookie (lp_did) and a one-way hash of the IP address; neither identifies a person, and they are used only for those limits and aggregate stats. Free links are limited to one daily run per account and device, and accounts made with temporary email addresses can't get it. For signed-in accounts we also keep a short description of the device you were last active on (browser, operating system and device type, such as \"Chrome · Windows · Desktop\") so our support team can help with account issues; we do not store your full browser details or IP address with your account."],
      ["How information is used", "Information is used to authenticate accounts, enforce plan limits, deliver allowed templates, provide run history, and administer subscriptions."],
      ["Chrome extension", "The Backlink Generator Chrome extension runs only when you click its icon, and analyses the page you are viewing inside your browser. It does not collect or sell browsing history, page content or personal information, and has no tracking or ads. The address of the page is sent to backlinkgenerator.in only when you choose Page speed or DA / PA, to fetch those results; it is not linked to you or stored with your account. Settings such as your target keyword are kept in the extension's local storage on your device. The optional permission to access other sites is requested only when you click Check broken links, and is used only to check those links."],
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
  shipping: {
    eyebrow: "SHIPPING POLICY",
    title: "Delivered online, right away.",
    intro: "Backlink Generator is an online service. We don't sell or ship physical products.",
    sections: [
      ["How your order is delivered", "Paid plans are switched on in your account online. Nothing is sent by post or courier, so no delivery address is needed."],
      ["Delivery time", "Your plan is normally active as soon as Razorpay confirms the payment. Sign in with the account you paid from to use it."],
      ["Shipping charges", "There are no shipping or delivery charges."],
      ["If your plan isn't active", `If you have paid but your plan isn't active, email ${BILLING_EMAIL} from your account's email address with the payment date, and we'll look into it.`],
      ["Returns", "There is nothing to send back. Refunds are covered by our refund policy."],
    ],
  },
  disclaimer: {
    eyebrow: "DISCLAIMER",
    title: "What our tools can and can't tell you.",
    intro: "Please read this before you rely on results from Backlink Generator, our free SEO tools or the Chrome extension.",
    sections: [
      ["No guaranteed results", "We don't guarantee search rankings, traffic, indexing or sales. Search engines decide how to treat every page and link, and many of the links we generate are nofollow or on public lookup pages."],
      ["Scores are estimates", "SEO scores, authority scores, page speed and similar numbers are guides based on automated checks and outside data. They can be incomplete, out of date or different from other tools."],
      ["General information only", "Our reports, articles and suggestions are general information, not legal, financial or professional advice. Check important changes before you make them on your website."],
      ["Other websites", "Our tools open and link to websites we don't control. We aren't responsible for their content, availability or privacy practices."],
      ["Names and trademarks", "Names and logos of other products and companies belong to their owners. We use them only to identify those products."],
      ["Your responsibility", "Only promote websites you own or have permission to promote, and follow search engine guidelines and the laws that apply to you."],
    ],
  },
  cookies: {
    eyebrow: "COOKIE POLICY",
    title: "The cookies we use, and why.",
    intro: "This page lists what Backlink Generator stores in your browser and how you can control it.",
    sections: [
      ["Essential cookie", "We set one essential cookie, lp_did. It holds a random ID for your device, lasts up to two years, and is used to apply free-use limits. It doesn't contain your name or email address."],
      ["Browser storage", "We also use your browser's own storage to keep you signed in and to remember your privacy choice, theme, tool settings, invite code, recent audit results and support chat."],
      ["Optional analytics", "With your permission, we may use Google Analytics cookies to see which pages and features are used. They stay off unless you accept them."],
      ["Session recordings", "We don't record sessions today. If we add this later, it will run only for visitors who have allowed it."],
      ["Other companies", "Google (when you sign in with Google), Razorpay (when you pay) and the websites opened during a backlink run may set their own cookies, under their own policies."],
      ["Your choices", "Use the Privacy button at the bottom of our public pages to change your choice at any time. You can also delete cookies and site data in your browser settings, which signs you out."],
    ],
  },
};

// Pages changed since the shared date shown on the rest.
const LEGAL_UPDATED: Partial<Record<keyof typeof legalCopy, string>> = { privacy: "November 30, 2026", shipping: "December 4, 2026", disclaimer: "December 4, 2026", cookies: "December 4, 2026" };

function LegalPage({ type }: { type: keyof typeof legalCopy }) {
  const content = legalCopy[type];
  return (
    <div className="inner-page legal-page">
      <InnerHero eyebrow={content.eyebrow} title={content.title} description={content.intro} />
      <section className="inner-section"><div className="container legal-layout"><aside><strong>Last updated</strong><span>{LEGAL_UPDATED[type] ?? "October 3, 2026"}</span><Link to="/contact">Contact support <ArrowRight /></Link></aside><article>{content.sections.map(([title, body], index) => <section id={title.toLowerCase().replace(/\s+/g, "-")} key={title}><span>0{index + 1}</span><div><h2>{title}</h2><p>{body}</p></div></section>)}</article></div></section>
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
export function SignInGate({ title, copy, next, onClose, site, perks, ready = "Ready to audit" }: { title: string; copy: string; next: string; onClose: () => void; site?: string; perks?: [ReactNode, string, string][]; ready?: string }) {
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
  let host = "";
  try { host = site ? new URL(/^https?:\/\//i.test(site) ? site : `https://${site}`).hostname.replace(/^www\./, "") : ""; } catch { host = ""; }
  // A list of domains (DA/PA checker) is shown as written.
  if (site && /[,\s]/.test(site.trim())) host = site.trim();
  // Rendered into <body> so it sits above the dashboard header and sidebar.
  return createPortal(
    <div className="modal-backdrop sg-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="signin-gate v2" role="dialog" aria-modal="true" aria-labelledby="signin-gate-title">
        <div className="sg-hero">
          <Button variant="ghost" className="modal-close sg-close" onClick={onClose} aria-label="Close"><X /></Button>
          <span className="sg-badge"><Sparkles /> Free account</span>
          <h2 id="signin-gate-title">{title}</h2>
          <p>{copy}</p>
          {host && (
            <div className="sg-site">
              <img src={`https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=64`} alt="" width={28} height={28} />
              <span><strong>{host}</strong><small>{ready}</small></span>
              <em><Check /> Filled in</em>
            </div>
          )}
        </div>
        <div className="sg-body">
          <div className="sg-buttons">
            <button type="button" className="button button-large full signin-google" onClick={google} disabled={busy}>{busy ? <LoaderCircle className="spin" /> : <GoogleLogo />} Continue with Google</button>
            <Link className="button button-secondary button-large full sg-email" to={`/login?mode=signup&next=${target}`}><MailIcon /> Sign up with email</Link>
          </div>
          {perks && perks.length > 0 && (
            <ul className="sg-perks">
              {perks.map(([icon, head, text]) => <li key={head}><span className="sg-ic">{icon}</span><span><strong>{head}</strong><small>{text}</small></span></li>)}
            </ul>
          )}
          {error && <div className="form-message">{error}</div>}
          <div className="sg-trust"><span><ClockIcon /> 10 seconds</span><span><ShieldCheck /> No credit card</span><span><Check /> Results saved</span></div>
          <small className="sg-signin">Already have an account? <Link to={`/login?next=${target}`}>Sign in</Link></small>
        </div>
      </section>
    </div>,
    document.body,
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
  if (!session) return <Navigate to={`/login?next=${encodeURIComponent(typeof window === "undefined" ? "/dashboard" : window.location.pathname + window.location.search)}`} replace />;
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
async function payWithRazorpay(tier: Tier, period: BillingPeriod): Promise<"paid" | "dismissed"> {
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

// 30-day or 1-year pass, shown wherever a plan is chosen. Yearly is the default.
function PeriodToggle({ period, onChange }: { period: BillingPeriod; onChange: (period: BillingPeriod) => void }) {
  return (
    <div className="period-toggle" role="radiogroup" aria-label="Plan length">
      <button type="button" role="radio" aria-checked={period === "yearly"} className={period === "yearly" ? "active" : ""} onClick={() => onChange("yearly")}>Yearly <em>{YEARLY_SAVING}</em></button>
      <button type="button" role="radio" aria-checked={period === "monthly"} className={period === "monthly" ? "active" : ""} onClick={() => onChange("monthly")}>Monthly</button>
    </div>
  );
}

// Price line for a plan card: the price for the chosen length, and for yearly the per-month cost.
function PlanPrice({ tier, period }: { tier: Tier; period: BillingPeriod }) {
  return (
    <>
      ₹{periodPrice(tier, period).toLocaleString("en-IN")} <small>/ {periodLength(period)}</small>
      {period === "yearly" && <span className="price-sub">₹{perMonth(tier).toLocaleString("en-IN")}/month · <s>₹{(PLANS[tier].monthly * 12).toLocaleString("en-IN")}</s></span>}
    </>
  );
}

// Small confirmations ("CSV downloaded", "Website added") at the bottom of the dashboard.
type ToastTone = "ok" | "error";
const ToastContext = createContext<(text: string, tone?: ToastTone) => void>(() => undefined);
const useToast = () => useContext(ToastContext);

// Lets any button inside the dashboard open the upgrade popup.
const UpgradeContext = createContext<() => void>(() => undefined);
const useUpgrade = () => useContext(UpgradeContext);

// The plan highlighted as the usual choice on pricing cards.
const POPULAR_TIER: Tier = "mid";
// Every paid plan has these; only the links per run differ.
const PAID_PERKS = ["Unlimited runs, 3× faster", "YouTube backlink mode", "Saved sites, weekly runs + progress emails", "Unlimited website audits + PDF reports"];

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
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [period, setPeriod] = useState<BillingPeriod>(DEFAULT_PERIOD);
  const isPaid = current !== "free";

  const checkout = async (tier: Tier) => {
    if (!session) {
      try { localStorage.setItem("linkpulse-upgrade-intent", "1"); } catch { /* Storage can be blocked. */ }
      onClose();
      return navigate("/login?mode=signup");
    }
    setBusy(tier); setError("");
    try {
      if ((await payWithRazorpay(tier, period)) === "paid") {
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

  // Paid members can extend their plan or move up, never down.
  const tiers = current === "free" ? TIERS : TIERS.slice(TIERS.indexOf(current));

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="completion-modal upgrade-modal" role="dialog" aria-modal="true" aria-labelledby="upgrade-title">
        <Button variant="ghost" className="modal-close" onClick={onClose} aria-label="Close"><X /></Button>
        <div className="upgrade-hero">
          <div className="upgrade-hero-top"><span className="completion-icon"><Crown /></span></div>
          <h2 id="upgrade-title">{title ?? (isPaid ? `Extend or upgrade your ${planName(profile)} plan` : "Choose your plan")}</h2>
          <p>{copy ?? "More links per run, YouTube mode, unlimited runs, saved sites with weekly runs, and unlimited website audits with PDF reports."}{isPaid && profile?.pro_until ? ` Your plan runs until ${new Date(profile.pro_until).toLocaleDateString()}; new time is added on top.` : ""}</p>
        </div>
        <ul className="upgrade-perks">{PAID_PERKS.map(perk => <li key={perk}><Check /> {perk}</li>)}</ul>
        <PeriodToggle period={period} onChange={setPeriod} />
        <div className={`upgrade-options count-${tiers.length}`}>
          {tiers.map(key => (
            <button key={key} type="button" className={key === POPULAR_TIER && tiers.length > 1 ? "upgrade-option best" : "upgrade-option"} onClick={() => checkout(key)} disabled={!!busy}>
              {key === POPULAR_TIER && tiers.length > 1 && <em>MOST POPULAR</em>}
              <strong>{PLANS[key].name}</strong>
              <span className="upgrade-price"><PlanPrice tier={key} period={period} /></span>
              <small>{PLANS[key].links ? `${PLANS[key].linksLabel} links per run` : `All ${LIBRARY_LABEL} links`}</small>
              <span className="upgrade-cta">{busy === key ? <><LoaderCircle className="spin" /> Opening…</> : <>{key === current ? "Extend" : "Get"} {periodLength(period)} <ArrowRight /></>}</span>
            </button>
          ))}
        </div>
        {error && <div className="form-message">{error}</div>}
        <div className="upgrade-trust"><span><ShieldCheck /> Secure Razorpay checkout</span><span><CheckCircle2 /> One-time payment</span><span><Clock3 /> 7-day refund</span></div>
        <div className="upgrade-pay-methods" aria-label="Payment methods"><span>UPI</span><span>RuPay</span><span>Visa</span><span>Mastercard</span><span>Net banking</span><span>Wallets</span><em>Secured by Razorpay</em></div>
        <FounderNote />

        <div className="upgrade-after">
          <strong>What happens after you pay</strong>
          <ol>
            <li>Pay with UPI, card or net banking on Razorpay. Your plan turns on instantly.</li>
            <li>Run as many times as you like. Every site is saved with its links and SEO score.</li>
            <li>A 30-day or 1-year pass with no auto-renewal. Not happy? Email us within 7 days of your first payment for a refund.</li>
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
  const wantsOnboarding = !!session && !!profile && !onboardingDone(session.user.user_metadata?.onboarding) && !onboardingClosed && !(autoRun && pathname === "/generator");
  // Once open, the flow stays until the user finishes or skips: saving the answers on the
  // last question updates user_metadata, which would otherwise close it before the plan screen.
  const [onboardingStarted, setOnboardingStarted] = useState(false);
  useEffect(() => { if (wantsOnboarding) setOnboardingStarted(true); }, [wantsOnboarding]);
  const needsOnboarding = !!session && !onboardingClosed && (wantsOnboarding || onboardingStarted);
  // After a refresh the account loads before the questions can open: cover the dashboard
  // with a short loading screen instead, kept up at least 1.5s so its quote can be read.
  const [minWaitDone, setMinWaitDone] = useState(false);
  useEffect(() => { const timer = setTimeout(() => setMinWaitDone(true), 1500); return () => clearTimeout(timer); }, []);
  const mayNeedOnboarding = !!session && !onboardingDone(session.user.user_metadata?.onboarding) && !onboardingClosed && !(autoRun && pathname === "/generator");
  const onboardingLoading = mayNeedOnboarding && (!profile || !minWaitDone);
  const [open, setOpen] = useState(false);
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  // Unread support replies, for the red dot next to "Support" in the sidebar.
  const [supportUnread, setSupportUnread] = useState(0);
  // The sidebar shows Support only once the user has a ticket (or is on a Support page).
  const [supportTickets, setSupportTickets] = useState(0);
  // Sidebar shrunk to icons (laptops); remembered in this browser.
  const [collapsed, setCollapsed] = useState(false);
  useEffect(() => { try { setCollapsed(localStorage.getItem("lp-sidebar-collapsed") === "1"); } catch { /* Storage can be blocked. */ } }, []);
  const toggleCollapsed = () => setCollapsed(value => { try { localStorage.setItem("lp-sidebar-collapsed", value ? "0" : "1"); } catch { /* Storage can be blocked. */ } return !value; });
  const [toasts, setToasts] = useState<{ id: number; text: string; tone: ToastTone }[]>([]);
  const notify = useCallback((text: string, tone: ToastTone = "ok") => {
    const id = Date.now() + Math.random();
    setToasts(list => [...list.slice(-2), { id, text, tone }]);
    window.setTimeout(() => setToasts(list => list.filter(t => t.id !== id)), 3200);
  }, []);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const location = useLocation();
  const navigate = useNavigate();
  useEffect(() => { setOpen(false); setMenuOpen(false); }, [location.pathname]);
  useEffect(() => {
    if (!session) return;
    try {
      const saved = JSON.parse(localStorage.getItem("lp-ref") || "null");
      if (saved?.code && Date.now() - Number(saved.at) < 30 * 86_400_000) {
        api<{ ok: boolean }>("/referrals/claim", { method: "POST", body: JSON.stringify({ code: saved.code }) })
          .then(() => localStorage.removeItem("lp-ref")).catch(() => undefined);
      } else if (saved) localStorage.removeItem("lp-ref");
    } catch { /* Storage can be blocked. */ }
  }, [session?.user.id]);
  useEffect(() => {
    if (!session) return;
    api<{ unread: number; tickets: unknown[] }>("/support/tickets").then(result => { setSupportUnread(result.unread); setSupportTickets(result.tickets?.length ?? 0); }).catch(() => undefined);
  }, [session?.user.id, location.pathname]);
  // Close the account menu on an outside click.
  useEffect(() => {
    if (!menuOpen) return;
    const close = (event: MouseEvent) => { if (!menuRef.current?.contains(event.target as Node)) setMenuOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [menuOpen]);
  const openUpgrade = () => { setOpen(false); setUpgradeOpen(true); };
  const upgradeLabel = planKey(profile) === "pro" ? "Extend plan" : planKey(profile) === "free" ? "See plans" : "Upgrade plan";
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
  // Free accounts get one run ever (src/lib/server/tool-quota.ts); the server says if it's used.
  const [freeRunUsed, setFreeRunUsed] = useState(false);
  useEffect(() => {
    if (!profile || paid) return;
    api<Usage>("/get-templates").then(usage => setFreeRunUsed(usage.remaining === 0)).catch(() => undefined);
  }, [profile?.id, paid, location.pathname]);
  const signOut = async () => { setMenuOpen(false); await supabase.auth.signOut(); navigate("/"); };
  return (
    <UpgradeContext.Provider value={openUpgrade}>
    <ToastContext.Provider value={notify}>
    <div className={collapsed ? "app-shell dash-shell dash-collapsed" : "app-shell dash-shell"}>
      <div className="dash-ambient" aria-hidden="true" />
      <aside className={open ? "sidebar dash-sidebar open" : "sidebar dash-sidebar"}>
        <div className="sidebar-head"><div className="dash-brand"><Logo partner /></div><Button variant="ghost" className="sidebar-close" onClick={() => setOpen(false)}><X /></Button><button type="button" className="sidebar-collapse" onClick={toggleCollapsed} aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} title={collapsed ? "Expand sidebar" : "Collapse sidebar"}>{collapsed ? <ChevronRight /> : <ChevronLeft />}</button></div>
        <nav className="dash-nav" aria-label="Dashboard">
          <span className="dash-nav-label">Workspace</span>
          <NavLink title="Overview" data-tone="blue" to="/dashboard"><LayoutDashboard /> Overview</NavLink>
          <NavLink title="Websites" data-tone="green" to="/sites"><Globe /> Websites</NavLink>
          <NavLink title="SEO analytics" data-tone="violet" to="/analytics"><BarChart3 /> SEO analytics</NavLink>
          <span className="dash-nav-label">Backlinks</span>
          <NavLink title="Generator" data-tone="orange" to="/generator"><Zap /> Generator</NavLink>
          <NavLink title="Backlink history" data-tone="teal" to="/history"><HistoryIcon /> Backlink history</NavLink>
          <span className="dash-nav-label">SEO tools</span>
          <NavLink title="Website audit" data-tone="green" to="/tools/audit"><ShieldCheck /> Website audit</NavLink>
          <NavLink title="DA/PA checker" data-tone="orange" to="/tools/authority"><Activity /> DA/PA checker</NavLink>
          <NavLink title="Broken links" data-tone="red" to="/tools/links"><Link2 /> Broken links</NavLink>
          <span className="dash-nav-label">Account</span>
          <a href="#upgrade" data-tone="gold" onClick={event => { event.preventDefault(); openUpgrade(); }}><Crown /> {upgradeLabel}</a>
          {(supportTickets > 0 || location.pathname.startsWith("/support")) && <NavLink title="Support" data-tone="teal" to="/support"><LifeBuoy /> Support{supportUnread > 0 && <span className="nav-badge" aria-label={`${supportUnread} unread`}>{supportUnread}</span>}</NavLink>}
          <NavLink title="Refer & earn" data-tone="gold" to="/referrals"><Gift /> Refer & earn</NavLink>
          <NavLink title="Account" data-tone="slate" to="/account"><UserRound /> Account</NavLink>
        </nav>
        {/* Plan and limits live in the header pill ("Free plan · 3 free links today · Become Pro"). */}
      </aside>
      <div className="app-main">
        <header className="app-header">
          <Button variant="ghost" className="menu-button app-menu" onClick={() => setOpen(true)}><Menu /></Button>
          <div><strong>{pageTitle(location.pathname)}</strong><span>Turn public lookup pages into discovery signals</span></div>
          <div>
            <ThemeButton />
            <Link className="button button-secondary header-suggest" to="/support?new=1" title="Ask a question, report a bug or suggest a feature"><LifeBuoy size={15} /> <span>Help & feedback</span></Link>
            {/* Plan, then its limit, then the way up: "Free plan · 3 free links today · Become Pro". */}
            {(() => {
              const daysLeft = paid && profile?.pro_until ? Math.max(0, Math.ceil((new Date(profile.pro_until).getTime() - Date.now()) / 86_400_000)) : null;
              return (
                <button type="button" className={paid ? "header-plan paid" : "header-plan"} onClick={openUpgrade} title={paid ? "Extend or upgrade your plan" : "See plans"}>
                  <span className="header-plan-icon">{paid ? <Crown /> : <Zap />}</span>
                  <b>{planName(profile)}{paid ? "" : " plan"}</b>
                  <em>{paid ? `${daysLeft ?? 0} ${daysLeft === 1 ? "day" : "days"} left` : freeRunUsed ? "today's links used" : "3 free links today"}</em>
                  <strong className={paid ? "header-plan-go" : "header-plan-go gold"}>{paid ? "Extend" : <><Crown /> Become Pro</>}</strong>
                </button>
              );
            })()}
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
        {/* Phones: the main pages as a bottom tab bar. */}
        <nav className="dash-tabbar" aria-label="Main">
          <NavLink to="/dashboard"><LayoutDashboard /><span>Overview</span></NavLink>
          <NavLink to="/sites"><Globe /><span>Websites</span></NavLink>
          <NavLink to="/generator" className="dash-tabbar-run"><Play /><span>Run</span></NavLink>
          <NavLink to="/history"><HistoryIcon /><span>History</span></NavLink>
          <NavLink to="/account"><UserRound /><span>Account</span></NavLink>
        </nav>
      </div>
      {open && <button className="sidebar-scrim" onClick={() => setOpen(false)} aria-label="Close sidebar" />}
      {upgradeOpen && <UpgradeModal onClose={() => setUpgradeOpen(false)} />}
      <div className="toast-stack" aria-live="polite">{toasts.map(t => <div key={t.id} className={`toast ${t.tone}`}>{t.tone === "ok" ? <CheckCircle2 /> : <CircleHelp />} {t.text}</div>)}</div>
      {onboardingLoading ? <OnboardingLoader /> : needsOnboarding && !upgradeOpen && <Onboarding onDone={() => setOnboardingClosed(true)} />}
    </div>
    </ToastContext.Provider>
    </UpgradeContext.Provider>
  );
}

function pageTitle(path: string) {
  if (path.startsWith("/support")) return "Support";
  if (path === "/referrals") return "Refer & earn";
  if (path === "/tools/audit") return "Website audit";
  if (path === "/tools/authority") return "DA/PA checker";
  if (path === "/tools/links") return "Broken link checker";
  if (path.startsWith("/history/")) return "Backlink run";
  if (path.includes("history")) return "Backlink history";
  if (path.startsWith("/sites/")) return "Website";
  if (path.includes("sites")) return "Websites";
  if (path.includes("analytics")) return "SEO analytics";
  if (path.includes("pricing")) return "Plans & pricing";
  if (path.includes("account")) return "Account";
  if (path.includes("admin")) return "Admin";
  if (path === "/dashboard") return "Overview";
  return "Backlink generator";
}

// Sample run for the Generator banner (clearly labelled), in the Website audit's card style.
function GeneratorPreview() {
  const rows = [["WHOIS pages", 60, "strong"], ["SEO checkers", 17, "strong"], ["Site stats", 16, "fair"], ["Archives", 7, "fair"]] as const;
  const r = 52, c = 2 * Math.PI * r;
  return (
    <div className="audit-hero-visual" aria-hidden="true">
      <div className="audit-hero-visual-top"><span><Globe2 /> yourwebsite.com</span><em>Sample run</em></div>
      <div className="audit-hero-visual-score">
        <svg className="audit-ring strong" width={116} height={116} viewBox="0 0 120 120">
          <circle cx="60" cy="60" r={r} className="track" />
          <circle cx="60" cy="60" r={r} className="fill" strokeDasharray={c} strokeDashoffset={0} />
          <text x="60" y="62" textAnchor="middle" className="num">100</text>
          <text x="60" y="80" textAnchor="middle" className="of">links</text>
        </svg>
        <div><strong>Run complete</strong><small>100 sent · 62 confirmed live</small><div className="audit-stack"><i className="pass" style={{ width: "62%" }} /><i className="warn" style={{ width: "38%" }} /></div></div>
      </div>
      <div className="audit-bars static">
        {rows.map(([name, value, tone]) => (
          <div className={`audit-bar-row ${tone}`} key={name}>
            <span className="audit-bar-name">{name}</span>
            <span className="audit-bar-track"><i style={{ width: `${value}%` }} /></span>
            <span className="audit-bar-value">{value}</span>
          </div>
        ))}
      </div>
      <div className="audit-hero-visual-pdf"><FileDown /> Every link exported to CSV <span>CSV</span></div>
    </div>
  );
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
      // ?url=... (from the Chrome extension or a shared link) pre-fills the form; it never auto-starts.
      const fromLink = new URLSearchParams(window.location.search).get("url");
      if (!intent.url && fromLink && /^https?:\/\//i.test(fromLink)) intent.url = fromLink.slice(0, 500);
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
    if (type === "youtube" && !pro) return setError("YouTube mode is available on every paid plan.");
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
  const maxRun = planKey(profile) === "free" ? null : PLANS[toTier(planKey(profile))].links;
  const runSizes = [1000, 5000, 10000, 30000, 50000, 0].filter(size => size === 0 ? !maxRun : size <= (maxRun ?? Infinity));
  const runsLeft = usage?.remaining ?? 1;

  return (
    <div className="dashboard-stack">
      {/* Banner in the Website audit's style: the run form in a white card, a sample run beside it. */}
      <section className="audit-hero tool-hero gen-hero">
        <div className="audit-hero-glow" />
        <div className="container audit-hero-grid">
          <div className="audit-hero-copy">
            <span className="eyebrow"><Zap /> BACKLINK GENERATOR</span>
            <h1>Backlink Generator: <span>{pro ? (maxRun ? `${maxRun.toLocaleString("en-IN")} links` : `${LIBRARY_LABEL} links`) : `${FREE_LINKS} free links a day`}</span>, one click.</h1>
            <p>{pro ? (maxRun ? `Unlimited runs with up to ${maxRun.toLocaleString("en-IN")} links each. Every site you run is saved under My sites.` : `Unlimited runs across the full ${LIBRARY_LABEL} link library. Every site you run is saved under My sites.`) : session ? `You get ${FREE_LINKS} free links every day. Paid plans from ₹${PRICE_MONTHLY} give unlimited runs with far more links.` : `Sign in free to get ${FREE_LINKS} free backlinks every day. Paid plans from ₹${PRICE_MONTHLY} give unlimited runs with far more links.`}</p>
            <div className="audit-form gen-hero-form">
              <div className="tabs">
                <button className={type === "website" ? "active" : ""} onClick={() => setType("website")}><Globe2 /> Website</button>
                <button className={type === "youtube" ? "active" : ""} onClick={() => pro ? setType("youtube") : setError(`Upgrade to any paid plan (from ₹${PRICE_MONTHLY}) to unlock YouTube mode.`)}><Youtube /> YouTube video {!pro && <span><LockKeyhole size={12} /> PRO</span>}</button>
              </div>
              <div className="url-row">
                <div className="url-field"><Globe2 /><input value={url} onChange={e => setUrl(e.target.value)} placeholder={type === "youtube" ? "https://youtube.com/watch?v=..." : "https://yourwebsite.com"} aria-label="Target URL" /></div>
                <Button className="generate-button" onClick={generate} disabled={status === "running" || status === "paused"}><Sparkles /> Generate backlinks</Button>
              </div>
              {error && <div className="inline-error"><CircleHelp /> {error}</div>}
              <div className="gen-hero-meta">{!pro && <div className="runs-left"><span><Zap size={17} /></span><div><strong>{runsLeft ? "3 free links today" : "Today's free links used"}</strong><small>{!runsLeft ? <button type="button" className="link-button" onClick={() => setGate(true)}>See Pro plans</button> : session ? "Ready to use" : <button type="button" className="link-button" onClick={askToSignIn}>Sign in to start</button>}</small></div></div>}</div>
            </div>
            <ul className="audit-hero-proof">
              <li><CheckCircle2 /> Every link in a live log</li>
              <li><Pause /> Pause and resume</li>
              <li><ShieldCheck /> Live check of the pages</li>
              <li><FileDown /> CSV export</li>
            </ul>
          </div>
          <GeneratorPreview />
        </div>
      </section>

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
        <div className="ws-card-head gen-settings-head"><div><h2>Run settings</h2><p>How links load, how fast, and in what order.</p></div></div>
        <div className="options-grid">
          <fieldset><legend>Loading mode</legend><label className={mode === "iframe" ? "option active" : "option"}><input type="radio" checked={mode === "iframe"} onChange={() => setMode("iframe")} /><span><LayoutDashboard /></span><div><strong>In this page</strong><small>Loads in the background</small></div></label><label className={mode === "tab" ? "option active" : "option"}><input type="radio" checked={mode === "tab"} onChange={() => setMode("tab")} /><span><ExternalLink /></span><div><strong>Reusable tab</strong><small>One named browser tab</small></div></label></fieldset>
          <fieldset><legend>Speed</legend><div className="segmented">{[["slow", "Slow", "3s"], ["normal", "Normal", "1.5s"], ["fast", "Fast", "0.8s"]].map(([value, label, sub]) => <button key={value} className={speed === value ? "active" : ""} onClick={() => value === "fast" && !pro ? setError("Fast speed comes with every paid plan.") : setSpeed(value)}>{label}<small>{sub} {value === "fast" && !pro && <LockKeyhole size={10} />}</small></button>)}</div></fieldset>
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

      {status === "finished" && !pro && <div className="upgrade-banner"><span><Crown /></span><div><strong>You generated {results.length} of {available} available links</strong><p>Unlock the remaining {Math.max(available - results.length, 0)} with a paid plan from ₹{PRICE_MONTHLY}, plus YouTube mode, unlimited runs and weekly runs for your sites.</p></div><Link className="button button-gold" to="/pricing">See plans <ArrowRight /></Link></div>}

      {results.length > 0 && <Results results={results} target={url} autoVerify={status === "finished"} />}
      {status === "finished" && !pro && results.length >= 100 && <CompletionModal results={results} url={url} available={available} />}
      {signIn && <SignInGate title="Sign in to get your free backlinks" copy="Create your free account to start. Your 3 free links for today begin as soon as you're in, with the URL you entered." next="/generator" onClose={() => setSignIn(false)} />}
      {gate && <UpgradeModal title="You've used today's free links" copy="Pick a plan to keep going: unlimited runs with far more links, YouTube mode, saved sites with weekly runs, and unlimited website audits with PDF reports." onClose={() => setGate(false)} />}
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
    navigate("/tools/audit");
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
          <div><small>Free run</small><strong>{results.length}</strong><span>links today</span></div>
          <div><small>{PLANS.lite.name} · ₹{PLANS.lite.monthly}</small><strong>{Math.min(PLANS.lite.links!, available || PLANS.lite.links!).toLocaleString("en-IN")}</strong><span>links every run</span></div>
          <div><small>{PLANS.mid.name} · ₹{PLANS.mid.monthly}</small><strong>{Math.min(PLANS.mid.links!, available || PLANS.mid.links!).toLocaleString("en-IN")}</strong><span>links every run</span></div>
          <div className="best"><small>{PLANS.pro.name} · ₹{PLANS.pro.monthly.toLocaleString("en-IN")}</small><strong>{available > FREE_LINKS ? available.toLocaleString("en-IN") : LIBRARY_LABEL}</strong><span>links every run + weekly</span></div>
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
  const notify = useToast();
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
      <div className="results-head"><div><h2>Results</h2><p>{results.length} processed links ready to export.</p></div><div><Button variant="secondary" onClick={() => navigator.clipboard.writeText(results.map(r => r.url).join("\n")).then(() => notify(`${results.length} links copied`))}><Copy /> Copy all</Button><Button variant="secondary" onClick={() => download("csv")}><Download /> CSV</Button><Button variant="secondary" onClick={() => download("txt")}><FileDown /> TXT</Button></div></div>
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
  { key: "free", copy: "For trying Backlink Generator every day with a free account.", features: [`${FREE_LINKS} links every day`, "No credit card needed", "1 full website audit", "Website URLs", "CSV and TXT export"] },
  { key: "lite", copy: "For a new site or a single page that needs to get found.", features: [tierLinks("lite"), "Unlimited runs", "YouTube backlinks", "Saved sites + weekly runs", "Unlimited website audits + PDF reports"] },
  { key: "mid", copy: "For growing sites that want regular, bigger runs.", features: [tierLinks("mid"), "Unlimited runs", "YouTube backlinks", "Saved sites + weekly runs", "Growth chart and audit score tracking", "Unlimited website audits + PDF reports"] },
  { key: "pro", copy: "Every link in the library on every run, for agencies and serious growth.", features: [tierLinks("pro"), "Unlimited runs", "YouTube backlinks", "Saved sites + weekly runs", "Weekly progress email", "Unlimited website audits + PDF reports"] },
];

function Pricing() {
  const { session } = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [period, setPeriod] = useState<BillingPeriod>(DEFAULT_PERIOD);
  const checkout = async (key: "free" | Tier) => {
    if (key === "free") return navigate("/generator");
    if (!session) return navigate("/login");
    setBusy(key); setError("");
    try {
      if ((await payWithRazorpay(key, period)) === "paid") { window.location.assign("/account?payment=success"); return; }
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Checkout unavailable."); }
    setBusy("");
  };
  const yes = "Yes";
  return (
    <div className="pricing-page">
      <section className="pricing-hero"><span className="eyebrow"><Crown /> PRICING</span><h1>A simple plan for every stage.</h1><p>Start free, then pick a {PLAN_DAYS}-day pass from ₹{PRICE_MONTHLY}, or a 1-year pass with {YEARLY_SAVING}, for more links, YouTube mode, unlimited runs and weekly runs for your sites.</p>
        <PeriodToggle period={period} onChange={setPeriod} />
      </section>
      {error && <div className="pricing-error">{error}</div>}
      <div className="container plan-grid">
        {PLAN_CARDS.map(card => {
          const paid = card.key !== "free";
          const plan = paid ? PLANS[card.key as Tier] : null;
          return (
            <article className={`plan-card ${card.key === POPULAR_TIER ? "recommended" : ""}`} key={card.key}>
              {card.key === POPULAR_TIER && <span className="recommended-label">MOST POPULAR</span>}
              <div className="plan-card-top"><Badge plan={card.key} /><h2>{plan ? plan.name : "Free"}</h2><p>{card.copy}</p></div>
              <div className="price">{plan ? <PlanPrice tier={card.key as Tier} period={period} /> : <>₹0 <small>forever</small></>}</div>
              <Button variant={card.key === POPULAR_TIER ? "gold" : "secondary"} className="full" onClick={() => checkout(card.key)} disabled={busy === card.key}>{busy === card.key && <LoaderCircle className="spin" />}{plan ? `Choose ${plan.name}` : "Start free"}</Button>
              <ul>{card.features.map(f => <li key={f}><CheckCircle2 /> {f}</li>)}</ul>
            </article>
          );
        })}
      </div>
      <p className="refund-note"><ShieldCheck /> One-time payments for 30 days or 1 year, no auto-renewal. 7-day refund policy: contact us within seven days of your first payment.</p>
      <div className="container pricing-trust">
        <div className="upgrade-pay-methods" aria-label="Payment methods"><span>UPI</span><span>RuPay</span><span>Visa</span><span>Mastercard</span><span>Net banking</span><span>Wallets</span><em>Secured by Razorpay</em></div>
        <div className="what-you-get">
          <div><strong><CheckCircle2 /> What you get</strong><p>Public lookup and SEO-checker pages that mention your URL, so search engines discover and crawl your site sooner. Every link is listed live and checked after the run.</p></div>
          <div><strong><XCircle /> What it isn't</strong><p>Not guest posts or paid placements on blogs. It doesn't guarantee rankings by itself; Google says new pages can take several hours to several weeks to be indexed.</p></div>
        </div>
        <FounderNote />
      </div>
      <section className="container comparison" id="compare"><div><span className="eyebrow">COMPARE PLANS</span><h2>Everything you need to choose.</h2></div><table><thead><tr><th>Feature</th><th>Free</th>{TIERS.map(t => <th key={t}>{PLANS[t].name}</th>)}</tr></thead><tbody>{[
        ["Price (30 days)", "₹0", ...TIERS.map(t => `₹${PLANS[t].monthly.toLocaleString("en-IN")}`)],
        [`Price (1 year, ${YEARLY_SAVING})`, "₹0", ...TIERS.map(t => `₹${PLANS[t].yearly.toLocaleString("en-IN")}`)],
        ["Links per run", String(FREE_LINKS), ...TIERS.map(t => (PLANS[t].links ? `Up to ${PLANS[t].linksLabel}` : `All (${LIBRARY_LABEL})`))],
        ["Runs", "1 a day (3 links)", "Unlimited", "Unlimited", "Unlimited"],
        ["YouTube mode", "—", yes, yes, yes],
        ["Saved sites + weekly runs", "—", yes, yes, yes],
        ["Growth chart + audit score tracking", "—", yes, yes, yes],
        ["Weekly progress email", "—", yes, yes, yes],
        ["Run history", "—", yes, yes, yes],
        ["Fast speed", "—", yes, yes, yes],
        ["Exports", "CSV / TXT", "CSV / TXT", "CSV / TXT", "CSV / TXT"],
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
      <PageHeader minimal icon={BarChart3} visual={data?.kpis && data.kpis.linksTotal > 0 ? (
        <BannerCard title={`Last ${data.days} days`}>
          <div className="bcard-big"><strong>{data.kpis.linksWindow.toLocaleString("en-IN")}</strong><span>links sent</span></div>
          <Sparkline values={data.cumulative.map(point => point.value)} className="bcard-spark" />
          <div className="bcard-foot"><span>{data.kpis.runsWindow} runs</span><span>{data.kpis.completion}% completed</span></div>
        </BannerCard>
      ) : undefined} crumbs={[{ label: "Overview", to: "/dashboard" }, { label: "SEO analytics" }]} title="SEO analytics" copy="Your links, runs and website growth over time." />
      <div className="analytics-filters">
        <div className="segmented analytics-range" role="group" aria-label="Date range">
          {[7, 30, 90].map(range => <button key={range} className={days === range ? "active" : ""} onClick={() => setDays(range)}>Last {range} days</button>)}
        </div>
        {loading && data && <span className="analytics-loading"><LoaderCircle className="spin" /> Updating…</span>}
      </div>
      {error && <div className="inline-error"><CircleHelp /> {error}</div>}
      {!data && loading && <section className="ov-stats">{[0, 1, 2, 3].map(i => <div className="panel ov-stat" key={i}><Skeleton style={{ width: "50%", height: 12 }} /><Skeleton style={{ width: "60%", height: 26, marginTop: 10 }} /></div>)}</section>}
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

// Page title row for dashboard pages: breadcrumbs, heading, one line of context and actions.
type Crumb = { label: string; to?: string };
// A preview card for a banner, like the Website audit's "Sample report". `example` marks
// made-up illustration data; without it the card shows the user's own numbers.
function BannerCard({ title, example = false, children }: { title: ReactNode; example?: boolean; children: ReactNode }) {
  return (
    <div className="bcard">
      <div className="bcard-top"><span>{title}</span><em className={example ? "example" : "live"}>{example ? "Example" : "Your data"}</em></div>
      {children}
    </div>
  );
}

// Example rows for previews: what a run's results look like (shown only labelled "Example").
const EXAMPLE_LINKS: [domain: string, status: "live" | "sent"][] = [["whois.domaintools.com", "live"], ["seositecheckup.com", "sent"]];

function ExampleLinksCard({ title = "Run results" }: { title?: string }) {
  return (
    <BannerCard title={title} example>
      <ul className="bcard-links">
        {EXAMPLE_LINKS.map(([domain, status], i) => <li key={domain} style={{ animationDelay: `${0.15 + i * 0.15}s` }}><span>{domain}</span><b className={status}>{status === "live" ? "Live" : "Sent"}</b></li>)}
      </ul>
      <div className="bcard-foot"><span>100 links sent</span><span>62 live</span></div>
    </BannerCard>
  );
}

// Every dashboard page opens with this banner, in the Website audit's style: a small label with
// an icon, the title, one line, and the page's buttons. Detail pages show breadcrumbs instead of the label.
function PageHeader({ crumbs, title, copy, actions, minimal = false, icon: Icon = Sparkles, eyebrow, visual }: { crumbs?: Crumb[]; title: ReactNode; copy?: ReactNode; actions?: ReactNode; minimal?: boolean; icon?: typeof Zap; eyebrow?: string; visual?: ReactNode }) {
  const label = eyebrow ?? (crumbs?.length ? (minimal ? crumbs.at(-1)!.label : crumbs[0].label) : "");
  return <DashBanner icon={Icon} eyebrow={label} crumbs={minimal ? undefined : crumbs} title={title} copy={copy} actions={actions} visual={visual} />;
}

function DashBanner({ icon: Icon = Sparkles, eyebrow, crumbs, title, copy, actions, children, className = "", visual }: { icon?: typeof Zap; eyebrow?: string; crumbs?: Crumb[]; title: ReactNode; copy?: ReactNode; actions?: ReactNode; children?: ReactNode; className?: string; visual?: ReactNode }) {
  return (
    <header className={`dash-banner${visual ? " with-visual" : ""} ${className}`.trim()}>
      <span className="dash-banner-glow" aria-hidden="true" />
      {visual && <aside className="dash-banner-visual" aria-hidden="true">{visual}</aside>}
      <div className="dash-banner-inner">
        {crumbs ? (
          <nav className="ws-crumbs" aria-label="Breadcrumb">
            {crumbs.map((crumb, i) => (
              <span key={`${crumb.label}-${i}`}>
                {crumb.to ? <Link to={crumb.to}>{crumb.label}</Link> : <span aria-current="page">{crumb.label}</span>}
                {i < crumbs.length - 1 && <ChevronRight aria-hidden="true" />}
              </span>
            ))}
          </nav>
        ) : eyebrow && !(typeof title === "string" && title.toLowerCase() === eyebrow.toLowerCase()) ? <span className="dash-banner-eyebrow"><Icon /> {eyebrow}</span> : null}
        <div className="ws-head-row">
          <div className="ws-head-text"><h1>{title}</h1>{copy && <div className="ws-head-copy">{copy}</div>}</div>
          {actions && <div className="ws-head-actions">{actions}</div>}
        </div>
        {children}
      </div>
    </header>
  );
}

const SITE_CATEGORIES: [value: string, label: string][] = [["business", "Business"], ["blog", "Blog"], ["store", "Online store"], ["portfolio", "Portfolio"], ["youtube", "YouTube"], ["client", "Client site"], ["other", "Other"]];
const categoryLabel = (value: string | null | undefined) => SITE_CATEGORIES.find(([key]) => key === value)?.[1] ?? null;
// lp_templates.category of each link's source.
const SOURCE_LABELS: Record<string, string> = { stats: "Site stats", whois: "WHOIS", seo: "SEO checker", archive: "Archive", other: "Other" };
const hostOf = (url: string) => { try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return url; } };
const shortDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

// Downloads one run's full link list as CSV (the route needs the sign-in token, so no plain link).
async function downloadRunCsv(runId: string) {
  const { data } = await supabase.auth.getSession();
  const res = await fetch(`/api/runs/${runId}/export`, { headers: { Authorization: `Bearer ${data.session?.access_token ?? ""}` } });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || "Could not export this run.");
  const name = res.headers.get("content-disposition")?.match(/filename="([^"]+)"/)?.[1] ?? `backlinks-${runId}.csv`;
  const href = URL.createObjectURL(await res.blob());
  const anchor = Object.assign(document.createElement("a"), { href, download: name });
  document.body.appendChild(anchor); anchor.click(); anchor.remove();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
}

type RunSummary = { id: string; target_url: string; type: "website" | "youtube"; links_total: number; links_success: number; left: number; status: "running" | "paused" | "stopped" | "done"; site_id?: string | null; created_at: string; updated_at: string };

const RUN_STATUS: Record<RunSummary["status"], string> = { running: "Running", paused: "Paused", stopped: "Stopped", done: "Complete" };

function HistoryPage() {
  const navigate = useNavigate();
  const [runs, setRuns] = useState<RunSummary[]>([]);
  const [sites, setSites] = useState<SavedSite[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [site, setSite] = useState("");
  const [type, setType] = useState("");
  const [status, setStatus] = useState("");
  const [range, setRange] = useState("");
  const [query, setQuery] = useState("");
  useEffect(() => {
    api<{ runs: RunSummary[] }>("/runs").then(data => setRuns(data.runs)).catch(cause => setError(cause instanceof Error ? cause.message : "Could not load your runs.")).finally(() => setLoading(false));
    api<SitesData>("/sites").then(data => setSites(data.sites)).catch(() => undefined);
  }, []);
  const resume = (run: RunSummary) => {
    try { localStorage.setItem("linkpulse-resume-run", run.id); } catch { /* Storage can be blocked. */ }
    navigate("/generator");
  };

  const since = range ? Date.now() - Number(range) * 86_400_000 : 0;
  const q = query.trim().toLowerCase();
  const shown = runs.filter(run =>
    (!site || run.site_id === site)
    && (!type || run.type === type)
    && (!status || (status === "done" ? run.left === 0 : run.left > 0))
    && (!since || new Date(run.created_at).getTime() >= since)
    && (!q || run.target_url.toLowerCase().includes(q)));
  const filtered = !!(site || type || status || range || q);
  const clear = () => { setSite(""); setType(""); setStatus(""); setRange(""); setQuery(""); };
  const added = shown.reduce((sum, run) => sum + run.links_success, 0);
  const left = shown.reduce((sum, run) => sum + run.left, 0);

  return (
    <div className="dashboard-stack">
      <PageHeader
        minimal
        icon={HistoryIcon}
        visual={runs[0] ? (
          <BannerCard title={hostOf(runs[0].target_url)}>
            <div className="bcard-big"><strong>{runs[0].links_success.toLocaleString("en-IN")}</strong><span>of {runs[0].links_total.toLocaleString("en-IN")} links sent</span></div>
            <i className="bcard-bar"><b style={{ width: `${Math.round((runs[0].links_success / Math.max(1, runs[0].links_total)) * 100)}%` }} /></i>
            <div className="bcard-foot"><span>Latest run · {timeAgo(runs[0].created_at)}</span><span>{RUN_STATUS[runs[0].status]}</span></div>
          </BannerCard>
        ) : loading ? undefined : <ExampleLinksCard />}
        crumbs={[{ label: "Overview", to: "/dashboard" }, { label: "Backlink history" }]}
        title="Backlink history"
        copy="Every run with the links it sent and what's left. Open a run to see its links, check which pages are live and export them."
        actions={<Link className="button button-primary" to="/generator"><Play /> New run</Link>}
      />
      {error && <div className="ws-alert" role="alert"><CircleHelp /> {error}</div>}
      {runs.length > 0 && (
        <section className="sites-stats history-stats">
          <div className="panel"><Link2 /><span>Links sent{filtered ? " (filtered)" : ""}<strong>{added.toLocaleString("en-IN")}</strong></span></div>
          <div className="panel"><Clock3 /><span>Links left<strong>{left.toLocaleString("en-IN")}</strong></span></div>
          <div className="panel"><Zap /><span>Runs<strong>{shown.length}{filtered ? ` of ${runs.length}` : ""}</strong></span></div>
        </section>
      )}
      {runs.length > 0 && (
        <section className="panel ws-filters" aria-label="Filter runs">
          <label className="ws-search"><Search /><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Search by URL" aria-label="Search runs by URL" /></label>
          <select value={site} onChange={event => setSite(event.target.value)} aria-label="Website">
            <option value="">All websites</option>
            {sites.map(s => <option key={s.id} value={s.id}>{s.name || s.host}</option>)}
          </select>
          <select value={type} onChange={event => setType(event.target.value)} aria-label="Type">
            <option value="">All types</option><option value="website">Website</option><option value="youtube">YouTube</option>
          </select>
          <select value={status} onChange={event => setStatus(event.target.value)} aria-label="Status">
            <option value="">Any status</option><option value="done">Complete</option><option value="unfinished">Unfinished</option>
          </select>
          <select value={range} onChange={event => setRange(event.target.value)} aria-label="Date">
            <option value="">All time</option><option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option>
          </select>
          {filtered && <button type="button" className="button button-ghost" onClick={clear}><X /> Clear</button>}
        </section>
      )}
      <section className="panel"><div className="history-list">
        {loading && [0, 1, 2, 3].map(i => <div className="history-row ws-history-row" key={i}><Skeleton style={{ width: 35, height: 35 }} /><div><Skeleton style={{ width: "70%", height: 14 }} /><Skeleton style={{ width: "40%", height: 10, marginTop: 6 }} /></div><Skeleton style={{ width: 70, height: 14 }} /><Skeleton style={{ width: 90, height: 32 }} /></div>)}
        {!loading && !runs.length && !error && <div className="empty-state"><HistoryIcon /><h3>No runs yet</h3><p>Your generator runs will appear here.</p><Link className="button button-primary" to="/generator">Start a run</Link></div>}
        {!loading && runs.length > 0 && !shown.length && <div className="empty-state"><Search /><h3>No runs match these filters</h3><button type="button" className="button button-secondary" onClick={clear}>Clear filters</button></div>}
        {shown.map(run => (
          <div className="history-row ws-history-row" key={run.id}>
            <span>{run.type === "youtube" ? <Youtube /> : <Globe2 />}</span>
            <div>
              <Link className="ws-row-title" to={`/history/${run.id}`}>{run.target_url}</Link>
              <small>{new Date(run.created_at).toLocaleString()} · <em className={`run-status ${run.status}`}>{RUN_STATUS[run.status]}</em></small>
              <i className="progress-track"><span style={{ width: `${Math.round((run.links_success / Math.max(1, run.links_total)) * 100)}%` }} /></i>
            </div>
            <div><strong>{run.links_success.toLocaleString()}/{run.links_total.toLocaleString()}</strong><small>{run.left ? `${run.left.toLocaleString()} left` : "links sent"}</small></div>
            <div className="ws-row-actions">
              <Link className="button button-secondary" to={`/history/${run.id}`}>View links</Link>
              {run.left > 0 && <Button variant="secondary" onClick={() => resume(run)}><Play /> Resume</Button>}
            </div>
          </div>
        ))}
        {runs.length >= 200 && <p className="ws-footnote">Showing your latest 200 runs.</p>}
      </div></section>
    </div>
  );
}

type RunItem = { n: number; url: string; domain: string; rank: number | null; source: string | null; sent: boolean; check: LiveCheck | null; checkedAt: string | null };
type RunDetail = {
  run: { id: string; target_url: string; type: "website" | "youtube"; keyword: string | null; links_total: number; links_success: number; status: RunSummary["status"]; created_at: string; site: { id: string; host: string; name: string | null } | null };
  exact: boolean;
  counts: { listed: number; sent: number; notSent: number; live: number; unconfirmed: number; unreachable: number; checked: number };
  sources: { label: string; value: number }[];
  page: number; pages: number; pageSize: number; matched: number;
  items: RunItem[];
};
const LINK_FILTERS: [value: string, label: string][] = [["all", "All"], ["sent", "Sent"], ["not_sent", "Not sent"], ["live", "Live"], ["unconfirmed", "Loaded"], ["unreachable", "Can't check"], ["unchecked", "Not checked"]];

// One run: its links, where each came from, whether it was sent and whether the page is live.
function RunDetailPage({ id }: { id: string }) {
  const navigate = useNavigate();
  const [data, setData] = useState<RunDetail | null>(null);
  const [error, setError] = useState("");
  const [missing, setMissing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState("all");
  const [source, setSource] = useState("");
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  // Checks made during this visit, shown even if saving them failed.
  const [local, setLocal] = useState<Record<string, LiveCheck>>({});
  const [verifying, setVerifying] = useState(false);
  const [notice, setNotice] = useState("");
  const [exporting, setExporting] = useState(false);
  const notify = useToast();

  useEffect(() => { const timer = setTimeout(() => { setSearch(query.trim()); setPage(1); }, 300); return () => clearTimeout(timer); }, [query]);
  useEffect(() => {
    let current = true;
    setLoading(true);
    const params = new URLSearchParams({ page: String(page), filter });
    if (search) params.set("q", search);
    if (source) params.set("source", source);
    api<RunDetail>(`/runs/${id}?${params}`)
      .then(result => { if (current) { setData(result); setError(""); } })
      .catch(cause => { if (!current) return; if ((cause as { status?: number }).status === 404) setMissing(true); else setError(cause instanceof Error ? cause.message : "Could not load this run."); })
      .finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [id, page, filter, source, search, reloadKey]);

  if (missing) {
    return (
      <div className="dashboard-stack">
        <PageHeader crumbs={[{ label: "Backlink history", to: "/history" }, { label: "Not found" }]} title="Run not found" copy="It may belong to another account, or the link is wrong." actions={<Link className="button button-secondary" to="/history">Back to history</Link>} />
      </div>
    );
  }
  if (!data) {
    return <div className="dashboard-stack">{error ? <div className="ws-alert" role="alert"><CircleHelp /> {error}</div> : <PageSkeleton />}</div>;
  }

  const { run, counts } = data;
  const host = hostOf(run.target_url);
  const left = Math.max(0, run.links_total - run.links_success);
  const checkOf = (item: RunItem) => local[item.url] ?? item.check;
  const pageSent = data.items.filter(item => item.sent);
  const unchecked = pageSent.filter(item => !checkOf(item));

  const verify = async () => {
    const urls = (unchecked.length ? unchecked : pageSent).map(item => item.url);
    if (!urls.length) return;
    setVerifying(true); setNotice("");
    try {
      for (let i = 0; i < urls.length; i += VERIFY_BATCH) {
        const result = await api<{ results: { url: string; status: LiveCheck }[] }>("/tools/verify-links", { method: "POST", body: JSON.stringify({ target: run.target_url, urls: urls.slice(i, i + VERIFY_BATCH), runId: run.id }) });
        setLocal(currentChecks => ({ ...currentChecks, ...Object.fromEntries(result.results.map(r => [r.url, r.status])) }));
      }
      setReloadKey(key => key + 1);
      notify(`${urls.length} ${urls.length === 1 ? "link" : "links"} checked`);
    } catch (cause) {
      setNotice(cause instanceof Error ? cause.message : "Could not check the links.");
    }
    setVerifying(false);
  };
  const exportCsv = async () => {
    setExporting(true); setNotice("");
    try { await downloadRunCsv(run.id); notify("CSV downloaded"); } catch (cause) { setNotice(cause instanceof Error ? cause.message : "Could not export this run."); }
    setExporting(false);
  };
  const resume = () => {
    try { localStorage.setItem("linkpulse-resume-run", run.id); } catch { /* Storage can be blocked. */ }
    navigate("/generator");
  };
  const runAgain = () => {
    try { localStorage.setItem("linkpulse-hero-intent", JSON.stringify({ url: run.target_url, autoStart: false })); } catch { /* Storage can be blocked. */ }
    navigate("/generator");
  };
  const choose = (next: { filter?: string; source?: string }) => {
    if (next.filter !== undefined) setFilter(next.filter);
    if (next.source !== undefined) setSource(next.source);
    setPage(1);
  };

  const stats = [
    { label: "Sent", value: `${counts.sent.toLocaleString("en-IN")} of ${run.links_total.toLocaleString("en-IN")}`, hint: "Loaded by your browser during the run." },
    { label: "Not sent", value: counts.notSent.toLocaleString("en-IN"), hint: left ? "The run stopped before these. Resume it to send them." : "Links in the list that the run didn't load." },
    { label: "Live", value: counts.live.toLocaleString("en-IN"), hint: "We loaded the page and found your domain in it." },
    { label: "Loaded", value: counts.unconfirmed.toLocaleString("en-IN"), hint: "The page loaded, but your domain isn't in its HTML. Many lookup pages fill in with JavaScript, so open it to see." },
    { label: "Can't check", value: counts.unreachable.toLocaleString("en-IN"), hint: "The site blocked our check, failed or timed out. It may still open in your browser." },
    { label: "Not checked", value: (counts.listed - counts.checked).toLocaleString("en-IN"), hint: "Use \"Check links on this page\" to test them." },
  ];

  return (
    <div className="dashboard-stack">
      <PageHeader
        crumbs={[{ label: "Backlink history", to: "/history" }, ...(run.site ? [{ label: run.site.name || run.site.host, to: `/sites/${run.site.id}` }] : []), { label: shortDate(run.created_at) }]}
        title={host}
        copy={<>
          <a href={run.target_url} target="_blank" rel="noreferrer">{run.target_url}</a>
          <span className="ws-chip muted">{run.type === "youtube" ? "YouTube" : "Website"}</span>
          <span>{new Date(run.created_at).toLocaleString()}</span>
          <em className={`run-status ${run.status}`}>{RUN_STATUS[run.status] ?? "Complete"}</em>
        </>}
        actions={<>
          <Button variant="secondary" onClick={exportCsv} disabled={exporting}>{exporting ? <LoaderCircle className="spin" /> : <Download />} CSV</Button>
          {left > 0 ? <Button onClick={resume}><Play /> Resume ({left.toLocaleString("en-IN")} left)</Button> : <Button onClick={runAgain}><RefreshCw /> Run again</Button>}
        </>}
      />

      {data.exact
        ? <p className="ws-note"><CheckCircle2 /> <span>This is the exact list generated when this run started.</span></p>
        : <p className="ws-note warn"><CircleHelp /> <span><strong>Approximate list.</strong> This run is older than saved link lists, so its links were rebuilt from today's source library. Sources can be re-ranked, switched off or removed over time, so this list may differ from the original run{counts.listed !== run.links_total ? ` (it has ${counts.listed.toLocaleString("en-IN")} links; the run had ${run.links_total.toLocaleString("en-IN")})` : ""}.</span></p>}

      <section className="ws-stat-grid">
        {stats.map(stat => <div className="panel ws-stat" key={stat.label} title={stat.hint}><small>{stat.label}</small><strong>{stat.value}</strong><span>{stat.hint}</span></div>)}
      </section>

      <section className="panel ws-card">
        <div className="ws-card-head">
          <div><h2>Links</h2><p>Sent means your browser loaded the page during the run. Live means we found your domain on it. Neither guarantees indexing or rankings.</p></div>
          <Button variant="secondary" onClick={verify} disabled={verifying || !pageSent.length}>{verifying ? <><LoaderCircle className="spin" /> Checking…</> : <><ShieldCheck /> {unchecked.length ? `Check ${unchecked.length} links on this page` : "Check this page again"}</>}</Button>
        </div>
        {notice && <div className="ws-alert" role="alert"><CircleHelp /> {notice}</div>}

        {data.sources.length > 1 && (
          <div className="ws-chips" role="group" aria-label="Source type">
            <button type="button" className={!source ? "active" : ""} onClick={() => choose({ source: "" })}>All sources <b>{counts.listed.toLocaleString("en-IN")}</b></button>
            {data.sources.map(s => <button type="button" key={s.label} className={source === s.label ? "active" : ""} onClick={() => choose({ source: s.label })}>{SOURCE_LABELS[s.label] ?? s.label} <b>{s.value.toLocaleString("en-IN")}</b></button>)}
          </div>
        )}
        <div className="ws-filters inline">
          <label className="ws-search"><Search /><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Search links" aria-label="Search links" /></label>
          <div className="ws-tabs" role="group" aria-label="Link status">
            {LINK_FILTERS.map(([value, label]) => <button type="button" key={value} className={filter === value ? "active" : ""} onClick={() => choose({ filter: value })}>{label}</button>)}
          </div>
        </div>

        <div className={loading ? "ws-table-wrap loading" : "ws-table-wrap"}>
          <table className="ws-table">
            <thead><tr><th>#</th><th>Source page</th><th>Type</th><th>Rank</th><th>Sent</th><th>Live check</th></tr></thead>
            <tbody>
              {data.items.map(item => {
                const check = checkOf(item);
                return (
                  <tr key={item.n}>
                    <td className="ws-num">{item.n}</td>
                    <td className="ws-link-cell"><strong>{item.domain}</strong><a href={item.url} target="_blank" rel="noreferrer nofollow">{item.url}</a></td>
                    <td>{SOURCE_LABELS[item.source ?? "other"] ?? item.source}</td>
                    <td><RankBadge rank={item.rank} /></td>
                    <td>{item.sent ? <span className="status-pill"><Check /> Sent</span> : <span className="live-pill pending">Not sent</span>}</td>
                    <td>{check ? <span className={`live-pill ${check}`} title={LIVE_HINTS[check]}>{LIVE_LABELS[check]}</span> : <span className="live-pill pending">{verifying && item.sent ? "Checking…" : "–"}</span>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {!data.items.length && <div className="empty-state"><Search /><h3>No links match</h3><button type="button" className="button button-secondary" onClick={() => { setQuery(""); choose({ filter: "all", source: "" }); }}>Show all links</button></div>}
        </div>
        <div className="ws-pager">
          <span>{data.matched.toLocaleString("en-IN")} {data.matched === 1 ? "link" : "links"} · page {data.page} of {data.pages}</span>
          <div>
            <Button variant="secondary" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={data.page <= 1 || loading}><ChevronLeft /> Previous</Button>
            <Button variant="secondary" onClick={() => setPage(p => Math.min(data.pages, p + 1))} disabled={data.page >= data.pages || loading}>Next <ChevronRight /></Button>
          </div>
        </div>
      </section>
    </div>
  );
}

type SavedSite = {
  id: string; url: string; host: string; type: "website" | "youtube"; links_total: number; runs: number;
  last_run_at: string | null; weekly: boolean; audit_score: number | null; audit_checked_at: string | null; created_at: string;
  name?: string | null; category?: string | null;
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

// Name and category fields, shared by "Add a website" and "Edit" on the detail page.
function SiteFields({ name, category, onName, onCategory }: { name: string; category: string; onName: (value: string) => void; onCategory: (value: string) => void }) {
  return (
    <>
      <label>Name <small>(optional)</small><input value={name} maxLength={80} onChange={event => onName(event.target.value)} placeholder="e.g. My online shop" /></label>
      <label>Category <small>(optional)</small>
        <select value={category} onChange={event => onCategory(event.target.value)}>
          <option value="">No category</option>
          {SITE_CATEGORIES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
    </>
  );
}

function AddSiteForm({ onCancel }: { onCancel: () => void }) {
  const navigate = useNavigate();
  const [url, setUrl] = useState("");
  const [type, setType] = useState<"website" | "youtube">("website");
  const [name, setName] = useState("");
  const [category, setCategory] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const notify = useToast();
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true); setError("");
    try {
      const { id } = await api<{ id: string }>("/sites", { method: "POST", body: JSON.stringify({ url, type, ...(name.trim() ? { name } : {}), ...(category ? { category } : {}) }) });
      notify("Website added");
      navigate(`/sites/${id}`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not add the website.");
      setBusy(false);
    }
  };
  return (
    <form className="panel ws-form" onSubmit={submit}>
      <div><h2>Add a website</h2><p>Save a website or YouTube video to keep its runs, links and SEO checks in one place. Adding it doesn't start a run.</p></div>
      <div className="ws-form-grid">
        <label>Website or video URL<input required value={url} onChange={event => setUrl(event.target.value)} placeholder={type === "youtube" ? "https://youtu.be/…" : "example.com"} autoFocus /></label>
        <label>Type
          <select value={type} onChange={event => setType(event.target.value === "youtube" ? "youtube" : "website")}>
            <option value="website">Website</option><option value="youtube">YouTube video</option>
          </select>
        </label>
        <SiteFields name={name} category={category} onName={setName} onCategory={setCategory} />
      </div>
      {error && <p className="ws-form-error" role="alert">{error}</p>}
      <div className="ws-form-actions">
        <button type="button" className="button button-ghost" onClick={onCancel}>Cancel</button>
        <button type="submit" className="button button-primary" disabled={busy}>{busy ? <LoaderCircle className="spin" /> : <Plus />} Add website</button>
      </div>
    </form>
  );
}

function SitesPage() {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const openUpgrade = useUpgrade();
  const [data, setData] = useState<SitesData | null>(null);
  const [error, setError] = useState("");
  // /sites?add=1 (from the Overview's "Add website" card) opens the form straight away.
  const [adding, setAdding] = useState(() => typeof window !== "undefined" && new URLSearchParams(window.location.search).get("add") === "1");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [type, setType] = useState("");
  const paid = profile?.plan === "pro";
  const notify = useToast();

  const load = () => api<SitesData>("/sites").then(setData).catch(cause => setError(cause instanceof Error ? cause.message : "Could not load your sites."));
  useEffect(() => { load(); }, []);

  const toggleWeekly = async (site: SavedSite) => {
    if (!paid) return openUpgrade();
    setData(current => current && { ...current, sites: current.sites.map(s => s.id === site.id ? { ...s, weekly: !site.weekly } : s) });
    try { await api(`/sites/${site.id}`, { method: "PATCH", body: JSON.stringify({ weekly: !site.weekly }) }); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Could not update the site."); load(); }
  };
  const remove = async (site: SavedSite) => {
    if (!window.confirm(`Remove ${site.name || site.host} from Websites? Its runs stay in your history.`)) return;
    try { await api(`/sites/${site.id}`, { method: "DELETE" }); notify("Website removed"); load(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Could not remove the site."); }
  };
  const runNow = (site: SavedSite) => {
    try { localStorage.setItem("linkpulse-hero-intent", JSON.stringify({ url: site.url, autoStart: false })); } catch { /* Storage can be blocked. */ }
    navigate("/generator");
  };

  const next = data?.milestones.find(m => !m.reached);
  const previous = data?.milestones.filter(m => m.reached).at(-1)?.value ?? 0;
  const toNext = data && next ? Math.min(100, Math.round(((data.linksTotal - previous) / (next.value - previous)) * 100)) : 100;
  const q = query.trim().toLowerCase();
  const shown = (data?.sites ?? []).filter(site =>
    (!q || site.host.toLowerCase().includes(q) || (site.name ?? "").toLowerCase().includes(q))
    && (!category || site.category === category)
    && (!type || site.type === type));
  const usedCategories = SITE_CATEGORIES.filter(([value]) => data?.sites.some(site => site.category === value));

  return (
    <div className="dashboard-stack">
      <PageHeader
        minimal
        icon={Globe}
        visual={(() => {
          const top = [...(data?.sites ?? [])].sort((x, y) => y.links_total - x.links_total)[0];
          return top && top.links_total > 0 ? (
            <BannerCard title={top.name || top.host}>
              <div className="bcard-big"><strong>{top.links_total.toLocaleString("en-IN")}</strong><span>links sent</span></div>
              <Sparkline values={top.growth.map(point => point.total)} className="bcard-spark" />
              <div className="bcard-foot"><span>{top.runs} {top.runs === 1 ? "run" : "runs"}</span><span>SEO {top.audit_score ?? "–"}</span></div>
            </BannerCard>
          ) : (
            <BannerCard title="yourwebsite.com" example>
              <div className="bcard-big"><strong>1,240</strong><span>links sent</span></div>
              <Sparkline values={[0, 100, 100, 340, 600, 600, 1240]} className="bcard-spark" />
              <div className="bcard-foot"><span>6 runs</span><span>SEO 78</span></div>
            </BannerCard>
          );
        })()}
        crumbs={[{ label: "Overview", to: "/dashboard" }, { label: "Websites" }]}
        title="Websites"
        copy="Add the websites you want to grow. For each one you can send links with the generator, check its SEO score and see how it grows."
        actions={!adding && <Button onClick={() => setAdding(true)}><Plus /> Add website</Button>}
      />
      {error && <div className="ws-alert" role="alert"><CircleHelp /> {error}</div>}
      {adding && <AddSiteForm onCancel={() => setAdding(false)} />}
      {!data && !error && <div className="sites-grid">{[0, 1, 2].map(i => <div className="panel site-card" key={i}><Skeleton style={{ width: "60%", height: 16 }} /><Skeleton style={{ width: "100%", height: 50, marginTop: 14 }} /><Skeleton style={{ width: "100%", height: 80, marginTop: 14 }} /></div>)}</div>}
      {data && (
        <>
          {!data.ready && <div className="ws-alert"><CircleHelp /> Saved sites are being set up. Your next run will appear here.</div>}
          {!data.sites.length && !adding && <section className="panel"><div className="empty-state"><Globe /><h3>No websites yet</h3><p>Add a website, or run the generator and it's saved here automatically.</p><div className="ws-empty-actions"><Button onClick={() => setAdding(true)}><Plus /> Add website</Button><Link className="button button-secondary" to="/generator">Start a run</Link></div></div></section>}
          {data.sites.length > 1 && (
            <section className="panel ws-filters" aria-label="Filter websites">
              <label className="ws-search"><Search /><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Search websites" aria-label="Search websites" /></label>
              {usedCategories.length > 0 && <select value={category} onChange={event => setCategory(event.target.value)} aria-label="Category"><option value="">All categories</option>{usedCategories.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>}
              <select value={type} onChange={event => setType(event.target.value)} aria-label="Type"><option value="">Websites and videos</option><option value="website">Websites</option><option value="youtube">YouTube videos</option></select>
              {(q || category || type) && <button type="button" className="button button-ghost" onClick={() => { setQuery(""); setCategory(""); setType(""); }}><X /> Clear</button>}
            </section>
          )}
          {data.sites.length > 0 && !shown.length && <section className="panel"><div className="empty-state"><Search /><h3>No websites match</h3></div></section>}
          <div className="sites-grid">
            {shown.map(site => {
              const scores = site.scores;
              const change = scores.length > 1 ? scores.at(-1)!.score - scores.at(-2)!.score : null;
              const due = site.last_run_at ? new Date(new Date(site.last_run_at).getTime() + 7 * 86_400_000) : null;
              return (
                <article className="panel site-card ws-site-card" key={site.id}>
                  <div className="site-card-head">
                    <span className="site-icon">{site.type === "youtube" ? <Youtube /> : <SiteLogo url={site.url} />}</span>
                    <div>
                      <Link className="ws-row-title" to={`/sites/${site.id}`}>{site.name || site.host}</Link>
                      <small className="ws-card-sub">{site.name ? site.host : site.type === "youtube" ? "YouTube video" : "Website"}{categoryLabel(site.category) && <span className="ws-chip">{categoryLabel(site.category)}</span>}</small>
                    </div>
                    <Button variant="ghost" className="icon-button" onClick={() => remove(site)} aria-label={`Remove ${site.host}`} title="Remove website"><Trash2 /></Button>
                  </div>

                  {site.runs === 0 ? (
                    <div className="ws-site-start">
                      <span className="ws-status new">Not started yet</span>
                      <p>No links sent to this {site.type === "youtube" ? "video" : "website"} yet. Run the generator to send its first links. It takes about a minute.</p>
                      <Button onClick={() => runNow(site)}><Play /> Send first links</Button>
                    </div>
                  ) : (
                    <>
                      <span className="ws-status active">Active · last run {site.last_run_at ? timeAgo(site.last_run_at) : ""}</span>
                      <div className="site-metrics">
                        <div><small>Links sent</small><strong>{site.links_total.toLocaleString("en-IN")}</strong></div>
                        <div><small>Runs</small><strong>{site.runs}</strong></div>
                        <div><small>SEO score</small><strong>{site.type === "youtube" ? "–" : site.audit_score !== null ? <>{site.audit_score}<em className="ws-of">/100</em></> : "Not checked"}{change ? <em className={change > 0 ? "up" : "down"}>{change > 0 ? "+" : ""}{change}</em> : null}</strong></div>
                      </div>
                      {site.growth.length > 1 && <GrowthChart points={site.growth} />}
                      {paid && (
                        <label className="toggle-row"><span><RefreshCw /> Weekly run<small>{site.weekly ? (due && due > new Date() ? `Next after ${due.toLocaleDateString()}` : "Due this week") : "Off"}</small></span><input type="checkbox" checked={site.weekly} onChange={() => toggleWeekly(site)} /><i /></label>
                      )}
                      <div className="ws-site-actions">
                        <Button variant="secondary" onClick={() => runNow(site)}><Play /> Send more links</Button>
                        <Link className="button button-primary" to={`/sites/${site.id}`}>Open <ArrowRight /></Link>
                      </div>
                    </>
                  )}
                  {site.runs === 0 && <Link className="text-link ws-site-open" to={`/sites/${site.id}`}>Open website page <ArrowRight /></Link>}
                </article>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

type SiteRun = RunSummary & { by_admin: boolean | null };
type DomainAuthority = { moz_da: number | null; moz_pa: number | null; spam_score: number | null; open_page_rank: number | null; tranco_rank: number | null; referring_domains: number | null; registered_at: string | null; checked_at: string };
type SiteDetailData = {
  site: Omit<SavedSite, "growth" | "scores">;
  runs: SiteRun[];
  growth: SavedSite["growth"];
  scores: { date: string; score: number }[];
  authority: DomainAuthority | null;
};

// Everything about one website: overview, quick actions, links over time, SEO score history,
// authority and its runs with their link lists and CSV reports.
function SiteDetailPage({ id }: { id: string }) {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const openUpgrade = useUpgrade();
  const paid = profile?.plan === "pro";
  const [data, setData] = useState<SiteDetailData | null>(null);
  const [error, setError] = useState("");
  const [missing, setMissing] = useState(false);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");
  const [category, setCategory] = useState("");
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState("");
  const notify = useToast();

  const load = () => api<SiteDetailData>(`/sites/${id}`).then(result => { setData(result); setError(""); }).catch(cause => {
    if ((cause as { status?: number }).status === 404) setMissing(true);
    else setError(cause instanceof Error ? cause.message : "Could not load this website.");
  });
  useEffect(() => { load(); }, [id]);

  if (missing) {
    return (
      <div className="dashboard-stack">
        <PageHeader crumbs={[{ label: "Websites", to: "/sites" }, { label: "Not found" }]} title="Website not found" copy="It may have been removed." actions={<Link className="button button-secondary" to="/sites">Back to websites</Link>} />
      </div>
    );
  }
  if (!data) {
    return <div className="dashboard-stack">{error ? <div className="ws-alert" role="alert"><CircleHelp /> {error}</div> : <PageSkeleton />}</div>;
  }

  const { site, runs, growth, scores, authority } = data;
  const title = site.name || site.host;
  const youtube = site.type === "youtube";
  const latest = scores.at(-1)?.score ?? site.audit_score;
  const change = scores.length > 1 ? scores.at(-1)!.score - scores.at(-2)!.score : null;
  const weeklyRuns = runs.filter(run => run.by_admin).length;
  const unfinished = runs.filter(run => run.left > 0).length;

  const startEdit = () => { setName(site.name ?? ""); setCategory(site.category ?? ""); setError(""); setEditing(true); };
  const saveEdit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true); setError("");
    try {
      const result = await api<{ site: { name: string | null; category: string | null } }>(`/sites/${id}`, { method: "PATCH", body: JSON.stringify({ name, category }) });
      setData(current => current && { ...current, site: { ...current.site, name: result.site.name, category: result.site.category } });
      setEditing(false);
      notify("Website saved");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save the changes.");
    }
    setSaving(false);
  };
  const runGenerator = () => {
    if (youtube && !paid) return openUpgrade();
    try { localStorage.setItem("linkpulse-hero-intent", JSON.stringify({ url: site.url, autoStart: false })); } catch { /* Storage can be blocked. */ }
    navigate("/generator");
  };
  const runAudit = () => {
    // The audit page runs this URL on its own for signed-in users (src/app/website-audit/audit-tool.tsx).
    try { localStorage.setItem("linkpulse-audit-intent", site.url); } catch { /* Storage can be blocked. */ }
    navigate("/tools/audit");
  };
  // The DA/PA checker opens with this site's domain and checks it straight away.
  const checkAuthority = () => saveToolIntent("authority", { domains: site.host });
  const toggleWeekly = async () => {
    if (!paid) return openUpgrade();
    setData(current => current && { ...current, site: { ...current.site, weekly: !site.weekly } });
    try { await api(`/sites/${id}`, { method: "PATCH", body: JSON.stringify({ weekly: !site.weekly }) }); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Could not update weekly runs."); load(); }
  };
  const remove = async () => {
    if (!window.confirm(`Remove ${title} from Websites? Its runs stay in your backlink history.`)) return;
    try { await api(`/sites/${id}`, { method: "DELETE" }); notify("Website removed"); navigate("/sites"); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Could not remove the website."); }
  };
  const exportRun = async (runId: string) => {
    setExporting(runId); setError("");
    try { await downloadRunCsv(runId); notify("CSV downloaded"); } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not export this run."); }
    setExporting("");
  };
  const resume = (runId: string) => {
    try { localStorage.setItem("linkpulse-resume-run", runId); } catch { /* Storage can be blocked. */ }
    navigate("/generator");
  };

  const authorityRows: [label: string, value: string][] = authority ? [
    ["Domain Authority (Moz)", authority.moz_da !== null ? String(Math.round(authority.moz_da)) : "–"],
    ["Page Authority (Moz)", authority.moz_pa !== null ? String(Math.round(authority.moz_pa)) : "–"],
    ["Spam score", authority.spam_score !== null ? `${Math.round(authority.spam_score)}%` : "–"],
    ["OpenPageRank", authority.open_page_rank !== null ? `${authority.open_page_rank}/10` : "–"],
    ["Tranco rank", authority.tranco_rank !== null ? `#${authority.tranco_rank.toLocaleString("en-IN")}` : "Not in top 1M"],
    ["Referring domains", authority.referring_domains !== null ? authority.referring_domains.toLocaleString("en-IN") : "–"],
  ] : [];

  const lastAuthority = authority?.moz_da ?? null;
  // Small empty state: icon, one line, one button.
  const Empty = ({ icon: Icon, title: heading, text, action }: { icon: typeof Zap; title: string; text: string; action?: ReactNode }) => (
    <div className="ws-empty-box"><span><Icon /></span><strong>{heading}</strong><p>{text}</p>{action}</div>
  );

  return (
    <div className="dashboard-stack">
      <nav className="ws-crumbs" aria-label="Breadcrumb"><span><Link to="/sites">Websites</Link><ChevronRight aria-hidden="true" /></span><span><span aria-current="page">{title}</span></span></nav>
      {error && <div className="ws-alert" role="alert"><CircleHelp /> {error}</div>}

      <section className="panel ws-hero dash-banner-look">
        <div className="ws-hero-top">
          <span className="ws-hero-logo"><SiteLogo url={site.url} /></span>
          <div className="ws-hero-text">
            <h1>{title}</h1>
            <div className="ws-head-copy">
              <a href={site.url} target="_blank" rel="noreferrer">{site.url.replace(/^https?:\/\//, "")} <ExternalLink size={12} /></a>
              {categoryLabel(site.category) && <span className="ws-chip">{categoryLabel(site.category)}</span>}
              <span className="ws-chip muted">{youtube ? "YouTube video" : "Website"}</span>
              <span>Added {shortDate(site.created_at)}</span>
            </div>
          </div>
          <div className="ws-head-actions">
            <Button variant="secondary" onClick={editing ? () => setEditing(false) : startEdit}><Pencil /> {editing ? "Cancel" : "Edit"}</Button>
            <Button onClick={runGenerator}>{youtube && !paid ? <LockKeyhole /> : <Play />} Run generator</Button>
          </div>
        </div>
        <dl className="ws-hero-stats">
          <div><dt>Links sent</dt><dd><CountUp value={site.links_total} /></dd><small>{site.runs} {site.runs === 1 ? "run" : "runs"}{weeklyRuns ? ` · ${weeklyRuns} weekly` : ""}</small></div>
          <div><dt>Last run</dt><dd>{site.last_run_at ? shortDate(site.last_run_at) : "–"}</dd><small>{site.last_run_at ? timeAgo(site.last_run_at) : "Not run yet"}</small></div>
          <div><dt>SEO score</dt><dd>{youtube ? "–" : latest ?? "–"}{change ? <em className={change > 0 ? "up" : "down"}>{change > 0 ? "+" : ""}{change}</em> : null}</dd><small>{youtube ? "For websites only" : latest !== null ? "Out of 100" : "Not audited yet"}</small></div>
          <div><dt>Domain Authority</dt><dd>{youtube || lastAuthority === null ? "–" : Math.round(lastAuthority)}</dd><small>{youtube ? "For websites only" : authority ? `Checked ${shortDate(authority.checked_at)}` : "Not checked yet"}</small></div>
          <div><dt>Unfinished runs</dt><dd>{unfinished}</dd><small>{unfinished ? "Resume below" : "All complete"}</small></div>
        </dl>
      </section>

      {editing && (
        <form className="panel ws-form" onSubmit={saveEdit}>
          <div><h2>Edit website</h2><p>Give it a name you will recognise and a category to filter by.</p></div>
          <div className="ws-form-grid two"><SiteFields name={name} category={category} onName={setName} onCategory={setCategory} /></div>
          <div className="ws-form-actions">
            <button type="button" className="button button-ghost" onClick={() => setEditing(false)}>Cancel</button>
            <button type="submit" className="button button-primary" disabled={saving}>{saving ? <LoaderCircle className="spin" /> : <Check />} Save</button>
          </div>
        </form>
      )}

      <div className="ws-detail">
        <div className="ws-detail-main">
          <section className="panel ws-card">
            <div className="ws-card-head"><div><h2>Links over time</h2><p>Total links sent to {title}, run by run.</p></div></div>
            {growth.length > 1
              ? <div className="ws-chart"><AreaChart data={growth.map(point => ({ date: point.date, value: point.total }))} label="Links sent" format={value => value.toLocaleString("en-IN")} /></div>
              : <Empty icon={BarChart3} title={growth.length ? "One run so far" : "No runs yet"} text={growth.length ? "The chart fills in after the next run." : `Run the generator for ${title} to start the chart.`} action={<Button variant="secondary" onClick={runGenerator}><Play /> Run generator</Button>} />}
          </section>

          <section className="panel ws-card">
            <div className="ws-card-head"><div><h2>Runs and reports</h2><p>Open a run to see its links, or download its CSV.</p></div><Link className="text-link" to="/history">All history <ArrowRight /></Link></div>
            {!runs.length ? (
              <Empty icon={HistoryIcon} title="No runs for this website yet" text="Each run's links and CSV report will be listed here." action={<Button onClick={runGenerator}><Play /> Run the generator</Button>} />
            ) : (
              <div className="ws-table-wrap">
                <table className="ws-table">
                  <thead><tr><th>Date</th><th>Links sent</th><th>Status</th><th>Started by</th><th aria-label="Actions" /></tr></thead>
                  <tbody>
                    {runs.map(run => (
                      <tr key={run.id}>
                        <td><Link className="ws-row-title" to={`/history/${run.id}`}>{new Date(run.created_at).toLocaleString()}</Link></td>
                        <td>{run.links_success.toLocaleString("en-IN")} / {run.links_total.toLocaleString("en-IN")}</td>
                        <td><em className={`run-status ${run.status}`}>{RUN_STATUS[run.status] ?? "Complete"}</em></td>
                        <td>{run.by_admin ? "Weekly run" : "You"}</td>
                        <td className="ws-cell-actions">
                          <Link className="button button-ghost" to={`/history/${run.id}`}>Links</Link>
                          <Button variant="ghost" onClick={() => exportRun(run.id)} disabled={exporting === run.id}>{exporting === run.id ? <LoaderCircle className="spin" /> : <Download />} CSV</Button>
                          {run.left > 0 && <Button variant="secondary" onClick={() => resume(run.id)}><Play /> Resume</Button>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>

        <aside className="ws-detail-side">
          <section className="panel ws-card">
            <div className="ws-card-head"><div><h2>Quick actions</h2></div></div>
            <div className="ws-quick">
              <button type="button" onClick={runGenerator}><span className="dash-stat-icon blue"><Zap /></span><div><strong>Run the generator {youtube && !paid && <em className="ws-lock"><LockKeyhole /> Paid</em>}</strong><small>Send it to more lookup and SEO pages</small></div><ArrowRight /></button>
              {!youtube && <>
                <button type="button" onClick={runAudit}><span className="dash-stat-icon green"><ShieldCheck /></span><div><strong>Website audit</strong><small>90+ checks, score out of 100</small></div><ArrowRight /></button>
                <Link to="/tools/authority" onClick={checkAuthority}><span className="dash-stat-icon gold"><Activity /></span><div><strong>Check authority</strong><small>Moz DA/PA, OpenPageRank, Tranco</small></div><ArrowRight /></Link>
                <Link to="/tools/links"><span className="dash-stat-icon red"><Link2 /></span><div><strong>Broken links</strong><small>Broken and nofollow links on a page</small></div><ArrowRight /></Link>
              </>}
            </div>
          </section>

          <section className={paid ? "panel ws-card ws-weekly-card" : "panel ws-card ws-weekly-card locked"}>
            <div className="ws-weekly-row">
              <span className="dash-stat-icon blue"><RefreshCw /></span>
              <div><strong>Weekly runs {!paid && <em className="ws-lock"><LockKeyhole /> Paid plans</em>}</strong><small>{paid ? (site.weekly ? "On: a fresh run every week." : "Off for this website.") : "A fresh run every week, so new links keep appearing."}</small></div>
              {paid
                ? <label className="toggle-row"><input type="checkbox" checked={site.weekly} onChange={toggleWeekly} aria-label="Weekly runs" /><i /></label>
                : <button type="button" className="button button-secondary ov-mini" onClick={openUpgrade}>See plans</button>}
            </div>
          </section>

          {!youtube && (
            <section className="panel ws-card">
              <div className="ws-card-head"><div><h2>SEO score</h2><p>Saved audit scores.</p></div></div>
              {scores.length ? (
                <div className="ws-scores">
                  <ScoreSpark points={scores} />
                  <ul>{[...scores].reverse().slice(0, 4).map(point => <li key={point.date}><span>{shortDate(point.date)}</span><strong>{point.score}/100</strong></li>)}</ul>
                </div>
              ) : <Empty icon={ShieldCheck} title="No saved score yet" text="Run an audit to see this website's score and fixes." action={<Button variant="secondary" onClick={runAudit}><ShieldCheck /> Run an audit</Button>} />}
            </section>
          )}

          {!youtube && (
            <section className="panel ws-card">
              <div className="ws-card-head"><div><h2>Authority</h2><p>{authority ? `Checked ${shortDate(authority.checked_at)}` : "From the DA/PA checker"}</p></div></div>
              {authority
                ? <dl className="ws-authority compact">{authorityRows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
                : <Empty icon={Activity} title="Not checked yet" text={`See ${site.host}'s Moz Domain Authority, OpenPageRank and Tranco rank.`} action={<Link className="button button-secondary" to="/tools/authority" onClick={checkAuthority}><Activity /> Check authority</Link>} />}
            </section>
          )}

          <section className="ws-danger">
            <div><strong>Remove this website</strong><small>Its runs stay in your backlink history.</small></div>
            <Button variant="secondary" onClick={remove}><Trash2 /> Remove</Button>
          </section>
        </aside>
      </div>
    </div>
  );
}

// ── Support: tickets for questions, bug reports and feature ideas ──
type TicketKind = "question" | "bug" | "idea";
type TicketSummary = { id: string; ref: string; kind: TicketKind; subject: string; status: "open" | "answered" | "closed"; priority: string; unread_user: boolean; last_message_at: string; created_at: string };
type TicketMessage = { id: number; author: "user" | "guest" | "admin"; body: string; created_at: string };
const TICKET_KIND_INFO: Record<TicketKind, { label: string; Icon: typeof Zap; tone: string }> = {
  question: { label: "Question", Icon: MessageCircle, tone: "blue" },
  bug: { label: "Bug report", Icon: Bug, tone: "red" },
  idea: { label: "Feature idea", Icon: Lightbulb, tone: "gold" },
};
const TICKET_STATUS_LABEL: Record<TicketSummary["status"], string> = { open: "Waiting for us", answered: "Answered", closed: "Closed" };

function NewTicketForm({ initialKind = "question", onCancel }: { initialKind?: TicketKind; onCancel: () => void }) {
  const navigate = useNavigate();
  const notify = useToast();
  const [kind, setKind] = useState<TicketKind>(initialKind);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true); setError("");
    try {
      // No subject field: the server titles the ticket from the message's first line.
      const result = await api<{ id: string; ref: string }>("/support/tickets", { method: "POST", body: JSON.stringify({ kind, message, page: window.location.pathname, source: "dashboard" }) });
      notify(`Ticket ${result.ref} created`);
      navigate(`/support/${result.id}`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not create the ticket.");
      setBusy(false);
    }
  };
  return (
    <form className="panel ws-form sp-new" onSubmit={submit}>
      <div><h2>New ticket</h2><p>Tell us what you need. We reply here in your dashboard.</p></div>
      <div className="sp-kinds" role="radiogroup" aria-label="Type">
        {(Object.keys(TICKET_KIND_INFO) as TicketKind[]).map(key => {
          const { label, Icon, tone } = TICKET_KIND_INFO[key];
          return <button type="button" role="radio" aria-checked={kind === key} key={key} className={kind === key ? "active" : ""} onClick={() => setKind(key)}><span className={`dash-stat-icon ${tone}`}><Icon /></span>{label}</button>;
        })}
      </div>
      {kind === "idea" && <p className="sp-reward"><Gift /> If we build your idea, you get 1 month of Pro free.</p>}
      <div className="ws-form-grid two sp-fields">
        <label className="sp-message">Message<textarea value={message} onChange={event => setMessage(event.target.value)} maxLength={5000} required minLength={10} rows={5} placeholder={kind === "bug" ? "What did you do, what happened, and what did you expect?" : kind === "idea" ? "What should we build, and how would it help you?" : "How can we help? e.g. How do weekly runs work?"} /></label>
      </div>
      {error && <p className="ws-form-error" role="alert">{error}</p>}
      <div className="ws-form-actions">
        <button type="button" className="button button-ghost" onClick={onCancel}>Cancel</button>
        <button type="submit" className="button button-primary" disabled={busy}>{busy ? <LoaderCircle className="spin" /> : <Send />} Send</button>
      </div>
    </form>
  );
}

function SupportPage() {
  const [data, setData] = useState<{ tickets: TicketSummary[]; unread: number; ready: boolean } | null>(null);
  const [error, setError] = useState("");
  // /support?new=1 (header button) or ?new=idea opens the form straight away.
  const [creating, setCreating] = useState<TicketKind | null>(() => {
    if (typeof window === "undefined") return null;
    const value = new URLSearchParams(window.location.search).get("new");
    return value === "bug" || value === "idea" ? value : value ? "question" : null;
  });
  useEffect(() => { api<{ tickets: TicketSummary[]; unread: number; ready: boolean }>("/support/tickets").then(setData).catch(cause => setError(cause instanceof Error ? cause.message : "Could not load your tickets.")); }, []);
  const tickets = data?.tickets ?? [];
  const open = tickets.filter(t => t.status !== "closed").length;

  return (
    <div className="dashboard-stack">
      <PageHeader
        minimal
        icon={LifeBuoy}
        eyebrow="Support"
        title="How can we help?"
        copy="Ask a question, report a bug or suggest a feature. We reply right here, and you'll see a red dot when there's a new reply."
        actions={!creating && <Button onClick={() => setCreating("question")}><Plus /> New ticket</Button>}
        visual={(
          <BannerCard title="Your tickets">
            <div className="bcard-big"><strong>{open}</strong><span>open</span></div>
            <div className="bcard-foot"><span>{data?.unread ?? 0} unread {(data?.unread ?? 0) === 1 ? "reply" : "replies"}</span><span>{tickets.length} in total</span></div>
          </BannerCard>
        )}
      />
      {error && <div className="ws-alert" role="alert"><CircleHelp /> {error}</div>}
      {creating && <NewTicketForm initialKind={creating} onCancel={() => setCreating(null)} />}
      {data && !data.ready && <div className="ws-alert"><CircleHelp /> Support is being set up. Please use the contact page for now.</div>}
      <section className="panel ws-card">
        <div className="ws-card-head"><div><h2>Your tickets</h2><p>Newest activity first.</p></div></div>
        {!data && !error && <div className="sp-list">{[0, 1, 2].map(i => <div className="sp-row" key={i}><Skeleton style={{ width: 34, height: 34 }} /><div><Skeleton style={{ width: "60%", height: 14 }} /><Skeleton style={{ width: "30%", height: 10, marginTop: 6 }} /></div></div>)}</div>}
        {data && !tickets.length && <div className="ws-empty-box"><span><LifeBuoy /></span><strong>No tickets yet</strong><p>Questions, bug reports and ideas you send will appear here with our replies.</p><Button variant="secondary" onClick={() => setCreating("question")}><Plus /> New ticket</Button></div>}
        {tickets.length > 0 && (
          <div className="sp-list">
            {tickets.map(ticket => {
              const { label, Icon, tone } = TICKET_KIND_INFO[ticket.kind];
              return (
                <Link className={ticket.unread_user ? "sp-row unread" : "sp-row"} key={ticket.id} to={`/support/${ticket.id}`}>
                  <span className={`dash-stat-icon ${tone}`}><Icon /></span>
                  <div><strong>{ticket.subject}</strong><small>{ticket.ref} · {label} · {timeAgo(ticket.last_message_at)}</small></div>
                  {ticket.unread_user && <em className="sp-new-reply">New reply</em>}
                  <span className={`sp-status ${ticket.status}`}>{TICKET_STATUS_LABEL[ticket.status]}</span>
                  <ChevronRight />
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

function TicketPage({ id }: { id: string }) {
  const notify = useToast();
  const [data, setData] = useState<{ ticket: TicketSummary; messages: TicketMessage[] } | null>(null);
  const [error, setError] = useState("");
  const [missing, setMissing] = useState(false);
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const load = () => api<{ ticket: TicketSummary; messages: TicketMessage[] }>(`/support/tickets/${id}`)
    .then(result => { setData(result); setError(""); })
    .catch(cause => { if ((cause as { status?: number }).status === 404) setMissing(true); else setError(cause instanceof Error ? cause.message : "Could not load the ticket."); });
  useEffect(() => { load(); }, [id]);
  // New replies show up within 15 seconds while the page is open and visible.
  useEffect(() => {
    const timer = window.setInterval(() => { if (document.visibilityState === "visible") load(); }, 15_000);
    return () => window.clearInterval(timer);
  }, [id]);
  useEffect(() => { endRef.current?.scrollIntoView({ block: "nearest" }); }, [data?.messages.length]);

  if (missing) return <div className="dashboard-stack"><PageHeader crumbs={[{ label: "Support", to: "/support" }, { label: "Not found" }]} title="Ticket not found" copy="It may belong to another account." actions={<Link className="button button-secondary" to="/support">Back to support</Link>} /></div>;
  if (!data) return <div className="dashboard-stack">{error ? <div className="ws-alert" role="alert"><CircleHelp /> {error}</div> : <PageSkeleton />}</div>;

  const { ticket, messages } = data;
  const info = TICKET_KIND_INFO[ticket.kind];
  const send = async (event: FormEvent) => {
    event.preventDefault();
    if (!reply.trim()) return;
    setBusy(true);
    try {
      const result = await api<{ message: TicketMessage }>(`/support/tickets/${id}/messages`, { method: "POST", body: JSON.stringify({ body: reply }) });
      setData(current => current && { ticket: { ...current.ticket, status: "open" }, messages: [...current.messages, result.message] });
      setReply("");
      notify("Message sent");
    } catch (cause) {
      notify(cause instanceof Error ? cause.message : "Could not send.", "error");
    }
    setBusy(false);
  };

  return (
    <div className="dashboard-stack">
      <PageHeader
        icon={LifeBuoy}
        crumbs={[{ label: "Support", to: "/support" }, { label: ticket.ref }]}
        title={ticket.subject}
        copy={<><span className="ws-chip">{info.label}</span><span className={`sp-status ${ticket.status}`}>{TICKET_STATUS_LABEL[ticket.status]}</span><span>Opened {shortDate(ticket.created_at)}</span></>}
      />
      <section className="panel ws-card sp-thread-card">
        <div className="sp-thread">
          {messages.map(message => (
            <div className={message.author === "admin" ? "sp-msg them" : "sp-msg me"} key={message.id}>
              <span className="sp-avatar">{message.author === "admin" ? <LifeBuoy /> : <UserRound />}</span>
              <div><div className="sp-bubble">{message.body}</div><small>{message.author === "admin" ? "Backlink Generator support" : "You"} · {timeAgo(message.created_at)}</small></div>
            </div>
          ))}
          {ticket.status === "open" && messages.at(-1)?.author !== "admin" && <p className="sp-waiting"><Clock3 /> We've got your message and will reply here.</p>}
          <div ref={endRef} />
        </div>
        <form className="sp-reply" onSubmit={send}>
          <textarea value={reply} onChange={event => setReply(event.target.value)} maxLength={5000} rows={2} placeholder={ticket.status === "closed" ? "Write to reopen this ticket…" : "Write a reply…"} aria-label="Reply" onKeyDown={event => { if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) send(event as unknown as FormEvent); }} />
          <Button type="submit" disabled={busy || !reply.trim()}>{busy ? <LoaderCircle className="spin" /> : <Send />} Send</Button>
        </form>
      </section>
    </div>
  );
}

// ── Refer & earn ──
type ReferralData = { ready: boolean; code?: string; link?: string; joined?: number; qualified?: number; held?: number; towardsNext?: number; perReward?: number; maxRewards?: number; rewards?: { batch: number; pro_until: string; granted_at: string }[] };

function ReferralsPage() {
  const notify = useToast();
  const [data, setData] = useState<ReferralData | null>(null);
  const [error, setError] = useState("");
  useEffect(() => { api<ReferralData>("/referrals").then(setData).catch(cause => setError(cause instanceof Error ? cause.message : "Could not load your invite link.")); }, []);
  const per = data?.perReward ?? 3;
  const toward = data?.towardsNext ?? 0;
  const message = `I use Backlink Generator to get my website discovered by Google. Free account, 3 backlinks a day: ${data?.link ?? ""}`;
  const copy = async () => { if (!data?.link) return; await navigator.clipboard.writeText(data.link); notify("Invite link copied"); };
  const share = async () => {
    if (navigator.share && data?.link) { try { await navigator.share({ title: "Backlink Generator", text: message, url: data.link }); return; } catch { /* closed */ } }
    window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, "_blank", "noopener,noreferrer");
  };

  return (
    <div className="dashboard-stack">
      <PageHeader
        minimal
        icon={Gift}
        eyebrow="Refer & earn"
        title="Invite 3 friends, get 1 month of Pro"
        copy={`Share your link. When ${per} friends sign up and run the generator, you get 30 days of Pro, up to ${data?.maxRewards ?? 12} times.`}
        visual={data?.ready ? (
          <BannerCard title="Your progress">
            <div className="bcard-big"><strong>{toward} / {per}</strong><span>friends to your next free month</span></div>
            <i className="bcard-bar"><b style={{ width: `${(toward / per) * 100}%` }} /></i>
            <div className="bcard-foot"><span>{data.qualified ?? 0} friends counted</span><span>{data.rewards?.length ?? 0} months earned</span></div>
          </BannerCard>
        ) : undefined}
      />
      {error && <div className="ws-alert" role="alert"><CircleHelp /> {error}</div>}
      {data && !data.ready && <div className="ws-alert"><CircleHelp /> Refer & earn is being set up. Please check back soon.</div>}
      {!data && !error && <PageSkeleton />}
      {data?.ready && (
        <>
          <section className="panel ws-card">
            <div className="ws-card-head"><div><h2>Your invite link</h2><p>Anyone who signs up through it within 30 days counts as your friend.</p></div></div>
            <div className="ref-link">
              <input readOnly value={data.link} aria-label="Your invite link" onFocus={event => event.currentTarget.select()} />
              <Button variant="secondary" onClick={copy}><Copy /> Copy</Button>
              <Button onClick={share}><Send /> Share on WhatsApp</Button>
            </div>
          </section>
          <section className="ws-stat-grid four">
            <div className="panel ws-stat"><small>Friends joined</small><strong>{data.joined ?? 0}</strong><span>Signed up with your link</span></div>
            <div className="panel ws-stat"><small>Friends counted</small><strong>{data.qualified ?? 0}</strong><span>Also ran the generator</span></div>
            <div className="panel ws-stat"><small>Months earned</small><strong>{data.rewards?.length ?? 0}</strong><span>Of {data.maxRewards ?? 12} possible</span></div>
            <div className="panel ws-stat"><small>Next reward</small><strong>{per - toward} to go</strong><span>Friends who still need to run</span></div>
          </section>
          <section className="panel ws-card">
            <div className="ws-card-head"><div><h2>How it works</h2></div></div>
            <ol className="dash-steps ref-steps">
              <li><span className="dash-stat-icon blue"><Send /></span><strong>1. Share your link</strong><p>Send it on WhatsApp, in a group or to a client.</p></li>
              <li><span className="dash-stat-icon green"><UserRound /></span><strong>2. Friends sign up and run</strong><p>They get 3 free backlinks a day. A friend counts once they run the generator.</p></li>
              <li><span className="dash-stat-icon gold"><Gift /></span><strong>3. You get Pro</strong><p>Every {per} friends add 30 days of Pro to your account automatically.</p></li>
            </ol>
            {(data.held ?? 0) > 0 && <p className="ws-empty">{data.held} sign-up{data.held === 1 ? " came" : "s came"} from your own device, so {data.held === 1 ? "it doesn't" : "they don't"} count.</p>}
          </section>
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
            <div><strong>{PLANS[toTier(p.tier)].name} {p.period === "yearly" ? "Yearly" : p.period === "trial" ? "7-day pass" : `${PLAN_DAYS}-day pass`}</strong><small>{new Date(p.paid_at ?? p.created_at).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}{p.razorpay_payment_id ? ` · ${p.razorpay_payment_id}` : ""}</small></div>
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
    <div className="dashboard-stack"><PageHeader minimal icon={UserRound} visual={(
      <BannerCard title="Your plan">
        <div className="bcard-big"><strong>{planName(profile)}</strong><span>{profile?.plan === "pro" && profile.pro_until ? `until ${shortDate(profile.pro_until)}` : "3 free links a day"}</span></div>
        <div className="bcard-foot"><span>{profile?.plan === "pro" ? "Unlimited runs" : "Paid plans from ₹99"}</span><span>No auto-renewal</span></div>
      </BannerCard>
    )} crumbs={[{ label: "Overview", to: "/dashboard" }, { label: "Account" }]} title="Account" copy="Your profile, plan, payments and account security." />
      {message && <div className="inline-error"><CircleHelp /> {message}</div>}
      <section className="panel account-section"><div><h2>Profile</h2><p>Your sign-in details.</p></div><div className="account-fields"><label>Email address<input value={profile?.email ?? ""} disabled /></label><Button variant="secondary" onClick={signOut}><LogOut /> Sign out</Button></div></section>
      <section className="panel account-section"><div><h2>Subscription</h2><p>Manage billing and your current plan.</p></div><div className="subscription-box"><div><strong className="subscription-name">Backlink Generator {planName(profile)} <Badge plan={planKey(profile)} /></strong><span>{profile?.plan === "pro" && profile.pro_until ? `Active until ${new Date(profile.pro_until).toLocaleDateString()}` : "Upgrade any time"}</span></div>{profile?.plan === "pro" ? <Button type="button" variant="secondary" onClick={openUpgrade}>{planKey(profile) === "pro" ? "Extend plan" : "Extend or upgrade"}</Button> : <Button type="button" variant="gold" onClick={openUpgrade}>See plans</Button>}</div></section>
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
  results: "Your free daily links are enough to see search engines crawl the new pages. Paid plans are only worth it once you've seen that.",
  price: `${PLANS.lite.name} starts at ₹${PLANS.lite.monthly} for ${PLAN_DAYS} days, one-time. It doesn't renew on its own.`,
  person: `Talk to us before you buy: ${SUPPORT_PHONE} or ${SUPPORT_EMAIL}.`,
  refund: "Your first payment has a 7-day refund. Just email us.",
  more: `${PLANS.lite.name} sends up to ${PLANS.lite.linksLabel} links per run, ${PLANS.mid.name} up to ${PLANS.mid.linksLabel}, and ${PLANS.pro.name} the full ${LIBRARY_LABEL} library.`,
};

// Icons for the answer cards, by question key and value.
const ONBOARDING_ICONS: Record<string, typeof Search> = {
  "site:business": Briefcase, "site:blog": Newspaper, "site:store": Store, "site:youtube": Youtube, "site:clients": Users,
  "goal:indexing": Search, "goal:ranking": BarChart3, "goal:traffic": Activity, "goal:views": Play, "goal:clients": Users,
  "experience:new": Sparkles, "experience:free": Zap, "experience:paid": Crown,
  "source:google": Search, "source:youtube": Youtube, "source:ai": Sparkles, "source:friend": Users, "source:social": MessageCircle, "source:other": Globe,
};
// Progress bar sections. Screen 0 is the website URL, 1..5 are QUESTIONS, 6 is the plan.
const ONBOARDING_SECTIONS = [{ name: "Your site", from: 0, to: 1 }, { name: "Your goals", from: 2, to: 3 }, { name: "Almost done", from: 4, to: 5 }, { name: "Your plan", from: 6, to: 6 }];

// A screen in the flow that isn't a question: the 30-day growth chart. Kept out of QUESTIONS
// (src/lib/onboarding.ts), which the admin Onboarding tab also reads.
type GrowthScreen = { key: "growth"; title: string; help: string; multi?: undefined };
const GROWTH_SCREEN: GrowthScreen = { key: "growth", title: "Watch your links add up", help: "Links sent to your site over 30 days, by plan." };
const ONBOARDING_SCREENS: (Question | GrowthScreen)[] = [...QUESTIONS.filter(q => q.key !== "source"), GROWTH_SCREEN, ...QUESTIONS.filter(q => q.key === "source")];

// Links each plan sends in 30 days, week by week: Free is FREE_LINKS a day; paid plans
// assume one run a week (the weekly run). These are the plan's own numbers, not a traffic forecast.
const GROWTH_WEEKS = 4;
const LIBRARY_MIN = 100_000; // LIBRARY_LABEL is "1 lakh+"
const growthPoints = (tier: "free" | Tier) => Array.from({ length: GROWTH_WEEKS + 1 }, (_, week) =>
  tier === "free" ? week * 7 * FREE_LINKS : week * (PLANS[tier].links ?? LIBRARY_MIN));

// Real calendar dates for the growth charts' axes, counted from today:
// "23 Nov" for days ahead, "Nov 2026" for months ahead.
const dayLabel = (days: number) => new Date(Date.now() + days * 86_400_000).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
const monthLabel = (months: number) => { const date = new Date(); date.setDate(1); date.setMonth(date.getMonth() + months); return date.toLocaleDateString("en-IN", { month: "short", year: "numeric" }); };

// Side card on the plan screen: links the chosen plan sends over its length, drawn like an
// analytics chart. One run a week (4 a month); the plan's own numbers, not a traffic forecast.
function PlanGrowthCard({ tier, period }: { tier: Tier; period: BillingPeriod }) {
  const yearly = period === "yearly";
  const steps = yearly ? 12 : GROWTH_WEEKS;
  const perStep = (PLANS[tier].links ?? LIBRARY_MIN) * (yearly ? 4 : 1);
  const points = Array.from({ length: steps + 1 }, (_, i) => i * perStep);
  const total = points.at(-1)!;
  const plus = PLANS[tier].links ? "" : "+";
  const width = 280, height = 130, pad = 6;
  const x = (i: number) => pad + (i / steps) * (width - pad * 2);
  const y = (v: number) => height - pad - (v / total) * (height - pad * 2);
  const line = points.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  return (
    <div className="ob-gcard">
      <div className="ob-gcard-head"><span><BarChart3 /> Links sent</span><em>{yearly ? "12 months" : "30 days"}</em></div>
      <strong className="ob-gcard-total">{shortNumber(total)}{plus}</strong>
      <small>{PLANS[tier].name} · one run a week · ₹{periodPrice(tier, period).toLocaleString("en-IN")}</small>
      <svg key={`${tier}-${period}`} className="ob-gcard-chart" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" role="img" aria-label={`${shortNumber(total)}${plus} links sent over ${yearly ? "12 months" : "30 days"} on ${PLANS[tier].name}`}>
        <defs><linearGradient id="ob-gcard-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="var(--blue)" stopOpacity=".3" /><stop offset="100%" stopColor="var(--blue)" stopOpacity="0" /></linearGradient></defs>
        {[0.25, 0.5, 0.75].map(f => <line key={f} className="ob-growth-grid" x1={pad} x2={width - pad} y1={y(total * f)} y2={y(total * f)} />)}
        <path className="ob-growth-area" d={`${line} L${x(steps)},${height - pad} L${x(0)},${height - pad} Z`} fill="url(#ob-gcard-fill)" />
        <path className="ob-growth-line" d={line} pathLength={1} />
        <circle className="ob-gcard-dot" cx={x(steps)} cy={y(total)} r={4} />
      </svg>
      <div className="ob-gcard-axis">{(yearly ? [monthLabel(0), monthLabel(6), monthLabel(12)] : [dayLabel(0), dayLabel(14), dayLabel(28)]).map(label => <span key={label}>{label}</span>)}</div>
    </div>
  );
}

function OnboardingGrowth({ host }: { host: string }) {
  const [tier, setTier] = useState<"free" | Tier>(POPULAR_TIER);
  const points = growthPoints(tier);
  const total = points.at(-1)!;
  // The total counts up when a plan is picked, like a score climbing.
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduce) { setShown(total); return; }
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / 900);
      setShown(Math.round(total * (1 - (1 - t) ** 3)));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [total]);

  const width = 520, height = 210, padX = 16, padTop = 18, padBottom = 30;
  const max = Math.max(...points, 1);
  const x = (i: number) => padX + (i / GROWTH_WEEKS) * (width - padX * 2);
  const y = (v: number) => height - padBottom - (v / max) * (height - padTop - padBottom);
  const line = points.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const free = growthPoints("free").map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const label = tier === "free" ? "Free" : PLANS[tier].name;
  const value = (v: number) => (tier !== "free" && !PLANS[tier].links ? `${shortNumber(v)}+` : shortNumber(v));

  return (
    <div className="ob-growth">
      <div className="ob-growth-tabs" role="radiogroup" aria-label="Plan">
        {(["free", ...TIERS] as ("free" | Tier)[]).map(key => (
          <button key={key} type="button" role="radio" aria-checked={tier === key} className={tier === key ? "selected" : ""} onClick={() => setTier(key)}>
            {key === "free" ? "Free" : PLANS[key].name}
          </button>
        ))}
      </div>
      <div className="ob-growth-total">
        <strong>{tier !== "free" && !PLANS[tier].links ? `${shown.toLocaleString("en-IN")}+` : shown.toLocaleString("en-IN")}</strong>
        <span>links sent to {host || "your site"} in 30 days on {label}</span>
      </div>
      <svg key={tier} className="ob-growth-chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`${label}: ${points.map(value).join(", ")} links by week`}>
        <defs>
          <linearGradient id="ob-growth-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="var(--blue)" stopOpacity=".28" /><stop offset="100%" stopColor="var(--blue)" stopOpacity="0" /></linearGradient>
        </defs>
        {[0.25, 0.5, 0.75, 1].map(f => <line key={f} className="ob-growth-grid" x1={padX} x2={width - padX} y1={y(max * f)} y2={y(max * f)} />)}
        {tier !== "free" && <path className="ob-growth-free" d={free} />}
        <path className="ob-growth-area" d={`${line} L${x(GROWTH_WEEKS)},${height - padBottom} L${x(0)},${height - padBottom} Z`} fill="url(#ob-growth-fill)" />
        <path className="ob-growth-line" d={line} pathLength={1} />
        {points.map((v, i) => i > 0 && (
          <g key={i} className="ob-growth-point" style={{ animationDelay: `${0.15 + i * 0.18}s` }}>
            <circle cx={x(i)} cy={y(v)} r={4.5} />
            <text x={x(i)} y={y(v) - 10} textAnchor={i === GROWTH_WEEKS ? "end" : "middle"}>{value(v)}</text>
          </g>
        ))}
        {points.map((_, i) => <text key={`w${i}`} className="ob-growth-axis" x={x(i)} y={height - 8} textAnchor={i === 0 ? "start" : i === GROWTH_WEEKS ? "end" : "middle"}>{dayLabel(i * 7)}</text>)}
      </svg>
    </div>
  );
}
// The tip shown beside each screen on large displays.
const ONBOARDING_TIPS: { title: string; text: string }[] = [
  { title: "Why we ask", text: "Your first run starts with this address, so you don't have to type it again." },
  { title: "Every site is different", text: "Blogs, stores and channels each get found in different ways. We'll point you to the right first step." },
  { title: "One goal at a time", text: "Sites that focus on one goal first see results sooner. You can change it later." },
  { title: "No jargon", text: "New to backlinks? We'll explain each step in plain language as you go." },
  { title: "Steady beats once", text: "Search engines keep coming back to sites that keep getting new links. One run is a start; weekly runs keep it going." },
  { title: "Last question", text: "This helps us know where people find us. Thanks for taking a minute." },
  { title: "Ready to go", text: `Your free plan sends ${FREE_LINKS} links every day and shows every page live, so you can check each one.` },
];

// The site's own favicon, from Google's favicon service; falls back to the tick if none loads.
function SiteLogo({ url }: { url: string }) {
  const [failed, setFailed] = useState(false);
  let domain = "";
  try { domain = new URL(/^https?:\/\//i.test(url) ? url : `https://${url}`).hostname; } catch {}
  useEffect(() => setFailed(false), [domain]);
  if (!domain || failed) return <span className="ob-setup-dot"><Check /></span>;
  return <span className="ob-setup-logo"><img src={`https://www.google.com/s2/favicons?domain=${domain}&sz=64`} alt="" width={22} height={22} onError={() => setFailed(true)} /></span>;
}

// "example.com", "www.example.co.in/page" or "https://example.com": a dotted hostname with
// a letter TLD, no spaces, and nothing local.
const isSiteAddress = (input: string) => {
  try {
    const url = new URL(/^https?:\/\//i.test(input) ? input : `https://${input}`);
    return /^https?:$/.test(url.protocol) && !/\s/.test(input) && /^([a-z0-9-]+\.)+[a-z]{2,}$/i.test(url.hostname) && !/(^|\.)(localhost|local|internal)$/i.test(url.hostname);
  } catch { return false; }
};

type SitePreviewData = { found: boolean; domain: string; name: string; title: string; description: string };

// Under the website box: reads the site's title and description once typing pauses.
function SitePreview({ url }: { url: string }) {
  const [state, setState] = useState<{ url: string; data: SitePreviewData | null } | null>(null);
  const looksValid = isSiteAddress(url);
  useEffect(() => {
    if (!looksValid) return;
    let live = true;
    const timer = setTimeout(() => {
      api<SitePreviewData>(`/site-preview?url=${encodeURIComponent(url)}`)
        .then(data => live && setState({ url, data }))
        .catch(() => live && setState({ url, data: null }));
    }, 700);
    return () => { live = false; clearTimeout(timer); };
  }, [url, looksValid]);
  if (!looksValid) return null;
  if (state?.url !== url) return <div className="ob-preview loading"><LoaderCircle className="spin" /> Looking up your site…</div>;
  const data = state.data;
  if (!data) return <div className="ob-preview muted">We couldn't open that site right now. You can still continue.</div>;
  const about = data.description || data.title;
  return (
    <div className="ob-preview">
      <SiteLogo url={url} />
      <div>
        <strong><Check /> We found {data.name}</strong>
        {about ? <p>{about}</p> : <p>Your site is live and ready for its first backlinks.</p>}
        <small>Great pick. We'll point your first run at {data.domain}.</small>
      </div>
    </div>
  );
}

// Starting prices of other link-building tools, from their own sites (Nov 2026, ₹ at ~₹88/$).
// Re-check before changing; never show a figure that wasn't verified.
// Other tools' prices, from each tool's own website (Nov 2026, ₹ at ~₹88/$). "period" prices
// repeat every month, so a year costs 12×; a "licence" is paid once. "% less" compares the
// same length of time and only shows when we really are cheaper.
const RIVALS: { name: string; inr: number; kind: "period" | "licence"; unit: string; note: string }[] = [
  { name: "SEnuke AI", inr: 7000, kind: "period", unit: "30 days", note: "$79 for 30 days" },
  { name: "Money Robot", inr: 5900, kind: "period", unit: "month", note: "$67/month, Windows software" },
  { name: "GSA SER", inr: 11_200, kind: "licence", unit: "licence", note: "$127 one-time licence, Windows; captchas & proxies extra" },
];
const rivalCost = (rival: (typeof RIVALS)[number], period: BillingPeriod) => rival.kind === "period" && period === "yearly" ? rival.inr * 12 : rival.inr;
const rivalPrice = (rival: (typeof RIVALS)[number], period: BillingPeriod) =>
  `₹${rivalCost(rival, period).toLocaleString("en-IN")}${rival.kind === "licence" ? " once" : period === "yearly" ? "/year" : `/${rival.unit}`}`;

// One is picked at random for the onboarding loading screen.
const ONBOARDING_QUOTES: { text: string; by?: string }[] = [
  { text: "Content is king.", by: "Bill Gates" },
  { text: "Good SEO work only gets better over time. It's only search engine tricks that need to keep changing when the ranking algorithms change.", by: "Jill Whalen" },
  { text: "Google only loves you when everyone else loves you first.", by: "Wendy Piersall" },
  { text: "Every backlink is a vote of confidence. Small, steady runs beat one big burst." },
  { text: "Pages get found faster when other sites point to them. That's the whole idea." },
];

function OnboardingLoader() {
  const [quote] = useState(() => ONBOARDING_QUOTES[Math.floor(Math.random() * ONBOARDING_QUOTES.length)]);
  return (
    <div className="ob ob-loader" role="status" aria-live="polite">
      <span className="logo"><span className="logo-mark"><Activity size={18} /></span><span>Backlink <span>Generator</span></span></span>
      <div className="ob-loader-body">
        <span className="ob-loader-ring"><LoaderCircle className="spin" /></span>
        <p className="ob-loader-label">Getting your setup ready…</p>
        <blockquote><p>“{quote.text}”</p>{quote.by && <cite>— {quote.by}</cite>}</blockquote>
      </div>
      <div className="ob-loader-bar"><i /></div>
    </div>
  );
}

const ONBOARDING_BADGES: Partial<Record<Tier, string>> = { lite: "Best value", mid: "Most popular" };

// Asked once after signup, one question per screen. Answers go on the user's own metadata,
// so they need no table, and the admin Onboarding tab summarises them.
function Onboarding({ onDone }: { onDone: () => void }) {
  const navigate = useNavigate();
  const { session } = useAuth();
  const total = ONBOARDING_SCREENS.length + 1;
  // A refresh picks up where the user left off: the step and answers so far live in this
  // browser, and answers already saved to the account (last screen reached) reopen the plan screen.
  const progressKey = `linkpulse-onboarding-${session?.user.id ?? "guest"}`;
  const [initial] = useState<{ step: number; answers: OnboardingAnswers }>(() => {
    const saved = session?.user.user_metadata?.onboarding as OnboardingAnswers | undefined;
    if (saved && saved.completed === false) return { step: total, answers: { trust: [], ...saved } };
    try {
      const local = JSON.parse(localStorage.getItem(progressKey) || "null");
      if (local && typeof local.step === "number") return { step: Math.min(Math.max(0, local.step), total), answers: { trust: [], ...local.answers } };
    } catch { /* Storage can be blocked. */ }
    return { step: 0, answers: { trust: [] } };
  });
  const [step, setStep] = useState(initial.step);
  const [direction, setDirection] = useState(1);
  const [answers, setAnswers] = useState<OnboardingAnswers>(initial.answers);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    try { localStorage.setItem(progressKey, JSON.stringify({ step, answers })); } catch { /* Storage can be blocked. */ }
  }, [progressKey, step, answers]);
  const forgetProgress = () => { try { localStorage.removeItem(progressKey); } catch { /* Storage can be blocked. */ } };
  const question = step >= 1 ? ONBOARDING_SCREENS[step - 1] : undefined;
  const done = step >= total;

  const [error, setError] = useState("");
  const goTo = (next: number) => { setError(""); setDirection(next >= step ? 1 : -1); setStep(next); };
  // Continue on the screens that have the button: checks the answer before moving on.
  const next = () => {
    if (step === 0) {
      const url = answers.url ?? "";
      if (url && !isSiteAddress(url)) return setError("That doesn't look like a website address. Try something like yourwebsite.com.");
      if (url) setAnswers({ ...answers, url: url.replace(/\/+$/, "").toLowerCase() });
    } else if (question?.multi && !answers.trust?.length && !answers.blocker?.trim()) {
      return setError("Pick at least one option, or tell us in the box below.");
    }
    goTo(step + 1);
  };
  // completed: false keeps onboarding open after a refresh until a plan or Free is picked.
  const save = async (final: OnboardingAnswers, completed: boolean) => {
    setSaving(true);
    try { await supabase.auth.updateUser({ data: { onboarding: { ...final, completed, at: new Date().toISOString() } } }); } catch { /* Not critical: the user can still continue. */ }
    setSaving(false);
  };
  const pick = (value: string) => {
    if (!question || question.key === "growth") return;
    setError("");
    if (question.multi) {
      const list = answers.trust ?? [];
      return setAnswers({ ...answers, trust: list.includes(value) ? list.filter(v => v !== value) : [...list, value] });
    }
    const next = { ...answers, [question.key]: value };
    setAnswers(next);
    if (step === total - 1) save(next, false);
    // A short pause so the picked card shows as selected before the screen moves on.
    window.setTimeout(() => goTo(step + 1), 220);
  };
  const skip = async () => { await save({ skipped: true }, true); forgetProgress(); onDone(); };
  const [chosenTier, setChosenTier] = useState<Tier>("lite");
  const [period, setPeriod] = useState<BillingPeriod>(DEFAULT_PERIOD);
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState("");
  // Hands the site to the generator (or the audit, for ranking goals) for after onboarding.
  const keepIntent = () => {
    const url = answers.url ? (/^https?:\/\//i.test(answers.url) ? answers.url : `https://${answers.url}`) : "";
    const audit = answers.goal === "ranking" && !!url;
    try {
      if (url) localStorage.setItem("linkpulse-hero-intent", JSON.stringify({ url, autoStart: false }));
      if (audit) localStorage.setItem("linkpulse-audit-intent", url);
    } catch { /* Storage can be blocked. */ }
    return audit;
  };
  const finish = async () => {
    const audit = keepIntent();
    await save(answers, true);
    forgetProgress();
    onDone();
    navigate(audit ? "/tools/audit" : "/generator");
  };
  // Closing the checkout keeps the user here to pick again or continue free.
  const pay = async () => {
    setPaying(true); setPayError("");
    try {
      if ((await payWithRazorpay(chosenTier, period)) === "paid") {
        keepIntent();
        await save(answers, true);
        forgetProgress();
        window.location.assign("/account?payment=success");
        return;
      }
    } catch (cause) {
      setPayError(cause instanceof Error ? cause.message : "Checkout unavailable. Please try again.");
    }
    setPaying(false);
  };
  const plan = GOAL_PLANS[answers.goal ?? "indexing"] ?? GOAL_PLANS.indexing;
  const sectionIndex = ONBOARDING_SECTIONS.findIndex(s => step >= s.from && step <= s.to);
  // On the plan screen the tip describes the plan currently picked.
  const tip = done
    ? { title: `${PLANS[chosenTier].name}: ₹${periodPrice(chosenTier, period).toLocaleString("en-IN")} for ${periodLength(period)}`, text: "", items: [PLANS[chosenTier].links ? `Up to ${PLANS[chosenTier].linksLabel} links per run` : `Every link in the ${LIBRARY_LABEL} library`, "Unlimited runs", "YouTube backlink mode", "Unlimited website audits", "One payment, no auto-renewal"] }
    : { ...ONBOARDING_TIPS[Math.min(step, ONBOARDING_TIPS.length - 1)], items: undefined as string[] | undefined };
  const label = (key: "site" | "goal" | "experience") => QUESTIONS.find(q => q.key === key)?.options.find(([v]) => v === answers[key])?.[1];
  // Each row shows the icon of the answer picked, or a faded default until it is answered.
  const answerIcon = (key: "site" | "goal" | "experience", fallback: typeof Search) => ONBOARDING_ICONS[`${key}:${answers[key]}`] ?? fallback;
  const setup: [string, string | undefined, typeof Search][] = [["Website", answers.url, Globe2], ["Promoting", label("site"), answerIcon("site", Briefcase)], ["Main goal", label("goal"), answerIcon("goal", BarChart3)], ["Experience", label("experience"), answerIcon("experience", Sparkles)]];

  let title = "";
  let hint = "";
  let body: ReactNode = null;
  let action: ReactNode = null;
  if (step === 0) {
    title = "What's your website?";
    hint = "We'll set up your first run for it. You can skip this.";
    body = (
      <>
        <label className={`ob-url${error ? " invalid" : ""}`}><Globe2 /><input autoFocus value={answers.url ?? ""} maxLength={200} onChange={e => { setAnswers({ ...answers, url: e.target.value.trim() }); setError(""); }} onKeyDown={e => { if (e.key === "Enter") next(); }} placeholder="yourwebsite.com" aria-label="Your website URL" aria-invalid={!!error} aria-describedby={error ? "ob-error" : undefined} /></label>
        {error ? <p id="ob-error" className="ob-error" role="alert">{error}</p> : <SitePreview url={answers.url ?? ""} />}
      </>
    );
    action = <button type="button" className="ob-continue" onClick={next}>{answers.url ? "Continue" : "Skip for now"} <ArrowRight /></button>;
  } else if (question?.key === "growth") {
    title = question.title;
    hint = question.help;
    body = <OnboardingGrowth host={(answers.url ?? "").replace(/^https?:\/\/(www\.)?/, "").replace(/\/.*$/, "")} />;
    action = <button type="button" className="ob-continue" onClick={next}>Continue <ArrowRight /></button>;
  } else if (question) {
    title = question.title;
    hint = question.help;
    body = (
      <>
        <div className={`ob-cards${question.options.length > 3 && !question.multi ? " two" : ""}${question.multi ? " multi" : ""}`}>
          {question.options.map(([value, text]) => {
            const selected = question.multi ? answers.trust?.includes(value) : answers[question.key as "site"] === value;
            const Icon = ONBOARDING_ICONS[`${question.key}:${value}`];
            return (
              <button key={value} type="button" className={selected ? "selected" : ""} onClick={() => pick(value)} aria-pressed={!!selected}>
                {question.multi ? <span className="ob-check">{selected && <Check />}</span> : Icon && <span className="ob-icon"><Icon /></span>}
                <span>{text}</span>
                {!question.multi && selected && <Check className="ob-tick" />}
              </button>
            );
          })}
        </div>
        {question.multi && <>
          <textarea className="ob-text" rows={2} maxLength={500} value={answers.blocker ?? ""} onChange={e => { setAnswers({ ...answers, blocker: e.target.value.slice(0, 500) }); setError(""); }} placeholder="Anything else that would stop you from buying? (optional)" />
          <p className="ob-count">{(answers.blocker ?? "").length}/500</p>
        </>}
        {error && <p id="ob-error" className="ob-error" role="alert">{error}</p>}
      </>
    );
    if (question.multi) action = <button type="button" className="ob-continue" onClick={next}>Continue <ArrowRight /></button>;
  } else {
    const chosen = PLANS[chosenTier];
    title = "You're all set! Pick your plan";
    const ours = periodPrice(chosenTier, period);
    hint = "One-time payment · no auto-renewal";
    body = (
      <div className="ob-plan">
        <PeriodToggle period={period} onChange={value => { setPeriod(value); setPayError(""); }} />
        <div className="ob-plans" role="radiogroup" aria-label="Plan">
          {TIERS.map(tier => {
            const p = PLANS[tier];
            const active = tier === chosenTier;
            return (
              <button key={tier} type="button" role="radio" aria-checked={active} className={active ? "selected" : ""} onClick={() => { setChosenTier(tier); setPayError(""); }}>
                <span className="ob-radio">{active && <Check />}</span>
                <span className="ob-plan-info">
                  <strong>{p.name}{ONBOARDING_BADGES[tier] && <em>{ONBOARDING_BADGES[tier]}</em>}</strong>
                  <small>{p.links ? `Up to ${p.linksLabel} links per run` : `Every link in the ${LIBRARY_LABEL} library`} · unlimited runs</small>
                </span>
                <span className="ob-plan-price"><b>₹{periodPrice(tier, period).toLocaleString("en-IN")}</b><small>{period === "yearly" ? `1 year · ₹${perMonth(tier)}/mo` : "30 days"}</small></span>
              </button>
            );
          })}
        </div>
        <div className="ob-plan-perks">
          <p>What other backlink tools charge {period === "yearly" ? "for a year" : "for 30 days"}</p>
          <ul className="ob-rivals">
            {RIVALS.map(r => {
              const less = Math.floor((1 - ours / rivalCost(r, period)) * 100);
              return <li key={r.name}><span><b>{r.name}</b><s>{rivalPrice(r, period)}</s>{less > 0 && <em className="ob-save">{less}% less</em>}</span><small>{r.note}</small></li>;
            })}
          </ul>
          <strong>{SITE_NAME} {PLANS[chosenTier].name}: ₹{ours.toLocaleString("en-IN")} for {periodLength(period)} · online, nothing to install</strong>
          <small>Prices from each tool's own website, Nov 2026 (₹ at ~₹88/$).</small>
        </div>
        {payError && <p className="ob-error" role="alert">{payError}</p>}
      </div>
    );
    action = (
      <>
        <button type="button" className="ob-continue" onClick={pay} disabled={saving || paying}>
          {paying ? <LoaderCircle className="spin" /> : <>Pay ₹{periodPrice(chosenTier, period).toLocaleString("en-IN")} · {chosen.name} for {periodLength(period)} <ArrowRight /></>}
        </button>
        <button type="button" className="ob-link" onClick={finish} disabled={paying}>Continue with Free ({FREE_LINKS} links)</button>
      </>
    );
  }

  return (
    <div className="ob" role="dialog" aria-modal="true" aria-labelledby="onboarding-title">
      <div className="ob-head">
        {step > 0 ? <button type="button" className="ob-link ob-back" onClick={() => goTo(step - 1)} disabled={paying}><ChevronLeft /> Back</button> : <span />}
        <span className="logo"><span className="logo-mark"><Activity size={18} /></span><span>Backlink <span>Generator</span></span></span>
        {!done ? <button type="button" className="ob-link" onClick={skip} disabled={saving}>Skip</button> : <span />}
      </div>

      <div className="ob-progress" aria-label={`Step ${step + 1} of ${total + 1}`}>
        {ONBOARDING_SECTIONS.map((s, i) => {
          const fill = i < sectionIndex ? 100 : i === sectionIndex ? Math.round(((step - s.from + 1) / (s.to - s.from + 1)) * 100) : 0;
          return <div key={s.name} className="ob-seg"><span className={i < sectionIndex ? "done" : i === sectionIndex ? "current" : ""}>{i < sectionIndex && <Check />}</span><div><i style={{ width: `${fill}%` }} /></div></div>;
        })}
      </div>
      <p className="ob-section">{ONBOARDING_SECTIONS[sectionIndex]?.name} · {Math.min(step + 1, total + 1)}/{total + 1}</p>

      <div className="ob-main">
        <aside className="ob-side">
          <div className="ob-card ob-setup">
            <div className="ob-setup-head"><strong>Your setup</strong><span>{setup.filter(([, v]) => v).length}/{setup.length}</span></div>
            <div className="ob-setup-bar"><i style={{ width: `${(setup.filter(([, v]) => v).length / setup.length) * 100}%` }} /></div>
            <ul>
              {setup.map(([name, value, Icon]) => (
                <li key={name} className={value ? "filled" : ""}>
                  {name === "Website" && value ? <SiteLogo url={value} /> : <span className="ob-setup-icon"><Icon /></span>}
                  <span className="ob-setup-text"><small>{name}</small><b title={value}>{value ? (name === "Website" ? value.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "") : value) : "Not set yet"}</b></span>
                </li>
              ))}
            </ul>
          </div>
        </aside>
        <div className="ob-center">
          <div key={step} className={`ob-step${direction < 0 ? " back" : ""}`}>
            <h1 id="onboarding-title" className={done ? "ob-title-icon" : undefined}>{done && <span className="completion-icon"><Sparkles /></span>}{title}</h1>
            {hint && <p className="ob-hint">{hint}</p>}
            <div className="ob-body">{body}</div>
          </div>
        </div>
        <aside className="ob-side">
          {done
            ? <div className="ob-card ob-tip ob-tip-chart"><PlanGrowthCard tier={chosenTier} period={period} /></div>
            : <div className="ob-card ob-tip"><span className="ob-icon"><Sparkles /></span><strong>{tip.title}</strong>{tip.items ? <ul className="ob-tip-list">{tip.items.map(item => <li key={item}><CheckCircle2 /> {item}</li>)}</ul> : <p>{tip.text}</p>}</div>}
        </aside>
      </div>

      <div className="ob-foot">{action}</div>
    </div>
  );
}

// Dashboard home: totals, recent runs, saved sites and shortcuts in one place.
// ── Dashboard building blocks: count-up numbers, skeletons, tiny trend lines ──

// Counts up to `value` (eased), and from the old value when it changes. Instant with reduced motion.
function useCountUp(value: number, ms = 800) {
  const [shown, setShown] = useState(0);
  const from = useRef(0);
  useEffect(() => {
    if (typeof window === "undefined" || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) { setShown(value); from.current = value; return; }
    const start = performance.now();
    const begin = from.current;
    let frame = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / ms);
      const next = Math.round(begin + (value - begin) * (1 - (1 - t) ** 3));
      setShown(next);
      if (t < 1) frame = requestAnimationFrame(tick); else from.current = value;
    };
    frame = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(frame); from.current = value; };
  }, [value, ms]);
  return shown;
}

function CountUp({ value }: { value: number }) {
  return <>{useCountUp(value).toLocaleString("en-IN")}</>;
}

// Grey placeholder in the shape of content that is still loading.
function Skeleton({ className = "", style }: { className?: string; style?: React.CSSProperties }) {
  return <span className={`skeleton ${className}`} style={style} aria-hidden="true" />;
}

// A small trend line from a list of numbers (no axes).
function Sparkline({ values, className = "" }: { values: number[]; className?: string }) {
  if (values.length < 2 || values.every(v => v === 0)) return <svg className={`sparkline flat ${className}`} viewBox="0 0 100 28" aria-hidden="true"><line x1="0" x2="100" y1="24" y2="24" /></svg>;
  const max = Math.max(...values, 1);
  const min = Math.min(...values);
  const span = Math.max(max - min, 1);
  const x = (i: number) => (i / (values.length - 1)) * 100;
  const y = (v: number) => 25 - ((v - min) / span) * 21;
  const line = values.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  return (
    <svg className={`sparkline ${className}`} viewBox="0 0 100 28" preserveAspectRatio="none" aria-hidden="true">
      <path className="sparkline-area" d={`${line} L100,28 L0,28 Z`} />
      <path className="sparkline-line" d={line} />
    </svg>
  );
}

type OverviewData = {
  days: number;
  site: { id: string; host: string; name: string | null } | null;
  stats: { linksTotal: number; linksThisWeek: number; linksLastWeek: number; runs: number; unfinished: number; sites: number; audited: number };
  spark: number[];
  series: { date: string; value: number }[];
  activity: { at: string; kind: "run" | "weekly" | "paused" | "site" | "audit" | "payment"; title: string; detail: string; href?: string }[];
  sites: { id: string; host: string; name: string | null; url: string; type: string; links_total: number; runs: number; last_run_at: string | null; audit_score: number | null; spark: number[] }[];
  siteOptions: { id: string; label: string }[];
  reports: { id: string; host: string; created_at: string; links: number; type: string }[];
  unauditedSite: { id: string; host: string; url: string; name: string | null } | null;
};

const ACTIVITY_ICONS: Record<OverviewData["activity"][number]["kind"], [typeof Zap, string]> = {
  run: [CheckCircle2, "green"], weekly: [RefreshCw, "blue"], paused: [Pause, "gold"], site: [Globe, "blue"], audit: [ShieldCheck, "green"], payment: [Crown, "gold"],
};

// "2 hours ago", "yesterday", "21 Nov".
function timeAgo(iso: string) {
  const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} ${hours === 1 ? "hour" : "hours"} ago`;
  const days = Math.round(hours / 24);
  if (days === 1) return "yesterday";
  if (days < 7) return `${days} days ago`;
  return shortDate(iso);
}

function greeting() {
  const hour = new Date().getHours();
  return hour < 5 ? "Good evening" : hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
}

// Generic page placeholder: a header block, a row of stats and two cards.
function PageSkeleton() {
  return (
    <div className="dashboard-stack" aria-busy="true" aria-label="Loading">
      <div className="panel ws-hero"><Skeleton style={{ width: "40%", height: 28 }} /><Skeleton style={{ width: "60%", height: 14, marginTop: 10 }} /><div className="ws-hero-stats">{[0, 1, 2, 3].map(i => <div key={i}><Skeleton style={{ width: "60%", height: 12 }} /><Skeleton style={{ width: "40%", height: 24, marginTop: 8 }} /></div>)}</div></div>
      <div className="ws-detail"><div className="panel ws-card"><Skeleton style={{ width: "100%", height: 220 }} /></div><div className="panel ws-card"><Skeleton style={{ width: "100%", height: 220 }} /></div></div>
    </div>
  );
}

function OverviewSkeleton() {
  return (
    <div className="dashboard-stack" aria-busy="true" aria-label="Loading your dashboard">
      <div className="ov-head"><div><Skeleton style={{ width: 260, height: 26 }} /><Skeleton style={{ width: 180, height: 14, marginTop: 8 }} /></div></div>
      <section className="ov-stats">{[0, 1, 2, 3].map(i => <div className="panel ov-stat" key={i}><Skeleton style={{ width: "50%", height: 12 }} /><Skeleton style={{ width: "70%", height: 28, marginTop: 10 }} /><Skeleton style={{ width: "100%", height: 28, marginTop: 10 }} /></div>)}</section>
      <div className="ov-grid"><div className="panel ov-card"><Skeleton style={{ width: "100%", height: 240 }} /></div><div className="panel ov-card"><Skeleton style={{ width: "100%", height: 240 }} /></div></div>
    </div>
  );
}

// The Overview for users with at least one run. Every number comes from their own data.
function OverviewDashboard() {
  const { profile } = useAuth();
  const openUpgrade = useUpgrade();
  const navigate = useNavigate();
  const notify = useToast();
  const paid = profile?.plan === "pro";
  const [days, setDays] = useState(30);
  const [site, setSite] = useState("");
  const [data, setData] = useState<OverviewData | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState("");

  useEffect(() => {
    let current = true;
    setLoading(true);
    api<OverviewData>(`/overview?days=${days}${site ? `&site=${site}` : ""}`)
      .then(result => { if (current) { setData(result); setError(""); } })
      .catch(cause => { if (current) setError(cause instanceof Error ? cause.message : "Could not load your dashboard."); })
      .finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [days, site]);

  if (!data) return error ? <div className="dashboard-stack"><div className="ws-alert" role="alert"><CircleHelp /> {error}</div></div> : <OverviewSkeleton />;

  const { stats } = data;
  const name = profile?.email?.split("@")[0] ?? "there";
  const delta = stats.linksThisWeek - stats.linksLastWeek;
  const daysLeft = paid && profile?.pro_until ? Math.max(0, Math.ceil((new Date(profile.pro_until).getTime() - Date.now()) / 86_400_000)) : null;
  const exportRun = async (id: string) => {
    setExporting(id);
    try { await downloadRunCsv(id); notify("CSV downloaded"); } catch (cause) { notify(cause instanceof Error ? cause.message : "Could not export this run.", "error"); }
    setExporting("");
  };
  const auditSite = (url: string) => {
    try { localStorage.setItem("linkpulse-audit-intent", url); } catch { /* Storage can be blocked. */ }
    navigate("/tools/audit");
  };
  const next = stats.unfinished
    ? { title: "Finish your unfinished run", copy: `${stats.unfinished} ${stats.unfinished === 1 ? "run stopped" : "runs stopped"} before sending every link. Resume to send the rest.`, cta: "Open history", action: () => navigate("/history") }
    : data.unauditedSite
      ? { title: `Check ${data.unauditedSite.name || data.unauditedSite.host}'s SEO score`, copy: "Get a score out of 100 and a list of fixes, then watch it change as links grow.", cta: "Run the audit", action: () => auditSite(data.unauditedSite!.url) }
      : !paid
        ? { title: "Send more links with Pro", copy: "Pro sends up to 10,000 links per run, with unlimited runs and weekly runs for your websites.", cta: "See plans", action: openUpgrade }
        : { title: "Promote another page", copy: "Run the generator for a new blog post, product page or video so it gets discovered too.", cta: "Start a run", action: () => navigate("/generator") };

  return (
    <div className={loading ? "dashboard-stack ov-updating" : "dashboard-stack"}>
      <DashBanner
        icon={LayoutDashboard}
        eyebrow="Overview"
        visual={
          <BannerCard title="Links sent">
            <div className="bcard-big"><strong>{stats.linksTotal.toLocaleString("en-IN")}</strong><span className={delta > 0 ? "up" : ""}>{delta > 0 ? `+${delta.toLocaleString("en-IN")} this week` : "this week: no new links"}</span></div>
            <Sparkline values={data.spark} className="bcard-spark" />
            <div className="bcard-foot"><span>{stats.runs} runs</span><span>{stats.sites} websites</span></div>
          </BannerCard>
        }
        title={<>{greeting()}, {name}</>}
        copy={<>{new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}{data.site ? ` · showing ${data.site.name || data.site.host}` : ""}</>}
        actions={<>
          {data.siteOptions.length > 1 && (
            <label className="ov-switch"><Globe />
              <select value={site} onChange={event => setSite(event.target.value)} aria-label="Website">
                <option value="">All websites</option>
                {data.siteOptions.map(option => <option key={option.id} value={option.id}>{option.label}</option>)}
              </select>
            </label>
          )}
          <Link className="button button-primary" to="/generator"><Play /> New run</Link>
        </>}
      />

      <section className="ov-stats">
        <article className="panel ov-stat">
          <div className="ov-stat-top"><span className="dash-stat-icon blue"><Link2 /></span><small>Links sent</small></div>
          <strong><CountUp value={stats.linksTotal} /></strong>
          <div className="ov-stat-foot">
            <span className={delta > 0 ? "ov-delta up" : delta < 0 ? "ov-delta down" : "ov-delta"}>{delta > 0 ? "↗ +" : delta < 0 ? "↘ " : ""}{delta ? delta.toLocaleString("en-IN") : "No change"}<em> vs last week</em></span>
            <Sparkline values={data.spark} />
          </div>
        </article>
        <article className="panel ov-stat">
          <div className="ov-stat-top"><span className="dash-stat-icon gold"><Zap /></span><small>Runs</small></div>
          <strong><CountUp value={stats.runs} /></strong>
          <div className="ov-stat-foot"><span className="ov-note">{stats.unfinished ? <Link to="/history">{stats.unfinished} unfinished · resume</Link> : "All runs complete"}</span></div>
        </article>
        <article className="panel ov-stat">
          <div className="ov-stat-top"><span className="dash-stat-icon green"><Globe /></span><small>Websites</small></div>
          <strong><CountUp value={stats.sites} /></strong>
          <div className="ov-stat-foot"><span className="ov-note">{stats.audited} with an SEO score</span></div>
        </article>
        <article className="panel ov-stat ov-plan">
          <div className="ov-stat-top"><span className="dash-stat-icon red"><Crown /></span><small>Plan</small></div>
          <strong>{planName(profile)}</strong>
          <div className="ov-stat-foot">
            <span className="ov-note">{daysLeft !== null ? `${daysLeft} ${daysLeft === 1 ? "day" : "days"} left` : "3 free links a day"}</span>
            <button type="button" className="button button-secondary ov-mini" onClick={openUpgrade}>{paid ? "Extend" : "Get Pro"}</button>
          </div>
        </article>
      </section>

      <div className="ov-grid">
        <section className="panel ov-card">
          <div className="ws-card-head">
            <div><h2>Links over time</h2><p>Running total of links sent{data.site ? ` to ${data.site.name || data.site.host}` : ""}.</p></div>
            <div className="ws-tabs" role="group" aria-label="Date range">{[7, 30, 90].map(range => <button type="button" key={range} className={days === range ? "active" : ""} onClick={() => setDays(range)}>{range} days</button>)}</div>
          </div>
          <div className="ov-chart"><AreaChart data={data.series} label="Links sent" format={value => value.toLocaleString("en-IN")} /></div>
        </section>
        <section className="panel ov-card">
          <div className="ws-card-head"><div><h2>Activity</h2><p>What happened recently.</p></div></div>
          {data.activity.length ? (
            <ol className="ov-activity">
              {data.activity.map((event, i) => {
                const [Icon, tone] = ACTIVITY_ICONS[event.kind];
                const body = <><span className={`ov-dot ${tone}`}><Icon /></span><div><strong>{event.title}</strong><small>{event.detail} · {timeAgo(event.at)}</small></div></>;
                return <li key={`${event.at}-${i}`}>{event.href ? <Link to={event.href}>{body}</Link> : <div>{body}</div>}</li>;
              })}
            </ol>
          ) : <p className="ws-empty">Nothing yet. Your runs, websites and audits will show up here.</p>}
        </section>
      </div>

      {!data.site && (
        <section className="panel ov-card">
          <div className="ws-card-head"><div><h2>Your websites</h2><p>Links, SEO score and recent runs for each website.</p></div><Link className="text-link" to="/sites">All websites <ArrowRight /></Link></div>
          <div className="ov-sites">
            {data.sites.map(s => (
              <Link className="ov-site" key={s.id} to={`/sites/${s.id}`}>
                <div className="ov-site-head"><SiteLogo url={s.url} /><div><strong>{s.name || s.host}</strong><small>{s.name ? s.host : s.type === "youtube" ? "YouTube video" : "Website"}</small></div></div>
                <div className="ov-site-metrics"><div><b>{s.links_total.toLocaleString("en-IN")}</b><small>links</small></div><div><b>{s.audit_score ?? "–"}</b><small>SEO score</small></div><div><b>{s.runs}</b><small>runs</small></div></div>
                <Sparkline values={s.spark} />
                <small className="ov-site-foot">{s.last_run_at ? `Last run ${timeAgo(s.last_run_at)}` : "Not run yet"}</small>
              </Link>
            ))}
            <Link className="ov-site ov-site-add" to="/sites?add=1"><span><Plus /></span><strong>Add website</strong><small>Track another site or video</small></Link>
          </div>
        </section>
      )}

      <div className="ov-grid even">
        <section className="panel ov-card">
          <div className="ws-card-head"><div><h2>Recent reports</h2><p>Link lists from your latest runs.</p></div><Link className="text-link" to="/history">All runs <ArrowRight /></Link></div>
          {data.reports.length ? (
            <ul className="ov-reports">
              {data.reports.map(report => (
                <li key={report.id}>
                  <span className="ov-dot blue">{report.type === "youtube" ? <Youtube /> : <FileDown />}</span>
                  <div><strong>{report.host}</strong><small>{shortDate(report.created_at)} · {report.links.toLocaleString("en-IN")} links</small></div>
                  <Link className="button button-ghost ov-mini" to={`/history/${report.id}`}>View</Link>
                  <button type="button" className="button button-secondary ov-mini" onClick={() => exportRun(report.id)} disabled={exporting === report.id}>{exporting === report.id ? <LoaderCircle className="spin" /> : <Download />} CSV</button>
                </li>
              ))}
            </ul>
          ) : <p className="ws-empty">Reports appear after your first run sends links.</p>}
        </section>
        <section className="panel ov-card ov-next">
          <span className="ov-next-icon"><Sparkles /></span>
          <small>Next step</small>
          <h2>{next.title}</h2>
          <p>{next.copy}</p>
          <button type="button" className="button button-primary" onClick={next.action}>{next.cta} <ArrowRight /></button>
        </section>
      </div>
    </div>
  );
}

function DashboardHome() {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const [runs, setRuns] = useState<RunSummary[] | null>(null);
  useEffect(() => { api<{ runs: RunSummary[] }>("/runs").then(data => setRuns(data.runs)).catch(() => setRuns([])); }, []);
  const paid = profile?.plan === "pro";

  const tools = [
    { label: "Backlink generator", copy: "Start a new run", to: "/generator", Icon: Zap },
    { label: "Website audit", copy: "SEO score with 90+ checks", to: "/tools/audit", Icon: ShieldCheck },
    { label: "DA PA checker", copy: "Moz authority for 10 sites", to: "/tools/authority", Icon: BarChart3 },
    { label: "Link checker", copy: "Broken and nofollow links", to: "/tools/links", Icon: Link2 },
  ];

  // First visit: the URL box is the whole dashboard. The run starts on the generator page by itself.
  const [firstUrl, setFirstUrl] = useState("");
  const [firstError, setFirstError] = useState("");
  const startFirstRun = (event: FormEvent) => {
    event.preventDefault();
    let value = firstUrl.trim();
    if (value && !/^https?:\/\//i.test(value)) value = `https://${value}`;
    try {
      if (!new URL(value).hostname.includes(".")) throw new Error();
    } catch { return setFirstError("Enter your site address, like example.com"); }
    try { localStorage.setItem("linkpulse-hero-intent", JSON.stringify({ url: value, autoStart: true })); } catch { /* Storage can be blocked. */ }
    navigate("/generator");
  };

  if (runs === null) return <OverviewSkeleton />;

  if (!runs.length) {
    const runLinks = paid ? (PLANS[toTier(planKey(profile))].links ? PLANS[toTier(planKey(profile))].linksLabel : LIBRARY_LABEL) : String(FREE_LINKS);
    return (
      <div className="dashboard-stack">
        <section className="panel dash-first dash-banner-look">
          <span className="dash-first-tag">{paid ? `${planName(profile)} plan` : "Free run · no card needed"}</span>
          <h1>Help Google and Bing find your site</h1>
          <p>Paste your URL. We send it to up to {runLinks} public lookup pages that mention or link to it, and you watch every link appear live. It takes about a minute.</p>
          <form className="dash-first-form" onSubmit={startFirstRun} noValidate>
            <label className="hero-input">
              <Globe2 />
              <input type="text" inputMode="url" autoComplete="url" placeholder="yourwebsite.com" aria-label="Your website URL" value={firstUrl} onChange={event => { setFirstUrl(event.target.value); setFirstError(""); }} autoFocus />
            </label>
            <button type="submit" className="button button-primary button-large"><Play /> {paid ? "Start a run" : "Start my free run"}</button>
          </form>
          {firstError && <p className="dash-first-error" role="alert">{firstError}</p>}
          <div className="dash-first-meta">
            <span><Link2 /> {runLinks} links</span>
            <span><Clock3 /> About 1 minute</span>
            <span><FileDown /> See and export every link</span>
          </div>
        </section>

        <section className="panel dash-guide" aria-labelledby="dash-guide-title">
          <div className="dash-card-head"><div><h2 id="dash-guide-title">What happens when you click start</h2><p>Nothing is hidden: you see every page we use</p></div></div>
          <ol className="dash-steps">
            <li><span className="dash-stat-icon blue"><Link2 /></span><strong>1. We send your URL</strong><p>It goes to public lookup and SEO pages, like site-info, whois and SEO checker pages.</p></li>
            <li><span className="dash-stat-icon green"><Globe2 /></span><strong>2. They make a page about your site</strong><p>Each one mentions or links to your URL. We check which pages are live and show you the list.</p></li>
            <li><span className="dash-stat-icon gold"><Search /></span><strong>3. Search engines can find you</strong><p>Google and Bing crawl those pages and follow the path to your site, usually within days to a few weeks.</p></li>
          </ol>
          <p className="dash-expect"><CircleHelp /> <span><strong>Honest note:</strong> these are discovery links. They help search engines find and crawl your pages. They don't guarantee indexing or rankings, and not every link is dofollow.</span></p>
        </section>

        <section className="panel dash-card">
          <div className="dash-card-head"><div><h2>Free SEO tools</h2><p>Use them any time, no plan needed</p></div></div>
          <div className="dash-tools">
            {tools.slice(1).map(({ label, copy, to, Icon }) => <Link key={to} to={to}><span><Icon /></span><div><strong>{label}</strong><small>{copy}</small></div><ArrowRight /></Link>)}
          </div>
        </section>
      </div>
    );
  }

  return <OverviewDashboard />;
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
    case "/shipping-policy": page = <LegalPage type="shipping" />; break;
    case "/disclaimer": page = <LegalPage type="disclaimer" />; break;
    case "/cookie-policy": page = <LegalPage type="cookies" />; break;
    case "/pricing": page = <Pricing />; break;
    case "/login": page = <Login />; layout = "standalone"; break;
    case "/dashboard": page = <RequireAuth><DashboardHome /></RequireAuth>; layout = "app"; break;
    case "/generator": page = <Generator />; layout = "app"; break;
    case "/history": page = <RequireAuth><HistoryPage /></RequireAuth>; layout = "app"; break;
    case "/sites": page = <RequireAuth><SitesPage /></RequireAuth>; layout = "app"; break;
    case "/analytics": page = <RequireAuth><AnalyticsPage /></RequireAuth>; layout = "app"; break;
    case "/account": page = <RequireAuth><Account /></RequireAuth>; layout = "app"; break;
    case "/support": page = <RequireAuth><SupportPage /></RequireAuth>; layout = "app"; break;
    case "/referrals": page = <RequireAuth><ReferralsPage /></RequireAuth>; layout = "app"; break;
    default: {
      // Detail pages: /sites/<id> and /history/<id> (served by src/app/sites/[id] and src/app/history/[id]).
      const detail = pathname.match(/^\/(sites|history|support)\/([0-9a-f-]{36})$/i);
      if (detail?.[1] === "sites") { page = <RequireAuth><SiteDetailPage key={detail[2]} id={detail[2]} /></RequireAuth>; layout = "app"; }
      else if (detail?.[1] === "history") { page = <RequireAuth><RunDetailPage key={detail[2]} id={detail[2]} /></RequireAuth>; layout = "app"; }
      else if (detail?.[1] === "support") { page = <RequireAuth><TicketPage key={detail[2]} id={detail[2]} /></RequireAuth>; layout = "app"; }
      else { page = <NotFound />; layout = "standalone"; }
    }
  }

  return (
    <Root>
      {layout === "marketing" && <MarketingLayout>{page}</MarketingLayout>}
      {layout === "app" && <AppShell>{page}</AppShell>}
      {layout === "standalone" && page}
    </Root>
  );
}
