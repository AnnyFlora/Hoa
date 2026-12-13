import { Link, useRouterState } from "@tanstack/react-router";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, ChevronDown, Heart, House, Menu, MessageCircle, Minus, Plus, ShoppingBag, Sparkles, Store, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Input } from "@/components/ui/input";
import { useStore } from "@/lib/store-state";
import { useQuery } from "@tanstack/react-query";
import { fetchCategories, naira } from "@/lib/site";
import { GooFilter, ParticleLogo } from "@/components/effects";

const logo = { url: "/images/annyflora-logo.png" };
const spa = { url: "/images/spa-editorial.jpg" };

const MENU: { to: string; label: string }[] = [
  { to: "/shop", label: "Shop" },
  { to: "/services", label: "Book a Service" },
  { to: "/apartments", label: "Apartments" },
  { to: "/wishlist", label: "Wishlist" },
  { to: "/chat", label: "Chat with us" },
];

export function StorefrontShell({ children }: { children: ReactNode }) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const [intro, setIntro] = useState(false);
  const [compact, setCompact] = useState(false);
  const [menu, setMenu] = useState<"shop" | "services" | null>(null);
  const [mobile, setMobile] = useState(false);
  const cursor = useRef<HTMLDivElement>(null);
  const store = useStore();

  useEffect(() => {
    if (path === "/ceo") return;
    if (!sessionStorage.getItem("annyflora-intro")) {
      sessionStorage.setItem("annyflora-intro", "seen");
      if (!matchMedia("(prefers-reduced-motion: reduce)").matches) setIntro(true);
    }
    const timer = setTimeout(() => setIntro(false), 3700);
    return () => clearTimeout(timer);
  }, [path]);

  useEffect(() => {
    const scroll = () => setCompact(window.scrollY > 50);
    scroll();
    window.addEventListener("scroll", scroll, { passive: true });
    const move = (e: MouseEvent) => {
      if (cursor.current) {
        cursor.current.style.left = `${e.clientX}px`;
        cursor.current.style.top = `${e.clientY}px`;
      }
    };
    window.addEventListener("mousemove", move);
    return () => {
      window.removeEventListener("scroll", scroll);
      window.removeEventListener("mousemove", move);
    };
  }, []);

  useEffect(() => {
    setMenu(null);
    setMobile(false);
  }, [path]);

  // Keep the page still while the full-screen menu is open.
  useEffect(() => {
    document.body.style.overflow = mobile ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [mobile]);

  if (path === "/ceo") return children;

  const count = store.bag.reduce((n, x) => n + x.quantity, 0);
  const subtotal = store.bag.reduce((n, x) => n + x.product.price_ngn * x.quantity, 0);
  const onProductPage = /^\/shop\/[^/]+\/?$/.test(path);
  const showBar = path !== "/chat" && !onProductPage;

  return (
    <>
      <GooFilter />
      <div ref={cursor} className="gold-cursor hidden lg:block" aria-hidden="true" />
      {intro && (
        <div
          className="fixed inset-0 z-[90] flex flex-col items-center justify-center bg-background"
          role="dialog"
          aria-modal="true"
          aria-label="House of Annyflora introduction"
        >
          <ParticleLogo src={logo.url} size={176} />
          <p className="intro-wordmark-late mt-6 font-display text-3xl">House of Annyflora</p>
          <Button autoFocus variant="ghost" className="absolute bottom-12 text-xs text-primary" onClick={() => setIntro(false)}>
            Skip intro <ArrowRight />
          </Button>
        </div>
      )}

      <header className={`store-header sticky top-0 z-40 border-b border-border ${compact ? "py-2" : "py-4"}`}>
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-5 md:px-10">
          <Link to="/" className="flex items-center gap-3">
            <img src={logo.url} alt="" className={`${compact ? "h-9 w-9" : "h-12 w-12"} object-contain transition-all`} />
            <span className="font-display text-xl leading-5 md:text-2xl">
              House of<br /><span className="text-primary">Annyflora</span>
            </span>
          </Link>
          <nav className="hidden items-center gap-8 text-xs lg:flex" aria-label="Main navigation">
            <Button variant="ghost" onClick={() => setMenu(menu === "shop" ? null : "shop")} aria-expanded={menu === "shop"}>
              Shop <ChevronDown />
            </Button>
            <Button variant="ghost" onClick={() => setMenu(menu === "services" ? null : "services")} aria-expanded={menu === "services"}>
              Services <ChevronDown />
            </Button>
            <Link to="/apartments" className="hover:text-primary">Apartments</Link>
            <Link to="/" className="text-muted-foreground hover:text-primary">The House</Link>
          </nav>
          <div className="flex items-center gap-1 md:gap-3">
            <Button asChild size="icon" variant="ghost" aria-label="Wishlist">
              <Link to="/wishlist"><Heart /></Link>
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Open bag, ${count} items`}
              onClick={() => store.setBagOpen(true)}
              className="relative"
            >
              <ShoppingBag />
              {count > 0 && (
                <span key={count} className="pop absolute -right-1 -top-1 rounded-full bg-primary px-1.5 text-[10px] text-primary-foreground">
                  {count}
                </span>
              )}
            </Button>
            <Button size="icon" variant="ghost" aria-label={mobile ? "Close menu" : "Open menu"} className="lg:hidden" onClick={() => setMobile(!mobile)}>
              <span className="relative block h-5 w-5">
                <Menu className={`absolute inset-0 h-5 w-5 transition-all duration-300 ${mobile ? "rotate-90 scale-50 opacity-0" : ""}`} />
                <X className={`absolute inset-0 h-5 w-5 transition-all duration-300 ${mobile ? "" : "-rotate-90 scale-50 opacity-0"}`} />
              </span>
            </Button>
          </div>
        </div>

        {menu && (
          <div
            className="menu-morph absolute left-0 right-0 top-full max-h-[80vh] overflow-y-auto border-b border-border bg-background p-10 shadow-xl"
            onMouseLeave={() => setMenu(null)}
          >
            {menu === "shop" ? (
              <ShopMenu />
            ) : (
              <div className="mx-auto grid max-w-5xl grid-cols-3 gap-12">
                <div>
                  <p className="editorial-label mb-4">A moment for you</p>
                  <h2 className="text-4xl">Care, beautifully considered.</h2>
                </div>
                <div className="flex flex-col gap-4 font-display text-2xl">
                  <Link to="/services">Spa</Link>
                  <Link to="/services">Salon</Link>
                  <Link to="/services">Available appointments</Link>
                </div>
                <img src={spa.url} alt="Signature facial treatment" className="h-40 w-full object-cover" />
              </div>
            )}
          </div>
        )}
      </header>

      {/* Full-screen phone menu: the links arrive one after another */}
      {mobile && (
        <div className="menu-overlay fixed inset-0 z-30 flex flex-col bg-background px-8 pb-10 pt-28 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <nav className="flex flex-1 flex-col justify-center gap-6 font-display text-4xl">
            {MENU.map((m, i) => (
              <Link key={m.to} to={m.to} className="menu-link press" style={{ "--i": i } as CSSProperties} onClick={() => setMobile(false)}>
                {m.label}
              </Link>
            ))}
          </nav>
          <p className="text-xs text-muted-foreground">Style. Skin. Hair. One house.</p>
        </div>
      )}

      {path !== "/" && (
        <div className="mx-auto flex h-11 max-w-[1440px] items-center px-5 md:px-10">
          <Link to="/" className="press inline-flex items-center gap-2 text-xs uppercase tracking-[0.16em] text-muted-foreground hover:text-primary">
            <ArrowLeft className="h-4 w-4" /> Back to home
          </Link>
        </div>
      )}

      <main key={path} className="page-enter">{children}</main>

      {/* Desktop only: floating bag shortcut */}
      {count > 0 && path !== "/chat" && (
        <div className="fixed bottom-6 left-1/2 z-40 hidden -translate-x-1/2 animate-in fade-in slide-in-from-bottom-4 duration-300 lg:block">
          <Button
            onClick={() => store.setBagOpen(true)}
            className="flex items-center gap-3 rounded-full border border-primary/40 bg-background/95 px-6 py-6 text-foreground shadow-2xl backdrop-blur-md hover:bg-background"
          >
            <div className="relative">
              <ShoppingBag className="h-5 w-5 text-primary" />
              <span className="absolute -right-2 -top-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground">
                {count}
              </span>
            </div>
            <span className="font-display text-base">View Bag</span>
            <span className="text-xs font-medium text-primary">({naira(subtotal)})</span>
            <ArrowRight className="h-4 w-4 text-muted-foreground" />
          </Button>
        </div>
      )}

      <footer className="border-t border-border px-6 pb-8 pt-16 md:px-10">
        <div className="mx-auto grid max-w-7xl gap-12 md:grid-cols-[1.2fr_1fr_1.2fr]">
          <div>
            <h2 className="text-3xl">House of <span className="text-primary">Annyflora</span></h2>
            <p className="mt-4 max-w-xs text-sm leading-7 text-muted-foreground">
              Style. Skin. Hair. One house.<br />Thoughtfully curated. Unmistakably you.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-5 text-sm">
            <div className="space-y-3">
              <p className="editorial-label">Explore</p>
              <Link className="block" to="/shop">Shop</Link>
              <Link className="block" to="/services">Services</Link>
              <Link className="block" to="/apartments">Apartments</Link>
            </div>
            <div className="space-y-3">
              <p className="editorial-label">Your house</p>
              <Link className="block" to="/wishlist">Wishlist</Link>
              <Link className="block" to="/chat">Chat with us</Link>
            </div>
          </div>
          <div>
            <p className="editorial-label">The inner circle</p>
            <h3 className="mt-3 text-2xl">A little more Annyflora.</h3>
            <Newsletter />
          </div>
        </div>
        <div className="mx-auto mt-14 flex max-w-7xl flex-wrap justify-between gap-4 border-t border-border pt-6 text-[11px] text-muted-foreground">
          <span>© {new Date().getFullYear()} House of Annyflora</span>
          <span>Fashion · Beauty · Wellbeing · Stays</span>
        </div>
      </footer>

      {showBar && <div className="h-16 lg:hidden" aria-hidden="true" />}

      {count === 0 && (
        <div className="fixed bottom-5 right-5 z-40 hidden lg:block">
          <Button asChild className="h-12 rounded-full px-5 shadow-lg">
            <Link to="/chat"><MessageCircle /> Chat with us</Link>
          </Button>
        </div>
      )}

      {/* Phone bottom bar, within thumb reach */}
      {showBar && (
        <nav className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/90 backdrop-blur-xl lg:hidden" aria-label="Quick navigation">
          <div className="grid grid-cols-5">
            <Link to="/" className={`bar-item ${path === "/" ? "is-active" : ""}`}><House className="h-5 w-5" />Home</Link>
            <Link to="/shop" className={`bar-item ${path.startsWith("/shop") ? "is-active" : ""}`}><Store className="h-5 w-5" />Shop</Link>
            <Link to="/services" className={`bar-item ${path.startsWith("/services") ? "is-active" : ""}`}><Sparkles className="h-5 w-5" />Book</Link>
            <button type="button" className="bar-item" onClick={() => store.setBagOpen(true)} aria-label={`Open bag, ${count} items`}>
              <span className="relative">
                <ShoppingBag className="h-5 w-5" />
                {count > 0 && (
                  <span key={count} className="pop absolute -right-2 -top-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground">
                    {count}
                  </span>
                )}
              </span>
              Bag
            </button>
            <Link to="/chat" className="bar-item"><MessageCircle className="h-5 w-5" />Chat</Link>
          </div>
        </nav>
      )}

      {/* Bag Drawer */}
      <Sheet open={store.bagOpen} onOpenChange={store.setBagOpen}>
        <SheetContent className="flex w-full flex-col sm:max-w-md">
          <SheetTitle className="font-display text-3xl">
            Your bag <span className="text-primary">({count})</span>
          </SheetTitle>
          <SheetDescription>Adjust quantities or proceed to order consultation.</SheetDescription>

          <div className="flex-1 overflow-y-auto">
            {store.bag.length === 0 ? (
              <div className="py-16 text-center">
                <ShoppingBag className="mx-auto mb-5 h-10 w-10 text-primary" />
                <p className="font-display text-2xl">Your bag is empty.</p>
                <Button asChild className="mt-6" onClick={() => store.setBagOpen(false)}>
                  <Link to="/shop">Explore the collection</Link>
                </Button>
              </div>
            ) : (
              store.bag.map((x, i) => (
                <div key={`${x.product.id}-${x.size}-${x.colour}`} className="flex gap-4 border-b border-border py-6">
                  <img src={x.product.image_url || spa.url} alt={x.product.name} className="h-28 w-20 object-cover" />
                  <div className="flex-1">
                    <p className="font-display text-xl">{x.product.name}</p>
                    <p className="text-xs text-muted-foreground">{[x.size, x.colour].filter(Boolean).join(" · ")}</p>
                    <p className="mt-2 text-sm text-primary">{naira(x.product.price_ngn)}</p>
                    <div className="mt-3 flex items-center gap-3">
                      <Button variant="outline" size="icon" aria-label={`Decrease ${x.product.name}`} onClick={() => store.update(i, x.quantity - 1)}>
                        <Minus />
                      </Button>
                      <span key={x.quantity} className="pop min-w-5 text-center">{x.quantity}</span>
                      <Button variant="outline" size="icon" aria-label={`Increase ${x.product.name}`} disabled={x.quantity >= 99} onClick={() => store.update(i, x.quantity + 1)}>
                        <Plus />
                      </Button>
                      <Button size="icon" variant="ghost" aria-label={`Remove ${x.product.name}`} onClick={() => store.update(i, 0)}>
                        <X />
                      </Button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          {store.bag.length > 0 && (
            <div className="border-t border-border pt-5">
              <div className="mb-5 flex justify-between">
                <span>Subtotal</span>
                <span key={subtotal} className="pop text-primary">{naira(subtotal)}</span>
              </div>
              <Button asChild className="h-12 w-full text-base" onClick={() => store.setBagOpen(false)}>
                <Link to="/chat">
                  Proceed to Checkout Chat <ArrowRight className="ml-2" />
                </Link>
              </Button>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </>
  );
}

function Newsletter() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  return (
    <form
      className="mt-5"
      onSubmit={(e) => {
        e.preventDefault();
        setSent(true);
        localStorage.setItem("annyflora-newsletter-interest", email);
      }}
    >
      <div className="flex border-b border-primary">
        <Input
          required
          type="email"
          aria-label="Newsletter email"
          placeholder="Your email address"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="border-0 bg-transparent shadow-none"
        />
        <Button type="submit" variant="ghost" size="icon" aria-label="Join newsletter">
          <ArrowRight />
        </Button>
      </div>
      {sent && <p className="mt-3 text-xs text-muted-foreground">Your interest is saved on this device. Sign-ups open soon.</p>}
    </form>
  );
}

function ShopMenu() {
  const { data: cats = [] } = useQuery({ queryKey: ["categories"], queryFn: fetchCategories });
  return (
    <div className="mx-auto grid max-w-6xl gap-10 md:grid-cols-2">
      {["Fashion", "Beauty"].map((d) => (
        <div key={d}>
          <Link to="/shop" search={{ category: d }} className="font-display text-3xl hover:text-primary">
            {d} <ArrowRight className="inline h-4" />
          </Link>
          <div className="mt-5 grid grid-cols-2 gap-x-6 gap-y-5">
            {cats.filter((c) => !c.parent_id && c.department === d).map((t) => (
              <div key={t.id}>
                <Link to="/shop" search={{ cat: t.id }} className="editorial-label hover:text-foreground">
                  {t.name}
                </Link>
                <div className="mt-2 flex flex-col gap-1 text-sm text-muted-foreground">
                  {cats.filter((c) => c.parent_id === t.id).map((c) => (
                    <Link key={c.id} to="/shop" search={{ cat: c.id }} className="hover:text-primary">
                      {c.name}
                    </Link>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
