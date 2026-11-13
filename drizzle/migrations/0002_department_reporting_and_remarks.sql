ALTER TABLE public.reception_reports ADD COLUMN IF NOT EXISTS remarks text;
ALTER TABLE public.claims_reports ADD COLUMN IF NOT EXISTS remarks text;

CREATE TABLE public.anc_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_date date NOT NULL,
  reporter_name text NOT NULL,
  staff_id text NOT NULL,
  first_ancs integer NOT NULL DEFAULT 0,
  revisits integer NOT NULL DEFAULT 0,
  total_patients integer NOT NULL DEFAULT 0,
  remarks text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, DELETE ON public.anc_reports TO anon, authenticated;
GRANT ALL ON public.anc_reports TO service_role;
ALTER TABLE public.anc_reports ENABLE ROW LEVEL SECURITY;
CREATE POLICY "internal users can view ANC reports" ON public.anc_reports FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "internal users can submit ANC reports" ON public.anc_reports FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "internal users can delete ANC reports" ON public.anc_reports FOR DELETE TO anon, authenticated USING (true);

CREATE TABLE public.mch_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_date date NOT NULL,
  reporter_name text NOT NULL,
  staff_id text NOT NULL,
  payment_counts jsonb NOT NULL DEFAULT '{}'::jsonb,
  total_patients integer NOT NULL DEFAULT 0,
  remarks text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, DELETE ON public.mch_reports TO anon, authenticated;
GRANT ALL ON public.mch_reports TO service_role;
ALTER TABLE public.mch_reports ENABLE ROW LEVEL SECURITY;
CREATE POLICY "internal users can view MCH reports" ON public.mch_reports FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "internal users can submit MCH reports" ON public.mch_reports FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "internal users can delete MCH reports" ON public.mch_reports FOR DELETE TO anon, authenticated USING (true);

CREATE TABLE public.cashier_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_date date NOT NULL,
  reporter_name text NOT NULL,
  staff_id text NOT NULL,
  pochi_la_biashara numeric(12,2) NOT NULL DEFAULT 0,
  kcb numeric(12,2) NOT NULL DEFAULT 0,
  ambulance_till numeric(12,2) NOT NULL DEFAULT 0,
  send_money numeric(12,2) NOT NULL DEFAULT 0,
  total_collected numeric(12,2) NOT NULL DEFAULT 0,
  pending_charges numeric(12,2) NOT NULL DEFAULT 0,
  remarks text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, DELETE ON public.cashier_reports TO anon, authenticated;
GRANT ALL ON public.cashier_reports TO service_role;
ALTER TABLE public.cashier_reports ENABLE ROW LEVEL SECURITY;
CREATE POLICY "internal users can view cashier reports" ON public.cashier_reports FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "internal users can submit cashier reports" ON public.cashier_reports FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "internal users can delete cashier reports" ON public.cashier_reports FOR DELETE TO anon, authenticated USING (true);