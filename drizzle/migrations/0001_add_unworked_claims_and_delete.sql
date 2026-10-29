alter table public.reception_reports
  add column unworked_admissions_total integer not null default 0,
  add column unworked_outpatients_total integer not null default 0;

grant delete on public.reception_reports to anon, authenticated;
grant delete on public.claims_reports to anon, authenticated;

create policy "internal users can delete reception reports"
  on public.reception_reports for delete to anon, authenticated using (true);

create policy "internal users can delete claims reports"
  on public.claims_reports for delete to anon, authenticated using (true);