import {
  db,
  Connected,
  Account,
  Kitchen,
  loadOrders,
  labels,
  type Cloud,
} from "./cloud";
import {
  Store,
  Utensils,
  History,
  ChefHat,
  SearchX,
  MapPinned,
  PackageOpen,
  Pencil,
  Trash2,
} from "lucide-react";
import { StatusArt } from "./StatusArt";
import { Wallet, ReceiptText } from "lucide-react";
import { useState as state, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  MapPin,
  ChevronDown,
  ShoppingBag,
  UserRound,
  Search,
  X,
  ArrowLeft,
  Clock,
  ArrowUpDown,
  Check,
  ChevronRight,
  Plus,
  Minus,
} from "lucide-react";
import {
  suggestionsIndia,
  categories,
  dishes as localDishes,
  shops as localShops,
  type Restaurant,
} from "./data";
import "@fontsource-variable/plus-jakarta-sans/index.css";
import "@fontsource/poppins/latin-800.css";
import "@fontsource/poppins/latin-900-italic.css";
import "./style.css";

function saved<T>(key: string, initial: T, temporary = false, remote = false) {
  const [value, set] = state<T>(() => {
    if (remote) return initial;
    try {
      return (
        JSON.parse(
          (temporary ? sessionStorage : localStorage).getItem("tindi." + key) ??
            "null",
        ) ?? initial
      );
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    if (remote) return;
    try {
      (temporary ? sessionStorage : localStorage).setItem(
        "tindi." + key,
        JSON.stringify(value),
      );
    } catch {}
  }, [value]);
  return [value, set] as const;
}
import photos0 from "./dishes0.webp";
import photos1 from "./dishes1.webp";
import photos2 from "./dishes2.webp";
import photos3 from "./dishes3.webp";
import covers from "./restaurants.webp";
import icons from "./categories.webp";
const galleries = {
  dish: [photos0, photos1, photos2, photos3],
  restaurant: [covers],
  category: [icons],
};
function Photo({
  id,
  kind = "dish",
}: {
  id: number;
  kind?: keyof typeof galleries;
}) {
  const tile = id % 16;
  return (
    <div className="photo">
      <div
        style={{
          backgroundImage: "url(" + galleries[kind][Math.floor(id / 16)] + ")",
          backgroundPosition:
            ((tile % 4) * 100) / 3 +
            "% " +
            (Math.floor(tile / 4) * 100) / 3 +
            "%",
        }}
      />
    </div>
  );
}
const stages = [
  "Order placed",
  "Preparing your food",
  "Out for delivery",
  "Delivered",
];
type Line = { id: number; extra: boolean; n: number };
type Cart = { shop: number; lines: Line[] };
type Order = Cart & {
  status?: number;
  total: number;
  date: number;
  address: string;
  payment: string;
};
const empty: Cart = { shop: -1, lines: [] };

const match = (s: string, q: string) =>
  s.toLowerCase().includes(q.trim().toLowerCase());
const sorts = [
  "Recommended",
  "Fastest first",
  "Highest rated",
  "Price: low to high",
];
function EmptyArt({ kind }: { kind: "search" | "address" | "orders" }) {
  const Icon = { search: SearchX, address: MapPinned, orders: PackageOpen }[
    kind
  ];
  return (
    <div className="emptyArt" aria-hidden="true">
      <Icon size={46} strokeWidth={1.7} />
    </div>
  );
}

// Keep established area estimates. Other locations use each shop's median sample time.
function estimate(shop: Restaurant, place: string) {
  const times = Object.values(shop.delivery)
    .filter((t): t is number => typeof t === "number" && t > 0)
    .sort((a, b) => a - b);
  return (
    (Object.hasOwn(shop.delivery, place) ? shop.delivery[place] : undefined) ??
    times[Math.floor(times.length / 2)]
  );
}
function cleanPlace(raw: string) {
  return raw
    .normalize("NFC")
    .trim()
    .replace(/\s+/gu, " ")
    .replace(/^([1-9]\d{2}) (\d{3})$/, "$1$2");
}
function validPlace(value: string) {
  return (
    /^[1-9][0-9]{5}$/.test(value) ||
    (value.length <= 80 &&
      /^\p{L}[\p{L}\p{M} .’'()\u200c\u200d-]*$/u.test(value) &&
      (value.match(/\p{L}/gu)?.length ?? 0) >= 2)
  );
}
const validAddress = (text: string) =>
  (text.match(/[\p{L}\p{N}]/gu)?.length ?? 0) >= 5 && /\p{L}/u.test(text);
const addressHelp = "Use at least 5 letters or digits, including a letter.";
function CategoryRow({ children }: { children: React.ReactNode }) {
  const row = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = state([false, false]);
  useEffect(() => {
    const el = row.current!;
    const measure = () =>
      setEdges([
        el.scrollLeft > 1,
        el.scrollWidth - el.clientWidth - el.scrollLeft > 1,
      ]);
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    observer.observe(el.firstElementChild!);
    el.addEventListener("scroll", measure);
    return () => {
      observer.disconnect();
      el.removeEventListener("scroll", measure);
    };
  }, []);
  return (
    <div className="relative">
      <div className="cats" ref={row}>
        {children}
      </div>
      {edges.map(
        (show, i) =>
          show && (
            <button
              key={i}
              className={"slide " + (i ? "forward" : "previous")}
              aria-label={
                i ? "More food categories" : "Previous food categories"
              }
              onClick={() =>
                row.current?.scrollBy({
                  left: (i ? 1 : -1) * row.current.clientWidth * 0.8,
                  behavior: "smooth",
                })
              }
            >
              <ChevronRight size={19} />
            </button>
          ),
      )}
    </div>
  );
}
function App({ cloud }: { cloud?: Cloud }) {
  const user = cloud?.user;
  const shops = cloud
    ? cloud.stores.map((s) => ({
        ...s.info,
        menu: cloud.items
          .filter((m) => m.shop === s.id && m.available)
          .map((m) => m.dish),
      }))
    : localShops;
  const dishes = cloud
    ? localDishes.map(
        (d, i) => cloud.items.find((m) => m.dish === i)?.details ?? d,
      )
    : localDishes;
  const menuItem = (shop: number, dish: number) =>
    cloud?.items.find((m) => m.shop === shop && m.dish === dish);
  const cost = (shop: number, id: number) =>
    menuItem(shop, id)?.price ?? dishes[id].price;
  const price = (l: Line, shop = cart.shop) =>
    cost(shop, l.id) +
    (l.extra ? (menuItem(shop, l.id)?.extra_price ?? 20) : 0);
  const [problem, warn] = state(""),
    [placing, lock] = state(false);
  const queue = useRef(Promise.resolve());
  const revision = useRef(cloud?.profile?.revision ?? 0);
  const suffix = user ? "." + user.id : "";

  const [locality, locate] = state(""),
    [draft, write] = state("");
  function editAddress(k: string, action: string) {
    locate(k);
    write(Object.hasOwn(addresses, k) ? addresses[k] : "");
    show(action);
  }

  const [page, setPage] = state(location.hash.slice(1) || "home");
  const [area, setArea] = saved("area", suggestionsIndia[0]);
  const [addresses, save] = saved<Record<string, string>>(
    "addresses",
    cloud?.profile?.addresses ?? {},
    false,
    !!user,
  );
  const [recent, remember] = saved<string[]>(
    "recent" + suffix,
    [],
    false,
    !!user,
  );
  const [cart, update] = saved(
    "cart",
    cloud?.profile?.cart ?? empty,
    false,
    !!user,
  );
  const [orders, record] = saved<Order[]>(
    "orders",
    cloud?.orders ?? [],
    false,
    !!user,
  );
  const previous = useRef(JSON.stringify({ cart, addresses }));
  useEffect(() => {
    if (!user) return;
    const snapshot = JSON.stringify({ cart, addresses });
    if (snapshot === previous.current) return;
    previous.current = snapshot;
    queue.current = queue.current.then(async () => {
      const result = await db!
        .from("customer_state")
        .update({ cart, addresses })
        .eq("customer", user.id)
        .eq("revision", revision.current)
        .select("revision")
        .single()
        .throwOnError();
      revision.current = result.data.revision;
    });
    queue.current.catch(() =>
      warn("Couldn’t sync changes. Reload to restore the last saved version."),
    );
  }, [cart, addresses, user]);
  useEffect(() => {
    if (!user) return;
    let live = true;
    async function refresh() {
      if (document.hidden || !user) return;
      try {
        const list = await loadOrders(user.id);
        if (live) record(list);
      } catch {
        if (live) warn("Order refresh failed. Reload to reconnect.");
      }
    }
    const timer = setInterval(refresh, 10000);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [user]);
  const [query, search] = state(""),
    [cat, choose] = state(""),
    [filters, filter] = state<string[]>([]),
    [sort, sortBy] = state(0);
  const [tab, select] = state("Recommended"),
    [term, find] = state(""),
    [modal, show] = state(""),
    [focus, suggest] = state(false);
  const [unsaved, changeDraft] = saved<Record<string, string>>(
    "checkoutDraft" + suffix,
    {},
    true,
  );
  const street = Object.hasOwn(unsaved, area)
    ? unsaved[area]
    : Object.hasOwn(addresses, area)
      ? addresses[area]
      : "";
  const valid = validAddress(street);
  const [pay, payment] = saved("payment" + suffix, "UPI", true);
  useEffect(() => {
    if (!cart.lines.length) payment("UPI");
    if (!cart.lines.length || page !== "cart") changeDraft({});
  }, [page, cart.lines.length]);
  useEffect(() => {
    function outside(event: Event) {
      if (
        event.target instanceof Element &&
        !event.target.closest(".search,.suggestions")
      )
        suggest(false);
    }
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape") suggest(false);
    }
    document.addEventListener("click", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("click", outside);
      document.removeEventListener("keydown", escape);
    };
  }, []);
  const [item, pick] = state(0),
    [extra, custom] = state(false);
  const [now, tick] = state(Date.now());
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const change = () => {
      setPage(location.hash.slice(1) || "home");
      show("");
      select("Recommended");
      find("");
      suggest(false);
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", change);
    const t = setInterval(() => tick(Date.now()), 1000);
    return () => {
      clearInterval(t);
      window.removeEventListener("hashchange", change);
    };
  }, []);
  useEffect(() => {
    if (modal) dialog.current?.showModal();
    else dialog.current?.close();
  }, [modal]);
  const go = (p: string) => {
    location.hash = p;
    show("");
  };
  const reset = () => {
    search("");
    choose("");
    filter([]);
    sortBy(0);
  };
  const home = () => {
    reset();
    go("home");
    scrollTo(0, 0);
  };
  const [view, key] = page.split("/");
  const sid = Number(key),
    shop = shops[sid],
    current = shops[cart.shop],
    order = orders.find((o) => o.date === sid);
  const stage = (o: Order) =>
    o.status ?? Math.min(3, Math.max(0, Math.floor((now - o.date) / 10000)));
  const count = cart.lines.reduce((a, l) => a + l.n, 0),
    subtotal = cart.lines.reduce((a, l) => a + l.n * price(l), 0),
    fee = cloud?.stores[cart.shop]?.delivery_fee ?? 30,
    total = subtotal + fee;
  const setQty = (i: number, n: number) => {
    const lines = cart.lines
      .map((l, j) => (i === j ? { ...l, n } : l))
      .filter((l) => l.n > 0);
    update(lines.length ? { ...cart, lines } : empty);
  };
  function add(id: number, e: boolean) {
    const lines = cart.shop === sid ? cart.lines.slice() : [];
    const i = lines.findIndex((l) => l.id === id && l.extra === e);
    if (i < 0) lines.push({ id, extra: e, n: 1 });
    else lines[i] = { ...lines[i], n: lines[i].n + 1 };
    update({ shop: sid, lines });
    show("");
  }
  function request(id: number) {
    pick(id);
    custom(false);
    if (dishes[id].extra || (current && cart.shop !== sid)) show("Add item");
    else add(id, false);
  }
  function quantity(i: number) {
    const l = cart.lines[i];
    const name =
      dishes[l.id].name + (l.extra ? ", " + dishes[l.id].extra : ", regular");
    return (
      <div className="qty">
        <button
          aria-label={"Decrease " + name}
          onClick={() => setQty(i, l.n - 1)}
        >
          <Minus size={15} />
        </button>
        {l.n}
        <button
          aria-label={"Increase " + name}
          onClick={() => setQty(i, l.n + 1)}
        >
          <Plus size={15} />
        </button>
      </div>
    );
  }
  const commit = (s: string) => {
    search(s);
    choose("");
    suggest(false);
    if (s.trim())
      remember([s.trim(), ...recent.filter((r) => r !== s.trim())].slice(0, 5));
  };
  const nearby = shops.flatMap((s, i) => {
    const time = estimate(s, area);
    return time && s.menu.length ? [{ ...s, i, time }] : [];
  });
  const localMenu = Array.from(new Set(nearby.flatMap((s) => s.menu))).map(
    (id) => dishes[id],
  );
  const localCategories = categories.filter((c) =>
    localMenu.some((d) => d.section === c),
  );
  const servesCart = !!current && !!estimate(current, area);
  const stocked = cart.lines.every((l) => current?.menu.includes(l.id));
  const eta = shop && estimate(shop, area);
  const suggestions = query.trim()
    ? [
        ...nearby.map((s) => s.name),
        ...localMenu.map((d) => d.name),
        ...nearby.map((s) => s.type),
        ...localCategories,
      ]
        .filter((s, i, a) => a.indexOf(s) === i && match(s, query))
        .slice(0, 5)
    : recent;
  const searching = !!query.trim();
  const listing = focus && suggestions.length > 0;
  const savedPlaces = Object.entries(addresses).filter(([, v]) => v.trim());
  const choices = Array.from(
    new Set([area, ...Object.keys(addresses), ...suggestionsIndia]),
  );
  const cleaned = cleanPlace(locality);
  const selectedPlace =
    choices.find((k) => k.toLowerCase() === cleaned.toLowerCase()) ?? cleaned;
  const duplicate =
    modal === "Add address" && Object.hasOwn(addresses, selectedPlace);
  const canUse = validPlace(selectedPlace) && !duplicate;
  function openPlace() {
    locate("");
    show("Choose location");
  }
  const cityField = (
    <>
      <label htmlFor="locationEntry" className="font-bold mb-2">
        City or PIN code
      </label>
      <input
        id="locationEntry"
        className="field"
        autoComplete="off"
        placeholder="e.g. Jaipur or 302001"
        maxLength={80}
        value={locality}
        onChange={(e) => locate(e.target.value)}
        aria-describedby="locationTip"
        aria-invalid={!!locality && !canUse}
      />
      <small id="locationTip" className={locality && !canUse ? "warning" : ""}>
        {duplicate
          ? "Already saved. Edit this address in Profile."
          : locality && !canUse
            ? "Enter a city name or a six-digit PIN starting with 1–9."
            : "Demo across India · Same menu everywhere. Locations aren’t verified."}
      </small>
    </>
  );
  const results = nearby
    .map((s) => ({
      ...s,
      cover:
        s.menu.find((id) =>
          cat
            ? dishes[id].section === cat
            : match(dishes[id].name, query) || match(dishes[id].section, query),
        ) ?? s.menu[0],
    }))
    .filter(
      (s) =>
        (!cat || s.menu.some((id) => dishes[id].section === cat)) &&
        match(
          [
            s.name,
            s.type,
            ...s.menu.flatMap((id) => [dishes[id].name, dishes[id].section]),
          ].join(" "),
          query,
        ) &&
        (!filters.includes("Pure Veg") ||
          s.menu.every((id) => !dishes[id].meat)) &&
        (!filters.includes("4.0+") || s.rating >= 4) &&
        (!filters.includes("Fast Delivery") || s.time <= 25),
    )
    .sort(
      (a, b) =>
        [
          0,
          a.time - b.time,
          b.rating - a.rating,
          cost(a.i, a.cover) - cost(b.i, b.cover),
        ][sort],
    );
  const rating = (n: number) => <span className="rating">★ {n}</span>;
  const primary = (s: string, f: () => void) => (
    <button className="primary" onClick={f}>
      {s}
    </button>
  );
  const address = (
    <section>
      <h2 className="addressTitle">
        <MapPin />
        Delivery address
      </h2>
      <button className="row w-full text-left" onClick={() => openPlace()}>
        <span>{area}, India</span>
        <ChevronDown />
      </button>
      <input
        className="field"
        placeholder="Demo flat number, street or landmark"
        aria-label="Street address"
        value={street}
        aria-invalid={!!street && !valid}
        aria-describedby="streetHelp"
        onChange={(e) => changeDraft({ ...unsaved, [area]: e.target.value })}
      />
      <small id="streetHelp" className={street && !valid ? "warning" : ""}>
        {street && !valid
          ? addressHelp
          : "Use fictional details. Placing the order saves this address."}
      </small>
    </section>
  );
  const back = (
    <button className="back" onClick={() => go("home")}>
      <ArrowLeft size={18} /> Restaurants
    </button>
  );
  return (
    <>
      <header>
        <nav className="wrap flex items-center">
          <button className="logo" onClick={home}>
            Tindi
            <i />
          </button>
          <button className="place" onClick={() => openPlace()}>
            <MapPin size={21} />
            <span>{area}</span>
            <ChevronDown size={17} />
          </button>
          <button
            className="ml-auto relative"
            aria-label="Cart"
            onClick={() => go("cart")}
          >
            <ShoppingBag />
            {count > 0 && <b className="badge">{count}</b>}
          </button>
          <button aria-label="Profile" onClick={() => go("profile")}>
            <UserRound />
          </button>
        </nav>
      </header>
      <main className="wrap">
        {problem && (
          <section role="alert">
            {problem}{" "}
            <button className="link" onClick={() => location.reload()}>
              Reload
            </button>
          </section>
        )}
        {view === "kitchen" && cloud?.roles.length ? (
          <Kitchen cloud={cloud} />
        ) : view === "home" ? (
          <>
            <h1 className={searching ? "sr-only" : "hero"}>
              What are you <em>craving?</em>
            </h1>
            <div className={"search relative " + (listing ? "expanded" : "")}>
              <Search />
              <input
                type="search"
                aria-label="Search dishes or restaurants"
                placeholder="Search dishes or restaurants"
                value={query}
                onFocus={() => suggest(true)}
                onClick={() => suggest(true)}
                onChange={(e) => {
                  search(e.target.value);
                  choose("");
                  suggest(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    commit(query);
                    e.currentTarget.blur();
                  }
                  if (e.key === "Escape") suggest(false);
                }}
              />
            </div>
            {listing && (
              <div className="suggestions">
                {!searching && (
                  <div className="row">
                    <strong>Recent searches</strong>
                    <button
                      className="link"
                      onClick={() => {
                        remember([]);
                        suggest(false);
                      }}
                    >
                      Clear history
                    </button>
                  </div>
                )}
                {suggestions.map((s) => {
                  const type = !searching
                    ? "Recent"
                    : shops.some((x) => x.name === s)
                      ? "Restaurant"
                      : dishes.some((x) => x.name === s)
                        ? "Dish"
                        : categories.includes(s)
                          ? "Category"
                          : "Cuisine";
                  const Icon = {
                    Recent: History,
                    Restaurant: Store,
                    Dish: Utensils,
                    Cuisine: ChefHat,
                    Category: Utensils,
                  }[type];
                  return (
                    <button key={s} className="match" onClick={() => commit(s)}>
                      <Icon size={19} />
                      <span>{s}</span>
                      {searching && <small>{type}</small>}
                      <ChevronRight size={16} />
                    </button>
                  );
                })}
              </div>
            )}
            {!searching && !listing && (
              <CategoryRow>
                {categories.map(
                  (c, i) =>
                    localCategories.includes(c) && (
                      <button
                        key={c}
                        aria-pressed={cat === c}
                        onClick={() => {
                          choose(cat === c ? "" : c);
                          search("");
                        }}
                      >
                        <Photo id={i} kind="category" />
                        {c}
                      </button>
                    ),
                )}
              </CategoryRow>
            )}
            <div
              className={"row " + (searching || listing ? "resultsTitle" : "")}
            >
              <h2>
                {cat
                  ? cat + " near you"
                  : query
                    ? "Search results"
                    : "Restaurants near you"}
              </h2>
              {(cat || searching || filters.length > 0 || !!sort) && (
                <button className="link" onClick={reset}>
                  Clear all
                </button>
              )}
            </div>
            <div className="filters">
              <button
                aria-pressed={!!sort}
                onClick={() => show("Sort restaurants")}
              >
                <ArrowUpDown size={15} />
                {sort ? sorts[sort] : "Sort"}
                <ChevronDown size={14} />
              </button>
              {["Pure Veg", "4.0+", "Fast Delivery"].map((f) => (
                <button
                  key={f}
                  aria-pressed={filters.includes(f)}
                  onClick={() =>
                    filter(
                      filters.includes(f)
                        ? filters.filter((x) => x !== f)
                        : [...filters, f],
                    )
                  }
                >
                  {f}
                </button>
              ))}
            </div>
            <div className="cards">
              {results.map((s) => (
                <button
                  className="shop"
                  key={s.i}
                  onClick={() => {
                    commitIfNeeded();
                    go("menu/" + s.i);
                  }}
                >
                  <Photo id={s.i} kind="restaurant" />
                  <div className="row">
                    <h3>{s.name}</h3>
                    {rating(s.rating)}
                  </div>
                  <p>
                    {s.type} · {s.time} min
                  </p>
                  <p className="feature">
                    {dishes[s.cover].name} · ₹{cost(s.i, s.cover)}
                  </p>
                </button>
              ))}
            </div>
            {!results.length && (
              <section className="blank">
                <EmptyArt kind="search" />
                <h3>
                  {searching
                    ? "No matches for “" + query.trim() + "”"
                    : "No matching restaurants"}
                </h3>
                <p>
                  {filters.length
                    ? "Try removing a filter to see more options."
                    : "Try another dish, cuisine or restaurant."}
                </p>
                {filters.length ? (
                  <button className="link" onClick={() => filter([])}>
                    Remove filters
                  </button>
                ) : (
                  <button className="link" onClick={reset}>
                    Browse restaurants
                  </button>
                )}
              </section>
            )}
          </>
        ) : view === "menu" && shop && !eta ? (
          <>
            {back}
            <h1>{shop.name}</h1>
            <section>
              <p>
                Delivery is unavailable in {area}. Select a different location
                or browse nearby restaurants.
              </p>
              <button className="link" onClick={() => openPlace()}>
                Change location
              </button>
            </section>
          </>
        ) : view === "menu" && shop && eta ? (
          <>
            {back}
            <div className="row flex-wrap gap-4">
              <div>
                <h1>
                  {shop.name} {rating(shop.rating)}
                </h1>
                <p>
                  {shop.type} · {area}
                </p>
                <p className="flex items-center gap-2 mt-2">
                  <Clock size={17} />
                  {eta}–{eta + 5} min
                </p>
              </div>
              <input
                className="field max-w-sm"
                placeholder="Search this menu"
                type="search"
                aria-label="Search menu"
                value={term}
                onChange={(e) => {
                  find(e.target.value);
                  select("Recommended");
                }}
              />
            </div>
            <div className="tabs">
              {[
                "Recommended",
                ...new Set(shop.menu.map((id) => dishes[id].section)),
              ].map((t) => (
                <button
                  key={t}
                  aria-pressed={tab === t}
                  onClick={() => {
                    select(t);
                    find("");
                  }}
                >
                  {t}
                </button>
              ))}
            </div>
            <div className="cards">
              {shop.menu
                .filter(
                  (id) =>
                    (tab === "Recommended" || tab === dishes[id].section) &&
                    (match(dishes[id].name, term) ||
                      match(dishes[id].section, term)),
                )
                .map((id) => {
                  const d = dishes[id],
                    i =
                      cart.shop === sid
                        ? cart.lines.findIndex((l) => l.id === id)
                        : -1;
                  return (
                    <article key={id}>
                      <Photo id={id} />
                      <h2>
                        <i
                          role="img"
                          aria-label={d.meat ? "Non-vegetarian" : "Vegetarian"}
                          className={d.meat ? "meat" : "veg"}
                        />
                        {d.name}
                      </h2>
                      <p className="description">{d.description}</p>
                      <div className="row">
                        <strong>₹{cost(sid, id)}</strong>
                        {i >= 0 && !d.extra ? (
                          quantity(i)
                        ) : (
                          <button
                            className="add"
                            aria-label={"Add " + d.name}
                            onClick={() => request(id)}
                          >
                            ADD +
                          </button>
                        )}
                      </div>
                      {d.extra &&
                        (i < 0 ? (
                          <small>Customisable</small>
                        ) : (
                          <div className="variants">
                            <small aria-live="polite">
                              {cart.lines
                                .filter((l) => l.id === id)
                                .reduce((n, l) => n + l.n, 0)}{" "}
                              in cart
                            </small>
                            {cart.lines.map(
                              (l, j) =>
                                l.id === id && (
                                  <div className="row" key={String(l.extra)}>
                                    <span>{l.extra ? d.extra : "Regular"}</span>
                                    {quantity(j)}
                                  </div>
                                ),
                            )}
                          </div>
                        ))}
                    </article>
                  );
                })}
            </div>
            {!shop.menu.some(
              (id) =>
                match(dishes[id].name, term) || match(dishes[id].section, term),
            ) && <p>No dishes found. Try another search.</p>}
          </>
        ) : view === "cart" ? (
          <>
            {back}
            <h1>{count ? "Checkout" : "Your cart is empty"}</h1>
            {current ? (
              <div className="checkout">
                <div>
                  <section>
                    <div className="row">
                      <h2>
                        <ShoppingBag />
                        {current.name}
                      </h2>
                      <button
                        className="link"
                        onClick={() =>
                          servesCart ? go("menu/" + cart.shop) : openPlace()
                        }
                      >
                        {servesCart ? "Add more" : "Change location"}
                      </button>
                    </div>
                    {cart.lines.map((l, i) => (
                      <div className="row line" key={i}>
                        <Photo id={l.id} />
                        <div className="flex-1">
                          {dishes[l.id].name}
                          {!current.menu.includes(l.id) && (
                            <small>Unavailable</small>
                          )}
                          {l.extra && <small>{dishes[l.id].extra}</small>}
                        </div>
                        {quantity(i)}
                        <b>₹{price(l) * l.n}</b>
                      </div>
                    ))}
                  </section>
                  {address}
                </div>
                <div>
                  <section>
                    <h2>
                      <Wallet />
                      Payment method
                    </h2>
                    {["UPI", "Card", "Cash on delivery"].map((p) => (
                      <label key={p}>
                        <input
                          type="radio"
                          name="payment"
                          checked={p === pay}
                          onChange={() => payment(p)}
                        />
                        {p}
                      </label>
                    ))}
                    <small>Demo only · No money will be charged.</small>
                  </section>
                  <section>
                    <h2>
                      <ReceiptText />
                      Bill summary
                    </h2>
                    <p className="row">
                      Items <span>₹{subtotal}</span>
                    </p>
                    <p className="row">
                      Delivery <span>₹{fee}</span>
                    </p>
                    <b className="row my-4">
                      Total <span>₹{total}</span>
                    </b>
                    <div className="paybar">
                      <button
                        className="primary"
                        disabled={
                          !valid ||
                          !servesCart ||
                          !stocked ||
                          placing ||
                          !!problem
                        }
                        onClick={async () => {
                          if (user) {
                            lock(true);
                            try {
                              await queue.current;
                              const { data } = await db!
                                .from("orders")
                                .insert({
                                  shop: cart.shop,
                                  lines: cart.lines,
                                  street: street.trim(),
                                  area,
                                  payment: pay,
                                  total,
                                })
                                .select("created_at")
                                .single()
                                .throwOnError();
                              try {
                                sessionStorage.removeItem(
                                  "tindi.checkoutDraft" + suffix,
                                );
                                sessionStorage.removeItem(
                                  "tindi.payment" + suffix,
                                );
                              } catch {}
                              location.replace(
                                "#order/" + Date.parse(data.created_at),
                              );
                              location.reload();
                            } catch {
                              warn(
                                "Check order history before retrying. Your cart or menu may have changed.",
                              );
                              lock(false);
                            }
                            return;
                          }
                          const date = Date.now();
                          tick(date);
                          save({ ...addresses, [area]: street.trim() });
                          record([
                            {
                              ...cart,
                              date,
                              total,
                              address: street.trim() + ", " + area,
                              payment: pay,
                            },
                            ...orders,
                          ]);
                          update(empty);
                          go("order/" + date);
                        }}
                      >
                        Place demo order · ₹{total}
                      </button>
                      {!stocked ? (
                        <small>Remove unavailable dishes to continue.</small>
                      ) : !servesCart ? (
                        <button
                          className="link mt-2"
                          onClick={() => openPlace()}
                        >
                          Unavailable in {area} · Change location
                        </button>
                      ) : (
                        !valid && (
                          <small>Enter a delivery address to continue.</small>
                        )
                      )}
                    </div>
                  </section>
                </div>
              </div>
            ) : (
              primary("Explore restaurants", home)
            )}
          </>
        ) : view === "profile" ? (
          <div className="account">
            {back}
            <h1>
              My <em>profile</em>
            </h1>
            {cloud && <Account cloud={cloud} />}
            <div className="accountGrid">
              <section>
                <h2>
                  <MapPin /> Saved addresses
                </h2>
                {savedPlaces.map(([k, a]) => (
                  <div className="placeCard" key={k}>
                    <div className="row">
                      <strong>{k}</strong>
                      {area === k ? (
                        <span className="tag">Selected</span>
                      ) : (
                        <button className="link" onClick={() => setArea(k)}>
                          Use address
                        </button>
                      )}
                    </div>
                    <p>{a}</p>
                    <div className="flex gap-6">
                      <button
                        className="link"
                        onClick={() => editAddress(k, "Edit address")}
                      >
                        <Pencil size={15} />
                        Edit
                      </button>
                      <button
                        className="remove"
                        onClick={() => editAddress(k, "Delete address")}
                      >
                        <Trash2 size={15} />
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
                {!savedPlaces.length && (
                  <div className="blank">
                    <EmptyArt kind="address" />
                    <strong>No saved addresses yet</strong>
                    <p>Save a delivery address for faster checkout.</p>
                  </div>
                )}
                {
                  <button
                    className="outlineAction"
                    onClick={() =>
                      editAddress(
                        Object.hasOwn(addresses, area) ? "" : area,
                        "Add address",
                      )
                    }
                  >
                    <Plus size={18} />
                    Add address
                  </button>
                }
              </section>
              <section>
                <h2>
                  <History /> Order history
                </h2>
                {orders.map((o) => (
                  <button
                    key={o.date}
                    className="pastOrder"
                    onClick={() => go("order/" + o.date)}
                  >
                    <Photo id={o.lines[0].id} />
                    <div>
                      <div className="row">
                        <strong>{shops[o.shop].name}</strong>
                        <b>₹{o.total}</b>
                      </div>
                      <p>
                        {o.lines
                          .map((l) => l.n + " × " + dishes[l.id].name)
                          .join(", ")}
                      </p>
                      <div className="meta">
                        <span
                          className={stage(o) === 3 ? "tag arrived" : "tag"}
                        >
                          {labels[stage(o)]}
                        </span>
                        {new Date(o.date).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </div>
                    </div>
                    <ChevronRight size={17} />
                  </button>
                ))}
                {!orders.length && (
                  <>
                    <div className="blank">
                      <EmptyArt kind="orders" />
                      <strong>No orders yet</strong>
                      <p>Your first order will appear here.</p>
                    </div>
                    <button className="outlineAction" onClick={home}>
                      Explore restaurants <ChevronRight size={17} />
                    </button>
                  </>
                )}
              </section>
            </div>
          </div>
        ) : order ? (
          <div className="tracking">
            {back}
            <div className={"spotlight " + (stage(order) === 3 ? "party" : "")}>
              <div>
                <strong>{shops[order.shop].name} · Demo order</strong>
                <h1 aria-live="polite">{labels[stage(order)]}</h1>
                <p>
                  {stage(order) === 3
                    ? "Enjoy your meal!"
                    : user
                      ? stage(order) === 4
                        ? "The restaurant declined this demo order. No charge was made."
                        : "Updates come from the restaurant."
                      : "Arriving in " +
                        Math.max(
                          1,
                          Math.ceil((order.date + 30000 - now) / 1000),
                        ) +
                        "s · Simulated"}
                </p>
              </div>
              {stage(order) !== 4 && <StatusArt step={stage(order)} />}
            </div>
            <div className="details">
              <section>
                <h2>Order progress</h2>
                {stage(order) === 4 ? (
                  <p>Rejected</p>
                ) : (
                  stages.map((s, i) => (
                    <div
                      key={s}
                      className={
                        "milestone " +
                        (stage(order) > i || stage(order) === 3
                          ? "complete"
                          : stage(order) === i
                            ? "active"
                            : "pending")
                      }
                    >
                      <span>
                        <Check size={14} />
                      </span>
                      {s}
                    </div>
                  ))
                )}
              </section>
              <section>
                <h2>Order details</h2>
                {order.lines.map((l, i) => (
                  <div className="row receipt" key={i}>
                    <Photo id={l.id} />
                    <div className="flex-1">
                      {l.n} × {dishes[l.id].name}
                      {l.extra && <small>{dishes[l.id].extra}</small>}
                    </div>
                  </div>
                ))}
                <div className="row amount">
                  <span>Total · {order.payment}</span>₹{order.total}
                </div>
                <p className="destination">
                  <MapPin size={18} />
                  {order.address}
                </p>
              </section>
            </div>
            {primary("Back to home", home)}
          </div>
        ) : (
          primary("Back to home", home)
        )}
      </main>
      {count > 0 && ["menu", "home"].includes(view) ? (
        <button className="bar" onClick={() => go("cart")}>
          {count} item{count !== 1 ? "s" : ""} · ₹{subtotal}
          <span>View cart →</span>
        </button>
      ) : view === "home" && orders[0] && stage(orders[0]) < 3 ? (
        <button className="bar" onClick={() => go("order/" + orders[0].date)}>
          Track order →
        </button>
      ) : null}
      <dialog
        aria-labelledby="dialogTitle"
        ref={dialog}
        onCancel={() => show("")}
      >
        <div className="row mb-4">
          <h2 id="dialogTitle">{modal}</h2>
          <button aria-label="Close" onClick={() => show("")}>
            <X />
          </button>
        </div>
        {modal === "Delete address" ? (
          <>
            <p>
              Remove {addresses[locality]}, {locality} from saved addresses?
              Past orders will stay in your history.
            </p>
            <div className="row mt-5">
              <button onClick={() => show("")}>Cancel</button>
              <button
                className="remove"
                onClick={() => {
                  const next = { ...addresses };
                  delete next[locality];
                  save(next);
                  show("");
                }}
              >
                Confirm delete
              </button>
            </div>
          </>
        ) : modal === "Edit address" || modal === "Add address" ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!validAddress(draft) || (modal === "Add address" && !canUse))
                return;
              save({
                ...addresses,
                [modal === "Add address" ? selectedPlace : locality]:
                  draft.trim(),
              });
              if (modal === "Add address") setArea(selectedPlace);
              show("");
            }}
          >
            {modal === "Edit address" ? <strong>{locality}</strong> : cityField}
            <input
              className="field mt-3"
              aria-label="Street address"
              placeholder="Flat number, street or landmark"
              value={draft}
              aria-describedby="draftHelp"
              aria-invalid={!!draft && !validAddress(draft)}
              onChange={(e) => write(e.target.value)}
            />
            <small
              id="draftHelp"
              className={draft && !validAddress(draft) ? "warning" : ""}
            >
              {draft && !validAddress(draft)
                ? addressHelp
                : "Use fictional details. One address per location."}
            </small>
            <button
              disabled={
                !validAddress(draft) || (modal === "Add address" && !canUse)
              }
              className="primary mt-4"
            >
              {modal === "Add address"
                ? "Save and use address"
                : "Save changes"}
            </button>
          </form>
        ) : modal === "Choose location" ? (
          <>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (canUse) {
                  setArea(selectedPlace);
                  show("");
                }
              }}
            >
              {cityField}
              <button className="primary" disabled={!canUse}>
                Use location
              </button>
            </form>
            <h3 className="mt-5 mb-2">
              {cleaned ? "Matching locations" : "Quick picks"}
            </h3>
            {choices
              .filter((a) => a.toLowerCase().includes(cleaned.toLowerCase()))
              .map((a) => (
                <button
                  type="button"
                  className="row choice"
                  key={a}
                  onClick={() => {
                    setArea(a);
                    show("");
                  }}
                >
                  {a}
                  {area === a && <Check />}
                </button>
              ))}
            {cleaned &&
              !choices.some((a) =>
                a.toLowerCase().includes(cleaned.toLowerCase()),
              ) && <small>Use your own city or PIN above.</small>}
          </>
        ) : modal === "Sort restaurants" ? (
          sorts.map((s, i) => (
            <button
              key={s}
              className="row choice"
              onClick={() => {
                sortBy(i);
                show("");
              }}
            >
              {s}
              {sort === i && <Check />}
            </button>
          ))
        ) : (
          modal === "Add item" && (
            <>
              <div className="dish">
                <Photo id={item} />
                <div>
                  <h3>{dishes[item].name}</h3>
                  <p>₹{cost(sid, item)}</p>
                </div>
              </div>
              {dishes[item].extra && (
                <label>
                  <input
                    type="checkbox"
                    checked={extra}
                    onChange={() => custom(!extra)}
                  />
                  {dishes[item].extra} + ₹
                  {menuItem(sid, item)?.extra_price ?? 20}
                </label>
              )}
              {current && cart.shop !== sid && (
                <p>This replaces your cart from {current.name}.</p>
              )}
              {primary(
                (current && cart.shop !== sid
                  ? "Replace cart"
                  : "Add to cart") +
                  " · ₹" +
                  price({ id: item, extra, n: 1 }, sid),
                () => add(item, extra),
              )}
            </>
          )
        )}
      </dialog>
    </>
  );
  function commitIfNeeded() {
    if (query.trim()) commit(query);
  }
}
createRoot(document.getElementById("root")!).render(
  <Connected
    render={(cloud) => <App key={cloud?.user?.id ?? "guest"} cloud={cloud} />}
  />,
);
