-- Roles are assigned by the project owner, never by a sign-up form.
create schema if not exists private;
create table public.restaurants(
 id integer primary key, info jsonb not null, delivery_fee integer not null default 30 check(delivery_fee>=0)
);
create table public.menu_items(
 shop integer references public.restaurants, dish integer not null, position integer not null,
 details jsonb not null, price integer not null check(price between 1 and 100000),
 available boolean not null default true, extra_price integer not null default 20 check(extra_price>=0),
 primary key(shop,dish)
);
create table public.staff(
 member uuid references auth.users on delete cascade, shop integer references public.restaurants,
 primary key(member,shop)
);
create table public.customer_state(
 customer uuid primary key default auth.uid() references auth.users on delete cascade,
 cart jsonb not null default '{"shop":-1,"lines":[]}' check(jsonb_typeof(cart)='object' and length(cart::text)<12000),
 addresses jsonb not null default '{}' check(jsonb_typeof(addresses)='object' and length(addresses::text)<5000),
 revision integer not null default 0
);
create table public.orders(
 id uuid primary key default gen_random_uuid(), customer uuid not null default auth.uid() references auth.users on delete cascade,
 shop integer not null references public.restaurants,
 created_at timestamptz not null default now(), lines jsonb not null,
 street text not null, area text not null, payment text not null check(payment in ('UPI','Card','Cash on delivery')),
 total integer not null check(total>0), status smallint not null default 0 check(status between 0 and 4)
);
create index on public.orders(customer,created_at desc);
create index on public.orders(shop,created_at desc);
alter table public.restaurants enable row level security;
alter table public.menu_items enable row level security;
alter table public.staff enable row level security;
alter table public.customer_state enable row level security;
alter table public.orders enable row level security;
revoke all on public.restaurants,public.menu_items,public.staff,public.customer_state,public.orders from public,anon,authenticated;
grant select on public.restaurants, public.menu_items to anon,authenticated;
grant select on public.staff,public.orders,public.customer_state to authenticated;
grant insert(cart,addresses),update(cart,addresses) on public.customer_state to authenticated;
grant insert(shop,lines,street,area,payment,total),update(status) on public.orders to authenticated;
grant update(price,available) on public.menu_items to authenticated;
create policy read_catalog on public.restaurants for select to anon,authenticated using(true);
create policy read_menu on public.menu_items for select to anon,authenticated using(true);
create policy own_memberships on public.staff for select to authenticated using(member=(select auth.uid()));
create policy own_state on public.customer_state for all to authenticated using(customer=(select auth.uid())) with check(customer=(select auth.uid()));
create policy shop_menu on public.menu_items for update to authenticated
 using(shop in (select s.shop from public.staff s where s.member=(select auth.uid())))
 with check(shop in (select s.shop from public.staff s where s.member=(select auth.uid())));
create policy related_orders on public.orders for select to authenticated
 using(customer=(select auth.uid()) or shop in(select s.shop from public.staff s where s.member=(select auth.uid())));
create policy place_order on public.orders for insert to authenticated with check(customer=(select auth.uid()) and status=0);
create policy staff_progress on public.orders for update to authenticated
 using(shop in (select s.shop from public.staff s where s.member=(select auth.uid())))
 with check(shop in (select s.shop from public.staff s where s.member=(select auth.uid())));
create function private.bump_revision() returns trigger language plpgsql set search_path='' as $$
begin new.revision=old.revision+1; return new; end $$;
create trigger revision before update on public.customer_state for each row execute function private.bump_revision();
create function private.verify_order() returns trigger language plpgsql set search_path='' as $$
declare
 item public.menu_items; part jsonb; expected integer; receipt jsonb:='[]'; basket jsonb; qty integer;
begin
 if tg_op='UPDATE' then
  if not ((old.status between 0 and 2 and new.status=old.status+1) or (old.status=0 and new.status=4))
   then raise exception 'Invalid order transition'; end if;
  return new;
 end if;
 if char_length(trim(new.street)) not between 5 and 200 or char_length(regexp_replace(new.street,'[^[:alnum:]]','','g'))<5 or new.street !~ '[[:alpha:]]'
 then raise exception 'Invalid delivery address'; end if;
 select cart into basket from public.customer_state where customer=auth.uid() for update;
 if basket is distinct from jsonb_build_object('shop',new.shop,'lines',new.lines)
 then raise exception 'Cart changed. Reload before ordering.'; end if;
 select delivery_fee into expected from public.restaurants where id=new.shop and (info->'delivery') ? new.area;
 if expected is null or jsonb_typeof(new.lines)<>'array' or jsonb_array_length(new.lines) not between 1 and 100
 then raise exception 'Delivery or cart unavailable'; end if;
 for part in select * from jsonb_array_elements(new.lines) loop
  qty=(part->>'n')::integer;
  select * into item from public.menu_items where shop=new.shop and dish=(part->>'id')::integer and available;
  if item.shop is null or qty is null or qty not between 1 and 99 or jsonb_typeof(part->'extra') is distinct from 'boolean'
   or ((part->>'extra')::boolean and (item.details->>'extra') is null)
   or part<>jsonb_build_object('n',qty,'id',item.dish,'extra',(part->>'extra')::boolean)
   then raise exception 'Invalid menu selection'; end if;
  expected=expected+qty*(item.price+case when (part->>'extra')::boolean then item.extra_price else 0 end);
  receipt=receipt||jsonb_build_array(part||jsonb_build_object('name',item.details->>'name','price',item.price,'extraPrice',item.extra_price));
 end loop;
 if expected<>new.total then raise exception 'Menu price changed. Reload before ordering.'; end if;
 new.lines=receipt;
 update public.customer_state set cart='{"shop":-1,"lines":[]}',addresses=addresses||jsonb_build_object(new.area,trim(new.street)) where customer=auth.uid();
 return new;
end $$;
create trigger verify_order before insert or update on public.orders for each row execute function private.verify_order();
