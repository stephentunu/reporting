ALTER TABLE public.anc_reports ADD COLUMN IF NOT EXISTS maternity_sha_discharges integer NOT NULL DEFAULT 0;
ALTER TABLE public.anc_reports ADD COLUMN IF NOT EXISTS maternity_cash_discharges integer NOT NULL DEFAULT 0;
ALTER TABLE public.anc_reports ADD COLUMN IF NOT EXISTS deliveries integer NOT NULL DEFAULT 0;
ALTER TABLE public.anc_reports ADD COLUMN IF NOT EXISTS ambulating_mothers integer NOT NULL DEFAULT 0;
ALTER TABLE public.anc_reports ADD COLUMN IF NOT EXISTS maternity_referrals integer NOT NULL DEFAULT 0;
ALTER TABLE public.anc_reports ADD COLUMN IF NOT EXISTS pending_discharge_ins integer NOT NULL DEFAULT 0;