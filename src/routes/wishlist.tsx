import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ProductCard } from "@/components/product-card";
import { Button } from "@/components/ui/button";
import { fetchProducts } from "@/lib/site";
import { useStore } from "@/lib/store-state";
import { pageHead } from "@/lib/head";
export const Route = createFileRoute("/wishlist")({ head: () => pageHead("Your Wishlist", "Your saved favourites from House of Annyflora."), component: Wishlist });
function Wishlist() { const store = useStore(); const { data = [] } = useQuery({ queryKey: ["products"], queryFn: fetchProducts }); const products = data.filter((p) => p.published && store.wishlist.includes(p.id)); return <section className="mx-auto min-h-[65vh] max-w-7xl px-6 py-16"><p className="editorial-label">Keep them close</p><h1 className="mb-12 mt-4 text-5xl">Your <em className="text-primary">wishlist.</em></h1>{products.length ? <div className="grid grid-cols-2 gap-6 md:grid-cols-3">{products.map((p) => <ProductCard key={p.id} product={p} />)}</div> : <div className="py-10"><p className="text-muted-foreground">A space for the pieces you love.</p><Button asChild className="mt-6"><Link to="/shop">Explore the edit</Link></Button></div>}</section>; }