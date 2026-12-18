'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LayoutDashboard, Compass, Layers, ShieldCheck } from 'lucide-react';

export default function Sidebar() {
  const pathname = usePathname();

  const links = [
    { href: '/', label: 'Overview', icon: LayoutDashboard },
    { href: '/discovery', label: 'Discovery', icon: Compass },
    { href: '/pipeline', label: 'Pipeline', icon: Layers },
  ];

  const currentTitle =
    pathname === '/' ? 'Overview' : pathname === '/discovery' ? 'Discovery' : 'Pipeline';

  return (
    <>
      {/* MOBILE TOP APP BAR */}
      <header className="md:hidden fixed top-0 left-0 right-0 h-14 bg-[#070709]/90 backdrop-blur-2xl border-b border-white/[0.08] px-4 flex items-center justify-between z-40 select-none">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-white to-neutral-200 flex items-center justify-center shadow-[0_0_15px_rgba(255,255,255,0.15)] shrink-0">
            <span className="text-black font-extrabold text-[12px] tracking-tight">OS</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-white tracking-wider uppercase">Omni-System</span>
            <span className="text-neutral-600 text-xs" aria-hidden="true">/</span>
            <span className="text-[11px] font-semibold text-blue-400">{currentTitle}</span>
          </div>
        </Link>

        <span className="flex items-center gap-1.5 text-[10px] text-emerald-400 font-medium bg-emerald-500/10 px-2.5 py-1 rounded-full border border-emerald-500/20">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
          <span>Live</span>
        </span>
      </header>

      {/* MOBILE BOTTOM NAVIGATION BAR */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 h-16 bg-[#09090c]/95 backdrop-blur-2xl border-t border-white/[0.1] flex items-center justify-around z-40 px-3 pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-[0_-10px_35px_rgba(0,0,0,0.8)] select-none"
        aria-label="Mobile Navigation"
      >
        {links.map((link) => {
          const isActive = pathname === link.href;
          const Icon = link.icon;

          return (
            <Link
              key={link.href}
              href={link.href}
              aria-current={isActive ? 'page' : undefined}
              className={`flex-1 min-h-[48px] py-1 flex flex-col items-center justify-center gap-1 rounded-xl transition-all active:scale-95 duration-150 ${
                isActive ? 'text-white' : 'text-neutral-400 hover:text-neutral-200'
              }`}
            >
              <div
                className={`relative px-3.5 py-1 rounded-full transition-all duration-200 ${
                  isActive
                    ? 'bg-blue-500/20 text-blue-400 border border-blue-500/40 shadow-[0_0_14px_rgba(59,130,246,0.35)]'
                    : 'text-neutral-400'
                }`}
              >
                <Icon size={19} />
              </div>
              <span
                className={`text-[10px] tracking-tight transition-colors ${
                  isActive ? 'text-white font-bold' : 'text-neutral-400 font-medium'
                }`}
              >
                {link.label}
              </span>
            </Link>
          );
        })}
      </nav>

      {/* DESKTOP SIDEBAR */}
      <aside className="hidden md:flex md:static h-screen w-60 flex-shrink-0 bg-[#08080b]/95 border-r border-white/[0.08] p-4 flex-col z-30 select-none">
        <Link href="/" className="flex items-center gap-2.5 mb-8 px-2 pt-1 group">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-white to-neutral-200 flex items-center justify-center shadow-[0_0_14px_rgba(255,255,255,0.12)] group-hover:scale-105 transition-transform">
            <span className="text-black font-extrabold text-xs tracking-tight">OS</span>
          </div>
          <span className="text-xs font-bold text-neutral-100 tracking-wider uppercase">Omni-System</span>
        </Link>

        <div className="px-2 mb-2.5">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-neutral-400">Workspace</span>
        </div>

        <nav className="flex-1 space-y-1" aria-label="Primary Navigation">
          {links.map((link) => {
            const isActive = pathname === link.href;
            const Icon = link.icon;

            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={isActive ? 'page' : undefined}
                className={`flex items-center justify-between px-3 py-2.5 text-xs font-medium rounded-lg transition-all ${
                  isActive
                    ? 'text-white bg-white/[0.09] border border-white/[0.12] shadow-sm'
                    : 'text-neutral-400 hover:text-neutral-100 hover:bg-white/[0.04] border border-transparent'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Icon size={15} className={isActive ? 'text-blue-400' : 'text-neutral-400'} />
                  <span>{link.label}</span>
                </div>
                {isActive && <span className="w-1.5 h-1.5 rounded-full bg-blue-400 shadow-[0_0_8px_rgba(96,165,250,0.8)]" />}
              </Link>
            );
          })}
        </nav>

        <div className="pt-4 border-t border-white/[0.08] space-y-2">
          <div className="px-3 py-2 rounded-lg bg-white/[0.03] border border-white/[0.07] flex items-center justify-between">
            <span className="text-[11px] text-neutral-300 font-medium">Scraper Watchdog</span>
            <span className="text-[10px] font-semibold text-emerald-400 flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              Active
            </span>
          </div>
          <div className="px-3 py-1 text-[10px] text-neutral-400 flex items-center gap-1.5">
            <ShieldCheck size={12} className="text-blue-400 shrink-0" />
            <span>Cloud DB &amp; Live Sync</span>
          </div>
        </div>
      </aside>
    </>
  );
}
