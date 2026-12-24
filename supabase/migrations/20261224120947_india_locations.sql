create or replace function private.verify_order() returns trigger language plpgsql set search_path='' as $$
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
 -- A shared catalogue uses format checks only. Keep Unicode city names and combining marks.
 if not (new.area ~ '^[1-9][0-9]{5}$' or
  (char_length(new.area) between 2 and 80 and new.area=btrim(new.area)
   and new.area ~ '^[[:alpha:]]' and new.area ~ '[[:alpha:]].*[[:alpha:]]'
   and new.area !~ '[[:digit:][:cntrl:]]' and translate(new.area, $punct$.'()-$punct$, '') !~ '[!-/:-@\[-`{-~]' )) then
   raise exception 'Invalid city or PIN code';
 end if;
 select delivery_fee into expected from public.restaurants where id=new.shop;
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
