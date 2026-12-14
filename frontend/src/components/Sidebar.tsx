import {
  BarChart3,
  FileSpreadsheet,
  GitCompare,
  Home,
  Layers,
  Menu,
  MessageSquareText,
  ShieldAlert,
  Upload,
  X,
} from 'lucide-react';
import type { PageId } from '../types';

interface SidebarProps {
  activePage: PageId;
  onNavigate: (page: PageId) => void;
  mobileOpen: boolean;
  onToggleMobile: () => void;
}

const NAV_ITEMS: Array<{ id: PageId; label: string; icon: typeof Home }> = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'dashboard', label: 'Dashboard', icon: BarChart3 },
  { id: 'upload', label: 'Upload Reviews', icon: Upload },
  { id: 'sentiment', label: 'Sentiment Analysis', icon: MessageSquareText },
  { id: 'aspects', label: 'Aspect-Based Analysis', icon: Layers },
  { id: 'fake-detection', label: 'Fake Review Detection', icon: ShieldAlert },
  { id: 'compare', label: 'Product Comparison', icon: GitCompare },
  { id: 'reports', label: 'Reports', icon: FileSpreadsheet },
];

export function Sidebar({ activePage, onNavigate, mobileOpen, onToggleMobile }: SidebarProps) {
  const navContent = (
    <div className="flex h-full flex-col bg-[#0B192C] text-slate-100 select-none">
      <div className="flex items-center justify-between px-6 py-5 border-b border-slate-800/80">
        <button
          type="button"
          onClick={() => {
            onNavigate('home');
            if (mobileOpen) onToggleMobile();
          }}
          className="text-left font-display text-lg font-bold tracking-tight text-white whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 rounded"
        >
          AspectGuard AI
        </button>
        <button
          type="button"
          onClick={onToggleMobile}
          aria-label="Close navigation menu"
          className="lg:hidden p-1.5 text-slate-300 hover:text-white rounded-md"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto" aria-label="Primary Workspace Navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activePage === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onNavigate(item.id);
                if (mobileOpen) onToggleMobile();
              }}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 ${
                active
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="px-6 py-4 border-t border-slate-800/80 text-xs text-slate-400 leading-relaxed">
        <p className="font-medium text-slate-300">ABSA &amp; Fake Review Suite</p>
        <p className="mt-0.5">SQLite · Scikit-Learn Pipeline</p>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 border-r border-slate-200 bg-[#0B192C] min-h-screen">
        <div className="sticky top-0 h-screen">{navContent}</div>
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={onToggleMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 w-64 max-w-[80vw] h-full shadow-xl">{navContent}</div>
        </div>
      )}
    </>
  );
}

export function MobileTopToggle({ onOpen }: { onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label="Open navigation menu"
      className="lg:hidden inline-flex items-center justify-center p-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
    >
      <Menu className="h-5 w-5" />
    </button>
  );
}
