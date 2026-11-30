import React, { useState } from 'react';
import {
  FeeRecord,
  PaymentRecord,
  ExpenseRecord,
  FinancialTransaction,
  LegalFile,
  CaseStage
} from '../db/dexieDb';
import { Badge } from '../components/Badge';
import {
  DollarSign,
  ArrowDownLeft,
  ArrowUpRight,
  TrendingUp,
  CreditCard,
  Plus,
  Receipt,
  Printer
} from 'lucide-react';

interface FinanceLedgerViewProps {
  fees: FeeRecord[];
  payments: PaymentRecord[];
  expenses: ExpenseRecord[];
  transactions: FinancialTransaction[];
  files: LegalFile[];
  cases: CaseStage[];
  onOpenNewExpense: () => void;
  onSelectFile: (fileId: string) => void;
}

export const FinanceLedgerView: React.FC<FinanceLedgerViewProps> = ({
  fees,
  payments,
  expenses,
  transactions,
  files,
  cases,
  onOpenNewExpense,
  onSelectFile
}) => {
  const [activeLedgerTab, setActiveLedgerTab] = useState<'files' | 'payments' | 'expenses'>('files');

  // Aggregated totals
  const totalAgreed = fees.reduce((sum, f) => sum + (f.total || 0), 0);
  const totalCollected = payments.reduce((sum, p) => sum + (p.amount || 0), 0);
  const totalExpenses = expenses.reduce((sum, e) => sum + (e.amount || 0), 0);
  const netProfit = totalCollected - totalExpenses;
  const remainingDues = Math.max(0, totalAgreed - totalCollected);

  return (
    <div className="space-y-6">
      {/* Title & Golden Role #4 */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-1 border-b border-[#E5E1D8]">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0B1A2A]">
            المالية والأتعاب
          </h1>
          {/* Golden Role #4 */}
          <div
            className="w-[40px] h-[3px] bg-[#D3AD6E] mt-1.5"
            title="خط عنوان الصفحة (الدور الذهبي الرابع)"
            aria-hidden="true"
          />
          <p className="text-xs text-[#5A6472] mt-2">
            دفتر أستاذ مستقل لكل ملف وقضية ومصروفات المكتب، مع محاذاة الأرقام المحاسبية وجدولة الدفعات
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={onOpenNewExpense}
            className="h-9 px-4 flex items-center gap-1.5 text-xs font-bold text-white bg-[#0B1A2A] hover:bg-[#152a42] rounded transition-colors cursor-pointer shadow-xs"
          >
            <Plus size={15} className="text-[#D3AD6E]" />
            <span>تسجيل دفعة أو مصروف</span>
          </button>
        </div>
      </div>

      {/* 4 Financial KPI Cards with Tabular Figures */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E5E1D8] p-4 rounded shadow-xs">
          <div className="flex items-center justify-between text-xs text-[#5A6472] mb-1">
            <span className="font-semibold">إجمالي الأتعاب المتفق عليها</span>
            <DollarSign size={16} className="text-[#0B1A2A]" />
          </div>
          <div className="text-2xl font-bold text-[#0B1A2A] tabular-nums">
            {totalAgreed.toLocaleString('ar-EG')} <span className="text-xs font-normal text-[#5A6472]">ج.م</span>
          </div>
          <div className="text-[0.6875rem] text-[#5A6472] mt-1">
            وفق عقود الوكالة المبرمة
          </div>
        </div>

        <div className="bg-white border border-[#E5E1D8] p-4 rounded shadow-xs">
          <div className="flex items-center justify-between text-xs text-[#5A6472] mb-1">
            <span className="font-semibold">إجمالي المتحصلات المستلمة</span>
            <ArrowDownLeft size={16} className="text-[#17734E]" />
          </div>
          <div className="text-2xl font-bold text-[#17734E] tabular-nums">
            {totalCollected.toLocaleString('ar-EG')} <span className="text-xs font-normal text-[#5A6472]">ج.م</span>
          </div>
          <div className="text-[0.6875rem] text-[#17734E] mt-1">
            مودعة بالخزينة والحساب البنكي
          </div>
        </div>

        <div className="bg-white border border-[#E5E1D8] p-4 rounded shadow-xs">
          <div className="flex items-center justify-between text-xs text-[#5A6472] mb-1">
            <span className="font-semibold">المصروفات والرسوم القضائية</span>
            <ArrowUpRight size={16} className="text-[#A6403A]" />
          </div>
          <div className="text-2xl font-bold text-[#A6403A] tabular-nums">
            {totalExpenses.toLocaleString('ar-EG')} <span className="text-xs font-normal text-[#5A6472]">ج.م</span>
          </div>
          <div className="text-[0.6875rem] text-[#A6403A] mt-1">
            رسوم محاكم ومحضرين وخبرة
          </div>
        </div>

        <div className="bg-white border border-[#E5E1D8] p-4 rounded shadow-xs">
          <div className="flex items-center justify-between text-xs text-[#5A6472] mb-1">
            <span className="font-semibold">المتبقي للتحصيل من الموكلين</span>
            <CreditCard size={16} className="text-[#C2410C]" />
          </div>
          <div className="text-2xl font-bold text-[#C2410C] tabular-nums">
            {remainingDues.toLocaleString('ar-EG')} <span className="text-xs font-normal text-[#5A6472]">ج.م</span>
          </div>
          <div className="text-[0.6875rem] text-[#C2410C] mt-1 font-medium">
            ⚠ دفعات مستحقة عند الجلسات والأحكام
          </div>
        </div>
      </div>

      {/* Tabs Switcher */}
      <div className="flex items-center gap-1 bg-white border border-[#E5E1D8] p-1 rounded w-fit">
        <button
          onClick={() => setActiveLedgerTab('files')}
          className={`px-3 py-1.5 text-xs font-bold rounded transition-colors cursor-pointer ${
            activeLedgerTab === 'files'
              ? 'bg-[#0B1A2A] text-white shadow-xs'
              : 'text-[#5A6472] hover:text-[#0B1A2A]'
          }`}
        >
          أتعاب ومصروفات الملفات والقضايا
        </button>

        <button
          onClick={() => setActiveLedgerTab('payments')}
          className={`px-3 py-1.5 text-xs font-bold rounded transition-colors cursor-pointer ${
            activeLedgerTab === 'payments'
              ? 'bg-[#0B1A2A] text-white shadow-xs'
              : 'text-[#5A6472] hover:text-[#0B1A2A]'
          }`}
        >
          سجل المقبوضات والدفعات ({payments.length})
        </button>

        <button
          onClick={() => setActiveLedgerTab('expenses')}
          className={`px-3 py-1.5 text-xs font-bold rounded transition-colors cursor-pointer ${
            activeLedgerTab === 'expenses'
              ? 'bg-[#0B1A2A] text-white shadow-xs'
              : 'text-[#5A6472] hover:text-[#0B1A2A]'
          }`}
        >
          سجل المصروفات والرسوم ({expenses.length})
        </button>
      </div>

      {/* 44px Fixed Row Height Ledger Table */}
      {activeLedgerTab === 'files' && (
        <div className="bg-white border border-[#E5E1D8] rounded overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#E5E1D8] text-[0.6875rem] font-semibold text-[#5A6472] bg-[#FBFAF7] h-10">
                  <th className="px-4 w-36">رقم الملف (MJ)</th>
                  <th className="px-4">الموكل وموضوع القضية</th>
                  <th className="px-4 w-32 text-left">الأتعاب المتفق عليها</th>
                  <th className="px-4 w-32 text-left">المتحصل المستلم</th>
                  <th className="px-4 w-32 text-left">المصروفات والرسوم</th>
                  <th className="px-4 w-32 text-left">المتبقي للتحصيل</th>
                  <th className="px-4 w-28 text-center">حالة السداد</th>
                </tr>
              </thead>
              <tbody>
                {files.map((file) => {
                  const fileCases = cases.filter((c) => c.legal_file_id === file.id);
                  const caseIds = [file.id, ...fileCases.map((c) => c.id)];

                  const matchedFees = fees.filter((f) => caseIds.includes(f.case_id));
                  const agreed = matchedFees.reduce((sum, f) => sum + (f.total || 0), 0);

                  const matchedPayments = payments.filter((p) => caseIds.includes(p.case_id));
                  const collected = matchedPayments.reduce((sum, p) => sum + (p.amount || 0), 0);

                  const matchedExpenses = expenses.filter((e) => caseIds.includes(e.case_id || ''));
                  const spent = matchedExpenses.reduce((sum, e) => sum + (e.amount || 0), 0);

                  const rem = Math.max(0, agreed - collected);

                  return (
                    <tr
                      key={file.id}
                      onClick={() => onSelectFile(file.id)}
                      className="qayd-table-row border-b border-[#E5E1D8] hover:bg-[#F3EFE6] transition-colors text-xs text-[#0B1A2A] cursor-pointer"
                    >
                      <td className="px-4 font-mono font-bold text-[#0B1A2A]">
                        {file.file_code}
                      </td>

                      <td className="px-4">
                        <div className="font-bold text-[#0B1A2A] truncate max-w-[240px]">
                          {file.client_name}
                        </div>
                        <div className="text-[0.625rem] text-[#5A6472] truncate max-w-[240px]">
                          {file.title}
                        </div>
                      </td>

                      <td className="px-4 text-left font-bold tabular-nums">
                        {agreed > 0 ? `${agreed.toLocaleString('ar-EG')} ج.م` : '—'}
                      </td>

                      <td className="px-4 text-left font-bold tabular-nums text-[#17734E]">
                        {collected > 0 ? `${collected.toLocaleString('ar-EG')} ج.م` : '0'}
                      </td>

                      <td className="px-4 text-left font-bold tabular-nums text-[#A6403A]">
                        {spent > 0 ? `${spent.toLocaleString('ar-EG')} ج.م` : '0'}
                      </td>

                      <td className="px-4 text-left font-bold tabular-nums">
                        {rem > 0 ? (
                          <span className="text-[#C2410C]">{rem.toLocaleString('ar-EG')} ج.م</span>
                        ) : (
                          <span className="text-[#17734E]">مسدد بالكامل</span>
                        )}
                      </td>

                      <td className="px-4 text-center">
                        {rem === 0 && agreed > 0 ? (
                          <Badge variant="success">مسدد</Badge>
                        ) : rem > 0 ? (
                          <Badge variant="warning">متبقٍ</Badge>
                        ) : (
                          <Badge variant="neutral">غير محدد</Badge>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Payments Ledger Table */}
      {activeLedgerTab === 'payments' && (
        <div className="bg-white border border-[#E5E1D8] rounded overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#E5E1D8] text-[0.6875rem] font-semibold text-[#5A6472] bg-[#FBFAF7] h-10">
                  <th className="px-4 w-28">التاريخ</th>
                  <th className="px-4 w-32">المبلغ المسدد</th>
                  <th className="px-4">البيان وملاحظات الدفعة</th>
                  <th className="px-4">القضية المرتبطة</th>
                  <th className="px-4 w-28 text-center">نوع السند</th>
                </tr>
              </thead>
              <tbody>
                {payments.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-xs text-[#5A6472]">
                      لا توجد دفعات مقبوضة مسجلة.
                    </td>
                  </tr>
                ) : (
                  payments.map((p) => {
                    const matchedCase = cases.find((c) => c.id === p.case_id);
                    const matchedFile = files.find((f) => f.id === p.legal_file_id || f.id === matchedCase?.legal_file_id);

                    return (
                      <tr
                        key={p.id}
                        className="qayd-table-row border-b border-[#E5E1D8] hover:bg-[#F3EFE6] transition-colors text-xs text-[#0B1A2A]"
                      >
                        <td className="px-4 tabular-nums font-semibold text-[#0B1A2A]">
                          {p.date}
                        </td>
                        <td className="px-4 font-bold tabular-nums text-[#17734E]">
                          +{p.amount.toLocaleString('ar-EG')} ج.م
                        </td>
                        <td className="px-4 text-[#0B1A2A]">
                          {p.note || 'دفعة أتعاب محاماة واستشارات'}
                        </td>
                        <td className="px-4 text-[#5A6472]">
                          {matchedFile?.title || matchedCase?.case_number || 'ملف المكتب'}
                        </td>
                        <td className="px-4 text-center">
                          <Badge variant="success">سند قبض</Badge>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Expenses Ledger Table */}
      {activeLedgerTab === 'expenses' && (
        <div className="bg-white border border-[#E5E1D8] rounded overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#E5E1D8] text-[0.6875rem] font-semibold text-[#5A6472] bg-[#FBFAF7] h-10">
                  <th className="px-4 w-28">التاريخ</th>
                  <th className="px-4 w-32">المبلغ المصروف</th>
                  <th className="px-4 w-40">بند المصروف</th>
                  <th className="px-4">القضية أو نطاق الصرف</th>
                  <th className="px-4 w-28 text-center">نوع السند</th>
                </tr>
              </thead>
              <tbody>
                {expenses.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-xs text-[#5A6472]">
                      لا توجد مصروفات مسجلة.
                    </td>
                  </tr>
                ) : (
                  expenses.map((e) => {
                    const matchedCase = cases.find((c) => c.id === e.case_id);
                    const matchedFile = files.find((f) => f.id === e.legal_file_id || f.id === matchedCase?.legal_file_id);

                    return (
                      <tr
                        key={e.id}
                        className="qayd-table-row border-b border-[#E5E1D8] hover:bg-[#F3EFE6] transition-colors text-xs text-[#0B1A2A]"
                      >
                        <td className="px-4 tabular-nums font-semibold text-[#0B1A2A]">
                          {e.date}
                        </td>
                        <td className="px-4 font-bold tabular-nums text-[#A6403A]">
                          -{e.amount.toLocaleString('ar-EG')} ج.م
                        </td>
                        <td className="px-4 font-semibold text-[#0B1A2A]">
                          {e.category}
                        </td>
                        <td className="px-4 text-[#5A6472]">
                          {matchedFile?.title || matchedCase?.case_number || 'مصروفات عامة للمكتب'}
                        </td>
                        <td className="px-4 text-center">
                          <Badge variant="danger">سند صرف</Badge>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
