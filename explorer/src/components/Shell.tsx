"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Tooltip } from "radix-ui";
import { Toaster } from "sonner";
import { Box, Building2, Calculator, Columns3, LayoutDashboard, Map as MapIcon, Menu, Moon, Settings, Sun, X } from "lucide-react";
import { setTheme, useTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";
import { useApp, useHydrated } from "@/store/app-store";

const NAV = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/explore", label: "Explore Properties", icon: MapIcon },
  { href: "/properties", label: "My Properties", icon: Building2 },
  { href: "/studio", label: "3D Studio", icon: Box },
  { href: "/compare", label: "Compare", icon: Columns3 },
  { href: "/budget", label: "Budget Planner", icon: Calculator },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function Shell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const hydrated = useHydrated();
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const count = useApp((s) => s.compare.length);
  const studio = path.startsWith("/studio");

  useEffect(() => {
    void useApp.persist.rehydrate();
  }, []);

  return (
    <Tooltip.Provider delayDuration={350}>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[80] focus:rounded-md focus:bg-accent focus:px-3 focus:py-2 focus:text-white">Skip to content</a>
      <div className="flex min-h-dvh flex-col lg:flex-row">
        <header className="no-print sticky top-0 z-40 flex h-12 items-center justify-between bg-navy px-3 text-white lg:hidden">
          <Brand />
          <button type="button" className="grid size-10 place-items-center" aria-expanded={open} aria-label={open ? "Close menu" : "Open menu"} onClick={() => setOpen(!open)}>
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </header>
        <aside
          className={cn(
            "no-print z-40 bg-navy text-white max-lg:fixed max-lg:inset-x-0 max-lg:top-12 max-lg:border-t max-lg:border-white/10 max-lg:pb-3 lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col",
            studio ? "lg:w-14" : "lg:w-56",
            !open && "max-lg:hidden",
          )}
        >
          <div className={cn("hidden h-14 items-center lg:flex", studio ? "justify-center" : "px-4")}><Brand compact={studio} /></div>
          <nav aria-label="Main" className="grid gap-0.5 p-2">
            {NAV.map(({ href, label, icon: Icon }) => {
              const active = href === "/" ? path === "/" : path.startsWith(href);
              return (
                <Link
                  key={href}
                  href={href}
                  onClick={() => setOpen(false)}
                  aria-current={active ? "page" : undefined}
                  title={studio ? label : undefined}
                  className={cn("flex h-10 items-center gap-3 rounded-md px-3 text-sm transition-colors", studio && "lg:justify-center lg:px-0", active ? "bg-accent text-white" : "text-white/75 hover:bg-white/8 hover:text-white")}
                >
                  <Icon className="size-[18px] shrink-0" />
                  <span className={cn(studio && "lg:sr-only")}>{label}</span>
                  {href === "/compare" && hydrated && count > 0 && <span className={cn("num ml-auto text-xs opacity-80", studio && "lg:hidden")}>{count}</span>}
                </Link>
              );
            })}
          </nav>
          <div className="p-2 lg:mt-auto">
            <button type="button" onClick={() => setTheme(theme === "dark" ? "light" : "dark")} className={cn("flex h-10 w-full items-center gap-3 rounded-md px-3 text-sm text-white/75 hover:bg-white/8 hover:text-white", studio && "lg:justify-center lg:px-0")}>
              {theme === "dark" ? <Sun className="size-[18px]" /> : <Moon className="size-[18px]" />}
              <span className={cn(studio && "lg:sr-only")}>{theme === "dark" ? "Light theme" : "Dark theme"}</span>
            </button>
          </div>
        </aside>
        <main id="main" className="min-w-0 flex-1">{hydrated ? children : <Loading />}</main>
      </div>
      <Toaster theme={theme} position="top-center" offset={64} toastOptions={{ style: { background: "var(--panel)", color: "var(--ink)", border: "1px solid var(--line-strong)" } }} />
    </Tooltip.Provider>
  );
}

function Brand({ compact }: { compact?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <svg viewBox="0 0 501 501" className="size-6" aria-hidden>
        <path d="M2 16H140L233 142L162 242Z" fill="#4a68ff" />
        <path d="M189 499L301 349L299 292L499 2H374L287 128L293 134L297 142.6L299.2 154.5L298.1 176.5L295.8 196L267.5 167.3L189 277.5Z" fill="#fff" />
      </svg>
      {!compact && <span className="font-display text-[15px] font-semibold tracking-tight">YESIR Spaces</span>}
    </span>
  );
}

function Loading() {
  return (
    <div className="p-4 lg:p-8" role="status" aria-label="Loading your properties">
      <div className="h-8 w-56 rounded-md bg-raised" />
      <div className="mt-6 grid gap-4 md:grid-cols-3">
        {[0, 1, 2].map((i) => <div key={i} className="h-64 rounded-xl bg-raised" />)}
      </div>
    </div>
  );
}

export function Page({ title, intro, actions, children }: { title: string; intro?: ReactNode; actions?: ReactNode; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-[1360px] p-4 lg:p-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <h1 className="text-[26px]">{title}</h1>
          {intro && <p className="mt-1 max-w-[70ch] text-muted">{intro}</p>}
        </div>
        {actions && <div className="no-print flex flex-wrap gap-2">{actions}</div>}
      </div>
      {children}
    </div>
  );
}

export function Empty({ title, text, action }: { title: string; text: string; action?: ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-line-strong px-6 py-12 text-center">
      <h2 className="text-lg">{title}</h2>
      <p className="mx-auto mt-1 max-w-[52ch] text-muted">{text}</p>
      {action && <div className="mt-4 flex justify-center gap-2">{action}</div>}
    </div>
  );
}
