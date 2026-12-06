import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ProductCard } from "@/components/product-card";
import { fetchProducts } from "@/lib/site";
import { pageHead } from "@/lib/head";

export const Route = createFileRoute("/shop/")({ validateSearch: (s: Record<string, unknown>): { category?: string } => typeof s["category"] === "string" ? { category: s["category"] } : {}, head: () => pageHead("The Shop", "Explore the fashion and beauty edit, with carefully selected pieces priced in naira."), component: Shop });
function Shop() {
  const { category } = Route.useSearch();
  const navigate = Route.useNavigate();
  const { data = [], isLoading, error } = useQuery({ queryKey: ["products"], queryFn: fetchProducts });
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("newest");
  const products = data.filter((p) => p.published && (!category || p.category === category) && p.name.toLowerCase().includes(query.toLowerCase())).sort((a, b) => sort === "low" ? a.price_ngn - b.price_ngn : sort === "high" ? b.price_ngn - a.price_ngn : 0);
  return <section className="mx-auto min-h-[70vh] max-w-7xl px-6 py-16 md:px-10"><p className="editorial-label">The considered collection</p><h1 className="mt-4 text-5xl md:text-7xl">The <em className="text-primary">style edit.</em></h1><div className="my-10 flex flex-wrap items-center justify-between gap-5 border-y border-border py-5"><div className="flex gap-2">{["All", "Fashion", "Beauty"].map((x) => <Button key={x} variant={(category || "All") === x ? "default" : "ghost"} onClick={() => navigate({ search: x === "All" ? {} : { category: x } })}>{x}</Button>)}</div><div className="flex flex-wrap gap-3"><Input aria-label="Search products" placeholder="Find your favourite" value={query} onChange={(e) => setQuery(e.target.value)} className="w-48" /><select aria-label="Sort products" className="border border-border bg-background px-3 py-2 text-sm" value={sort} onChange={(e) => setSort(e.target.value)}><option value="newest">New arrivals</option><option value="low">Price: low to high</option><option value="high">Price: high to low</option></select></div></div><p className="mb-6 text-xs text-muted-foreground">{products.length} pieces</p>{isLoading && <p>Opening the collection…</p>}{error && <p role="alert">The collection could not load. Please refresh.</p>}<div className="grid grid-cols-2 gap-x-5 gap-y-10 lg:grid-cols-3">{products.map((p) => <ProductCard key={p.id} product={p} />)}</div>{!isLoading && products.length === 0 && <p className="py-20 text-center text-muted-foreground">No pieces match your selection.</p>}</section>;
}