import { createClient, type User } from "@supabase/supabase-js";
import { useState, useEffect } from "react";
import { shops, dishes, type Dish, type Restaurant } from "./data";
const url = import.meta.env.VITE_SUPABASE_URL,
  key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
if (key && !key.startsWith("sb_publishable_"))
  throw Error("Only public Supabase publishable keys are allowed");
export const db = url && key ? createClient(url, key) : null;
export type Line = { id: number; n: number; extra: boolean };
export type Cart = { shop: number; lines: Line[] };
export type Order = Cart & {
  total: number;
  date: number;
  address: string;
  payment: string;
  status?: number;
};
type Menu = {
  shop: number;
  dish: number;
  details: Dish;
  price: number;
  extra_price: number;
  available: boolean;
};
type Listing = {
  id: number;
  info: Omit<Restaurant, "menu">;
  delivery_fee: number;
};
type State = {
  cart: Cart;
  addresses: Record<string, string>;
  revision: number;
};
export type Cloud = {
  user: User | null;
  stores: Listing[];
  items: Menu[];
  roles: number[];
  profile?: State;
  orders: Order[];
};
export const labels = [
  "Order placed",
  "Preparing your food",
  "Out for delivery",
  "Delivered",
  "Rejected",
];
export function mapOrder(row: any): Order {
  return {
    shop: row.shop,
    lines: row.lines,
    status: row.status,
    date: Date.parse(row.created_at),
    total: row.total,
    address: row.street + ", " + row.area,
    payment: row.payment,
  };
}
export async function loadOrders(id: string) {
  const result = await db!
    .from("orders")
    .select("*")
    .eq("customer", id)
    .order("created_at", { ascending: false })
    .throwOnError();
  return result.data.map(mapOrder);
}
async function load(user: User | null): Promise<Cloud> {
  const [stores, items] = await Promise.all([
    db!.from("restaurants").select("*").order("id").throwOnError(),
    db!.from("menu_items").select("*").order("position").throwOnError(),
  ]);
  if (!stores.data.length || !items.data.length) throw Error("Empty catalogue");
  const data: Cloud = {
    user,
    stores: stores.data as Listing[],
    items: items.data as Menu[],
    roles: [],
    orders: [],
  };
  if (user) {
    let profile = (
      await db!
        .from("customer_state")
        .select("revision,cart,addresses")
        .maybeSingle()
        .throwOnError()
    ).data as State | null;
    if (!profile)
      profile = (
        await db!
          .from("customer_state")
          .insert({ addresses: {} })
          .select("revision,cart,addresses")
          .single()
          .throwOnError()
      ).data as State;
    data.profile = profile;
    data.orders = await loadOrders(user.id);
    data.roles = (
      await db!.from("staff").select("shop").throwOnError()
    ).data.map((x) => x.shop);
  }
  return data;
}
export function Connected({
  render,
}: {
  render: (data?: Cloud) => React.ReactNode;
}) {
  const [data, set] = useState<Cloud>(),
    [error, fail] = useState(false);
  useEffect(() => {
    if (!db) return;
    let active = true,
      last: string | undefined;
    const {
      data: { subscription },
    } = db.auth.onAuthStateChange((_, session) => {
      const user = session?.user || null,
        id = user?.id || "guest";
      if (last === id) return;
      last = id;
      set(undefined);
      fail(false);
      setTimeout(() => {
        if (active && id === last)
          load(user)
            .then((x) => {
              if (active && id === last) set(x);
            })
            .catch(() => {
              if (active && id === last) fail(true);
            });
      }, 0);
    });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);
  if (!db) return render();
  if (error)
    return (
      <main className="wrap narrow">
        <h1>Tindi</h1>
        <p>
          Couldn’t load your account or menu. Check the connection and retry.
        </p>
        <button className="primary" onClick={() => location.reload()}>
          Retry
        </button>
        <button
          className="back"
          onClick={() => db!.auth.signOut({ scope: "local" })}
        >
          Sign out
        </button>
      </main>
    );
  return data ? (
    render(data)
  ) : (
    <main className="wrap narrow">Loading Tindi…</main>
  );
}
export function Account({ cloud }: { cloud: Cloud }) {
  const [message, say] = useState(""),
    [busy, setBusy] = useState(false),
    [register, toggle] = useState(false);
  if (cloud.user)
    return (
      <section>
        <h2>{cloud.user.email}</h2>
        <p>Demo orders wait for the restaurant to accept them.</p>
        {cloud.roles.length > 0 && (
          <button
            className="primary"
            onClick={() => (location.hash = "kitchen")}
          >
            Restaurant dashboard
          </button>
        )}
        <button
          className="link mt-3"
          onClick={() => db!.auth.signOut({ scope: "local" })}
        >
          Sign out
        </button>
      </section>
    );
  const redirectTo = location.origin + location.pathname;
  return (
    <section>
      <h2>{register ? "Create account" : "Sign in"}</h2>
      <p>
        Sync your cart and orders across devices. Guest data stays separate on
        this device.
      </p>
      <form
        className="grid gap-3"
        onSubmit={async (e) => {
          e.preventDefault();
          const form = new FormData(e.currentTarget),
            email = String(form.get("email")).trim(),
            password = String(form.get("password"));
          setBusy(true);
          say("");
          try {
            const result = register
              ? await db!.auth.signUp({
                  email,
                  password,
                  options: { emailRedirectTo: redirectTo },
                })
              : await db!.auth.signInWithPassword({ email, password });
            if (result.error) say(result.error.message);
            else if (!result.data.session)
              say("Check your email for a confirmation link.");
          } catch {
            say("Connection failed. Please retry.");
          } finally {
            setBusy(false);
          }
        }}
      >
        <input
          className="field"
          name="email"
          autoComplete="email"
          type="email"
          required
          aria-label="Email"
          placeholder="Email"
        />
        <input
          className="field"
          name="password"
          type="password"
          autoComplete={register ? "new-password" : "current-password"}
          minLength={8}
          required
          aria-label="Password"
          placeholder="Password (8+ characters)"
        />
        <button disabled={busy} className="primary">
          {register ? "Create account" : "Sign in"}
        </button>
      </form>
      <p role="status">{message}</p>
      <button
        className="link"
        onClick={() => {
          toggle(!register);
          say("");
        }}
      >
        {register ? "Already registered? Sign in" : "Create account"}
      </button>
      {import.meta.env.VITE_GOOGLE_LOGIN === "true" && (
        <button
          className="outlineAction mt-3"
          onClick={() =>
            db!.auth.signInWithOAuth({
              provider: "google",
              options: { redirectTo },
            })
          }
        >
          Continue with Google
        </button>
      )}
    </section>
  );
}
export function Kitchen({ cloud }: { cloud: Cloud }) {
  const [shop, choose] = useState(cloud.roles[0]),
    [items, menu] = useState(cloud.items),
    [orders, list] = useState<any[]>([]),
    [message, say] = useState(""),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    const refresh = async () => {
      if (document.hidden) return;
      const { data, error } = await db!
        .from("orders")
        .select("*")
        .eq("shop", shop)
        .order("created_at", { ascending: false });
      if (active) {
        if (error) say("Could not refresh orders.");
        else list(data);
      }
    };
    refresh();
    const id = setInterval(refresh, 8000);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, [shop]);
  async function advance(o: any, status: number) {
    setBusy(true);
    const { data, error } = await db!
      .from("orders")
      .update({ status })
      .eq("id", o.id)
      .eq("status", o.status)
      .select()
      .single();
    if (error) say("Unable to update. Refresh to check the current status.");
    else {
      list((old) => old.map((row) => (row.id === o.id ? data : row)));
      say("Order updated.");
    }
    setBusy(false);
  }
  return (
    <div className="tracking kitchen">
      <button className="back" onClick={() => (location.hash = "profile")}>
        ← My profile
      </button>
      <h1>
        Restaurant <em>dashboard</em>
      </h1>
      <select
        className="field"
        aria-label="Restaurant"
        value={shop}
        onChange={(e) => {
          choose(Number(e.target.value));
          list([]);
          say("");
        }}
      >
        {cloud.roles.map((i) => (
          <option key={i} value={i}>
            {cloud.stores.find((s) => s.id === i)?.info.name}
          </option>
        ))}
      </select>
      <p role="status">{message}</p>
      <div className="details">
        <div>
          <h2>Demo orders</h2>
          {!orders.length && <p>No orders yet.</p>}
          {orders
            .filter((r) => r.shop === shop)
            .map((o) => (
              <section key={o.id}>
                <strong>
                  {labels[o.status]} · ₹{o.total}
                </strong>
                <small>{new Date(o.created_at).toLocaleString("en-IN")}</small>
                {o.lines.map((l: Line, i: number) => (
                  <p key={i}>
                    {l.n} × {dishes[l.id].name} {l.extra && dishes[l.id].extra}
                  </p>
                ))}
                <p>
                  {o.street}, {o.area}
                </p>
                {o.status < 3 && (
                  <button
                    disabled={busy}
                    className="primary"
                    onClick={() => advance(o, o.status + 1)}
                  >
                    {
                      ["Accept order", "Send for delivery", "Mark delivered"][
                        o.status
                      ]
                    }
                  </button>
                )}
                {o.status === 0 && (
                  <button
                    className="remove"
                    disabled={busy}
                    onClick={() => advance(o, 4)}
                  >
                    Reject order
                  </button>
                )}
              </section>
            ))}
        </div>
        <div>
          <h2>Menu</h2>
          {items
            .filter((r) => r.shop === shop)
            .map((r) => (
              <section key={shop + "-" + r.dish}>
                <strong>{r.details.name}</strong>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const values = new FormData(e.currentTarget);
                    setBusy(true);
                    const { data, error } = await db!
                      .from("menu_items")
                      .update({
                        price: Number(values.get("price")),
                        available: values.has("available"),
                      })
                      .eq("shop", r.shop)
                      .eq("dish", r.dish)
                      .select()
                      .single();
                    if (error) say("Menu update failed.");
                    else {
                      menu((old) =>
                        old.map((x) => (x === r ? (data as Menu) : x)),
                      );
                      say("Menu saved. Reload the shop to see changes.");
                    }
                    setBusy(false);
                  }}
                >
                  <label>
                    Price ₹
                    <input
                      className="field"
                      type="number"
                      min="1"
                      max="100000"
                      defaultValue={r.price}
                      name="price"
                      required
                    />
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      name="available"
                      defaultChecked={r.available}
                    />{" "}
                    Available
                  </label>
                  <button disabled={busy} className="link">
                    Save {r.details.name}
                  </button>
                </form>
              </section>
            ))}
        </div>
      </div>
    </div>
  );
}
