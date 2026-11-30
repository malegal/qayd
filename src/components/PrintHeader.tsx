import React from 'react';
import { OFFICE_INFO } from '../db/dexieDb';

interface PrintHeaderProps {
  /** الملف الذي تُطبع له الورقة؛ إن غاب (رول يومي عام) لا يظهر رقم ملف. */
  file?: { file_code?: string } | null;
  /** سطر إضافي يظهر في الجهة اليسرى (مثل تاريخ رول اليوم). */
  extra?: string;
  /** ترويسة الأوراق المقدمة للمحكمة (الحافظة): شعار بلا كلمة Qayd، واسم المكتب والمحامي فقط — دون هاتف أو رقم ملف داخلي. */
  variant?: 'internal' | 'court';
}

/**
 * ترويسة موحّدة لكل الأوراق المطبوعة:
 * اللوجو + اسم المكتب + المحامي + الهاتف (يمين)، ورقم الملف (يسار).
 * رقم القضية لا يظهر هنا — مكانه في الصلب ضمن بيانات المحكمة والرول والجلسة.
 */
export const PrintHeader: React.FC<PrintHeaderProps> = ({ file, extra, variant = 'internal' }) => {
  const court = variant === 'court';
  return (
  <div className="print-header border-b-2 border-black pb-3 flex items-center justify-between gap-4">
    <div className="flex items-center gap-3">
      <img
        src={`${import.meta.env.BASE_URL}icons/${court ? 'qayd-mark-print.png' : 'qayd-logo-print.png'}`}
        alt="شعار قيد"
        className="print-logo h-16 w-auto object-contain shrink-0"
      />
      <div className="leading-snug">
        <h1 className="text-base font-bold text-black whitespace-nowrap">{OFFICE_INFO.firmName}</h1>
        <p className="text-sm font-semibold text-neutral-800 whitespace-nowrap">{OFFICE_INFO.lawyerName}</p>
        {!court && <p className="text-xs text-neutral-700">هاتف: {OFFICE_INFO.phone ? <span dir="ltr" className="font-mono">{OFFICE_INFO.phone}</span> : <span>.........................</span>}</p>}
      </div>
    </div>
    <div className="text-left text-xs space-y-0.5 shrink-0">
      {!court && file?.file_code && (
        <div><strong>رقم الملف:</strong> <span className="font-mono font-bold text-sm">{file.file_code}</span></div>
      )}
      {!court && extra && <div className="text-neutral-700">{extra}</div>}
    </div>
  </div>
);
};
