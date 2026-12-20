ALTER TABLE public.cashier_reports ADD COLUMN IF NOT EXISTS birth_certificate_till numeric(12,2) NOT NULL DEFAULT 0;
ALTER TABLE public.cashier_reports ADD COLUMN IF NOT EXISTS cash numeric(12,2) NOT NULL DEFAULT 0;
