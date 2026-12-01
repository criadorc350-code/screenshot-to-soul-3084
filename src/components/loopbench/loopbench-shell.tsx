import { useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import {
  Activity,
  AlertTriangle,
  BarChart3,
  BookOpenCheck,
  Bot,
  ChevronRight,
  CircleHelp,
  Database,
  FileText,
  FlaskConical,
  Gauge,
  Layers3,
  Menu,
  Settings2,
  Waypoints,
  X,
} from "lucide-react";

export type LoopBenchPage =
  | "overview"
  | "benchmarks"
  | "agents"
  | "trajectories"
  | "failure-analysis"
  | "training-lab"
  | "evaluation"
  | "reports"
  | "settings";

type LoopBenchPath =
  | "/"
  | "/benchmarks"
  | "/agents"
  | "/trajectories"
  | "/failure-analysis"
  | "/training-lab"
  | "/evaluation"
  | "/reports"
  | "/settings";

type NavigationItem = {
  label: string;
  to: LoopBenchPath;
  page: LoopBenchPage;
  icon: typeof Gauge;
};

const navigationGroups: { label: string; items: NavigationItem[] }[] = [
  {
    label: "Evaluation",
    items: [
      { label: "Overview", to: "/", page: "overview", icon: Gauge },
      { label: "Benchmarks", to: "/benchmarks", page: "benchmarks", icon: Layers3 },
      { label: "Agents", to: "/agents", page: "agents", icon: Bot },
      { label: "Trajectories", to: "/trajectories", page: "trajectories", icon: Waypoints },
    ],
  },
  {
    label: "Improvement",
    items: [
      { label: "Failure Analysis", to: "/failure-analysis", page: "failure-analysis", icon: AlertTriangle },
      { label: "Training Lab", to: "/training-lab", page: "training-lab", icon: FlaskConical },
      { label: "Evaluation", to: "/evaluation", page: "evaluation", icon: BarChart3 },
      { label: "Reports", to: "/reports", page: "reports", icon: FileText },
    ],
  },
  {
    label: "Workspace",
    items: [{ label: "Settings", to: "/settings", page: "settings", icon: Settings2 }],
  },
];

function getNavigationLabel(page: LoopBenchPage) {
  for (const group of navigationGroups) {
    const item = group.items.find((candidate) => candidate.page === page);
    if (item) return item.label;
  }
  return "";
}

function DemoPill() {
  return (
    <span className="lb-demo-pill">
      <span className="lb-demo-dot" />
      Demo mode
    </span>
  );
}

function Brand() {
  return (
    <div className="lb-brand">
      <div className="lb-brand-mark" aria-hidden="true">
        <Activity size={19} strokeWidth={2.2} />
      </div>
      <div>
        <div className="lb-brand-name">LoopBench</div>
        <div className="lb-brand-subtitle">AGENT EVALUATION</div>
      </div>
    </div>
  );
}

function NavLinks({ activePage, onNavigate }: { activePage: LoopBenchPage; onNavigate?: () => void }) {
  return (
    <nav className="lb-nav" aria-label="Main navigation">
      {navigationGroups.map((group) => (
        <div key={group.label}>
          <div className="lb-nav-label">{group.label}</div>
          <div className="flex flex-col gap-1">
            {group.items.map((item) => {
              const Icon = item.icon;
              const active = activePage === item.page;
              return (
                <Link
                  key={item.page}
                  to={item.to}
                  data-active={active}
                  aria-current={active ? "page" : undefined}
                  className="lb-nav-link"
                  onClick={onNavigate}
                >
                  <Icon size={16} strokeWidth={1.8} />
                  <span>{item.label}</span>
                  {active ? <ChevronRight className="ml-auto" size={14} /> : null}
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );
}

export function LoopBenchShell({
  activePage,
  children,
}: {
  activePage: LoopBenchPage;
  children: ReactNode;
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="lb-shell">
      <aside className="lb-sidebar" aria-label="LoopBench workspace">
        <Link to="/" aria-label="LoopBench overview" className="no-underline">
          <Brand />
        </Link>
        <NavLinks activePage={activePage} />
        <div className="lb-sidebar-bottom">
          <div className="flex items-center gap-3 rounded-md border border-border bg-surface px-3 py-3">
            <div className="grid size-8 shrink-0 place-items-center rounded-sm bg-accent text-primary">
              <Database size={15} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-xs font-medium text-foreground">Research workspace</div>
              <div className="mt-1 truncate font-mono text-[10px] text-muted-foreground">Demo records</div>
            </div>
            <CircleHelp className="shrink-0 text-muted-foreground" size={14} aria-hidden="true" />
          </div>
        </div>
      </aside>

      <div className="lb-main">
        <header className="lb-topbar">
          <div className="lb-topbar-left">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="lb-icon-button lb-mobile-menu"
              aria-label="Open navigation menu"
              onClick={() => setMobileMenuOpen(true)}
            >
              <Menu size={17} />
            </Button>
            <span className="lb-breadcrumb">Workspace</span>
            <ChevronRight size={13} className="text-muted-foreground" aria-hidden="true" />
            <span className="text-xs font-medium text-foreground">
              {getNavigationLabel(activePage)}
            </span>
          </div>
          <div className="lb-topbar-right">
            <DemoPill />
            <div className="hidden items-center gap-2 border-l border-border pl-3 sm:flex">
              <span className="size-2 rounded-full bg-warning" />
              <span className="font-mono text-[10px] text-muted-foreground">Trainer not connected</span>
            </div>
          </div>
        </header>
        <main className="lb-content">{children}</main>
      </div>

      <div className="lb-mobile-nav" data-open={mobileMenuOpen} aria-hidden={!mobileMenuOpen}>
        {mobileMenuOpen ? (
          <>
            <div className="lb-mobile-nav-header">
              <Link to="/" onClick={() => setMobileMenuOpen(false)} className="no-underline">
                <Brand />
              </Link>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="lb-icon-button"
                aria-label="Close navigation menu"
                onClick={() => setMobileMenuOpen(false)}
              >
                <X size={17} />
              </Button>
            </div>
            <NavLinks activePage={activePage} onNavigate={() => setMobileMenuOpen(false)} />
            <div className="mt-auto px-2 pb-4">
              <DemoPill />
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}