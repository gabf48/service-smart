-- Fix grants for contacts table (RLS insert policy requires grants)
grant insert on public.contacts to anon;
grant insert on public.contacts to authenticated;
grant insert on public.contacts to service_role;
grant select on public.contacts to authenticated;
grant select on public.contacts to service_role;
grant update on public.contacts to authenticated;
grant update on public.contacts to service_role;