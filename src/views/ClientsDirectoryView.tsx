import React, { useState } from 'react';
import { LegalFile, CaseStage, CaseParty } from '../db/dexieDb';
import { Badge } from '../components/Badge';
import {
  Users,
  Search,
  Phone,
  FileText,
  Building,
  User,
  ArrowUpRight,
  ShieldCheck
} from 'lucide-react';

interface ClientsDirectoryViewProps {
  files: LegalFile[];
  cases: CaseStage[];
  parties: CaseParty[];
  onSelectFile: (fileId: string) => void;
}

export const ClientsDirectoryView: React.FC<ClientsDirectoryViewProps> = ({
  files,
  cases,
  parties,
  onSelectFile
}) => {
  const [searchTerm, setSearchTerm] = useState('');

  // Extract unique clients
  const clientMap = new Map<string, {
    name: string;
    phone: string;
    nationalId?: string;
    address?: string;
    email?: string;
    poaText?: string;
    notaryOffice?: string;
    files: LegalFile[];
  }>();

  // Populate from legal files
  files.forEach((f) => {
    if (!f.client_name) return;
    const key = f.client_name.trim();
    if (!clientMap.has(key)) {
      clientMap.set(key, {
        name: key,
        phone: f.client_phone || '',
        nationalId: f.client_national_id,
        address: f.client_address,
        email: f.client_email,
        files: []
      });
    }
    clientMap.get(key)!.files.push(f);
  });

  // Enrich with party details (Power of attorney, etc.)
  parties.forEach((p) => {
    if (p.party_type !== 'client' || !p.name) return;
    const key = p.name.trim();
    if (clientMap.has(key)) {
      const entry = clientMap.get(key)!;
      if (p.phone && !entry.phone) entry.phone = p.phone;
      if (p.national_id && !entry.nationalId) entry.nationalId = p.national_id;
      if (p.address && !entry.address) entry.address = p.address;
      if (p.power_of_attorney_number) {
        entry.poaText = `${p.power_of_attorney_number} لسنة ${p.power_of_attorney_year || '2025'}`;
      }
      if (p.notary_office) entry.notaryOffice = p.notary_office;
    }
  });

  const clientsList = Array.from(clientMap.values()).filter((c) => {
    if (!searchTerm.trim()) return true;
    const q = searchTerm.toLowerCase();
    return (
      c.name.toLowerCase().includes(q) ||
      c.phone.includes(q) ||
      (c.nationalId || '').includes(q) ||
      (c.poaText || '').includes(q)
    );
  });

  return (
    <div className="space-y-6">
      {/* Title & Golden Role #4 */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-1 border-b border-[#E5E1D8]">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0B1A2A]">
            سجل الموكلين وبيانات التوكيلات
          </h1>
          {/* Golden Role #4 */}
          <div
            className="w-[40px] h-[3px] bg-[#D3AD6E] mt-1.5"
            title="خط عنوان الصفحة (الدور الذهبي الرابع)"
            aria-hidden="true"
          />
          <p className="text-xs text-[#5A6472] mt-2">
            دليل الموكلين، أرقام التوكيلات ومكاتب التوثيق، والأرقام القومية ومتابعة الملفات المرتبطة
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-[#5A6472]">إجمالي الموكلين المسجلين:</span>
          <span className="text-xs font-bold px-2 py-1 bg-white border border-[#E5E1D8] rounded text-[#0B1A2A] tabular-nums">
            {clientsList.length} موكل
          </span>
        </div>
      </div>

      {/* Search Input */}
      <div className="bg-white border border-[#E5E1D8] p-3 rounded flex items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search size={15} className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8CA0B5]" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="بحث باسم الموكل، رقم الهاتف، الرقم القومي، أو التوكيل..."
            className="w-full h-8.5 pr-9 pl-3 text-xs bg-[#FBFAF7] border border-[#E5E1D8] rounded focus:outline-none focus:border-[#0B1A2A]"
          />
        </div>

        <span className="text-xs text-[#5A6472]">
          الترتيب أبجدي لسهولة البحث والوصول
        </span>
      </div>

      {/* 44px Fixed Row Height Clients Table */}
      <div className="bg-white border border-[#E5E1D8] rounded overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E5E1D8] text-[0.6875rem] font-semibold text-[#5A6472] bg-[#FBFAF7] h-10">
                <th className="px-4">اسم الموكل</th>
                <th className="px-4 w-36">الرقم القومي (14 رقم)</th>
                <th className="px-4 w-32">الهاتف للتواصل</th>
                <th className="px-4 w-40">بيانات التوكيل</th>
                <th className="px-4">مكتب التوثيق (الشهر العقاري)</th>
                <th className="px-4 w-28 text-center">الملفات النشطة</th>
                <th className="px-4 w-28 text-center">فتح الملفات</th>
              </tr>
            </thead>
            <tbody>
              {clientsList.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-xs text-[#5A6472]">
                    لا توجد بيانات موكلين مطابقة للبحث.
                  </td>
                </tr>
              ) : (
                clientsList.map((client, idx) => (
                  <tr
                    key={idx}
                    className="qayd-table-row border-b border-[#E5E1D8] hover:bg-[#F3EFE6] transition-colors text-xs text-[#0B1A2A]"
                  >
                    {/* Name */}
                    <td className="px-4 font-bold text-[#0B1A2A] flex items-center gap-2 h-[44px]">
                      <div className="w-6 h-6 rounded-full bg-[#0B1A2A] text-white flex items-center justify-center text-[0.625rem] shrink-0 font-bold">
                        {client.name.charAt(0)}
                      </div>
                      <span className="truncate max-w-[200px]">{client.name}</span>
                    </td>

                    {/* National ID */}
                    <td className="px-4 font-mono tabular-nums text-[#5A6472]">
                      {client.nationalId || '—'}
                    </td>

                    {/* Phone */}
                    <td className="px-4 font-medium tabular-nums text-[#0B1A2A]">
                      {client.phone || '—'}
                    </td>

                    {/* POA Number */}
                    <td className="px-4 font-semibold text-[#0B1A2A] tabular-nums">
                      {client.poaText ? (
                        <span className="text-[#0B1A2A]">{client.poaText}</span>
                      ) : (
                        <span className="text-[#8CA0B5]">لم يُسجّل</span>
                      )}
                    </td>

                    {/* Notary */}
                    <td className="px-4 text-[#5A6472] truncate max-w-[180px]">
                      {client.notaryOffice || '—'}
                    </td>

                    {/* Active Files Count */}
                    <td className="px-4 text-center font-bold tabular-nums">
                      <span className="px-2 py-0.5 rounded bg-[#F3EFE6] border border-[#E5E1D8]">
                        {client.files.length} ملفات
                      </span>
                    </td>

                    {/* Open Action */}
                    <td className="px-4 text-center">
                      {client.files[0] ? (
                        <button
                          onClick={() => onSelectFile(client.files[0].id)}
                          className="p-1 hover:bg-[#E8E2D4] rounded text-[#0B1A2A] transition-colors cursor-pointer"
                          title="عرض ملف الموكل"
                        >
                          <ArrowUpRight size={15} />
                        </button>
                      ) : (
                        <span className="text-[#8CA0B5]">—</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
