-- تحصين دالة بوابة العميل get_portal_file_data
--  1) ترجع أعمدة مسموحة للموكل فقط (قائمة بيضاء) بدل الصف كاملًا:
--     لا رقم قومي ولا عنوان ولا بيانات الخصم الشخصية ولا ملاحظات داخلية.
--  2) تحدّ المحاولات الفاشلة: 8 محاولات خلال 15 دقيقة لكل رقم هاتف ولكل عنوان IP.
-- تنبيه: إن كانت بوابة العميل تقرأ أعمدة غير مدرجة هنا فأضفها إلى القوائم أدناه ثم أعد التشغيل.

create table if not exists public.portal_lookup_attempts (
  id bigint generated always as identity primary key,
  attempt_key text not null,
  attempted_at timestamptz not null default now()
);
create index if not exists portal_lookup_attempts_key_idx
  on public.portal_lookup_attempts (attempt_key, attempted_at desc);
alter table public.portal_lookup_attempts enable row level security;
revoke all on table public.portal_lookup_attempts from anon, authenticated;

drop function if exists public.get_portal_file_data(text, text);

create or replace function public.get_portal_file_data(p_phone text, p_code text)
returns jsonb
language plpgsql
security definer
volatile
set search_path = public, pg_temp
as $$
declare
  normalized_phone text := regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g');
  normalized_code text := upper(btrim(coalesce(p_code, '')));
  client_ip text := coalesce(
    nullif(split_part(coalesce(nullif(current_setting('request.headers', true), '')::jsonb ->> 'x-forwarded-for', ''), ',', 1), ''),
    'unknown'
  );
  phone_key text := 'phone:' || normalized_phone;
  ip_key text := 'ip:' || btrim(client_ip);
  recent_failures integer;
  case_row jsonb;
  professional_row jsonb;
  event_rows jsonb;
  session_rows jsonb;
  allowed_case_keys text[] := array[
    'id','case_code','main_file_code','case_number','case_year','court_name','circuit','city',
    'case_type','case_subject','client_name','client_role','opponent_name','opponent_role',
    'status','proceeding_type','stage_kind','stage_order','judgment_date','created_at','updated_at'
  ];
  allowed_session_keys text[] := array[
    'id','case_id','session_date','session_time','roll','case_status','decision',
    'court_name','circuit','city','session_status','created_at'
  ];
  allowed_file_keys text[] := array[
    'id','file_code','file_type','title','client_name','status','description',
    'authority_file_number','authority_file_year','authority_name','created_at','updated_at'
  ];
begin
  if normalized_phone = '' or normalized_code = '' then
    return null;
  end if;

  delete from public.portal_lookup_attempts where attempted_at < now() - interval '1 day';

  select count(*) into recent_failures
    from public.portal_lookup_attempts
   where attempt_key in (phone_key, ip_key)
     and attempted_at > now() - interval '15 minutes';
  if recent_failures >= 8 then
    return null; -- نفس رد "غير موجود" حتى لا يُكشف سبب الرفض
  end if;

  select to_jsonb(c)
    into case_row
    from public.cases c
   where upper(c.case_code) = normalized_code
     and regexp_replace(coalesce(c.client_phone, ''), '[^0-9]', '', 'g') = normalized_phone
   limit 1;

  if case_row is not null then
    select coalesce(jsonb_agg(
             (select coalesce(jsonb_object_agg(k, v), '{}'::jsonb)
                from jsonb_each(to_jsonb(s)) as t(k, v)
               where k = any(allowed_session_keys))
             order by s.session_date desc, s.created_at desc), '[]'::jsonb)
      into session_rows
      from public.sessions s
     where s.case_id = case_row->>'id';

    return jsonb_build_object(
      'file_type', 'judicial',
      'file', (select coalesce(jsonb_object_agg(k, v), '{}'::jsonb)
                 from jsonb_each(case_row) as t(k, v)
                where k = any(allowed_case_keys)),
      'events', session_rows
    );
  end if;

  select to_jsonb(f)
    into professional_row
    from public.office_files f
   where upper(f.file_code) = normalized_code
     and regexp_replace(coalesce(f.client_phone, ''), '[^0-9]', '', 'g') = normalized_phone
     and f.archived = false
   limit 1;

  if professional_row is null then
    insert into public.portal_lookup_attempts (attempt_key) values (phone_key), (ip_key);
    return null;
  end if;

  select coalesce(jsonb_agg(to_jsonb(e) - 'office_id' order by e.event_date desc, e.created_at desc), '[]'::jsonb)
    into event_rows
    from public.file_events e
   where e.file_id = professional_row->>'id'
     and e.client_visible = true;

  return jsonb_build_object(
    'file_type', professional_row->>'file_type',
    'file', (select coalesce(jsonb_object_agg(k, v), '{}'::jsonb)
               from jsonb_each(professional_row) as t(k, v)
              where k = any(allowed_file_keys)),
    'events', event_rows
  );
end;
$$;

revoke all on function public.get_portal_file_data(text, text) from public;
grant execute on function public.get_portal_file_data(text, text) to anon, authenticated;
