import { shops, dishes } from "./data.ts";
import { writeFileSync } from "node:fs";
const json = (value) =>
  "'" + JSON.stringify(value).replaceAll("'", "''") + "'::jsonb";
const restaurants = shops.map(
  ({ menu, ...s }, i) => "(" + i + "," + json(s) + ")",
);
const items = shops.flatMap((s, i) =>
  s.menu.map(
    (id, pos) =>
      "(" + [i, id, pos, json(dishes[id]), dishes[id].price].join(",") + ")",
  ),
);
writeFileSync(
  "supabase/seed.sql",
  "insert into public.restaurants(id,info) values\n" +
    restaurants.join(",\n") +
    " on conflict do nothing;\ninsert into public.menu_items(shop,dish,position,details,price) values\n" +
    items.join(",\n") +
    " on conflict do nothing;\n",
);
