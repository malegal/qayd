import React, { useState } from 'react';
import { LegalFile, CaseStage, FeeRecord, CaseParty } from '../db/dexieDb';
import { Badge } from '../components/Badge';
import { ClientsDirectoryView } from './ClientsDirectoryView';
import {
  Briefcase,
  Search,
  Filter,
  Eye,
  Archive,
  FolderOpen,
  Calendar,
  Layers,
  ArrowUpRight,
  Printer,
  Table as TableIcon,
  LayoutGrid,
  Users
} from 'lucide-react';

interface MasterFilesViewProps {
  files: LegalFile[];
  cases: CaseStage[];
  fees: FeeRecord[];
  parties?: CaseParty[];
  searchQuery: string;
  onSelectFile: (fileId: string) => void;
  onOpenNewCase: () => void;
  onOpenPrintPack: (fileId: string) => void;
}

export const MasterFilesView: React.FC<MasterFilesViewProps> = ({
  files,
  cases,
  fees,
  parties = [],
  searchQuery,
  onSelectFile,
  onOpenNewCase,
  onOpenPrintPack
}) => {
  const [moduleMode, setModuleMode] = useState<'files' | 'clients'>('files');
  const [activeSegment, setActiveSegment] = useState<'active' | 'archive' | 'service'>('active');
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');

  // Filter files
  const filteredFiles = files.filter((f) => {
    // Segment check
    if (activeSegment === 'active' && f.status === 'archived') return false;
    if (activeSegment === 'archive' && f.status !== 'archived') return false;
    if (activeSegment === 'service' && f.file_category !== 'professional') return false;

    // Category check
    if (selectedCategory !== 'all' && f.file_type !== selectedCategory) return false;

    // Search query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchedCases = cases.filter((c) => c.legal_file_id === f.id);
      const caseNums = matchedCases.map((c) => (c.case_number || '').toLowerCase()).join(' ');
      const courts = matchedCases.map((c) => (c.court_name || '').toLowerCase()).join(' ');

      const inTitle = (f.title || '').toLowerCase().includes(q);
      const inCode = (f.file_code || '').toLowerCase().includes(q);
      const inClient = (f.client_name || '').toLowerCase().includes(q);
      const inOpponent = (f.opponent_name || '').toLowerCase().includes(q);

      return inTitle || inCode || inClient || inOpponent || caseNums.includes(q) || courts.includes(q);
    }

    return true;
  });

  const getStatusBadge = (status: LegalFile['status']) => {
    switch (status) {
      case 'in_progress':
        return <Badge variant="info">قيد النظر والعمل</Badge>;
      case 'needs_action':
        return <Badge variant="danger">⚠ يحتاج إجراء</Badge>;
      case 'submitting':
        return <Badge variant="warning">قيد الرفع والقيد</Badge>;
      case 'completed':
        return <Badge variant="success">صدر حكم / منجز</Badge>;
      case 'on_hold':
        return <Badge variant="neutral">موقوف مؤقتًا</Badge>;
      case 'archived':
        return <Badge variant="neutral">مؤرشف</Badge>;
      default:
        return <Badge variant="neutral">جديد</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      {/* Title & Golden Role #4 */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-1 border-b border-[#E5E1D8]">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0B1A2A]">
            الملفات والقضايا
          </h1>
          {/* Golden Role #4 */}
          <div
            className="w-[40px] h-[3px] bg-[#D3AD6E] mt-1.5"
            title="خط عنوان الصفحة (الدور الذهبي الرابع)"
            aria-hidden="true"
          />
          <p className="text-xs text-[#5A6472] mt-2">
            ملف رئيسي موحد لكل موكل وقضية مع تتبع تسلسل درجات التقاضي (قيد ← أول درجة ← استئناف ← نقض)
          </p>
        </div>

        {/* Sub-module Switcher: Cases vs Clients */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-[#FAF8F3] border border-[#D5D0C5] rounded">
            <button
              onClick={() => setModuleMode('files')}
              className={`px-3 py-1.5 text-xs font-bold rounded flex items-center gap-1.5 transition-all cursor-pointer ${
                moduleMode === 'files'
                  ? 'bg-[#0B1A2A] text-white shadow-xs'
                  : 'text-[#5A6472] hover:text-[#0B1A2A]'
              }`}
            >
              <Briefcase size={14} className={moduleMode === 'files' ? 'text-[#D3AD6E]' : ''} />
              <span>ملفات القضايا</span>
            </button>

            <button
              onClick={() => setModuleMode('clients')}
              className={`px-3 py-1.5 text-xs font-bold rounded flex items-center gap-1.5 transition-all cursor-pointer ${
                moduleMode === 'clients'
                  ? 'bg-[#0B1A2A] text-white shadow-xs'
                  : 'text-[#5A6472] hover:text-[#0B1A2A]'
              }`}
            >
              <Users size={14} className={moduleMode === 'clients' ? 'text-[#D3AD6E]' : ''} />
              <span>دليل الموكلين والوكالات</span>
            </button>
          </div>

          {moduleMode === 'files' && (
            <div className="flex items-center gap-1 p-1 bg-white border border-[#E5E1D8] rounded">
              <button
                onClick={() => setActiveSegment('active')}
                className={`px-3 py-1.5 text-xs font-semibold rounded transition-colors cursor-pointer ${
                  activeSegment === 'active'
                    ? 'bg-[#0B1A2A] text-white shadow-xs'
                    : 'text-[#5A6472] hover:text-[#0B1A2A]'
                }`}
              >
                الملفات الجارية ({files.filter((f) => f.status !== 'archived').length})
              </button>

              <button
                onClick={() => setActiveSegment('service')}
                className={`px-3 py-1.5 text-xs font-semibold rounded transition-colors cursor-pointer ${
                  activeSegment === 'service'
                    ? 'bg-[#0B1A2A] text-white shadow-xs'
                    : 'text-[#5A6472] hover:text-[#0B1A2A]'
                }`}
              >
                الخدمية والإجرائية
              </button>

              <button
                onClick={() => setActiveSegment('archive')}
                className={`px-3 py-1.5 text-xs font-semibold rounded transition-colors cursor-pointer ${
                  activeSegment === 'archive'
                    ? 'bg-[#0B1A2A] text-white shadow-xs'
                    : 'text-[#5A6472] hover:text-[#0B1A2A]'
                }`}
              >
                الأرشيف ({files.filter((f) => f.status === 'archived').length})
              </button>
            </div>
          )}

          {moduleMode === 'files' && (
            <div className="flex items-center border border-[#E5E1D8] bg-white rounded p-0.5">
              <button
                onClick={() => setViewMode('table')}
                className={`p-1.5 rounded transition-colors ${
                  viewMode === 'table' ? 'bg-[#F3EFE6] text-[#0B1A2A]' : 'text-[#8CA0B5]'
                }`}
                title="عرض جدولي"
              >
                <TableIcon size={15} />
              </button>
              <button
                onClick={() => setViewMode('cards')}
                className={`p-1.5 rounded transition-colors ${
                  viewMode === 'cards' ? 'bg-[#F3EFE6] text-[#0B1A2A]' : 'text-[#8CA0B5]'
                }`}
                title="عرض بطاقات"
              >
                <LayoutGrid size={15} />
              </button>
            </div>
          )}
        </div>
      </div>

      {moduleMode === 'clients' ? (
        <ClientsDirectoryView
          files={files}
          cases={cases}
          parties={parties}
          onSelectFile={onSelectFile}
        />
      ) : (
        <>

      {/* High-Density 44px Row Height Legal Table */}
      {viewMode === 'table' ? (
        <div className="bg-white border border-[#E5E1D8] rounded overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#E5E1D8] text-[0.8125rem] font-semibold text-[#5A6472] bg-[#FBFAF7] h-10">
                  <th className="px-4 w-36">رقم الملف (MJ)</th>
                  <th className="px-4">موضوع الملف / الدعوى</th>
                  <th className="px-4">الموكل والصفة</th>
                  <th className="px-4">الخصم</th>
                  <th className="px-4">المراحل القضائية</th>
                  <th className="px-4 w-32">الموقف والحالة</th>
                  <th className="px-4 w-28 text-center">إجراءات</th>
                </tr>
              </thead>
              <tbody>
                {filteredFiles.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-xs text-[#5A6472]">
                      لا توجد ملفات مطابقة لمعايير البحث الحالية.
                    </td>
                  </tr>
                ) : (
                  filteredFiles.map((file) => {
                    const fileStages = cases.filter((c) => c.legal_file_id === file.id);
                    const latestStage = fileStages[fileStages.length - 1];

                    return (
                      <tr
                        key={file.id}
                        onClick={() => onSelectFile(file.id)}
                        className="qayd-table-row border-b border-[#E5E1D8] hover:bg-[#F3EFE6] transition-colors text-sm text-[#0B1A2A] cursor-pointer"
                      >
                        {/* File Code (MJ) */}
                        <td className="px-4 font-mono font-bold text-[#0B1A2A] tracking-tight">
                          {file.file_code}
                        </td>

                        {/* Title */}
                        <td className="px-4">
                          <div className="font-semibold text-[#0B1A2A] truncate max-w-[280px]" title={file.title}>
                            {file.title}
                          </div>
                          <div className="text-xs text-[#5A6472] truncate max-w-[280px]">
                            {file.file_category === 'professional' ? file.requested_work || 'ملف إجرائي' : file.description}
                          </div>
                        </td>

                        {/* Client */}
                        <td className="px-4">
                          <div className="font-semibold text-[#0B1A2A] truncate max-w-[170px]">
                            {file.client_name}
                          </div>
                          <div className="text-xs text-[#5A6472]">
                            {file.client_role || 'موكل'} · {file.client_phone}
                          </div>
                        </td>

                        {/* Opponent */}
                        <td className="px-4 text-[#5A6472] truncate max-w-[150px]">
                          {file.opponent_name || '—'}
                        </td>

                        {/* Stages */}
                        <td className="px-4">
                          {fileStages.length > 0 ? (
                            <div className="flex items-center gap-1.5 flex-wrap">
                              {fileStages.map((st, i) => (
                                <span
                                  key={st.id}
                                  className="text-xs px-1.5 py-0.5 rounded bg-[#F3EFE6] border border-[#E5E1D8] font-medium"
                                >
                                  {st.stage_kind === 'appeal'
                                    ? 'استئناف'
                                    : st.stage_kind === 'cassation'
                                    ? 'نقض'
                                    : st.stage_kind === 'administrative_high'
                                    ? 'إدارية'
                                    : 'أول درجة'}
                                </span>
                              ))}
                            </div>
                          ) : (
                            <span className="text-[0.8125rem] text-[#5A6472]">
                              {file.file_category === 'professional' ? file.opponent_name || 'إجراءات إدارية' : 'قيد التسجيل'}
                            </span>
                          )}
                        </td>

                        {/* Status */}
                        <td className="px-4">
                          {getStatusBadge(file.status)}
                        </td>

                        {/* Actions */}
                        <td className="px-4 text-center">
                          <div className="flex items-center justify-center gap-1" onClick={(e) => e.stopPropagation()}>
                            <button
                              onClick={() => onSelectFile(file.id)}
                              className="p-1.5 hover:bg-[#E8E2D4] rounded text-[#0B1A2A] transition-colors"
                              title="فحص وإدارة الملف"
                            >
                              <Eye size={15} />
                            </button>
                            <button
                              onClick={() => onOpenPrintPack(file.id)}
                              className="p-1.5 hover:bg-[#E8E2D4] rounded text-[#0B1A2A] transition-colors"
                              title="طباعة أوراق القضية"
                            >
                              <Printer size={15} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* Cards View */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredFiles.map((file) => {
            const fileStages = cases.filter((c) => c.legal_file_id === file.id);

            return (
              <div
                key={file.id}
                onClick={() => onSelectFile(file.id)}
                className="bg-white border border-[#E5E1D8] hover:border-[#0B1A2A]/40 p-4 rounded shadow-xs cursor-pointer transition-all space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-[#0B1A2A] bg-[#FBFAF7] px-2 py-0.5 border border-[#E5E1D8] rounded">
                    {file.file_code}
                  </span>
                  {getStatusBadge(file.status)}
                </div>

                <div>
                  <h3 className="text-xs font-bold text-[#0B1A2A] line-clamp-2 leading-snug">
                    {file.title}
                  </h3>
                </div>

                <div className="text-[0.8125rem] text-[#5A6472] space-y-1 pt-2 border-t border-[#E5E1D8]">
                  <div>الموكل: <strong className="text-[#0B1A2A]">{file.client_name}</strong></div>
                  {file.opponent_name && <div>الخصم: <span>{file.opponent_name}</span></div>}
                </div>

                <div className="flex items-center justify-between text-[0.8125rem] pt-2 border-t border-[#E5E1D8]">
                  <span className="text-[#5A6472]">
                    {fileStages.length} درجات تقاضٍ
                  </span>
                  <span className="font-bold text-[#0B1A2A] flex items-center gap-1">
                    <span>فتح الملف</span>
                    <ArrowUpRight size={13} />
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
        </>
      )}
    </div>
  );
};
