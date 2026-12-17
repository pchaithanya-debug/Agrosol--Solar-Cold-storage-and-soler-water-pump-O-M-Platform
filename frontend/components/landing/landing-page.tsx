"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  BarChart3,
  BellRing,
  Building2,
  ChevronDown,
  CircleDollarSign,
  ClipboardCheck,
  Droplets,
  HardHat,
  Landmark,
  Leaf,
  MapPinned,
  Menu,
  ShieldCheck,
  Sprout,
  Sun,
  ThermometerSun,
  Wrench,
  X,
  Zap,
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

const NAV = [
  { label: "Home", href: "#home" },
  { label: "Features", href: "#features" },
  { label: "Solutions", href: "#solutions" },
  { label: "How It Works", href: "#how-it-works" },
  { label: "About", href: "#about" },
  { label: "Contact", href: "#contact" },
];

const FEATURES = [
  { icon: ThermometerSun, title: "Solar Cold-Storage Monitoring", text: "Monitor temperature, humidity, solar generation, battery charge, and cooling-system status from one view." },
  { icon: Droplets, title: "Solar Water-Pump Monitoring", text: "Track water flow, cumulative water volume, pump status, solar generation, and battery condition." },
  { icon: BellRing, title: "Intelligent Fault Detection", text: "Identify abnormal operating conditions using configurable monitoring rules and thresholds." },
  { icon: Activity, title: "Equipment Health Monitoring", text: "View indicative equipment health scores and identify installations that may require attention." },
  { icon: Wrench, title: "Smart Maintenance Management", text: "Manage corrective maintenance requests, technician assignments, and preventive maintenance schedules." },
  { icon: CircleDollarSign, title: "Financing and Loan Management", text: "Maintain loan applications, financing plans, subsidy information, and repayment records." },
  { icon: Zap, title: "Real-Time Alerts and Notifications", text: "Receive notifications about important infrastructure events and operational issues." },
  { icon: BarChart3, title: "Analytics and Reports", text: "View dashboards, performance trends, maintenance statistics, and relevant reports." },
  { icon: Building2, title: "Infrastructure Management", text: "Maintain installation details, ownership information, equipment specifications, and locations." },
  { icon: MapPinned, title: "Geographic Monitoring", text: "Visualize registered agricultural installations on an interactive map where supported." },
];

const ROLES = [
  { icon: Sprout, title: "Farmers", points: ["Monitor the condition of agricultural infrastructure.", "View relevant operational information.", "Track maintenance and financing-related records.", "Receive important notifications."], cta: "Explore Farmer Benefits", href: "/register" },
  { icon: Building2, title: "Infrastructure Owners", points: ["Monitor registered installations.", "Track equipment performance.", "Identify operational problems.", "Coordinate maintenance activities."], cta: "Explore Owner Benefits", href: "/register" },
  { icon: HardHat, title: "Technicians", points: ["View assigned maintenance requests.", "Update maintenance progress.", "Record diagnoses and service information.", "Track servicing activities."], cta: "Explore Technician Benefits", href: "/register" },
  { icon: Landmark, title: "Financial Officers", points: ["Review financing applications.", "Maintain repayment and subsidy records.", "Track application statuses.", "Manage financing-related information."], cta: "Explore Financial Management", href: "/login" },
];

const STEPS = [
  { step: "01", title: "Register Infrastructure", text: "Users register solar cold-storage or water-pumping installations with the required details." },
  { step: "02", title: "Monitor Operations", text: "The platform receives sensor information or simulated telemetry and displays operational conditions." },
  { step: "03", title: "Identify Issues", text: "Configurable rules identify abnormal readings and generate alerts when conditions require attention." },
  { step: "04", title: "Manage and Improve", text: "Users coordinate maintenance, review equipment health indicators, and analyze operational reports." },
];

const FAQS = [
  { q: "What is Sunphora?", a: "Sunphora is a web platform for monitoring and managing solar-powered agricultural infrastructure such as cold-storage facilities and water-pumping systems, with maintenance, alerts, analytics, and financing workflows." },
  { q: "What types of agricultural infrastructure does Sunphora support?", a: "Sunphora supports solar cold-storage installations and solar water-pump installations, including their operational records and monitoring data." },
  { q: "Can I monitor solar cold-storage facilities?", a: "Yes. Sunphora displays cold-storage monitoring data such as temperature, humidity, solar generation, battery status, and related operational indicators." },
  { q: "Can I monitor solar-powered water-pumping systems?", a: "Yes. Sunphora tracks pump status, water flow, cumulative water volume, solar generation, and battery condition for supported installations." },
  { q: "Does Sunphora support IoT devices?", a: "The platform is designed with an extensible architecture for IoT integration and also supports simulated telemetry for demonstration when physical hardware is not connected." },
  { q: "Can I manage maintenance activities through Sunphora?", a: "Yes. Users can manage corrective maintenance requests, technician assignments, service records, and preventive maintenance schedules based on their role." },
  { q: "Can farmers track financing and repayment information?", a: "Yes. Farmers and authorized finance users can view relevant financing, loan, subsidy, and repayment information available in the platform." },
  { q: "Is Sunphora accessible from mobile devices?", a: "Yes. The Sunphora interface is responsive and designed to work on desktops, laptops, tablets, and mobile phones." },
  { q: "Do I need physical IoT hardware to explore the platform?", a: "No. Sunphora can be explored using seeded demo data and simulated telemetry in the demonstration environment." },
  { q: "How can I create an account?", a: "Use the Get Started or Create Your Account button to open the registration page. Available self-registration roles depend on the platform's configured registration rules." },
];

function PreviewMetric({ label, value, tone = "text-ink-900" }: { label: string; value: string; tone?: string }) {
  return (
    <div className="rounded-xl border border-ink-200 bg-white p-3">
      <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">{label}</p>
      <p className={cn("mt-1 text-lg font-semibold", tone)}>{value}</p>
    </div>
  );
}

const SUN_RAYS = Array.from({ length: 12 }, (_, i) => {
  const a = ((i * 30 - 90) * Math.PI) / 180;
  const f = (n: number) => (Math.round(n * 1000) / 1000).toFixed(3);
  return {
    x1: f(100 + Math.cos(a) * 38),
    y1: f(100 + Math.sin(a) * 38),
    x2: f(100 + Math.cos(a) * 64),
    y2: f(100 + Math.sin(a) * 64),
  };
});

function SunAnimation({ containerRef }: { containerRef: React.RefObject<HTMLElement | null> }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const raysRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    let tx = 0;
    let ty = 0;
    let cx = 0;
    let cy = 0;
    const onMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      tx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      ty = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    };
    const onLeave = () => { tx = 0; ty = 0; };
    const tick = () => {
      cx += (tx - cx) * 0.06;
      cy += (ty - cy) * 0.06;
      const x = cx * 26;
      const y = cy * 18;
      if (wrapRef.current) wrapRef.current.style.transform = "translate3d(" + x + "px," + y + "px,0)";
      if (raysRef.current) raysRef.current.style.transform = "rotate(" + (cx * 14) + "deg)";
      raf = window.requestAnimationFrame(tick);
    };
    container.addEventListener("pointermove", onMove);
    container.addEventListener("pointerleave", onLeave);
    raf = window.requestAnimationFrame(tick);
    return () => {
      container.removeEventListener("pointermove", onMove);
      container.removeEventListener("pointerleave", onLeave);
      window.cancelAnimationFrame(raf);
    };
  }, [containerRef]);

  return (
    <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden" aria-hidden="true">
      <div ref={wrapRef} className="absolute left-[3%] top-3 will-change-transform sm:left-[6%] sm:top-4 lg:left-[8%] lg:top-6">
        <div className="relative h-32 w-32 sm:h-40 sm:w-40 lg:h-48 lg:w-48">
          <div ref={raysRef} className="absolute inset-0">
            <svg viewBox="0 0 200 200" className="h-full w-full" fill="none">
              <defs>
                <radialGradient id="sunGlow" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="rgba(253,224,71,0.45)" />
                  <stop offset="60%" stopColor="rgba(251,191,36,0.14)" />
                  <stop offset="100%" stopColor="rgba(251,191,36,0)" />
                </radialGradient>
              </defs>
              <circle cx="100" cy="100" r="74" fill="url(#sunGlow)" />
              {SUN_RAYS.map((ray, i) => (
                <line key={i} x1={ray.x1} y1={ray.y1} x2={ray.x2} y2={ray.y2} stroke="rgba(253, 230, 138, 0.85)" strokeWidth="3" strokeLinecap="round" />
              ))}
              <g className="sun-pulse">
                <circle cx="100" cy="100" r="26" fill="#FBBF24" />
                <circle cx="100" cy="100" r="26" fill="url(#sunGlow)" />
                <circle cx="95" cy="94" r="8" fill="rgba(254,243,199,0.6)" />
              </g>
            </svg>
          </div>
        </div>
      </div>
    </div>
  );
}
export function LandingPage() {
  const { isAuthenticated, isLoading } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const heroRef = useRef<HTMLElement>(null);

  const primaryCta = isAuthenticated ? { href: "/dashboard", label: "Go to Dashboard" } : { href: "/register", label: "Get Started" };
  const secondaryAuth = isAuthenticated ? { href: "/dashboard", label: "Open Workspace" } : { href: "/login", label: "Sign In" };

  return (
    <div id="home" className="min-h-screen bg-canvas text-ink-900">
      <header className="sticky top-0 z-40 border-b border-ink-200/80 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <a href="#home" className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-sm">
              <Leaf className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-semibold leading-none text-ink-900">Sunphora</p>
              <p className="mt-1 text-[10px] font-medium uppercase tracking-[0.18em] text-brand-700">Smart Agriculture. Powered by Solar.</p>
            </div>
          </a>
          <nav className="hidden items-center gap-5 lg:flex">
            {NAV.map((item) => (
              <a key={item.href} href={item.href} className="text-sm font-medium text-slate-600 transition-colors hover:text-brand-700">{item.label}</a>
            ))}
          </nav>
          <div className="hidden items-center gap-2 lg:flex">
            <Link href={secondaryAuth.href}><Button variant="ghost">{secondaryAuth.label}</Button></Link>
            <Link href={primaryCta.href}><Button rightIcon={<ArrowRight className="h-4 w-4" />}>{isLoading ? "Get Started" : primaryCta.label}</Button></Link>
          </div>
          <button type="button" className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-ink-200 bg-white text-ink-700 lg:hidden" aria-label={mobileOpen ? "Close menu" : "Open menu"} onClick={() => setMobileOpen((v) => !v)}>
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
        {mobileOpen ? (
          <div className="border-t border-ink-200 bg-white px-4 py-4 lg:hidden">
            <nav className="flex flex-col gap-2">
              {NAV.map((item) => (
                <a key={item.href} href={item.href} onClick={() => setMobileOpen(false)} className="rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-ink-50 hover:text-brand-700">{item.label}</a>
              ))}
            </nav>
            <div className="mt-4 grid gap-2">
              <Link href={secondaryAuth.href} onClick={() => setMobileOpen(false)}><Button variant="secondary" className="w-full">{secondaryAuth.label}</Button></Link>
              <Link href={primaryCta.href} onClick={() => setMobileOpen(false)}><Button className="w-full">{isLoading ? "Get Started" : primaryCta.label}</Button></Link>
            </div>
          </div>
        ) : null}
      </header>
      <main>
        <section ref={heroRef} className="relative overflow-hidden border-b border-ink-200 bg-gradient-to-br from-brand-950 via-brand-800 to-emerald-900 text-white">
          <SunAnimation containerRef={heroRef} />
          <div className="pointer-events-none absolute inset-0 z-0 opacity-30" style={{ backgroundImage: "radial-gradient(circle at 15% 20%, rgba(255,255,255,0.35) 0, transparent 35%), radial-gradient(circle at 80% 30%, rgba(52,211,153,0.45) 0, transparent 30%), radial-gradient(circle at 60% 80%, rgba(125,211,252,0.25) 0, transparent 28%)" }} />
          <div className="relative z-10 mx-auto grid max-w-7xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:items-center lg:px-8 lg:py-24">
            <div className="relative animate-fade-rise">
              <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-medium text-emerald-100 backdrop-blur">
                <Sun className="h-3.5 w-3.5 text-amber-300" /> Solar-powered agricultural infrastructure platform
              </p>
              <h1 className="mt-5 max-w-2xl text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">
                Empowering Agriculture with Intelligent Solar Infrastructure
              </h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-emerald-50/85 sm:text-lg">
                Monitor, manage, and optimize your solar-powered agricultural infrastructure with one intelligent platform. From solar cold-storage facilities to water-pumping systems, Sunphora brings operational visibility, maintenance management, and smarter agricultural infrastructure management together.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link href={primaryCta.href}><Button size="lg" rightIcon={<ArrowRight className="h-4 w-4" />}>{isLoading ? "Get Started" : primaryCta.label}</Button></Link>
                <a href="#features"><Button size="lg" variant="secondary" className="border-white/20 bg-white/10 text-white hover:bg-white/15 hover:text-white">Explore Platform</Button></a>
              </div>
              <div className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-sm text-emerald-50/85">
                {["Smart Infrastructure Monitoring", "Real-Time Operational Insights", "Simplified Maintenance Management"].map((item) => (
                  <span key={item} className="inline-flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-emerald-300" />{item}</span>
                ))}
              </div>
            </div>

            <div className="relative animate-fade-rise">
              <div className="absolute -inset-4 rounded-[2rem] bg-emerald-400/10 blur-2xl" />
              <div className="relative overflow-hidden rounded-2xl border border-white/15 bg-white/10 p-3 shadow-float backdrop-blur">
                <div className="rounded-xl border border-ink-200 bg-white p-4 text-ink-900 shadow-card">
                  <div className="flex items-center justify-between gap-3 border-b border-ink-100 pb-3">
                    <div>
                      <p className="text-sm font-semibold text-ink-900">Operations overview</p>
                      <p className="text-xs text-slate-500">Illustrative dashboard preview</p>
                    </div>
                    <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-700 ring-1 ring-emerald-200">Demo data</span>
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                    <PreviewMetric label="Temperature" value="4.2 degC" tone="text-brand-700" />
                    <PreviewMetric label="Battery level" value="87%" tone="text-emerald-700" />
                    <PreviewMetric label="Solar generation" value="18.4 kW" tone="text-amber-600" />
                    <PreviewMetric label="Water flow" value="2.8 m3/h" tone="text-sky-700" />
                    <PreviewMetric label="Equipment health" value="92%" tone="text-emerald-700" />
                    <PreviewMetric label="Active alerts" value="2" tone="text-amber-700" />
                  </div>
                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    <div className="rounded-xl border border-ink-200 bg-ink-50/60 p-3">
                      <div className="flex items-center justify-between text-xs text-slate-500"><span>Solar generation</span><span className="font-medium text-ink-700">Today</span></div>
                      <div className="mt-3 flex h-24 items-end gap-2">
                        {[28, 45, 62, 78, 92, 84, 60, 34].map((h, i) => (
                          <div key={i} className="flex-1 rounded-t-md bg-gradient-to-t from-brand-600 to-emerald-300" style={{ height: `${h}%` }} />
                        ))}
                      </div>
                    </div>
                    <div className="rounded-xl border border-ink-200 bg-ink-50/60 p-3">
                      <div className="flex items-center justify-between text-xs text-slate-500"><span>Recent activity</span><span className="font-medium text-ink-700">Live view</span></div>
                      <div className="mt-3 space-y-2 text-xs">
                        {[
                          { dot: "bg-emerald-500", text: "Pump station running normally" },
                          { dot: "bg-amber-500", text: "Cold storage temperature check" },
                          { dot: "bg-sky-500", text: "Maintenance visit scheduled" },
                        ].map((row) => (
                          <div key={row.text} className="flex items-center gap-2 rounded-lg bg-white px-2.5 py-2 ring-1 ring-ink-100">
                            <span className={cn("h-2 w-2 rounded-full", row.dot)} />
                            <span className="text-slate-600">{row.text}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              <p className="mt-3 text-center text-xs text-emerald-100/70">Preview uses illustrative sample values for demonstration only.</p>
            </div>
          </div>
        </section>
        <section id="about" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <div className="grid gap-10 lg:grid-cols-2 lg:items-start">
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.18em] text-brand-700">Problem & solution</p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-ink-900">Bringing smarter management to agricultural infrastructure</h2>
              <p className="mt-4 text-base leading-relaxed text-slate-600">Agricultural operators often manage critical solar equipment across sites with limited visibility. Sunphora brings operational data, maintenance workflows, and infrastructure records into one connected platform.</p>
              <div className="mt-6 rounded-2xl border border-brand-100 bg-brand-50/60 p-5">
                <p className="text-sm font-semibold text-brand-900">The Sunphora approach</p>
                <p className="mt-2 text-sm leading-relaxed text-slate-700">Sunphora helps users monitor equipment, identify operational issues, coordinate maintenance, and manage related information from a centralized workspace designed for solar-powered agriculture.</p>
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Card className="border-rose-100 bg-rose-50/40"><CardContent className="p-5"><p className="text-sm font-semibold text-ink-900">Common challenges</p><ul className="mt-3 space-y-2 text-sm text-slate-600">{["Limited visibility into equipment operating conditions.","Difficulty monitoring cold-storage environments.","Lack of centralized information about water-pumping systems.","Delayed identification of equipment faults.","Difficulty tracking maintenance activities.","Scattered infrastructure and financial records."].map((t)=><li key={t} className="flex gap-2"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-rose-400" />{t}</li>)}</ul></CardContent></Card>
              <Card className="border-emerald-100 bg-emerald-50/40"><CardContent className="p-5"><p className="text-sm font-semibold text-ink-900">With Sunphora</p><ul className="mt-3 space-y-2 text-sm text-slate-600">{["Centralized monitoring for cold storage and water pumps.","Clear operational dashboards and status indicators.","Configurable alerts for abnormal conditions.","Organized maintenance requests and schedules.","Equipment health indicators for timely attention.","Connected records for infrastructure and financing."].map((t)=><li key={t} className="flex gap-2"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />{t}</li>)}</ul></CardContent></Card>
            </div>
          </div>
        </section>

        <section id="features" className="border-y border-ink-200 bg-white">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
            <div className="max-w-3xl">
              <p className="text-sm font-semibold uppercase tracking-[0.18em] text-brand-700">Platform features</p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-ink-900">Everything you need to manage solar agricultural infrastructure</h2>
              <p className="mt-4 text-base text-slate-600">Built for the real workflows behind solar cold storage, irrigation, maintenance, and agricultural infrastructure operations.</p>
            </div>
            <div className="mt-10 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
              {FEATURES.map((f) => { const Icon = f.icon; return (
                <div key={f.title} className="group rounded-2xl border border-ink-200 bg-white p-5 shadow-card transition-all hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-float">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-700 ring-1 ring-brand-100 group-hover:bg-brand-100"><Icon className="h-5 w-5" /></span>
                  <h3 className="mt-4 text-sm font-semibold text-ink-900">{f.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{f.text}</p>
                </div>
              ); })}
            </div>
          </div>
        </section>

        <section id="solutions" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <div className="max-w-3xl">
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-brand-700">Solutions</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight text-ink-900">One platform. Multiple stakeholders. Smarter operations.</h2>
            <p className="mt-4 text-base text-slate-600">Sunphora gives each stakeholder the right visibility and workflows, while keeping access controlled by role.</p>
          </div>
          <div className="mt-10 grid gap-5 md:grid-cols-2 xl:grid-cols-4">
            {ROLES.map((role) => { const Icon = role.icon; return (
              <Card key={role.title} className="h-full transition-shadow hover:shadow-float">
                <CardContent className="flex h-full flex-col p-6">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-brand-700 ring-1 ring-emerald-100"><Icon className="h-5 w-5" /></span>
                  <h3 className="mt-4 text-lg font-semibold text-ink-900">{role.title}</h3>
                  <ul className="mt-4 space-y-2 text-sm text-slate-600">{role.points.map((p)=><li key={p} className="flex gap-2"><ClipboardCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" /><span>{p}</span></li>)}</ul>
                  <div className="mt-6 pt-2"><Link href={role.href} className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700 hover:text-brand-800">{role.cta}<ArrowRight className="h-4 w-4" /></Link></div>
                </CardContent>
              </Card>
            ); })}
          </div>
        </section>
        <section id="how-it-works" className="border-y border-ink-200 bg-gradient-to-b from-ink-50 to-white">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
            <div className="max-w-3xl">
              <p className="text-sm font-semibold uppercase tracking-[0.18em] text-brand-700">How it works</p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-ink-900">From infrastructure registration to intelligent monitoring</h2>
              <p className="mt-4 text-base text-slate-600">A clear workflow that connects field infrastructure, operational data, alerts, and maintenance actions.</p>
            </div>
            <div className="mt-10 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
              {STEPS.map((s, i) => (
                <div key={s.step} className="relative rounded-2xl border border-ink-200 bg-white p-6 shadow-card">
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-600 text-sm font-semibold text-white">{s.step}</span>
                    {i < STEPS.length - 1 ? <div className="hidden h-px flex-1 bg-brand-100 xl:block" /> : null}
                  </div>
                  <h3 className="mt-4 text-base font-semibold text-ink-900">{s.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{s.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <div className="grid gap-10 lg:grid-cols-2 lg:items-center">
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.18em] text-brand-700">Platform preview</p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-ink-900">Get a clear view of your agricultural infrastructure</h2>
              <p className="mt-4 text-base leading-relaxed text-slate-600">Sunphora brings key indicators, alerts, and maintenance activity into a single workspace so teams can act with confidence.</p>
              <div className="mt-6 grid gap-3 sm:grid-cols-2">
                {["Total installations and live status at a glance.","Active cold-storage and water-pumping visibility.","Equipment health indicators and active alerts.","Solar generation and maintenance activity trends."].map((t) => (
                  <div key={t} className="flex items-start gap-3 rounded-xl border border-ink-200 bg-white p-3"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" /><span className="text-sm text-slate-700">{t}</span></div>
                ))}
              </div>
              <p className="mt-4 text-xs text-slate-500">Preview shown with illustrative sample values. Actual data appears after sign-in based on role and permissions.</p>
            </div>
            <div className="rounded-2xl border border-ink-200 bg-white p-4 shadow-float">
              <div className="flex items-center justify-between border-b border-ink-100 pb-3">
                <div><p className="text-sm font-semibold text-ink-900">Sunphora dashboard preview</p><p className="text-xs text-slate-500">Illustrative sample</p></div>
                <span className="rounded-full bg-sky-50 px-2.5 py-1 text-[11px] font-medium text-sky-700 ring-1 ring-sky-200">Sample view</span>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3">
                <PreviewMetric label="Total installations" value="24" />
                <PreviewMetric label="Cold-storage facilities" value="9" tone="text-brand-700" />
                <PreviewMetric label="Water-pumping systems" value="15" tone="text-sky-700" />
                <PreviewMetric label="Active alerts" value="3" tone="text-amber-700" />
                <PreviewMetric label="Equipment health" value="91%" tone="text-emerald-700" />
                <PreviewMetric label="Solar generation" value="126 kWh" tone="text-amber-600" />
              </div>
              <div className="mt-4 rounded-xl border border-ink-200 bg-ink-50/60 p-4">
                <div className="flex items-center justify-between text-xs text-slate-500"><span>Temperature / water-flow trend</span><span>Illustrative</span></div>
                <div className="mt-3 flex h-28 items-end gap-2">
                  {[35, 42, 38, 50, 46, 58, 62, 55, 48, 52].map((h, i) => (
                    <div key={i} className="flex-1 rounded-t-md bg-gradient-to-t from-sky-600 to-emerald-300" style={{ height: `${h}%` }} />
                  ))}
                </div>
              </div>
              <div className="mt-4 space-y-2">
                {[{t:"Preventive service scheduled", s:"Maintenance"}, {t:"Battery level stable at Pump Site B", s:"Operations"}, {t:"Cold-room temperature within range", s:"Monitoring"}].map((r)=>(
                  <div key={r.t} className="flex items-center justify-between rounded-lg border border-ink-100 bg-white px-3 py-2 text-xs"><span className="text-slate-700">{r.t}</span><span className="text-slate-400">{r.s}</span></div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="border-y border-ink-200 bg-white">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
            <div className="max-w-3xl">
              <p className="text-sm font-semibold uppercase tracking-[0.18em] text-brand-700">Why Sunphora</p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-ink-900">Built to make agricultural infrastructure management smarter</h2>
            </div>
            <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                { icon: Building2, title: "Centralized management", text: "Keep installations, ownership, equipment, and locations organized in one place." },
                { icon: Sun, title: "Solar infrastructure visibility", text: "Understand solar-powered cold storage and water-pump operations from a single platform." },
                { icon: BarChart3, title: "Clear operational dashboards", text: "See key indicators and trends through easy-to-understand dashboards and reports." },
                { icon: Wrench, title: "Organized maintenance workflows", text: "Coordinate corrective and preventive maintenance with technician assignments and records." },
                { icon: BellRing, title: "Configurable fault monitoring", text: "Use configurable rules and thresholds to surface abnormal operating conditions." },
                { icon: Activity, title: "Data-driven insights", text: "Review performance trends and maintenance statistics to support operational decisions." },
                { icon: ShieldCheck, title: "Role-based access", text: "Provide the right information to farmers, owners, technicians, and finance users." },
                { icon: Zap, title: "Extensible IoT-ready architecture", text: "Support simulated telemetry today and optional IoT integration as deployments grow." },
              ].map((item) => { const Icon = item.icon; return (
                <div key={item.title} className="rounded-2xl border border-ink-200 bg-canvas p-5">
                  <Icon className="h-5 w-5 text-brand-700" />
                  <h3 className="mt-3 text-sm font-semibold text-ink-900">{item.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.text}</p>
                </div>
              ); })}
            </div>
          </div>
        </section>
        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <div className="rounded-3xl border border-brand-200 bg-gradient-to-r from-brand-800 via-brand-700 to-emerald-700 px-6 py-10 text-white shadow-float sm:px-10">
            <div className="grid gap-6 lg:grid-cols-[1fr_auto] lg:items-center">
              <div>
                <p className="text-sm font-semibold uppercase tracking-[0.18em] text-emerald-100">Get started</p>
                <h2 className="mt-3 text-3xl font-semibold tracking-tight">Ready to manage your agricultural infrastructure smarter?</h2>
                <p className="mt-3 max-w-2xl text-sm leading-relaxed text-emerald-50/85 sm:text-base">Start exploring Sunphora and bring your solar-powered agricultural infrastructure management into one connected platform.</p>
              </div>
              <div className="flex flex-col gap-3 sm:flex-row lg:flex-col">
                <Link href={isAuthenticated ? "/dashboard" : "/register"}><Button size="lg" className="w-full bg-white text-brand-800 hover:bg-emerald-50">{isAuthenticated ? "Go to Dashboard" : "Create Your Account"}</Button></Link>
                <Link href={isAuthenticated ? "/dashboard" : "/login"}><Button size="lg" variant="secondary" className="w-full border-white/25 bg-transparent text-white hover:bg-white/10 hover:text-white">{isAuthenticated ? "Open Workspace" : "Already Have an Account? Sign In"}</Button></Link>
              </div>
            </div>
          </div>
        </section>

        <section id="faq" className="border-t border-ink-200 bg-white">
          <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
            <div className="text-center">
              <p className="text-sm font-semibold uppercase tracking-[0.18em] text-brand-700">FAQ</p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-ink-900">Questions about Sunphora</h2>
              <p className="mt-4 text-base text-slate-600">Clear answers about the platform, supported infrastructure, and how to get started.</p>
            </div>
            <div className="mt-10 space-y-3">
              {FAQS.map((faq, index) => {
                const open = openFaq === index;
                return (
                  <div key={faq.q} className="rounded-xl border border-ink-200 bg-canvas">
                    <button type="button" className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left" onClick={() => setOpenFaq(open ? null : index)} aria-expanded={open}>
                      <span className="text-sm font-semibold text-ink-900">{faq.q}</span>
                      <ChevronDown className={cn("h-4 w-4 shrink-0 text-slate-500 transition-transform", open && "rotate-180")} />
                    </button>
                    {open ? <div className="border-t border-ink-200 px-5 py-4 text-sm leading-relaxed text-slate-600">{faq.a}</div> : null}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      <footer id="contact" className="border-t border-ink-200 bg-ink-50">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 lg:grid-cols-4 lg:px-8">
          <div>
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 text-white"><Leaf className="h-5 w-5" /></span>
              <div><p className="text-sm font-semibold text-ink-900">Sunphora</p><p className="text-[10px] font-medium uppercase tracking-wider text-slate-500">Smart agri infrastructure</p></div>
            </div>
            <p className="mt-4 text-sm leading-relaxed text-slate-600">Sunphora helps teams monitor and manage solar-powered cold storage and water-pumping infrastructure with operational visibility, maintenance workflows, and role-based access.</p>
          </div>
          <div>
            <p className="text-sm font-semibold text-ink-900">Quick links</p>
            <ul className="mt-3 space-y-2 text-sm text-slate-600">
              {NAV.map((item) => (<li key={item.href}><a href={item.href} className="hover:text-brand-700">{item.label}</a></li>))}
            </ul>
          </div>
          <div>
            <p className="text-sm font-semibold text-ink-900">Platform</p>
            <ul className="mt-3 space-y-2 text-sm text-slate-600">
              <li><a href="#features" className="hover:text-brand-700">Features</a></li>
              <li><a href="#solutions" className="hover:text-brand-700">Solutions</a></li>
              <li><a href="#how-it-works" className="hover:text-brand-700">How It Works</a></li>
              <li><Link href="/login" className="hover:text-brand-700">Sign In</Link></li>
              <li><Link href="/register" className="hover:text-brand-700">Create Account</Link></li>
            </ul>
          </div>
          <div>
            <p className="text-sm font-semibold text-ink-900">Contact</p>
            <p className="mt-3 text-sm leading-relaxed text-slate-600">For access, onboarding, or deployment support, contact your Sunphora administrator or project team.</p>
            <div className="mt-4 rounded-xl border border-ink-200 bg-white p-3 text-xs text-slate-500">
              <p className="font-medium text-ink-700">Demonstration environment</p>
              <p className="mt-1">Sample telemetry and seeded records are labeled for demo use.</p>
            </div>
          </div>
        </div>
        <div className="border-t border-ink-200">
          <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-2 px-4 py-4 text-xs text-slate-500 sm:flex-row sm:items-center sm:px-6 lg:px-8">
            <p>(c) {new Date().getFullYear()} Sunphora. All rights reserved.</p>
            <p>Solar cold storage &amp; water-pump infrastructure management.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
