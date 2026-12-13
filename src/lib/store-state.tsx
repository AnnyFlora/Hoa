import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";
import type { Product } from "./site";

export type BagItem = { product: Product; quantity: number; size: string; colour: string };
type Store = {
  bag: BagItem[];
  wishlist: string[];
  bagOpen: boolean;
  setBagOpen: (v: boolean) => void;
  add: (p: Product, quantity?: number, size?: string, colour?: string) => void;
  update: (index: number, quantity: number) => void;
  toggleWish: (id: string) => void;
  clearBag: () => void;
};

const StoreContext = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [bag, setBag] = useState<BagItem[]>([]);
  const [wishlist, setWishlist] = useState<string[]>([]);
  const [bagOpen, setBagOpen] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("annyflora-store") ?? "{}");
      if (Array.isArray(saved.bag)) setBag(saved.bag);
      if (Array.isArray(saved.wishlist)) setWishlist(saved.wishlist);
    } catch {
      /* fallback */
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (ready) localStorage.setItem("annyflora-store", JSON.stringify({ bag, wishlist }));
  }, [bag, wishlist, ready]);

  function add(product: Product, quantity = 1, size = "", colour = "") {
    if (!product.in_stock) return;
    toast("Added to your bag", { description: product.name, duration: 1800, position: "top-center" });
    setBag((prev) => {
      const existing = prev.findIndex(
        (x) => x.product.id === product.id && x.size === size && x.colour === colour
      );
      return existing < 0
        ? [...prev, { product, quantity, size, colour }]
        : prev.map((x, i) =>
            i === existing ? { ...x, quantity: Math.min(99, x.quantity + quantity) } : x
          );
    });
  }

  function clearBag() {
    setBag([]);
  }

  return (
    <StoreContext.Provider
      value={{
        bag,
        wishlist,
        bagOpen,
        setBagOpen,
        add,
        update: (index, quantity) =>
          setBag((prev) =>
            prev.map((x, i) => (i === index ? { ...x, quantity } : x)).filter((x) => x.quantity > 0)
          ),
        toggleWish: (id) =>
          setWishlist((prev) =>
            prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
          ),
        clearBag,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const store = useContext(StoreContext);
  if (!store) throw new Error("StoreProvider missing");
  return store;
}
