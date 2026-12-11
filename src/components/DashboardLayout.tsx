import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Menu, X, LogOut, Home } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { formatRoleLabel, formatStatusLabel } from '../types/foodbridge';

export interface SidebarNavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badgeCount?: number;
}

export type SidebarTheme = 'forest' | 'cream' | 'white' | 'charcoal' | 'command';

interface DashboardLayoutProps {
  theme: SidebarTheme;
  workspaceTitle: string;
  navItems: SidebarNavItem[];
  activeTab: string;
  onSelectTab: (id: string) => void;
  headerAction?: React.ReactNode;
  children: React.ReactNode;
}

const THEME_STYLES: Record<
  SidebarTheme,
  {
    aside: string;
    brand: string;
    divider: string;
    itemIdle: string;
    itemActive: string;
    metaText: string;
  }
> = {
  forest: {
    aside: 'bg-[#13452E] text-white border-r border-white/10',
    brand: 'text-white',
    divider: 'border-white/12',
    itemIdle: 'text-white/75 hover:text-white hover:bg-white/8',
    itemActive: 'bg-white text-[#13452E] font-semibold',
    metaText: 'text-white/65',
  },
  cream: {
    aside: 'bg-[#F4EFE4] text-[#1E2421] border-r border-[#1E2421]/10',
    brand: 'text-[#D96B27]',
    divider: 'border-[#1E2421]/10',
    itemIdle: 'text-[#5A6560] hover:text-[#1E2421] hover:bg-white/70',
    itemActive: 'bg-[#D96B27] text-white font-semibold',
    metaText: 'text-[#5A6560]',
  },
  white: {
    aside: 'bg-white text-[#1E2421] border-r border-[#1E2421]/10',
    brand: 'text-[#1B5E3F]',
    divider: 'border-[#1E2421]/10',
    itemIdle: 'text-[#5A6560] hover:text-[#1B5E3F] hover:bg-[#FAF7F0]',
    itemActive: 'bg-[#1B5E3F] text-white font-semibold',
    metaText: 'text-[#5A6560]',
  },
  charcoal: {
    aside: 'bg-[#1E2421] text-white border-r border-white/10',
    brand: 'text-[#F59E0B]',
    divider: 'border-white/10',
    itemIdle: 'text-white/70 hover:text-white hover:bg-white/8',
    itemActive: 'bg-[#D96B27] text-white font-semibold',
    metaText: 'text-white/60',
  },
  command: {
    aside: 'bg-[#0F291E] text-white border-r border-white/10',
    brand: 'text-white',
    divider: 'border-white/10',
    itemIdle: 'text-white/70 hover:text-white hover:bg-white/8',
    itemActive: 'bg-[#1B5E3F] text-white font-semibold',
    metaText: 'text-white/60',
  },
};

export const DashboardLayout: React.FC<DashboardLayoutProps> = ({
  theme,
  workspaceTitle,
  navItems,
  activeTab,
  onSelectTab,
  headerAction,
  children,
}) => {
  const { profile, signOut } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const styles = THEME_STYLES[theme];

  const activeNav = navItems.find((n) => n.id === activeTab);

  const handleLogout = async () => {
    await signOut();
    navigate('/');
  };

  const sidebarContent = (
    <div className="h-full flex flex-col">
      <div className={`px-5 h-16 flex items-center justify-between border-b ${styles.divider}`}>
        <Link
          to="/"
          className={`text-lg font-bold tracking-tight font-display whitespace-nowrap ${styles.brand}`}
        >
          FoodBridge
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          aria-label="Close sidebar"
          className="lg:hidden p-1.5 rounded-md opacity-80 hover:opacity-100"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className={`px-5 py-4 border-b ${styles.divider}`}>
        <p className="text-sm font-semibold truncate">
          {profile?.organizationName || profile?.displayName || 'FoodBridge Member'}
        </p>
        <p className={`text-xs mt-0.5 truncate ${styles.metaText}`}>
          {profile ? formatRoleLabel(profile.role) : workspaceTitle}
        </p>
        {profile && (
          <p className={`text-[11px] font-mono mt-1 ${styles.metaText}`}>
            Status: {formatStatusLabel(profile.accountStatus)}
          </p>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto p-3 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = item.id === activeTab;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectTab(item.id);
                setMobileOpen(false);
              }}
              className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-lg text-sm transition-colors cursor-pointer text-left ${
                active ? styles.itemActive : styles.itemIdle
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </span>
              {typeof item.badgeCount === 'number' && item.badgeCount > 0 && (
                <span className="text-[11px] font-mono tabular-nums px-1.5 py-0.5 rounded bg-[#D96B27] text-white shrink-0">
                  {item.badgeCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className={`p-3 border-t ${styles.divider} space-y-1`}>
        <Link
          to="/"
          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs transition-colors ${styles.itemIdle}`}
        >
          <Home className="w-4 h-4 shrink-0" />
          Public Website
        </Link>
        <button
          type="button"
          onClick={handleLogout}
          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs transition-colors cursor-pointer ${styles.itemIdle}`}
        >
          <LogOut className="w-4 h-4 shrink-0" />
          Logout
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#FAF7F0] text-[#1E2421] flex">
      {/* Desktop Sidebar */}
      <aside className={`hidden lg:block w-64 shrink-0 sticky top-0 h-screen ${styles.aside}`}>
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div className={`w-72 max-w-[85vw] h-full ${styles.aside}`}>{sidebarContent}</div>
          <button
            type="button"
            aria-label="Close overlay"
            onClick={() => setMobileOpen(false)}
            className="flex-1 bg-black/50"
          />
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 bg-white border-b border-[#1E2421]/10 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open sidebar navigation"
              className="lg:hidden p-2 rounded-lg text-[#1E2421] hover:bg-[#FAF7F0]"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <p className="text-xs text-[#5A6560] truncate">
                {workspaceTitle} / <span className="text-[#1E2421] font-medium">{activeNav?.label}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">{headerAction}</div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1400px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
};
