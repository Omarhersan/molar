CREATE TABLE public.sync_log (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  source_system TEXT DEFAULT 'sidexis',
  run_started_at TIMESTAMPTZ NOT NULL,
  run_finished_at TIMESTAMPTZ,
  status TEXT DEFAULT 'running',
  files_found INTEGER DEFAULT 0,
  files_synced INTEGER DEFAULT 0,
  files_skipped INTEGER DEFAULT 0,
  files_pending_review INTEGER DEFAULT 0,
  files_failed INTEGER DEFAULT 0,
  errors JSONB,
  created_at TIMESTAMPTZ DEFAULT now()
);
