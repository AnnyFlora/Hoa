import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ProductCard } from "@/components/product-card";
import { ProductSkeleton } from "@/components/effects";
import { fetchCategories, fetchProducts, inCategory } from "@/lib/site";
import { pageHead } from "@/lib/head";

type Search = { category?: string; cat?: string };
export const Route = createFileRoute("/shop/")({
  validateSearch: (s: Record<string, unknown>): Search => ({
    ...(typeof s["category"] === "string" ? { category: s["category"] } : {}),
    ...(typeof s["cat"] === "string" ? { cat: s["cat"] } : {}),
  }),
  head: () => pageHead("The Shop", "Explore the fashion and beauty edit, with carefully selected pieces priced in naira."),
  component: Shop,
});

function Shop() {
  const { category, cat } = Route.useSearch();
  const navigate = Route.useNavigate();
  const { data = [], isLoading, error } = useQuery({ queryKey: ["products"], queryFn: fetchProducts });
  const { data: cats = [] } = useQuery({ queryKey: ["categories"], queryFn: fetchCategories });
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("newest");
  const [limit, setLimit] = useState(12);
  const selected = cats.find((c) => c.id === cat);
  const top = selected?.parent_id ? cats.find((c) => c.id === selected.parent_id) : selected;
  const dept = top?.department ?? category;
  useEffect(() => setLimit(12), [dept, cat, query, sort]);
  const tops = cats.filter((c) => !c.parent_id && c.department === dept);
  const subs = top ? cats.filter((c) => c.parent_id === top.id) : [];
  const products = data
    .filter((p) => p.published && (!dept || p.category === dept) && (!cat || inCategory(p, cat, cats)) && p.name.toLowerCase().includes(query.toLowerCase()))
    .sort((a, b) => (sort === "low" ? a.price_ngn - b.price_ngn : sort === "high" ? b.price_ngn - a.price_ngn : 0));
  const chip = (active: boolean) => `border px-4 py-1.5 text-xs transition-colors ${active ? "border-primary text-primary" : "border-border text-muted-foreground hover:text-foreground"}`;
  return (
    <section className="mx-auto min-h-[70vh] max-w-7xl px-6 py-16 md:px-10">
      <p className="editorial-label">The considered collection</p>
      <h1 className="mt-4 text-5xl md:text-7xl">{selected ? selected.name : dept ?? "The"} <em className="text-primary">{selected ? "edit." : dept ? "edit." : "style edit."}</em></h1>
      <div className="mt-10 flex flex-wrap items-center justify-between gap-5 border-y border-border py-5">
        <div className="flex gap-2">{["All", "Fashion", "Beauty"].map((x) => <Button key={x} variant={(dept || "All") === x ? "default" : "ghost"} onClick={() => navigate({ search: x === "All" ? {} : { category: x } })}>{x}</Button>)}</div>
        <div className="flex flex-wrap gap-3">
          <Input aria-label="Search products" placeholder="Find your favourite" value={query} onChange={(e) => setQuery(e.target.value)} className="w-48" />
          <select aria-label="Sort products" className="border border-border bg-background px-3 py-2 text-sm" value={sort} onChange={(e) => setSort(e.target.value)}><option value="newest">New arrivals</option><option value="low">Price: low to high</option><option value="high">Price: high to low</option></select>
        </div>
      </div>
      {tops.length > 0 && <div className="mt-5 flex flex-wrap gap-2" aria-label="Categories">
        <Button variant="ghost" className={chip(!cat)} onClick={() => navigate({ search: dept ? { category: dept } : {} })}>All {dept}</Button>
        {tops.map((c) => <Button variant="ghost" key={c.id} className={chip(top?.id === c.id)} onClick={() => navigate({ search: { cat: c.id } })}>{c.name}</Button>)}
      </div>}
      {subs.length > 0 && top && <div className="mt-3 flex flex-wrap gap-2" aria-label="Sub-categories">
        <Button variant="ghost" className={chip(cat === top.id)} onClick={() => navigate({ search: { cat: top.id } })}>All {top.name}</Button>
        {subs.map((c) => <Button variant="ghost" key={c.id} className={chip(cat === c.id)} onClick={() => navigate({ search: { cat: c.id } })}>{c.name}</Button>)}
      </div>}
      <p className="mb-6 mt-8 text-xs text-muted-foreground">{products.length} pieces</p>
      {isLoading && <div className="grid grid-cols-2 gap-x-5 gap-y-10 lg:grid-cols-3" aria-label="Opening the collection">{[1, 2, 3, 4, 5, 6].map((n) => <ProductSkeleton key={n} />)}</div>}
      {error && <p role="alert">The collection could not load. Please refresh.</p>}
      <div className="grid grid-cols-2 gap-x-5 gap-y-10 lg:grid-cols-3">{products.slice(0, limit).map((p) => <ProductCard key={p.id} product={p} />)}</div>
      {products.length > limit && <div className="mt-12 text-center"><Button variant="outline" size="lg" className="press rounded-none" onClick={() => setLimit(limit + 12)}>Show more pieces ({products.length - limit} more)</Button></div>}
      {!isLoading && products.length === 0 && <p className="py-20 text-center text-muted-foreground">No pieces match your selection.</p>}
    </section>
  );
}
