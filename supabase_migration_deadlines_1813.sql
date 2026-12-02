-- Qayd 1.8.13: cloud synchronization for legal deadlines
create table if not exists public.deadlines (
  id text primary key,
  office_id text not null references public.offices(office_id) on update cascade,
  case_id text references public.cases(id) on update cascade on delete set null,
  legal_file_id text references public.legal_files(id) on update cascade on delete set null,
  preset text not null check (preset in ('appeal', 'appeal_summary', 'cassation', 'decision_appeal', 'renew_struck', 'expedite_stay', 'custom')),
  label text not null,
  start_date date not null,
  days integer not null default 0 check (days >= 0),
  lead_days integer not null default 0 check (lead_days >= 0),
  due_date date not null,
  note text,
  completed boolean not null default false,
  cancelled boolean not null default false,
  appeal_info jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists deadlines_office_due_date_idx on public.deadlines (office_id, due_date);
create index if not exists deadlines_case_id_idx on public.deadlines (case_id);
create index if not exists deadlines_legal_file_id_idx on public.deadlines (legal_file_id);

alter table public.deadlines enable row level security;

 drop policy if exists deadlines_select_member on public.deadlines;
create policy deadlines_select_member on public.deadlines
  for select to authenticated
  using (is_office_member(office_id));

 drop policy if exists deadlines_insert_member on public.deadlines;
create policy deadlines_insert_member on public.deadlines
  for insert to authenticated
  with check (is_office_member(office_id));

 drop policy if exists deadlines_update_member on public.deadlines;
create policy deadlines_update_member on public.deadlines
  for update to authenticated
  using (is_office_member(office_id))
  with check (is_office_member(office_id));

 drop policy if exists deadlines_delete_manager on public.deadlines;
create policy deadlines_delete_manager on public.deadlines
  for delete to authenticated
  using (has_office_role(office_id, array['manager'::text]));

comment on table public.deadlines is 'Qayd legal deadlines and appeal limitation dates synchronized from desktop clients';
