create table public.rooms (
  code text primary key check (code ~ '^[A-Z0-9]{4,8}$'),
  state jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.rooms enable row level security;
create policy "rooms read" on public.rooms for select to anon using (true);
create policy "rooms insert" on public.rooms for insert to anon with check (true);
create policy "rooms update" on public.rooms for update to anon using (true) with check (true);
create index rooms_updated_idx on public.rooms (updated_at);
