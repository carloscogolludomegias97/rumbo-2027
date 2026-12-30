-- Rumbo 2027 · RLS, triggers y funciones de hogar

-- ───────────────────────── Triggers comunes ─────────────────────────
create function private.touch() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := clock_timestamp();
  return new;
end $$;

-- El autor y el hogar de una fila no se pueden reasignar desde el cliente.
-- Sólo las funciones de vinculación activan 'app.moving'.
create function private.lock_owner() returns trigger
language plpgsql set search_path = '' as $$
begin
  if coalesce(current_setting('app.moving', true), '') <> 'on' then
    new.household_id := old.household_id;
    new.created_by := old.created_by;
  end if;
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['profiles','households','categories','house_projects','weddings','notification_settings'] loop
    execute format('create trigger touch before update on public.%I for each row execute function private.touch()', t);
  end loop;

  -- Tablas con visibilidad personal / compartida
  foreach t in array array['tasks','events','transactions','recurring','budgets','settlements','assets',
    'house_contributions','house_payments','mortgage_offers','snags','wedding_items','wedding_payments'] loop
    execute format('create trigger touch before update on public.%I for each row execute function private.touch()', t);
    execute format('create trigger lock_owner before update on public.%I for each row execute function private.lock_owner()', t);
    execute format('alter table public.%I enable row level security', t);
    execute format($p$create policy "ver propias o compartidas" on public.%I for select to authenticated
      using (created_by = (select auth.uid()) or (visibility = 'shared' and household_id = (select private.my_household())))$p$, t);
    execute format($p$create policy "crear en mi hogar" on public.%I for insert to authenticated
      with check (created_by = (select auth.uid()) and household_id = (select private.my_household()))$p$, t);
    -- El with check impide que la pareja convierta en personal algo que no es suyo.
    execute format($p$create policy "editar propias o compartidas" on public.%I for update to authenticated
      using (created_by = (select auth.uid()) or (visibility = 'shared' and household_id = (select private.my_household())))
      with check (household_id = (select private.my_household()) and (created_by = (select auth.uid()) or visibility = 'shared'))$p$, t);
    execute format($p$create policy "borrar propias o compartidas" on public.%I for delete to authenticated
      using (created_by = (select auth.uid()) or (visibility = 'shared' and household_id = (select private.my_household())))$p$, t);
  end loop;

  -- Tablas siempre compartidas por el hogar
  foreach t in array array['categories','house_projects','weddings'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format($p$create policy "miembros del hogar" on public.%I for all to authenticated
      using (household_id = (select private.my_household())) with check (household_id = (select private.my_household()))$p$, t);
  end loop;

  -- Tablas estrictamente propias
  foreach t in array array['push_subscriptions','notification_settings'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format($p$create policy "solo la persona titular" on public.%I for all to authenticated
      using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))$p$, t);
  end loop;
end $$;

-- El alta de dispositivos pasa por el servidor, que valida que el endpoint sea de un
-- servicio push conocido (el cron hace peticiones a esa URL).
revoke insert, update on public.push_subscriptions from authenticated, anon;

-- ───────────────────────── Personas y hogar ─────────────────────────
alter table public.profiles enable row level security;
create policy "ver perfil propio y de la pareja" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or id in (
    select user_id from public.household_members where household_id = (select private.my_household())));
create policy "editar perfil propio" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

alter table public.households enable row level security;
create policy "ver mi hogar" on public.households for select to authenticated
  using (id = (select private.my_household()));
create policy "editar mi hogar" on public.households for update to authenticated
  using (id = (select private.my_household())) with check (id = (select private.my_household()));

alter table public.household_members enable row level security;
create policy "ver miembros" on public.household_members for select to authenticated
  using (household_id = (select private.my_household()));
create policy "editar mis ingresos" on public.household_members for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
-- Impide cambiar de hogar con un UPDATE directo.
revoke insert, update, delete on public.household_members from authenticated, anon;
grant update (monthly_income) on public.household_members to authenticated;

alter table public.household_invites enable row level security;
create policy "ver invitaciones" on public.household_invites for select to authenticated
  using (household_id = (select private.my_household()));
create policy "anular invitaciones" on public.household_invites for delete to authenticated
  using (household_id = (select private.my_household()));

-- ───────────────────────── Integraciones ─────────────────────────
alter table public.calendar_accounts enable row level security;
create policy "ver mis cuentas" on public.calendar_accounts for select to authenticated
  using (user_id = (select auth.uid()));
create policy "ajustar mis cuentas" on public.calendar_accounts for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "desconectar mis cuentas" on public.calendar_accounts for delete to authenticated
  using (user_id = (select auth.uid()));
revoke insert, update on public.calendar_accounts from authenticated, anon;
grant update (default_visibility, push_shared) on public.calendar_accounts to authenticated;

alter table public.sync_log enable row level security;
create policy "ver mi registro" on public.sync_log for select to authenticated
  using (account_id in (select id from public.calendar_accounts where user_id = (select auth.uid())));

alter table public.calendar_feeds enable row level security;
create policy "mi feed" on public.calendar_feeds for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- RLS sin políticas: inaccesibles salvo para service_role.
alter table public.calendar_credentials enable row level security;
alter table public.event_links enable row level security;
alter table public.event_deletions enable row level security;
alter table public.notification_log enable row level security;
revoke all on public.calendar_credentials, public.event_links, public.event_deletions, public.notification_log
  from anon, authenticated;

-- Al borrar un evento en la app, deja constancia para borrarlo también fuera.
create function private.record_event_deletion() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.event_deletions (account_id, external_id, etag)
  select l.account_id, l.external_id, l.etag from public.event_links l
  -- La cuenta puede estar borrándose en la misma cascada.
  join public.calendar_accounts a on a.id = l.account_id
  where l.event_id = old.id
  on conflict do nothing;
  return old;
end $$;
create trigger record_event_deletion before delete on public.events
  for each row execute function private.record_event_deletion();

-- ───────────────────────── Alta de usuarios ─────────────────────────
create function private.seed_categories(hid uuid) returns void
language sql set search_path = '' as $$
  insert into public.categories (household_id, name, kind, icon, color_slot, keywords) values
    (hid, 'Vivienda', 'expense', 'home', 1, '{alquiler,comunidad,hipoteca,ibi}'),
    (hid, 'Supermercado', 'expense', 'shopping-cart', 2, '{mercadona,carrefour,lidl,aldi,dia,alcampo,consum,eroski,ahorramas,hipercor,supermercado}'),
    (hid, 'Restaurantes', 'expense', 'utensils', 3, '{restaurante,bar,cafeteria,glovo,uber eats,just eat,telepizza,mcdonald,burger}'),
    (hid, 'Transporte', 'expense', 'car', 4, '{repsol,cepsa,moeve,gasolinera,renfe,metro,emt,cabify,uber,bolt,parking,peaje}'),
    (hid, 'Suministros', 'expense', 'zap', 5, '{iberdrola,endesa,naturgy,canal de isabel,aguas,movistar,vodafone,orange,digi,masmovil}'),
    (hid, 'Ocio y suscripciones', 'expense', 'clapperboard', 6, '{netflix,spotify,hbo,disney,prime video,cine,ticketmaster,steam}'),
    (hid, 'Compras', 'expense', 'shopping-bag', 7, '{amazon,zara,ikea,decathlon,el corte ingles,mediamarkt,leroy merlin}'),
    (hid, 'Salud', 'expense', 'heart-pulse', 8, '{farmacia,dentista,sanitas,adeslas,clinica,gimnasio}'),
    (hid, 'Viajes', 'expense', 'plane', 1, '{booking,airbnb,iberia,vueling,ryanair,hotel}'),
    (hid, 'Casa nueva', 'expense', 'key-round', 2, '{promotora,notaria,registro propiedad}'),
    (hid, 'Boda', 'expense', 'gem', 3, '{finca,catering,floristeria}'),
    (hid, 'Otros gastos', 'expense', 'circle-ellipsis', 8, '{}'),
    (hid, 'Nómina', 'income', 'briefcase', 1, '{nomina,salario,sueldo}'),
    (hid, 'Otros ingresos', 'income', 'coins', 3, '{bizum recibido,devolucion,intereses}')
  on conflict do nothing
$$;

create function private.new_household_for(uid uuid) returns uuid
language plpgsql set search_path = '' as $$
declare hid uuid;
begin
  insert into public.households default values returning id into hid;
  insert into public.household_members (household_id, user_id) values (hid, uid)
    on conflict (user_id) do update set household_id = excluded.household_id, joined_at = now();
  perform private.seed_categories(hid);
  insert into public.house_projects (household_id) values (hid);
  insert into public.weddings (household_id) values (hid);
  return hid;
end $$;

create function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name) values (
    new.id,
    left(coalesce(nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''),
      nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
      nullif(split_part(new.email, '@', 1), ''), 'Yo'), 60));
  perform private.new_household_for(new.id);
  insert into public.notification_settings (user_id) values (new.id);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

-- ───────────────────────── Vinculación de la pareja ─────────────────────────
create function public.create_invite() returns public.household_invites
language plpgsql security definer set search_path = '' as $$
declare
  hid uuid := private.my_household();
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  bytes bytea := extensions.gen_random_bytes(10);
  code text := '';
  inv public.household_invites;
begin
  if hid is null then raise exception 'NOT_AUTHENTICATED'; end if;
  if (select count(*) from public.household_members where household_id = hid) >= 2 then
    raise exception 'HOUSEHOLD_FULL';
  end if;
  for i in 0..9 loop
    code := code || substr(alphabet, get_byte(bytes, i) % 32 + 1, 1);
  end loop;
  delete from public.household_invites where household_id = hid and used_at is null;
  insert into public.household_invites (household_id, code, created_by)
    values (hid, code, auth.uid()) returning * into inv;
  return inv;
end $$;

create function public.invite_info(invite_code text)
returns table (household_name text, inviter_name text)
language sql stable security definer set search_path = '' as $$
  select h.name, p.display_name
  from public.household_invites i
  join public.households h on h.id = i.household_id
  join public.profiles p on p.id = i.created_by
  where i.code = upper(trim(invite_code)) and i.used_at is null and i.expires_at > now()
$$;

-- Mueve filas de un hogar a otro. Con only_user, sólo lo personal de esa persona.
create function private.move_rows(from_h uuid, to_h uuid, uid uuid, only_personal boolean) returns void
language plpgsql set search_path = '' as $$
declare t text;
begin
  perform set_config('app.moving', 'on', true);
  -- Copia en destino las categorías que falten y reasigna por nombre y tipo.
  insert into public.categories (household_id, name, kind, icon, color_slot, keywords)
    select to_h, name, kind, icon, color_slot, keywords from public.categories where household_id = from_h
    on conflict do nothing;
  foreach t in array array['tasks','events','recurring','transactions','budgets','settlements','assets',
    'house_contributions','house_payments','mortgage_offers','snags','wedding_items','wedding_payments'] loop
    execute format(
      'update public.%I set household_id = $1 where household_id = $2 and created_by = $3 and (not $4 or visibility = ''personal'')', t)
      using to_h, from_h, uid, only_personal;
  end loop;
  foreach t in array array['recurring','transactions','budgets'] loop
    execute format(
      'update public.%I r set category_id = dst.id from public.categories src, public.categories dst
        where r.household_id = $1 and r.category_id = src.id and src.household_id = $2
          and dst.household_id = $1 and dst.name = src.name and dst.kind = src.kind', t)
      using to_h, from_h;
  end loop;
  perform set_config('app.moving', 'off', true);
end $$;

create function public.accept_invite(invite_code text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  inv public.household_invites;
  old_h uuid := private.my_household();
begin
  if uid is null then raise exception 'NOT_AUTHENTICATED'; end if;
  select * into inv from public.household_invites
    where code = upper(trim(invite_code)) and used_at is null and expires_at > now() for update;
  if not found then raise exception 'INVITE_INVALID'; end if;
  if inv.household_id = old_h then raise exception 'INVITE_OWN'; end if;
  perform 1 from public.households where id in (inv.household_id, old_h) order by id for update;
  if (select count(*) from public.household_members where household_id = inv.household_id) >= 2 then
    raise exception 'HOUSEHOLD_FULL';
  end if;
  if (select count(*) from public.household_members where household_id = old_h) > 1 then
    raise exception 'ALREADY_LINKED';
  end if;

  update public.household_members set household_id = inv.household_id, joined_at = now() where user_id = uid;
  perform private.move_rows(old_h, inv.household_id, uid, false);
  update public.household_invites set used_by = uid, used_at = now() where id = inv.id;
  -- Sólo si queda completamente vacío (podría haber datos de una expareja).
  if not exists (select 1 from public.household_members where household_id = old_h) then
    delete from public.households where id = old_h;
  end if;
  return inv.household_id;
end $$;

-- Quien sale se lleva lo personal; lo compartido permanece en el hogar.
create function public.leave_household() returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  old_h uuid := private.my_household();
  new_h uuid;
begin
  if uid is null then raise exception 'NOT_AUTHENTICATED'; end if;
  perform 1 from public.households where id = old_h for update;
  if (select count(*) from public.household_members where household_id = old_h) < 2 then
    raise exception 'NOT_LINKED';
  end if;
  new_h := private.new_household_for(uid);
  perform private.move_rows(old_h, new_h, uid, true);
  return new_h;
end $$;

revoke all on function public.create_invite(), public.accept_invite(text), public.leave_household(), public.invite_info(text) from public, anon;
grant execute on function public.create_invite(), public.accept_invite(text), public.leave_household(), public.invite_info(text) to authenticated;
revoke all on all functions in schema private from public, anon, authenticated;
grant execute on function private.my_household() to authenticated, service_role;

-- ───────────────────────── Realtime y Storage ─────────────────────────
alter publication supabase_realtime add table
  public.tasks, public.events, public.transactions, public.recurring, public.budgets, public.settlements,
  public.assets, public.categories, public.house_projects, public.house_contributions, public.house_payments,
  public.mortgage_offers, public.snags, public.weddings, public.wedding_items, public.wedding_payments,
  public.household_members, public.households;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('receipts', 'receipts', false, 10485760, '{application/pdf,image/jpeg,image/png,image/webp,image/heic}')
on conflict (id) do nothing;

-- Ruta: <household_id>/<archivo>
create policy "justificantes del hogar" on storage.objects for all to authenticated
  using (bucket_id = 'receipts' and (storage.foldername(name))[1] = (select private.my_household())::text)
  with check (bucket_id = 'receipts' and (storage.foldername(name))[1] = (select private.my_household())::text);
