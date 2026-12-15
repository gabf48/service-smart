-- Fix RLS policy for contacts table - ensure insert works for anon
drop policy if exists "Anyone can insert contacts" on public.contacts;

create policy "Anyone can insert contacts"
  on public.contacts
  for insert
  with check (true);

-- Ensure grants are applied
grant insert on public.contacts to anon;
grant insert on public.contacts to authenticated;
grant insert on public.contacts to service_role;
grant select on public.contacts to authenticated;
grant select on public.contacts to service_role;
grant update on public.contacts to authenticated;
grant update on public.contacts to service_role;