'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  TrendingUp,
  Briefcase,
  FileBarChart2,
  Database,
  FileText,
} from 'lucide-react';

interface EquityResearchTabsProps {
  rightSlot?: React.ReactNode;
}

export function EquityResearchTabs({ rightSlot }: EquityResearchTabsProps) {
  const pathname = usePathname();

  const tabs = [
    {
      href: '/employee/equity-research-work/performance',
      label: 'Price & Return Tracker',
      icon: TrendingUp,
      accent: 'emerald',
      badge: 'LIVE',
    },
    {
      href: '/employee/equity-research-work/portfolio',
      label: 'Equity Research Tracker',
      icon: Briefcase,
      accent: 'blue',
    },
    {
      href: '/employee/equity-research-work',
      label: 'Generate Research Report',
      icon: FileBarChart2,
      accent: 'violet',
    },
    {
      href: '/employee/equity-research-work/reports',
      label: 'Saved Reports Hub',
      icon: Database,
      accent: 'amber',
    },
    {
      href: '/employee/equity-research-work/report',
      label: 'Dossier Preview',
      icon: FileText,
      accent: 'slate',
    },
    {
      href: '/employee/equity-research-work/clients',
      label: 'Client Folders',
      icon: Briefcase,
      accent: 'blue',
    },
    {
      href: '/employee/equity-research-work/portfolio-report',
      label: 'Client Portfolio Report',
      icon: FileBarChart2,
      accent: 'emerald',
    },
  ];

  return (
    <div className="space-y-3 print:hidden">
      <div className="flex items-center gap-1.5 overflow-x-auto p-1.5 bg-slate-100/90 dark:bg-slate-800/90 backdrop-blur-md rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs">
        {tabs.map((tab) => {
          const active = pathname === tab.href;
          const Icon = tab.icon;
          const activeClass =
            tab.accent === 'emerald'
              ? 'bg-white dark:bg-slate-700 text-emerald-600 dark:text-emerald-400 shadow-sm border border-emerald-500/25'
              : tab.accent === 'blue'
              ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-sm border border-blue-500/25'
              : tab.accent === 'amber'
              ? 'bg-white dark:bg-slate-700 text-amber-600 dark:text-amber-400 shadow-sm border border-amber-500/25'
              : 'bg-white dark:bg-slate-700 text-violet-600 dark:text-violet-400 shadow-sm border border-violet-500/25';

          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition whitespace-nowrap shrink-0 ${
                active
                  ? activeClass
                  : 'text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-700/60'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{tab.label}</span>
              {tab.badge && (
                <span className="px-1.5 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-950/80 text-[10px] text-emerald-700 dark:text-emerald-300 font-extrabold">
                  {tab.badge}
                </span>
              )}
            </Link>
          );
        })}
      </div>
      {rightSlot && <div className="flex items-center justify-end gap-2 flex-wrap">{rightSlot}</div>}
    </div>
  );
}
