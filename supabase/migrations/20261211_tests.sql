-- Applied to project lnbcageoywoipokasxgp as migration "tests_monthly_scores" (copy kept for reference).
-- Group tests (e.g. the monthly test) with each student's score. Kept outside the center document,
-- like attendance, so a teacher can enter scores for their own groups without seeing anything else.
create table public.tests (
  center_id uuid not null references public.centers(id) on delete cascade,
  id text not null check (id ~ '^[A-Za-z0-9_-]{1,40}$'),
  group_id text not null check (char_length(group_id) between 1 and 40),
  day date not null,
  title text not null check (char_length(btrim(title)) between 1 and 80),
  max_score numeric not null check (max_score > 0 and max_score <= 10000),
  scores jsonb not null default '{}'::jsonb check (jsonb_typeof(scores) = 'object' and pg_column_size(scores) < 20000),
  created_by uuid default auth.uid(),
  updated_at timestamptz not null default now(),
  primary key (center_id, id)
);
create index tests_center_day on public.tests (center_id, day);
alter table public.tests enable row level security;
create policy tests_read on public.tests for select to authenticated using ((select public.can_read_group(center_id, group_id)));
create policy tests_insert on public.tests for insert to authenticated with check ((select public.can_write_group(center_id, group_id)));
create policy tests_update on public.tests for update to authenticated using ((select public.can_write_group(center_id, group_id))) with check ((select public.can_write_group(center_id, group_id)));
create policy tests_delete on public.tests for delete to authenticated using ((select public.can_write_group(center_id, group_id)));
revoke all on public.tests from anon;
grant select, insert, update, delete on public.tests to authenticated;
create or replace function public.tests_touch() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;
create trigger tests_touch before update on public.tests for each row execute function public.tests_touch();
