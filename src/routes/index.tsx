import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useRef } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ProductCard } from "@/components/product-card";
import { ExplodedLook, FadeImg, ImageAccordion, ParallaxLayer, ProductSkeleton, Reveal, Venom } from "@/components/effects";
import { fetchContent, fetchProducts, naira } from "@/lib/site";
import { pageHead } from "@/lib/head";
const hero = { url: "/images/house-editorial.jpg" };
const spa = { url: "/images/spa-editorial.jpg" };
const apartment = { url: "/images/apartment-editorial.jpg" };

export const Route = createFileRoute("/")({
  head: () => pageHead("Fashion, Beauty & Wellbeing", "Discover thoughtfully curated fashion, beauty, spa, salon and elegant stays at House of Annyflora."),
  component: Index,
});

function Index() {
  const { data: content = {} } = useQuery({ queryKey: ["content"], queryFn: fetchContent });
  const { data: products = [], isLoading } = useQuery({ queryKey: ["products"], queryFn: fetchProducts });
  const carousel = useRef<HTMLDivElement>(null);
  const headline = content["hero_headline"] || "Style. Skin. Hair. One house.";

  // "Shop the look": four pieces from different parts of the shop.
  const look = useMemo(() => {
    const pool = products.filter((p) => p.published && p.in_stock && p.image_url);
    const seen = new Set<string>();
    const picked: typeof pool = [];
    for (const p of pool) {
      const key = p.category_id ?? p.category;
      if (!seen.has(key)) {
        seen.add(key);
        picked.push(p);
      }
      if (picked.length === 4) break;
    }
    for (const p of pool) {
      if (picked.length === 4) break;
      if (!picked.includes(p)) picked.push(p);
    }
    return picked.map((p) => ({ id: p.id, name: p.name, price: naira(p.price_ngn), image: p.image_url as string }));
  }, [products]);

  const gallery = [
    { image: hero, alt: "Silk and style" },
    { image: spa, alt: "Beauty ritual" },
    { image: apartment, alt: "A quiet stay" },
    { image: hero, alt: "The fashion edit" },
  ];

  return (
    <>
      <section className="relative isolate min-h-[650px] overflow-hidden md:min-h-[680px] lg:h-[calc(100svh-130px)] lg:max-h-[850px]">
        <ParallaxLayer speed={0.22} className="absolute inset-x-0 -bottom-20 -top-20 -z-20">
          <img src={hero.url} alt="Champagne silk fashion from House of Annyflora" fetchPriority="high" className="h-full w-full object-cover object-[65%_center]" />
        </ParallaxLayer>
        <div className="hero-shade absolute inset-0 -z-10" />
        <ParallaxLayer speed={0.1} fade className="relative h-full">
          <div className="mx-auto flex min-h-[650px] max-w-[1440px] flex-col justify-end px-6 pb-20 pt-20 md:min-h-[680px] md:justify-center md:px-16 lg:h-full">
            <p className="editorial-label mb-7">The art of living beautifully</p>
            <p className="mb-4 font-display text-xl text-primary">House of Annyflora</p>
            <h1 className="max-w-[620px] font-display text-6xl leading-[0.98] md:text-7xl lg:text-8xl">
              {headline.split(" ").map((word, i) => (
                <span key={i} className="reveal-word mr-3">{word}</span>
              ))}
            </h1>
            <p className="mt-7 max-w-sm text-sm leading-7 text-foreground/80">
              {content["hero_subtitle"] || "Fashion, beauty and moments of care. A world curated around you."}
            </p>
            <div className="mt-9 flex flex-wrap gap-4">
              <Button asChild size="lg" className="venom h-12 min-w-32 rounded-none">
                <Link to="/shop"><Venom>Shop <ArrowRight /></Venom></Link>
              </Button>
              <Button asChild variant="outline" size="lg" className="venom venom-outline h-12 rounded-none border-primary bg-background/20">
                <Link to="/services"><Venom>Book a Service <ArrowRight /></Venom></Link>
              </Button>
            </div>
          </div>
        </ParallaxLayer>
        <div className="absolute bottom-6 left-6 right-6 flex items-center justify-between text-[10px] text-foreground/70 md:left-16 md:right-16">
          <span>A HOUSE. A FEELING. A WAY OF LIFE.</span>
          <ArrowDown className="h-4 w-4 text-primary" />
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-6 py-16 md:px-10 md:py-24">
        <Reveal className="mb-10 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="editorial-label mb-3">Welcome to your house</p>
            <h2 className="text-4xl md:text-5xl">Three worlds. <em className="glint">One you.</em></h2>
          </div>
          <p className="max-w-xs text-sm leading-6 text-muted-foreground">For what you wear, how you feel,<br />and where you find your calm.</p>
        </Reveal>
        <ImageAccordion
          panels={[
            { title: "The style edit", label: "Fashion & beauty", image: hero.url, to: "/shop" },
            { title: "A moment for you", label: "Spa & salon", image: spa.url, to: "/services" },
            { title: "Stay a little longer", label: "Apartments", image: apartment.url, to: "/apartments" },
          ]}
        />
      </section>

      <section className="border-y border-border py-16 md:py-20">
        <div className="mx-auto max-w-7xl px-6 md:px-10">
          <Reveal className="mb-10 flex items-end justify-between gap-4">
            <div>
              <p className="editorial-label mb-3">Just arrived. Already loved.</p>
              <h2 className="text-4xl md:text-5xl">The latest <em className="text-primary">obsessions.</em></h2>
            </div>
            <div className="hidden gap-2 md:flex">
              <Button variant="outline" size="icon" aria-label="Previous arrivals" onClick={() => carousel.current?.scrollBy({ left: -350, behavior: "smooth" })}><ArrowLeft /></Button>
              <Button variant="outline" size="icon" aria-label="Next arrivals" onClick={() => carousel.current?.scrollBy({ left: 350, behavior: "smooth" })}><ArrowRight /></Button>
            </div>
          </Reveal>
          <div ref={carousel} className="store-carousel flex snap-x snap-mandatory gap-6 overflow-x-auto pb-3">
            {isLoading
              ? [1, 2, 3].map((n) => (
                  <div key={n} className="w-[75%] shrink-0 snap-start sm:w-[44%] lg:w-[31.8%]"><ProductSkeleton /></div>
                ))
              : products.filter((p) => p.published).slice(0, 8).map((product) => (
                  <div key={product.id} className="w-[75%] shrink-0 snap-start sm:w-[44%] lg:w-[31.8%]"><ProductCard product={product} /></div>
                ))}
          </div>
          <Button asChild variant="link" className="mt-7 px-0">
            <Link to="/shop">Discover the full edit <ArrowRight /></Link>
          </Button>
        </div>
      </section>

      {look.length >= 3 && (
        <section className="overflow-hidden border-b border-border bg-card px-6 py-16 md:py-24">
          <div className="mx-auto max-w-5xl text-center">
            <Reveal>
              <p className="editorial-label mb-3">Shop the look</p>
              <h2 className="text-4xl md:text-5xl">Pieces that <em className="text-primary">belong together.</em></h2>
              <p className="mx-auto mt-4 max-w-sm text-sm text-muted-foreground">Keep scrolling and watch the edit open up. Tap any piece to see it.</p>
            </Reveal>
            <div className="mt-14 px-2 pb-10 md:mt-20 md:pb-16">
              <ExplodedLook items={look} />
            </div>
          </div>
        </section>
      )}

      <section className="mx-auto max-w-7xl px-6 py-16 md:px-10 md:py-24">
        <Reveal>
          <p className="editorial-label mb-3">Rituals worth returning to</p>
          <h2 className="mb-10 text-4xl md:text-5xl">Feel like <em className="text-primary">yourself again.</em></h2>
        </Reveal>
        <div className="grid divide-y divide-border md:grid-cols-3 md:divide-x md:divide-y-0">
          {["Signature Facial", "Relaxation Massage", "Hair & Beauty"].map((service, i) => (
            <Reveal key={service} delay={i * 110}>
              <Link to="/services" className="group press flex items-center gap-5 py-6 md:px-7 md:first:pl-0">
                <span className="font-display text-3xl text-primary">0{i + 1}</span>
                <div className="flex-1">
                  <h3 className="text-2xl">{service}</h3>
                  <p className="mt-2 text-xs text-muted-foreground">Your personal moment of care</p>
                </div>
                <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-1" />
              </Link>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="border-y border-border bg-card px-6 py-20 text-center md:py-28">
        <Reveal className="mx-auto max-w-3xl">
          <p className="editorial-label mb-6">A note from the founder</p>
          <span className="font-display text-5xl text-primary">“</span>
          <blockquote className="font-display text-3xl leading-relaxed md:text-4xl">
            {content["founder_note"] || "Every piece and every service in this house is chosen with care. Welcome."}
          </blockquote>
          <p className="mt-8 font-display text-3xl italic text-primary">Annyflora</p>
          <p className="mt-3 text-[10px] uppercase text-muted-foreground">Founder, House of Annyflora</p>
        </Reveal>
      </section>

      <section className="mx-auto max-w-7xl px-6 py-16 md:px-10 md:py-24">
        <Reveal className="text-center">
          <p className="editorial-label mb-3">Love notes to the house</p>
          <h2 className="text-4xl md:text-5xl">Beautiful things. <em className="text-primary">Real feelings.</em></h2>
          <p className="mt-3 text-xs text-muted-foreground">Illustrative guest notes</p>
        </Reveal>
        <div className="mt-12 grid gap-10 md:grid-cols-3">
          {[
            { quote: "The silk dress made an ordinary evening feel extraordinary. Every detail is so thoughtfully chosen.", name: "The fashion lover" },
            { quote: "A quiet hour, a wonderful facial, and that feeling of leaving lighter than I arrived.", name: "The self-care devotee" },
            { quote: "From the warm welcome to the finishing touches — it feels like a house made just for you.", name: "The returning guest" },
          ].map((note, i) => (
            <Reveal key={note.name} as="article" delay={i * 120} className="border-t border-primary/40 pt-7">
              <div className="mb-5 flex gap-1 text-primary">
                {[1, 2, 3, 4, 5].map((n) => (
                  <Star key={n} className="h-3 w-3 fill-primary" />
                ))}
              </div>
              <p className="font-display text-2xl leading-relaxed">“{note.quote}”</p>
              <p className="mt-5 text-xs text-muted-foreground">{note.name}</p>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="pb-16">
        <Reveal className="mb-8 text-center">
          <p className="editorial-label mb-3">Little moments from the house</p>
          <h2 className="text-3xl">The Annyflora journal</h2>
        </Reveal>
        <div className="store-carousel snap-gallery flex snap-x snap-mandatory gap-3 overflow-x-auto px-6 md:grid md:grid-cols-4 md:gap-2 md:overflow-visible md:px-0">
          {gallery.map((g, i) => (
            <div key={i} className="press aspect-square w-[72%] shrink-0 snap-center overflow-hidden md:w-auto">
              <FadeImg src={g.image.url} alt={g.alt} className="h-full w-full object-cover transition-transform duration-700 hover:scale-105" />
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
