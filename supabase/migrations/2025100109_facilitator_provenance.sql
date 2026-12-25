-- 2025100109_facilitator_provenance.sql
-- Tracks data provenance for multi-modal expert elicitation:
--   entry_mode: 'self_submitted' (expert filled directly) vs 'facilitator_entered' (researcher entered from paper/interview/FGD/Excel)
--   collection_method: 'direct' | 'interview' | 'paper_form' | 'fgd' | 'excel_import'
-- Idempotent: safe to re-run.

ALTER TABLE public.case_experts
  ADD COLUMN IF NOT EXISTS entry_mode character varying(30) NOT NULL DEFAULT 'self_submitted',
  ADD COLUMN IF NOT EXISTS collection_method character varying(30) NOT NULL DEFAULT 'direct',
  ADD COLUMN IF NOT EXISTS entered_by uuid REFERENCES public.users(id),
  ADD COLUMN IF NOT EXISTS facilitator_notes text;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'case_experts_entry_mode_check') THEN
    ALTER TABLE public.case_experts
      ADD CONSTRAINT case_experts_entry_mode_check
      CHECK (entry_mode IN ('self_submitted', 'facilitator_entered'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'case_experts_collection_method_check') THEN
    ALTER TABLE public.case_experts
      ADD CONSTRAINT case_experts_collection_method_check
      CHECK (collection_method IN ('direct', 'interview', 'paper_form', 'fgd', 'excel_import'));
  END IF;
END
$$;
