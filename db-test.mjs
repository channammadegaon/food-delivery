import { PGlite } from "@electric-sql/pglite";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
const db = new PGlite();
const ids = [1, 2, 3].map((n) => "00000000-0000-4000-8000-00000000000" + n);
const run = (sql) => db.exec(sql);
const who = (i) =>
  run("set role authenticated; set request.uid='" + ids[i] + "'");
const rows = async (sql) => (await db.query(sql)).rows;
await run(`create schema auth; create table auth.users(id uuid primary key);create role authenticated;create role anon;
create function auth.uid() returns uuid language sql stable as $$select current_setting('request.uid')::uuid$$;
grant usage on schema auth to authenticated;
insert into auth.users select unnest(array['${ids.join("','")}']::uuid[]);`);
for (const f of readdirSync("supabase/migrations").sort())
  await run(readFileSync("supabase/migrations/" + f, "utf8"));
await run(readFileSync("supabase/seed.sql", "utf8"));
await run("insert into staff values ('" + ids[2] + "',0);set role anon");
assert.equal((await rows("select * from menu_items")).length, 136);
await assert.rejects(rows("select * from orders"));
await who(0);
const lines = '[{"id":0,"n":2,"extra":true},{"id":0,"n":1,"extra":false}]';
await run(
  `insert into customer_state(cart) values ('{"shop":0,"lines":${lines}}')`,
);
const place = (total, area = "Koramangala") =>
  run(
    `insert into orders(shop,lines,area,street,payment,total) values(0,'${lines}','${area}','Demo Road 7','UPI',${total}) returning *`,
  );
await assert.rejects(place(1), /price changed/);
for (const bad of ["000000", "12345", "1234567", "A1B2", "", "---", " abc"])
  await assert.rejects(place(430, bad), /Invalid city/);
await place(430, "400001");
await assert.rejects(place(430), /Cart changed/);
assert.equal((await rows("select * from customer_state"))[0].cart.shop, -1);
assert.equal((await rows("update orders set status=1 returning *")).length, 0);
await who(1);
for (const table of ["orders", "customer_state", "staff"])
  assert.equal((await rows("select * from " + table)).length, 0);
await assert.rejects(run("insert into staff values ('" + ids[1] + "',0)"));
await who(2);
assert.equal((await rows("select * from customer_state")).length, 0);
assert.equal(
  (await rows("update menu_items set price=100 where shop=1 returning *"))
    .length,
  0,
);
assert.equal(
  (
    await rows(
      "update menu_items set available=false where shop=0 and dish=0 returning *",
    )
  ).length,
  1,
);
await assert.rejects(run("update orders set status=3"), /transition/);
for (const status of [1, 2, 3]) await run("update orders set status=" + status);
await who(0);
assert.equal((await rows("select status from orders"))[0].status, 3);
for (const area of [
  "Jaipur",
  "New Delhi",
  "Thiruvananthapuram",
  "मुंबई",
  "ಬೆಂಗಳೂರು",
  "Koramangala",
]) {
  await run(
    `update customer_state set cart='{"shop":0,"lines":[{"id":4,"n":1,"extra":false}]}'`,
  );
  await db.query(
    "insert into orders(shop,lines,area,street,payment,total) select 0,cart->'lines',$1,'Test flat 10','UPI',(select price from menu_items where shop=0 and dish=4)+30 from customer_state",
    [area],
  );
}
console.log(
  "Pricing, checkout atomicity, ownership, staff access and transitions passed",
);
await db.close();
