create table public.reception_reports (
  id uuid primary key default gen_random_uuid(),
  report_date date not null,
  receptionist_name text not null,
  staff_id text not null,
  admissions jsonb not null,
  admissions_total integer not null default 0,
  outpatients jsonb not null,
  outpatients_total integer not null default 0,
  created_at timestamptz not null default now()
);

create table public.claims_reports (
  id uuid primary key default gen_random_uuid(),
  report_date date not null,
  officer_name text not null,
  officer_id text not null,
  outpatient_claims jsonb not null,
  inpatient_claims jsonb not null,
  outpatient_claimed_total integer not null default 0,
  outpatient_pending_total integer not null default 0,
  inpatient_claimed_total integer not null default 0,
  inpatient_pending_total integer not null default 0,
  created_at timestamptz not null default now()
);

create table public.audit_events (
  id uuid primary key default gen_random_uuid(),
  portal text not null,
  action text not null,
  actor_name text,
  details jsonb,
  created_at timestamptz not null default now()
);

grant select, insert on public.reception_reports to anon, authenticated;
grant all on public.reception_reports to service_role;
grant select, insert on public.claims_reports to anon, authenticated;
grant all on public.claims_reports to service_role;
grant select, insert on public.audit_events to anon, authenticated;
grant all on public.audit_events to service_role;

alter table public.reception_reports enable row level security;
alter table public.claims_reports enable row level security;
alter table public.audit_events enable row level security;

create policy "internal users can submit reception reports"
  on public.reception_reports for insert to anon, authenticated with check (true);
create policy "internal users can view reception reports"
  on public.reception_reports for select to anon, authenticated using (true);

create policy "internal users can submit claims reports"
  on public.claims_reports for insert to anon, authenticated with check (true);
create policy "internal users can view claims reports"
  on public.claims_reports for select to anon, authenticated using (true);

create policy "internal users can record audit events"
  on public.audit_events for insert to anon, authenticated with check (true);
create policy "internal users can view audit events"
  on public.audit_events for select to anon, authenticated using (true);