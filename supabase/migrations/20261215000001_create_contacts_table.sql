-- Create contacts table for contact form submissions

-- Helper function for updated_at trigger (create if not exists)
create or replace function public.update_updated_at_column()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table if not exists public.contacts (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  phone text,
  subject text not null,
  message text not null,
  status text not null default 'new' check (status in ('new', 'read', 'replied', 'closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Enable RLS
alter table public.contacts enable row level security;

-- Only admins can view contacts
create policy "Admins can view contacts"
  on public.contacts
  for select
  using (
    exists (
      select 1 from public.profiles
      where id = auth.uid() and role = 'admin'
    )
  );

-- Admins can update contact status
create policy "Admins can update contacts"
  on public.contacts
  for update
  using (
    exists (
      select 1 from public.profiles
      where id = auth.uid() and role = 'admin'
    )
  );

-- Anyone can insert (for contact form)
create policy "Anyone can insert contacts"
  on public.contacts
  for insert
  with check (true);

-- Create updated_at trigger
create trigger update_contacts_updated_at
  before update on public.contacts
  for each row
  execute function public.update_updated_at_column();

-- Index for admin queries
create index if not exists contacts_created_at_idx on public.contacts (created_at desc);
create index if not exists contacts_status_idx on public.contacts (status);

-- Grant permissions for contact form (anon users need insert)
grant insert on public.contacts to anon;
grant insert on public.contacts to authenticated;
grant insert on public.contacts to service_role;
grant select on public.contacts to authenticated;
grant select on public.contacts to service_role;
grant update on public.contacts to authenticated;
grant update on public.contacts to service_role;