/**
 * محرك تحليل استمارة ورسائل الموكلين عبر واتساب
 * يستخرج البيانات القانونية بدقة من النصوص العربية مع تحويل الأرقام الهندية/الشرقية
 */

export interface ParsedClientIntake {
  clientName?: string;
  clientPhone?: string;
  clientNationalId?: string;
  clientAddress?: string;
  clientEmail?: string;
  clientRole?: string;
  poaNumber?: string;
  poaYear?: string;
  poaNotaryOffice?: string;
  poaType?: string;
  poaDate?: string;
  opponentName?: string;
  opponentAddress?: string;
  opponentPhone?: string;
  classification?: string;
  title?: string;
  subject?: string;
  disputeValue?: number;
  courtName?: string;
  caseNumber?: string;
  caseYear?: string;
  detectedFieldsCount: number;
}

export function westernDigits(s: string): string {
  return String(s || '')
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)));
}

export const INTAKE_TEMPLATE_TEXT = `*استمارة قيد دعوى / استشارة قانونية*
--------------------------------------------
١. اسم الموكل بالكامل: 
٢. الرقم القومي (14 رقم): 
٣. رقم الهاتف / الموبايل: 
٤. عنوان الإقامة بالتفصيل: 
٥. صفة الموكل (مدعي / شاكي / مستأنف): 

*بيانات التوكيل:*
٦. رقم التوكيل: 
٧. سنة التوكيل: 
٨. مكتب التوثيق (الشهر العقاري): 
٩. نوع التوكيل (عام قضايا / خاص): 

*بيانات الخصم:*
١٠. اسم الخصم / الشركة المشكو في حقها: 
١١. عنوان الخصم للإعلان: 
١٢. هاتف الخصم (إن وُجد): 

*تفاصيل النزاع والمطالبة:*
١٣. تصنيف النزاع (مدني / جنائي / أسرة / تجاري / عمالي / إداري): 
١٤. موضوع النزاع والطلبات باختصار: 
١٥. قيمة المبلغ أو النزاع المطالب به (إن وُجد): 
١٦. المحكمة المختصة أو المدينة: 
--------------------------------------------`;

export function parseWhatsAppIntake(rawText: string): ParsedClientIntake {
  const text = westernDigits(rawText || '');
  const out: ParsedClientIntake = { detectedFieldsCount: 0 };
  const SEP = '[:：\\-–=]';

  const pick = (patterns: RegExp[]): string => {
    for (const p of patterns) {
      const m = text.match(p);
      if (m && m[1] && m[1].trim()) {
        return m[1].trim().replace(/^[:：\-–=]\s*/, '').trim();
      }
    }
    return '';
  };

  const setField = (key: keyof ParsedClientIntake, val: string | number | undefined, weight = 1) => {
    if (val !== undefined && val !== '' && val !== 0) {
      (out as any)[key] = val;
      out.detectedFieldsCount += weight;
    }
  };

  // 1. Client Name
  const clientName = pick([
    new RegExp('(?:اسم الموكل|اسم العميل|الاسم بالكامل|اسم الشاكي|الموكل|الاسم)\\s*(?:بالكامل)?\\s*' + SEP + '\\s*([^\\n\\r,]+)'),
    /أنا\s+المواطن[ة]?\s+([^\n\r,،0-9:]+?)(?=\s+ضد|\s*[0-9,،:\n\r]|$)/
  ]);
  setField('clientName', clientName);

  // 2. Client Phone
  const phone = pick([
    new RegExp('(?:رقم الهاتف|الموبايل|الهاتف|التليفون|تليفون|موبايل|واتساب)(?:\\s*/\\s*الموبايل)?\\s*' + SEP + '\\s*([0-9+ \\-]{10,16})'),
    /\b(01[0125][0-9]{8})\b/,
    /(\+?201[0125][0-9]{8})\b/
  ]);
  setField('clientPhone', phone.replace(/[\s\-]/g, ''));

  // 3. National ID
  const nationalId = pick([
    new RegExp('(?:الرقم القومي|بطاقة الرقم القومي|رقم البطاقة|القومي)(?:\\s*\\(14 رقم\\))?\\s*' + SEP + '\\s*([0-9]{14})'),
    /\b([23][0-9]{13})\b/
  ]);
  setField('clientNationalId', nationalId);

  // 4. Client Address
  const address = pick([
    new RegExp('(?:عنوان الإقامة|العنوان بالتفصيل|محل الإقامة|العنوان|مقيم في|الساكن في)(?:\\s*بالتفصيل)?\\s*' + SEP + '\\s*([^\\n\\r]+)')
  ]);
  setField('clientAddress', address);

  // 5. Client Email
  const emailMatch = text.match(/([a-zA-Z0-9._-]+@[a-zA-Z0-9._-]+\.[a-zA-Z0-9._-]+)/);
  if (emailMatch) {
    setField('clientEmail', emailMatch[1]);
  }

  // 6. Client Role
  let role = pick([
    new RegExp('(?:صفة الموكل|الصفة بالدعوى|صفتي)(?:\\s*\\([^)]*\\))?\\s*' + SEP + '\\s*([^\\n\\r,]+)')
  ]);
  if (!role) {
    if (text.includes('مدعي') || text.includes('مدّعٍ')) role = 'مدعي';
    else if (text.includes('مستأنف')) role = 'مستأنف';
    else if (text.includes('طاعن')) role = 'طاعن';
    else if (text.includes('شاكي') || text.includes('مجني عليه')) role = 'مجني عليه';
    else if (text.includes('مدعى عليه')) role = 'مدعى عليه';
  }
  setField('clientRole', role || 'مدعي');

  // 7. Power of Attorney
  const poaPair = text.match(new RegExp('(?:رقم التوكيل|توكيل رقم)\\s*' + SEP + '?\\s*([0-9]+[\\s]?[أ-ي]?)\\s*(?:لسنة|\\/)\\s*([0-9]{4})'));
  if (poaPair) {
    setField('poaNumber', poaPair[1]);
    setField('poaYear', poaPair[2]);
  } else {
    setField('poaNumber', pick([new RegExp('(?:رقم التوكيل|توكيل رقم)\\s*' + SEP + '\\s*([0-9]+[\\s]?[أ-ي]?)')]));
    setField('poaYear', pick([new RegExp('(?:سنة التوكيل)\\s*' + SEP + '\\s*([0-9]{4})')]));
  }
  setField('poaNotaryOffice', pick([new RegExp('(?:مكتب التوثيق|مكتب توثيق|الشهر العقاري|توثيق)(?:\\s*\\([^)]*\\))?\\s*' + SEP + '\\s*([^\\n\\r,]+)')]));
  if (text.includes('عام قضايا') || text.includes('توكيل عام')) {
    setField('poaType', 'عام قضايا');
  } else if (text.includes('توكيل خاص')) {
    setField('poaType', 'خاص');
  }

  // 8. Opponent Details
  const opponentName = pick([
    new RegExp('(?:اسم الخصم|الخصم|المدعى عليه|المشكو في حقه|المستأنف ضده|ضد)\\s*(?:الشركة)?\\s*' + SEP + '\\s*([^\\n\\r,]+)')
  ]);
  setField('opponentName', opponentName);
  setField('opponentAddress', pick([new RegExp('(?:عنوان الخصم|مقر الخصم|عنوان المدعى عليه)(?:\\s*للإعلان)?\\s*' + SEP + '\\s*([^\\n\\r]+)')]));
  setField('opponentPhone', pick([new RegExp('(?:هاتف الخصم|تليفون الخصم|موبايل الخصم)(?:\\s*\\([^)]*\\))?\\s*' + SEP + '\\s*([0-9+ \\-]{10,16})')]).replace(/[\s\-]/g, ''));

  // 9. Classification & Subject
  const classes = ['مدني', 'جنائي', 'أحوال شخصية وأسرة', 'قضاء إداري ومجلس دولة', 'تجاري وشركات', 'عمالي', 'تعويضات ومسؤولية', 'تنفيذ وإشكالات', 'عقاري وشهر عقاري'];
  for (const c of classes) {
    if (text.includes(c) || (c === 'أحوال شخصية وأسرة' && /أسرة|طلاق|نفقة|حضانة/.test(text)) || (c === 'تجاري وشركات' && /شركة|شيك|سجل تجاري/.test(text))) {
      setField('classification', c);
      break;
    }
  }

  const subject = pick([
    new RegExp('(?:موضوع النزاع والطلبات|موضوع النزاع|الموضوع|الطلبات|تفاصيل النزاع|الوقائع|موضوع القضية)(?:\\s*باختصار)?\\s*' + SEP + '[ \\t]*([^\\n\\r]+)')
  ]);
  if (subject) {
    setField('subject', subject);
    setField('title', subject.slice(0, 80));
  } else if (out.clientName && out.opponentName) {
    setField('title', `دعوى ${out.clientName} ضد ${out.opponentName}`);
  }

  // 10. Dispute Value
  const valMatch = text.match(new RegExp('(?:قيمة المبلغ|المبلغ المطالب به|قيمة النزاع|قيمة المطالبة)[^:：\\n]*' + SEP + '[ \\t]*([0-9][0-9,]*(?:\\.[0-9]+)?)')) || text.match(/بمبلغ[ \t]*([0-9][0-9,]*(?:\.[0-9]+)?)/);
  if (valMatch) {
    const n = parseFloat(valMatch[1].replace(/,/g, ''));
    if (!isNaN(n) && n > 0) {
      setField('disputeValue', n);
    }
  }

  // 11. Court
  const court = pick([new RegExp('(?:المحكمة المختصة أو المدينة|المحكمة المختصة|المحكمة|محكمة)\\s*' + SEP + '\\s*([^\\n\\r,]+)')]);
  if (court) {
    setField('courtName', court.startsWith('محكمة') ? court : 'محكمة ' + court);
  }

  return out;
}
