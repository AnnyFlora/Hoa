import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useCallback, useState } from "react";
import { Button } from "@/components/ui/button";
import { BeforeAfter, Reveal } from "@/components/effects";
import { fetchSlots } from "@/lib/site";
import { pageHead } from "@/lib/head";
const spa = { url: "/images/spa-editorial.jpg" };

export const Route = createFileRoute("/services")({
  head: () => pageHead("Spa & Salon", "Discover moments of care and available appointments at House of Annyflora."),
  component: Services,
});

const prettyDate = (d: string) => new Date(d + "T00:00:00").toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });

// Results photos live in public/images as before-1.jpg / after-1.jpg, before-2.jpg / after-2.jpg ...
// A pair only appears on the page once both of its photos exist.
const PAIRS = [1, 2, 3];

function Services() {
  const { data = [] } = useQuery({ queryKey: ["slots"], queryFn: fetchSlots });
  const [ready, setReady] = useState<number[]>([]);
  const markReady = useCallback((n: number) => setReady((r) => (r.includes(n) ? r : [...r, n])), []);
  const open = data.filter((s) => s.is_open && s.spaces > 0);

  return (
    <>
      <section className="relative isolate flex min-h-[520px] items-end px-6 py-16 md:px-16">
        <img src={spa.url} alt="Signature spa facial" className="absolute inset-0 -z-20 h-full w-full object-cover object-[center_35%]" />
        <div className="tile-shade absolute inset-0 -z-10" />
        <div>
          <p className="editorial-label">Spa & salon</p>
          <h1 className="mt-5 text-5xl md:text-7xl">A moment <em className="glint">for you.</em></h1>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-6 py-16">
        <Reveal as="h2" className="mb-8 text-4xl">Available appointments</Reveal>
        {open.map((s, i) => (
          <Reveal key={s.id} delay={Math.min(i, 5) * 60} className="flex flex-wrap items-center justify-between gap-5 border-b border-border py-6">
            <div>
              <h3 className="text-2xl">{s.service}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{prettyDate(s.slot_date)} · {s.start_time.slice(0, 5)}</p>
            </div>
            <Button asChild variant="outline" className="press">
              <Link to="/chat">Enquire</Link>
            </Button>
          </Reveal>
        ))}
        {open.length === 0 && <p className="text-muted-foreground">No open times right now. Message the house and we will find a time for you.</p>}
        <p className="mt-8 text-sm text-muted-foreground">Full online appointment booking is opening soon.</p>
      </section>

      {/* Hidden until real before/after photos are added to public/images */}
      <section className={ready.length ? "border-t border-border bg-card px-6 py-16 md:py-24" : "hidden"}>
        <div className="mx-auto max-w-5xl">
          <Reveal className="mb-10 text-center">
            <p className="editorial-label mb-3">Real results</p>
            <h2 className="text-4xl md:text-5xl">The <em className="text-primary">transformation.</em></h2>
            <p className="mt-3 text-xs text-muted-foreground">Drag the line to compare.</p>
          </Reveal>
          <div className="grid gap-6 md:grid-cols-3">
            {PAIRS.map((n) => (
              <BeforeAfter key={n} before={`/images/before-${n}.jpg`} after={`/images/after-${n}.jpg`} alt={`Result ${n}`} onReady={() => markReady(n)} />
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
