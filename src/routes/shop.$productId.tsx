import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { Minus, Plus, ShoppingBag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { ProductCard } from "@/components/product-card";
import { categoryLabel, fetchCategories, fetchProducts, naira } from "@/lib/site";
import { pageHead } from "@/lib/head";
import { useStore } from "@/lib/store-state";
import { CheckDraw, FadeImg, LikeHeart, haptic } from "@/components/effects";
const hero = { url: "/images/house-editorial.jpg" };

export const Route = createFileRoute("/shop/$productId")({ head: () => pageHead("A Piece from the Edit", "Discover your next favourite from the House of Annyflora fashion and beauty collection."), component: ProductPage });
function ProductPage() {
  const { productId } = Route.useParams();
  const { data = [], isLoading } = useQuery({ queryKey: ["products"], queryFn: fetchProducts });
  const product = data.find((p) => p.id === productId && p.published);
  const [quantity, setQuantity] = useState(1);
  const [zoom, setZoom] = useState(false);
  const store = useStore();
  const [added, setAdded] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const { data: cats = [] } = useQuery({ queryKey: ["categories"], queryFn: fetchCategories });
  const label = product ? categoryLabel(product.category_id, cats) || product.category : "";
  function addToBag() {
    if (!product) return;
    store.add(product, quantity);
    haptic(14);
    setAdded(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setAdded(false), 1600);
  }
  if (!product) return <div className="px-6 py-24 text-center"><h1 className="text-4xl">{isLoading ? "Opening the edit…" : "This piece is unavailable"}</h1><Button asChild className="mt-6"><Link to="/shop">Back to shop</Link></Button></div>;
  return <section className="mx-auto max-w-7xl px-6 py-12 md:px-10"><Link to="/shop" className="text-xs text-muted-foreground">Shop / {product.category}{label !== product.category ? ` / ${label}` : ""}</Link><div className="mt-8 grid gap-10 md:grid-cols-2"><Button variant="ghost" className="h-auto w-full overflow-hidden rounded-none p-0" onClick={() => setZoom(true)} aria-label={`Zoom ${product.name}`}><FadeImg src={product.image_url || hero.url} alt={product.name} loading="eager" wrapperClassName="aspect-[4/5]" className="h-full w-full object-cover" /></Button><div className="py-5 md:py-12"><p className="editorial-label">{label}</p><h1 className="mt-5 text-5xl md:text-6xl">{product.name}</h1><p className="mt-6 text-2xl text-primary">{naira(product.price_ngn)}</p><p className="mt-8 text-sm leading-8 text-muted-foreground">{product.description || "A thoughtfully selected piece from the House of Annyflora edit."}</p><div className="mt-10 flex items-center gap-4"><Button variant="outline" size="icon" aria-label="Decrease quantity" disabled={quantity <= 1} onClick={() => setQuantity(quantity - 1)}><Minus /></Button><span>{quantity}</span><Button variant="outline" size="icon" aria-label="Increase quantity" disabled={quantity >= 99} onClick={() => setQuantity(quantity + 1)}><Plus /></Button></div><div className="mt-6 flex gap-3"><Button size="lg" disabled={!product.in_stock} className="h-12 flex-1 rounded-none" onClick={addToBag}>{added ? <span key="a" className="swap-in inline-flex items-center gap-2"><CheckDraw />Added to bag</span> : <span key="b" className="swap-in inline-flex items-center gap-2"><ShoppingBag />{product.in_stock ? "Add to bag" : "Sold out"}</span>}</Button><Button variant="outline" size="icon" className="h-12 w-12" aria-label="Save to wishlist" aria-pressed={store.wishlist.includes(product.id)} onClick={() => store.toggleWish(product.id)}><LikeHeart active={store.wishlist.includes(product.id)} /></Button></div><p className="mt-5 text-xs text-muted-foreground">Delivery and finishing details confirmed with the house.</p></div></div><h2 className="mb-8 mt-20 text-4xl">You may also <em className="text-primary">love.</em></h2><div className="grid grid-cols-2 gap-6 md:grid-cols-3">{data.filter((p) => p.published && p.id !== product.id).sort((a, b) => Number(b.category_id === product.category_id) - Number(a.category_id === product.category_id)).slice(0, 3).map((p) => <ProductCard key={p.id} product={p} />)}</div><div className="buy-bar lg:hidden"><div className="flex items-center gap-3"><div className="min-w-0"><p className="truncate font-display text-lg leading-tight">{product.name}</p><p className="text-sm text-primary">{naira(product.price_ngn)}</p></div><Button disabled={!product.in_stock} className="ml-auto h-12 min-w-40 rounded-none" onClick={addToBag}>{added ? <span key="a" className="swap-in inline-flex items-center gap-2"><CheckDraw />Added</span> : <span key="b" className="swap-in inline-flex items-center gap-2"><ShoppingBag />{product.in_stock ? "Add to bag" : "Sold out"}</span>}</Button></div></div><div className="h-16 lg:hidden" aria-hidden="true" /><Dialog open={zoom} onOpenChange={setZoom}><DialogContent className="max-h-[90svh] max-w-3xl overflow-auto"><DialogTitle>{product.name}</DialogTitle><img src={product.image_url || hero.url} alt={product.name} className="w-full object-contain" /></DialogContent></Dialog></section>;
}
