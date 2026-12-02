import { describe, it, expect, vi, beforeEach } from 'vitest';

const mock = vi.hoisted(() => ({
  setSession: vi.fn(async () => ({ error: null })),
  verifyOtp: vi.fn(async () => ({ error: null }))
}));

vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({ auth: { setSession: mock.setSession, verifyOtp: mock.verifyOtp, getSession: async () => ({ data: {} }) } })
}));

import { verifyLoginLink } from './auth';

beforeEach(() => { mock.setSession.mockClear(); mock.verifyOtp.mockClear(); });

describe('verifyLoginLink', () => {
  it('يقرأ access_token حتى لو كان أول معامل في الـ hash', async () => {
    const r = await verifyLoginLink('https://x.supabase.co/auth/v1/verify#access_token=AAA.BBB.CCC&expires_in=3600&refresh_token=RRR&type=magiclink');
    expect(r.ok).toBe(true);
    expect(mock.setSession).toHaveBeenCalledWith({ access_token: 'AAA.BBB.CCC', refresh_token: 'RRR' });
  });
  it('يستعمل token_hash عند وجوده', async () => {
    const r = await verifyLoginLink('https://x/app?token_hash=HASH&type=magiclink');
    expect(r.ok).toBe(true);
    expect(mock.verifyOtp).toHaveBeenCalledWith({ token_hash: 'HASH', type: 'magiclink' });
  });
  it('يعرض سبب الخطأ عند رابط منتهي دون أن يرمي استثناء', async () => {
    const r = await verifyLoginLink('https://x/#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired+100%25');
    expect(r.ok).toBe(false);
    expect(typeof r.message).toBe('string');
    expect(mock.setSession).not.toHaveBeenCalled();
  });
  it('يرفض رابطًا بلا رموز', async () => {
    const r = await verifyLoginLink('https://x/auth/v1/verify?token=abc&type=magiclink');
    expect(r.ok).toBe(false);
  });
});
