import React, { useState, useEffect, useRef } from 'react';
import {
  Scale,
  Search,
  Plus,
  Bell,
  RefreshCw,
  FolderPlus,
  CalendarPlus,
  FileText,
  DollarSign,
  Hourglass,
  ChevronDown,
  Wrench,
  Download,
  Check
} from 'lucide-react';
import { OFFICE_INFO } from '../db/dexieDb';
import { SyncStatus } from '../db/supabaseClient';

interface TopbarProps {
  searchQuery: string;
  onSearchChange: (q: string) => void;
  syncStatus: SyncStatus;
  onTriggerSync: () => void;
  onOpenNewModal: (initialTab?: 'case' | 'service' | 'session' | 'deadline' | 'expense') => void;
  urgentAlertsCount: number;
  onOpenAlerts: () => void;
  onOpenToolkit: () => void;
}

export const Topbar: React.FC<TopbarProps> = ({
  searchQuery,
  onSearchChange,
  syncStatus,
  onTriggerSync,
  onOpenNewModal,
  urgentAlertsCount,
  onOpenAlerts,
  onOpenToolkit
}) => {
  const [isNewMenuOpen, setIsNewMenuOpen] = useState(false);
  const [isFontMenuOpen, setIsFontMenuOpen] = useState(false);
  const fontMenuRef = useRef<HTMLDivElement>(null);

  // Close menus when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (fontMenuRef.current && !fontMenuRef.current.contains(e.target as Node)) {
        setIsFontMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Live Hijri / Gregorian Arabic Date
  const now = new Date();
  const hr = now.getHours();
  const greeting = hr < 12 ? 'صباح الخير' : hr < 18 ? 'مساء الخير' : 'مساء النور';
  const dayName = now.toLocaleDateString('ar-EG', { weekday: 'long' });
  const gregDate = now.toLocaleDateString('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' });
  let hijriDate = '';
  try {
    const h = now.toLocaleDateString('ar-SA-u-ca-islamic', { day: 'numeric', month: 'long', year: 'numeric' });
    if (h && h !== gregDate) hijriDate = ' · ' + h.replace(/\s*هـ.*$/, '') + ' هـ';
  } catch (e) {
    // fallback
  }

  // Font Size Scaling (sm: 90%, md: 100%, lg: 115%, xl: 130%)
  const [fontScale, setFontScale] = useState<'sm' | 'md' | 'lg' | 'xl'>(() => {
    return (localStorage.getItem('qayd_font_scale') as any) || 'lg';
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-font-scale', fontScale);
    localStorage.setItem('qayd_font_scale', fontScale);
  }, [fontScale]);

  const fontLabels: Record<string, string> = {
    sm: '90%',
    md: '100%',
    lg: '115%',
    xl: '130%'
  };

  return (
    <header className="h-14 bg-[#0B1A2A] text-white border-b border-[#1A2E44] px-4 flex items-center justify-between gap-3 sticky top-0 z-40 select-none shadow-sm">
      {/* Zone 1: تحية + تاريخ (الشعار في أعلى القائمة الجانبية فقط، منعاً للتكرار) */}
      <div className="flex flex-col shrink-0 leading-tight min-w-[150px]">
        <span className="text-sm font-bold text-white">{greeting} أستاذ محمود</span>
        <span className="text-[0.625rem] text-[#A2B4C7] whitespace-nowrap">{dayName} {gregDate}{hijriDate}</span>
      </div>

      {/* Zone 2: Date + Live Search */}
      <div className="flex-1 max-w-lg mx-auto flex items-center gap-2.5">
        {/* Search bar */}
        <div className="relative flex-1">
          <Search
            size={14}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8CA0B5] pointer-events-none"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="بحث برقم الملف، الموكل، الخصم، رقم الدعوى، أو المحكمة... (Ctrl+K)"
            className="w-full h-8.5 pr-8 pl-14 text-xs bg-[#16273B] border border-[#2B405A] rounded text-white placeholder:text-[#6C829B] focus:outline-none focus:border-[#D3AD6E] focus:ring-1 focus:ring-[#D3AD6E] transition-all"
          />
          <kbd className="absolute left-2 top-1/2 -translate-y-1/2 text-[0.5625rem] bg-[#0B1A2A] text-[#8CA0B5] border border-[#2B405A] px-1 py-0.5 rounded font-mono">
            Ctrl+K
          </kbd>
        </div>
      </div>

      {/* Zone 3: Compact Controls (Font Popover, Sleek Tools, Alerts, Sync, + جديد) */}
      <div className="flex items-center gap-1.5 shrink-0">
        {/* Compressed Font Zoom Controller with Dropdown Popover */}
        <div className="relative" ref={fontMenuRef}>
          <button
            onClick={() => setIsFontMenuOpen(!isFontMenuOpen)}
            className="h-8 px-2 flex items-center gap-1 text-[0.6875rem] font-mono font-bold text-[#D3AD6E] bg-[#16273B] border border-[#2B405A] hover:border-[#D3AD6E] rounded transition-all cursor-pointer shadow-xs"
            title="تكبير وتصغير حجم الخط (انقر لفتح شريط التكبير)"
          >
            <span>{fontLabels[fontScale]}</span>
            <ChevronDown size={11} className={`transition-transform duration-150 ${isFontMenuOpen ? 'rotate-180' : ''}`} />
          </button>

          {isFontMenuOpen && (
            <div className="absolute left-0 top-full mt-1.5 w-48 bg-[#0B1A2A] border border-[#2B405A] rounded shadow-xl p-2.5 z-50 text-xs animate-in zoom-in-95 duration-100">
              <div className="text-[0.625rem] font-bold text-[#8CA0B5] pb-1.5 border-b border-[#1A2E44] flex items-center justify-between">
                <span>حجم خطوط التطبيق</span>
                <span className="font-mono text-[#D3AD6E]">{fontLabels[fontScale]}</span>
              </div>

              {/* Preset buttons */}
              <div className="grid grid-cols-4 gap-1 py-2">
                {(['sm', 'md', 'lg', 'xl'] as const).map((scale) => (
                  <button
                    key={scale}
                    onClick={() => {
                      setFontScale(scale);
                      setIsFontMenuOpen(false);
                    }}
                    className={`py-1 text-[0.625rem] font-mono font-bold rounded transition-colors cursor-pointer ${
                      fontScale === scale
                        ? 'bg-[#D3AD6E] text-[#0B1A2A]'
                        : 'bg-[#16273B] text-[#A2B4C7] hover:bg-[#1E344E] hover:text-white'
                    }`}
                  >
                    {fontLabels[scale]}
                  </button>
                ))}
              </div>

              {/* Step buttons */}
              <div className="flex items-center justify-between gap-1 pt-1.5 border-t border-[#1A2E44]">
                <button
                  onClick={() => {
                    if (fontScale === 'xl') setFontScale('lg');
                    else if (fontScale === 'lg') setFontScale('md');
                    else if (fontScale === 'md') setFontScale('sm');
                  }}
                  disabled={fontScale === 'sm'}
                  className="flex-1 py-1 text-center bg-[#16273B] hover:bg-[#1E344E] disabled:opacity-30 disabled:cursor-not-allowed text-[#A2B4C7] rounded text-[0.6875rem] font-bold cursor-pointer"
                >
                  A- أصغر
                </button>
                <button
                  onClick={() => {
                    if (fontScale === 'sm') setFontScale('md');
                    else if (fontScale === 'md') setFontScale('lg');
                    else if (fontScale === 'lg') setFontScale('xl');
                  }}
                  disabled={fontScale === 'xl'}
                  className="flex-1 py-1 text-center bg-[#16273B] hover:bg-[#1E344E] disabled:opacity-30 disabled:cursor-not-allowed text-[#A2B4C7] rounded text-[0.6875rem] font-bold cursor-pointer"
                >
                  A+ أكبر
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Compact Office Toolkit Button (المكتب: أتعاب + واتساب) */}
        <button
          onClick={onOpenToolkit}
          className="h-8 px-2.5 flex items-center gap-1.5 text-xs font-semibold rounded bg-[#16273B] border border-[#2B405A] hover:border-[#D3AD6E] text-[#D3AD6E] hover:bg-[#1E344E] transition-all cursor-pointer shadow-xs"
          title="أدوات المكتب: حاسبة الأتعاب، تفريغ واتساب، وحاسبة المواعيد"
        >
          <Wrench size={13} className="text-[#D3AD6E]" />
          <span className="text-xs">الأدوات</span>
        </button>

        {/* Notifications / Alerts Bell */}
        <button
          onClick={onOpenAlerts}
          className="relative w-8 h-8 flex items-center justify-center rounded bg-[#16273B] border border-[#2B405A] hover:bg-[#1E344E] text-[#A2B4C7] hover:text-white transition-colors cursor-pointer"
          title="مركز المواعيد والمهل والتحذيرات"
        >
          <Bell size={15} />
          {urgentAlertsCount > 0 && (
            <span className="absolute -top-1 -right-1 min-w-[16px] h-[16px] bg-[#A6403A] text-white text-[0.5625rem] font-bold rounded-full flex items-center justify-center px-0.5 border-2 border-[#0B1A2A] tabular-nums animate-pulse">
              {urgentAlertsCount}
            </span>
          )}
        </button>

        {/* Supabase Live Sync Chip */}
        <button
          onClick={onTriggerSync}
          disabled={syncStatus.isSyncing}
          className="h-8 px-2 hidden sm:flex items-center gap-1 text-[0.625rem] font-medium rounded bg-[#16273B] border border-[#2B405A] hover:border-[#D3AD6E]/40 text-[#A2B4C7] hover:text-white transition-all cursor-pointer"
          title="حالة المزامنة السحابية وقاعدة البيانات المحلية"
        >
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              syncStatus.isSyncing
                ? 'bg-[#EAB308] animate-ping'
                : syncStatus.isOnline
                ? 'bg-[#22C55E]'
                : 'bg-[#EF4444]'
            }`}
          />
          <RefreshCw
            size={11}
            className={`${syncStatus.isSyncing ? 'animate-spin text-[#D3AD6E]' : ''}`}
          />
          <span className="tabular-nums">
            {syncStatus.isSyncing
              ? 'مزامنة...'
              : syncStatus.pendingCount > 0
              ? `معلق (${syncStatus.pendingCount})`
              : 'متزامن'}
          </span>
        </button>

        {/* Primary "+ جديد" Golden Action with Dropdown (Golden Role #3) */}
        <div className="relative">
          <button
            onClick={() => setIsNewMenuOpen(!isNewMenuOpen)}
            className="h-8 px-3 rounded font-bold text-xs text-[#0B1A2A] bg-[#D3AD6E] hover:bg-[#dfb97d] active:bg-[#c49b57] transition-all flex items-center gap-1 shadow-xs cursor-pointer"
          >
            <Plus size={14} strokeWidth={2.5} />
            <span>جديد</span>
            <ChevronDown size={12} className={`transition-transform duration-150 ${isNewMenuOpen ? 'rotate-180' : ''}`} />
          </button>

          {isNewMenuOpen && (
            <div
              className="absolute left-0 top-full mt-1.5 w-52 bg-[#0B1A2A] border border-[#2B405A] rounded shadow-xl py-1 z-50 text-xs animate-in zoom-in-95 duration-100"
              role="menu"
            >
              <button
                onClick={() => {
                  setIsNewMenuOpen(false);
                  onOpenNewModal('case');
                }}
                className="w-full px-3.5 py-2 text-right text-white hover:bg-[#16273B] flex items-center gap-2 cursor-pointer transition-colors"
              >
                <FolderPlus size={14} className="text-[#D3AD6E]" />
                <div>
                  <div className="font-bold">قيد ملف قضية جديدة</div>
                  <div className="text-[0.625rem] text-[#8CA0B5]">مدني، تجاري، جنائي، مجلس دولة</div>
                </div>
              </button>

              <button
                onClick={() => {
                  setIsNewMenuOpen(false);
                  onOpenNewModal('service');
                }}
                className="w-full px-3.5 py-2 text-right text-white hover:bg-[#16273B] flex items-center gap-2 cursor-pointer transition-colors"
              >
                <FileText size={14} className="text-[#D3AD6E]" />
                <div>
                  <div className="font-bold">ملف استشارة أو عمل إداري</div>
                  <div className="text-[0.625rem] text-[#8CA0B5]">صياغة عقد، شهر عقاري، توثيق</div>
                </div>
              </button>

              <button
                onClick={() => {
                  setIsNewMenuOpen(false);
                  onOpenNewModal('session');
                }}
                className="w-full px-3.5 py-2 text-right text-white hover:bg-[#16273B] flex items-center gap-2 cursor-pointer transition-colors"
              >
                <CalendarPlus size={14} className="text-[#D3AD6E]" />
                <div>
                  <div className="font-bold">إدراج جلسة برول المحكمة</div>
                  <div className="text-[0.625rem] text-[#8CA0B5]">تأجيل، مرافعة، تقرير خبير</div>
                </div>
              </button>

              <button
                onClick={() => {
                  setIsNewMenuOpen(false);
                  onOpenNewModal('deadline');
                }}
                className="w-full px-3.5 py-2 text-right text-white hover:bg-[#16273B] flex items-center gap-2 cursor-pointer transition-colors"
              >
                <Hourglass size={14} className="text-[#D3AD6E]" />
                <div>
                  <div className="font-bold">ميعاد طعن أو إجراء قانوني</div>
                  <div className="text-[0.625rem] text-[#8CA0B5]">استئناف، نقض، تجديد شطب</div>
                </div>
              </button>

              <button
                onClick={() => {
                  setIsNewMenuOpen(false);
                  onOpenNewModal('expense');
                }}
                className="w-full px-3.5 py-2 text-right text-white hover:bg-[#16273B] flex items-center gap-2 cursor-pointer transition-colors border-t border-[#1A2E44] mt-1"
              >
                <DollarSign size={14} className="text-[#D3AD6E]" />
                <div>
                  <div className="font-bold">سند قبض أتعاب أو مصروفات</div>
                  <div className="text-[0.625rem] text-[#8CA0B5]">إيصال توريد نقدية للمكتب</div>
                </div>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
