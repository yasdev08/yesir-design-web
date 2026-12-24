-- Where the lead comes from.
-- source:     answer to "How did you hear about us?" (optional select in the forms)
-- utm_source: utm_source of the first page visited, e.g. "ouedkniss"
alter table public.leads
  add column if not exists source text,
  add column if not exists utm_source text;

-- Refresh the API schema cache so the new columns are accepted immediately.
notify pgrst, 'reload schema';
