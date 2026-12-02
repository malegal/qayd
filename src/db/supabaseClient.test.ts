import { describe, it, expect, beforeEach, vi } from 'vitest';

const mock = vi.hoisted(() => {
  const calls: Array<{ table: string; payload: any }> = [];
  const failFor = new Set<string>(); // "table:id"
  const client = {
    auth: {
      getSession: async () => ({ data: { session: { user: { email: 't@t.t' } } } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } })
    },
    from: (table: string) => ({
      upsert: async (rows: any[]) => {
        const payload = rows[0];
        calls.push({ table, payload });
        await new Promise((r) => setTimeout(r, 5));
        return failFor.has(`${table}:${payload.id}`) ? { error: { message: 'rejected' } } : { error: null };
      }
    })
  };
  return { calls, failFor, client };
});

vi.mock('@supabase/supabase-js', () => ({ createClient: () => mock.client }));

import { db } from './dexieDb';
import { syncLocalToSupabase, toServerProceedingType, mapCasePayload } from './supabaseClient';

beforeEach(async () => {
  mock.calls.length = 0;
  mock.failFor.clear();
  await db.pendingOperations.clear();
});

describe('proceeding_type', () => {
  it('يحوّل أنواع المراحل التي يرفضها الخادم إلى other', () => {
    expect(toServerProceedingType('registration')).toBe('other');
    expect(toServerProceedingType('administrative_high')).toBe('other');
  });
  it('يُبقي القيم المقبولة كما هي ويضع قيمة افتراضية', () => {
    expect(toServerProceedingType('appeal')).toBe('appeal');
    expect(toServerProceedingType('cassation')).toBe('cassation');
    expect(toServerProceedingType(undefined)).toBe('first_instance');
  });
  it('mapCasePayload يطبّق التحويل على مرحلة تسجيل', () => {
    const p = mapCasePayload({ id: 'C1', office_id: 'o', stage_kind: 'registration', case_number: '1' });
    expect(p.proceeding_type).toBe('other');
  });
});

describe('syncLocalToSupabase', () => {
  it('يرفع العمليات ويحذفها من الطابور عند النجاح', async () => {
    await db.pendingOperations.add({ operation: 'insert_case', data: { id: 'C1', office_id: 'o', case_number: '1' }, timestamp: 1 });
    const r = await syncLocalToSupabase();
    expect(r.error).toBeNull();
    expect(r.synced).toBe(1);
    expect(await db.pendingOperations.count()).toBe(0);
  });

  it('يرفع deadlines إلى جدول المواعيد السحابي ويحذفها من الطابور', async () => {
    await db.pendingOperations.add({
      operation: 'upsert_deadline',
      data: {
        id: 'DL-1', office_id: 'o', case_id: 'C1', preset: 'appeal', label: 'استئناف',
        start_date: '2026-12-02', days: 40, lead_days: 10, due_date: '2027-01-11',
        completed: false, created_at: '2026-12-02T00:00:00.000Z'
      },
      timestamp: 1
    });
    const r = await syncLocalToSupabase();
    expect(r.error).toBeNull();
    expect(r.synced).toBe(1);
    expect(mock.calls).toHaveLength(1);
    expect(mock.calls[0].table).toBe('deadlines');
    expect(mock.calls[0].payload).toMatchObject({ id: 'DL-1', due_date: '2027-01-11', completed: false });
    expect(await db.pendingOperations.count()).toBe(0);
  });

  it('عند فشل عملية يؤجّل العمليات اللاحقة لنفس الصف ولا يمنع الصفوف الأخرى', async () => {
    mock.failFor.add('cases:C1');
    await db.pendingOperations.bulkAdd([
      { operation: 'insert_case', data: { id: 'C1', office_id: 'o', case_number: 'قديم' }, timestamp: 1 },
      { operation: 'update_case', data: { id: 'C1', office_id: 'o', case_number: 'أحدث' }, timestamp: 2 },
      { operation: 'insert_case', data: { id: 'C2', office_id: 'o', case_number: '2' }, timestamp: 3 }
    ] as any);
    const r = await syncLocalToSupabase();
    expect(r.synced).toBe(1);
    expect(r.error).toContain('1 عملية');
    const sent = mock.calls.map((c) => c.payload.id);
    expect(sent).toEqual(['C1', 'C2']); // لم تُرسل النسخة الأحدث للصف C1 بعد فشل الأقدم
    expect(await db.pendingOperations.count()).toBe(2);
  });

  it('استدعاءان متزامنان يشتركان في تشغيل واحد', async () => {
    await db.pendingOperations.add({ operation: 'insert_case', data: { id: 'C9', office_id: 'o', case_number: '9' }, timestamp: 1 });
    const [a, b] = await Promise.all([syncLocalToSupabase(), syncLocalToSupabase()]);
    expect(a).toBe(b);
    expect(mock.calls.length).toBe(1);
  });

  it('العملية غير المعروفة تُبلَّغ كفشل ولا تُحذف', async () => {
    await db.pendingOperations.add({ operation: 'nope', data: { id: 'X' }, timestamp: 1 } as any);
    const r = await syncLocalToSupabase();
    expect(r.error).toContain('عملية غير مدعومة');
    expect(await db.pendingOperations.count()).toBe(1);
  });
});
