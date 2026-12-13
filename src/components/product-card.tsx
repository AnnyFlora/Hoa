import { Link } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { useQuery } from "@tanstack/react-query";
import { categoryLabel, fetchCategories, naira, type Product } from "@/lib/site";
import { useStore } from "@/lib/store-state";
import { CheckDraw, FadeImg, LikeHeart, Tilt, haptic } from "@/components/effects";
const hero = { url: "/images/house-editorial.jpg" };

export function ProductCard({ product }: { product: Product }) {
  const store = useStore();
  const { data: cats = [] } = useQuery({ queryKey: ["categories"], queryFn: fetchCategories });
  const [added, setAdded] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const wished = store.wishlist.includes(product.id);

  function add() {
    store.add(product);
    haptic(14);
    setAdded(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setAdded(false), 1500);
  }

  return (
    <Tilt className="min-w-0">
      <article className="group min-w-0">
        <div className="relative aspect-[4/5] overflow-hidden bg-muted">
          <Link to="/shop/$productId" params={{ productId: product.id }} className="press block h-full w-full">
            <FadeImg
              src={product.image_url || hero.url}
              alt={product.name}
              className="h-full w-full object-cover group-hover:scale-105"
            />
          </Link>
          <Button
            variant="secondary"
            size="icon"
            aria-label={`Wishlist ${product.name}`}
            aria-pressed={wished}
            onClick={() => store.toggleWish(product.id)}
            className="absolute right-3 top-3 rounded-full"
          >
            <LikeHeart active={wished} />
          </Button>
          <Button
            variant="secondary"
            size="icon"
            aria-label={`Add ${product.name} to bag`}
            onClick={add}
            disabled={!product.in_stock}
            className="absolute bottom-3 right-3 rounded-full"
          >
            {added ? <span key="check" className="swap-in text-primary"><CheckDraw /></span> : <span key="plus" className="swap-in"><Plus /></span>}
          </Button>
        </div>
        <div className="flex items-center justify-between gap-3 pt-4">
          <p className="editorial-label truncate">{categoryLabel(product.category_id, cats) || product.category}</p>
          <span className="text-xs text-muted-foreground">{product.in_stock ? "" : "Sold out"}</span>
        </div>
        <Link to="/shop/$productId" params={{ productId: product.id }} className="mt-1 block font-display text-2xl hover:text-primary">
          {product.name}
        </Link>
        <p className="mt-1 text-sm text-muted-foreground">{naira(product.price_ngn)}</p>
      </article>
    </Tilt>
  );
}
