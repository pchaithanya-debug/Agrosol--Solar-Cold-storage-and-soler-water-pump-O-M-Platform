import type { ReactNode } from "react";
import { Activity, Droplets, Leaf, ShieldCheck, Sun, Zap } from "lucide-react";

const FEATURES = [
  { icon: Sun, title: "Solar & storage visibility", text: "Track generation, battery state and cold-room conditions in real time." },
  { icon: Droplets, title: "Water infrastructure", text: "Monitor pump output, tank levels and irrigation efficiency across sites." },
  { icon: Activity, title: "Predictive maintenance", text: "Automated fault detection, health scores and preventive schedules." },
  { icon: ShieldCheck, title: "Finance & compliance", text: "Subsidy tracking, loan servicing and audit-ready reporting." },
];

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-gradient-to-br from-brand-800 via-brand-700 to-emerald-900 lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              "radial-gradient(circle at 20% 20%, rgba(255,255,255,0.4) 0, transparent 45%), radial-gradient(circle at 80% 70%, rgba(52,211,153,0.6) 0, transparent 40%)",
          }}
        />
        <div className="relative">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/15 text-white ring-1 ring-white/20 backdrop-blur">
              <Leaf className="h-6 w-6" />
            </span>
            <div>
              <p className="text-lg font-semibold text-white">Sunphora</p>
              <p className="text-xs font-medium uppercase tracking-wider text-emerald-200">Solar agri infrastructure</p>
            </div>
          </div>

          <h1 className="mt-14 max-w-md text-3xl font-semibold leading-tight text-white">
            Solar-powered agriculture, managed with confidence.
          </h1>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-emerald-100/80">
            One workspace for cold-storage plants, solar water pumps, maintenance teams, alerts and financing — built
            for rural infrastructure operators.
          </p>

          <div className="mt-10 grid gap-4">
            {FEATURES.map((feature) => {
              const Icon = feature.icon;
              return (
                <div key={feature.title} className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/10 text-emerald-100 ring-1 ring-white/10">
                    <Icon className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-sm font-medium text-white">{feature.title}</p>
                    <p className="text-xs text-emerald-100/70">{feature.text}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="relative flex items-center gap-2 rounded-xl bg-white/5 px-4 py-3 text-xs text-emerald-100/80 ring-1 ring-white/10">
          <Zap className="h-4 w-4 text-amber-300" />
          Demonstration environment seeded with simulated installations and telemetry.
        </div>
      </div>

      <div className="flex min-h-screen items-center justify-center bg-canvas px-4 py-10 sm:px-6">
        <div className="w-full max-w-md">
          <div className="mb-6 flex items-center gap-2.5 lg:hidden">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 text-white">
              <Leaf className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-semibold text-ink-900">Sunphora</p>
              <p className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
                Solar agri infrastructure
              </p>
            </div>
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}
