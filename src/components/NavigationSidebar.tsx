import React from 'react';
import {
  Calendar,
  Briefcase,
  Clock,
  DollarSign,
  Hourglass,
  Database,
  CheckCircle2,
  Scale
} from 'lucide-react';
import { OFFICE_INFO } from '../db/dexieDb';

export type MainViewTab =
  | 'today'
  | 'files'
  | 'sessions'
  | 'finance'
  | 'deadlines'
  | 'database';

interface NavigationSidebarProps {
  activeTab: MainViewTab;
  onTabChange: (tab: MainViewTab) => void;
  todaySessionsCount: number;
  urgentDeadlinesCount: number;
}

export const NavigationSidebar: React.FC<NavigationSidebarProps> = ({
  activeTab,
  onTabChange,
  todaySessionsCount,
  urgentDeadlinesCount
}) => {
  const navItems = [
    {
      id: 'today' as MainViewTab,
      label: 'الرئيسية والرول',
      icon: Calendar,
      badge: todaySessionsCount > 0 ? `${todaySessionsCount}` : undefined,
      badgeColor: 'bg-[#D3AD6E] text-[#0B1A2A]'
    },
    {
      id: 'files' as MainViewTab,
      label: 'الملفات والقضايا',
      icon: Briefcase
    },
    {
      id: 'sessions' as MainViewTab,
      label: 'التقويم والجلسات',
      icon: Clock,
      badge: todaySessionsCount > 0 ? 'رول' : undefined,
      badgeColor: 'bg-[#1E344E] text-[#D3AD6E]'
    },
    {
      id: 'finance' as MainViewTab,
      label: 'المالية والأتعاب',
      icon: DollarSign
    },
    {
      id: 'deadlines' as MainViewTab,
      label: 'المواعيد والطعون',
      icon: Hourglass,
      badge: urgentDeadlinesCount > 0 ? `${urgentDeadlinesCount}` : undefined,
      badgeColor: 'bg-[#A6403A] text-white'
    },
    {
      id: 'database' as MainViewTab,
      label: 'المزامنة والبيانات',
      icon: Database
    }
  ];

  return (
    <aside className="w-52 bg-[#0B1A2A] text-white border-l border-[#1A2E44] flex flex-col justify-between shrink-0 select-none z-20 shadow-md">
      <div>
        {/* الشعار + اسم المكتب (موضع واحد فقط في التطبيق) */}
        <div className="px-3 pt-4 pb-3 border-b border-[#1A2E44] text-center">
          <img
            src={`${import.meta.env.BASE_URL}icons/qayd-logo.png`}
            alt="Qayd"
            className="w-24 h-auto mx-auto mb-2 select-none"
            draggable={false}
          />
          <div className="text-[0.6875rem] leading-relaxed text-[#A2B4C7] font-medium">
            نظام إدارة مكتب<br />جاد الرب للمحاماة
          </div>
        </div>

        <div className="px-3 pt-3 pb-1 text-[0.625rem] font-bold text-[#6C829B] uppercase tracking-wider">
          إدارة أعمال المكتب
        </div>

        {/* Navigation Items */}
        <nav className="flex flex-col space-y-0.5 px-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;

            return (
              <button
                key={item.id}
                onClick={() => onTabChange(item.id)}
                className={`
                  relative h-10 px-3 rounded flex items-center justify-between text-xs font-medium transition-all cursor-pointer
                  focus:outline-none
                  ${
                    isActive
                      ? 'bg-[#16273B] text-white font-bold shadow-xs'
                      : 'text-[#9AAEC2] hover:bg-[#122234] hover:text-white'
                  }
                `}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Icon
                    size={16}
                    className={`shrink-0 ${isActive ? 'text-[#D3AD6E]' : 'text-[#8CA0B5]'}`}
                  />
                  <span className="truncate">{item.label}</span>
                </div>

                {item.badge && (
                  <span
                    className={`text-[0.625rem] font-bold px-1.5 py-0.2 rounded-full tabular-nums shrink-0 ${
                      item.badgeColor || 'bg-[#1E344E] text-[#D3AD6E]'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}

                {/* Golden Role #2: Active Tab Indicator on the left edge facing content in RTL */}
                {isActive && (
                  <div
                    className="absolute left-0 top-1.5 bottom-1.5 w-[3px] bg-[#D3AD6E] rounded-r"
                    aria-hidden="true"
                    title="التبويب النشط"
                  />
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Practitioner Card at the bottom */}
      <div className="p-3 border-t border-[#1A2E44] bg-[#071320] text-xs">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded bg-[#16273B] text-[#D3AD6E] flex items-center justify-center border border-[#D3AD6E]/30 shrink-0">
            <Scale size={14} className="text-[#D3AD6E]" />
          </div>
          <div className="flex flex-col min-w-0">
            <span className="text-[0.6875rem] font-bold text-white truncate">
              {OFFICE_INFO.lawyerName}
            </span>
            <span className="text-[0.5625rem] text-[#8CA0B5] truncate">
              محامٍ بالنقض والدستورية
            </span>
          </div>
        </div>

        <div className="mt-2 pt-2 border-t border-[#1A2E44]/70 flex items-center justify-between text-[0.625rem] text-[#8CA0B5]">
          <span className="flex items-center gap-1">
            <CheckCircle2 size={11} className="text-emerald-400" />
            <span>محلي + سحابي</span>
          </span>
          <span className="text-emerald-400 font-mono font-semibold">جاهز</span>
        </div>
      </div>
    </aside>
  );
};
