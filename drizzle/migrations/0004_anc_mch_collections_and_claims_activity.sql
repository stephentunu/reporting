ALTER TABLE public.claims_reports ADD COLUMN IF NOT EXISTS inpatient_activity jsonb NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE public.anc_reports ADD COLUMN IF NOT EXISTS insurance_counts jsonb NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE public.anc_reports ADD COLUMN IF NOT EXISTS mpesa_amount numeric(12,2) NOT NULL DEFAULT 0;
ALTER TABLE public.anc_reports ADD COLUMN IF NOT EXISTS cash_amount numeric(12,2) NOT NULL DEFAULT 0;
ALTER TABLE public.anc_reports ADD COLUMN IF NOT EXISTS total_collection numeric(12,2) NOT NULL DEFAULT 0;
ALTER TABLE public.mch_reports ADD COLUMN IF NOT EXISTS mpesa_amount numeric(12,2) NOT NULL DEFAULT 0;
ALTER TABLE public.mch_reports ADD COLUMN IF NOT EXISTS cash_amount numeric(12,2) NOT NULL DEFAULT 0;
ALTER TABLE public.mch_reports ADD COLUMN IF NOT EXISTS total_collection numeric(12,2) NOT NULL DEFAULT 0;