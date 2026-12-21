-- One JSON workspace per signed-in user. Photos and videos stay in the browser.
create table if not exists public.workspaces (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.workspaces enable row level security;

create policy "Read own workspace" on public.workspaces
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Create own workspace" on public.workspaces
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Update own workspace" on public.workspaces
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Delete own workspace" on public.workspaces
  for delete to authenticated using ((select auth.uid()) = user_id);
