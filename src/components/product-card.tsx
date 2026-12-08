import { Link } from "@tanstack/react-router";
import { Heart, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useQuery } from "@tanstack/react-query";
import { categoryLabel, fetchCategories, naira, type Product } from "@/lib/site";
import { useStore } from "@/lib/store-state";
import hero from "@/assets/house-editorial.jpg.asset.json";

export function ProductCard({ product }: { product: Product }) {
  const store = useStore();
  const { data: cats = [] } = useQuery({ queryKey: ["categories"], queryFn: fetchCategories });
  return <article className="group min-w-0">
    <div className="relative aspect-[4/5] overflow-hidden bg-muted">
      <Link to="/shop/$productId" params={{ productId: product.id }}><img src={product.image_url || hero.url} alt={product.name} loading="lazy" className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" /></Link>
      <Button variant="secondary" size="icon" aria-label={`Wishlist ${product.name}`} aria-pressed={store.wishlist.includes(product.id)} onClick={() => store.toggleWish(product.id)} className="absolute right-3 top-3 rounded-full"><Heart className={store.wishlist.includes(product.id) ? "fill-primary text-primary" : ""} /></Button>
      <Button variant="secondary" size="icon" aria-label={`Add ${product.name} to bag`} onClick={() => store.add(product)} disabled={!product.in_stock} className="absolute bottom-3 right-3 rounded-full"><Plus /></Button>
    </div>
    <div className="flex items-center justify-between gap-3 pt-4"><p className="editorial-label truncate">{categoryLabel(product.category_id, cats) || product.category}</p><span className="text-xs text-muted-foreground">{product.in_stock ? "" : "Sold out"}</span></div>
    <Link to="/shop/$productId" params={{ productId: product.id }} className="mt-1 block font-display text-2xl hover:text-primary">{product.name}</Link><p className="mt-1 text-sm text-muted-foreground">{naira(product.price_ngn)}</p>
  </article>;
}