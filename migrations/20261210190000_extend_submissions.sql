-- Extend public.submissions:
--   • Add new text columns for submission detail and links.
--   • Change the unique constraint on reference from global to per-competition.
-- RLS policies on submissions are unchanged (defined in 20261210170000).

-- 1. Add new columns (all text, default '').
alter table public.submissions
  add column if not exists problem_statement    text not null default '',
  add column if not exists solution_description text not null default '',
  add column if not exists github_url           text not null default '',
  add column if not exists live_demo_url        text not null default '',
  add column if not exists demo_video_url       text not null default '',
  add column if not exists article_url          text not null default '',
  add column if not exists imported_reference   text not null default '';

-- 2. Drop the global unique constraint on reference.
--    PostgREST-generated constraint name follows the pattern <table>_<col>_key.
alter table public.submissions drop constraint if exists submissions_reference_key;

-- 3. Add a compound unique constraint: reference is unique within a competition.
alter table public.submissions
  add constraint submissions_competition_reference_key
  unique (competition_id, reference);

-- 4. Index on imported_reference for fast duplicate-checking during CSV import.
create index if not exists submissions_imported_ref_idx
  on public.submissions (competition_id, imported_reference)
  where imported_reference <> '';
