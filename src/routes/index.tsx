import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import logo from "@/assets/annyflora-logo.png.asset.json";
import { fetchContent, fetchProducts, fetchSlots, naira } from "@/lib/site";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "House of Annyflora — Fashion, Beauty, Spa & Stays" },
      { name: "description", content: "Shop fashion and beauty, and book spa and salon services at House of Annyflora." },
      { property: "og:title", content: "House of Annyflora" },
      { property: "og:description", content: "Style. Skin. Hair. One house." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  const content = useQuery({ queryKey: ["content"], queryFn: fetchContent });
  const products = useQuery({ queryKey: ["products"], queryFn: fetchProducts });
  const slots = useQuery({ queryKey: ["slots"], queryFn: fetchSlots });
  const c = content.data ?? {};
  const openSlots = (slots.data ?? []).filter((s) => s.is_open && s.spaces > 0);

  return (
    <div className="min-h-screen">
      <header className="flex items-center justify-between border-b border-border px-6 py-4">
        <img src={logo.url} alt="House of Annyflora" className="h-12 w-12 object-cover" />
        <span className="font-display text-xl tracking-[0.2em] uppercase">House of Annyflora</span>
        <Link to="/ceo" className="text-xs uppercase tracking-widest text-muted-foreground hover:text-primary">CEO</Link>
      </header>

      <section className="mx-auto max-w-4xl px-6 py-24 text-center">
        <p className="text-xs uppercase tracking-[0.4em] text-primary">Est. by Annyflora</p>
        <h1 className="mt-6 text-5xl md:text-7xl">{c["hero_headline"] ?? "\u00a0"}</h1>
        <p className="mx-auto mt-6 max-w-xl text-muted-foreground">{c["hero_subtitle"]}</p>
      </section>

      <section className="mx-auto max-w-6xl px-6 pb-20">
        <h2 className="mb-8 border-b border-border pb-3 text-3xl">New arrivals</h2>
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
          {(products.data ?? []).map((p) => (
            <article key={p.id}>
              <div className="aspect-[4/5] bg-card">
                {p.image_url && <img src={p.image_url} alt={p.name} loading="lazy" className="h-full w-full object-cover" />}
              </div>
              <p className="mt-3 text-xs uppercase tracking-widest text-muted-foreground">{p.category}</p>
              <h3 className="text-2xl">{p.name}</h3>
              <p className="text-primary">{naira(p.price_ngn)}{!p.in_stock && <span className="ml-2 text-muted-foreground">· Sold out</span>}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 pb-20">
        <h2 className="mb-8 border-b border-border pb-3 text-3xl">Available appointments</h2>
        {openSlots.length === 0 && !slots.isLoading && <p className="text-muted-foreground">No open slots right now.</p>}
        <ul className="divide-y divide-border">
          {openSlots.map((s) => (
            <li key={s.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-4 py-4">
              <span className="min-w-0 font-display text-xl">{s.service}</span>
              <span className="text-muted-foreground">
                {new Date(s.slot_date).toLocaleDateString("en-NG", { weekday: "short", day: "numeric", month: "short" })} · {s.start_time.slice(0, 5)}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="border-t border-border px-6 py-20 text-center">
        <h2 className="text-3xl">A note from the founder</h2>
        <p className="mx-auto mt-4 max-w-2xl font-display text-xl italic text-muted-foreground">{c["founder_note"]}</p>
      </section>

      <footer className="border-t border-border px-6 py-10 text-center text-sm text-muted-foreground">
        {[c["contact_phone"], c["contact_address"], c["opening_hours"]].filter(Boolean).join(" · ") || "House of Annyflora"}
      </footer>
    </div>
  );
}
