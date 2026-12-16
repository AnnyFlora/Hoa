import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Loader2, Lock, MessageCircle, ShoppingBag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FadeImg, haptic } from "@/components/effects";
import { pageHead } from "@/lib/head";
import { naira } from "@/lib/site";
import { useStore } from "@/lib/store-state";
import { getSessionToken } from "@/lib/session";
import { startPaystackPayment } from "@/lib/payments.functions";

export const Route = createFileRoute("/checkout")({
  head: () => pageHead("Checkout", "Pay securely with Paystack at House of Annyflora."),
  component: Checkout,
});

const EMAIL_OK = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

function Checkout() {
  const store = useStore();
  const [email, setEmail] = useState("");
  const [tried, setTried] = useState(false);
  const [shake, setShake] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setEmail(localStorage.getItem("annyflora_checkout_email") ?? "");
  }, []);

  const total = store.bag.reduce((n, x) => n + x.product.price_ngn * x.quantity, 0);
  const count = store.bag.reduce((n, x) => n + x.quantity, 0);

  async function pay(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!EMAIL_OK.test(email.trim())) {
      setTried(true);
      setShake(true);
      haptic(40);
      setTimeout(() => setShake(false), 500);
      return;
    }
    setBusy(true);
    try {
      localStorage.setItem("annyflora_checkout_email", email.trim());
      const res = await startPaystackPayment({
        data: {
          email: email.trim(),
          sessionToken: getSessionToken(),
          origin: window.location.origin,
          items: store.bag.map((x) => ({
            productId: x.product.id,
            quantity: x.quantity,
            size: x.size || undefined,
            colour: x.colour || undefined,
          })),
        },
      });
      localStorage.setItem("annyflora_last_order", res.reference);
      window.location.assign(res.authorizationUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
      setBusy(false);
    }
  }

  if (store.bag.length === 0) {
    return (
      <section className="mx-auto max-w-xl px-6 py-24 text-center">
        <ShoppingBag className="mx-auto mb-5 h-10 w-10 text-primary" />
        <h1 className="text-4xl">Your bag is empty.</h1>
        <Button asChild className="mt-8"><Link to="/shop">Explore the collection</Link></Button>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-5xl px-5 pb-24 pt-6 md:px-8 md:pt-10">
      <p className="editorial-label">Secure checkout</p>
      <h1 className="mt-2 text-4xl md:text-5xl">Almost <em className="text-primary">yours.</em></h1>

      <div className="mt-10 grid gap-10 md:grid-cols-[1.1fr_1fr]">
        <div>
          <h2 className="mb-4 text-2xl">Your order ({count})</h2>
          <div className="divide-y divide-border border-y border-border">
            {store.bag.map((x) => (
              <div key={`${x.product.id}-${x.size}-${x.colour}`} className="flex gap-4 py-5">
                <div className="h-24 w-[4.5rem] shrink-0 overflow-hidden bg-muted">
                  {x.product.image_url && <FadeImg src={x.product.image_url} alt={x.product.name} className="h-full w-full object-cover" />}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-display text-xl">{x.product.name}</p>
                  <p className="text-xs text-muted-foreground">{[x.size, x.colour].filter(Boolean).join(" · ") || "—"} · Qty {x.quantity}</p>
                </div>
                <p className="text-sm text-primary">{naira(x.product.price_ngn * x.quantity)}</p>
              </div>
            ))}
          </div>
          <div className="mt-5 flex items-baseline justify-between">
            <span className="text-sm text-muted-foreground">Total</span>
            <span className="font-display text-3xl text-primary">{naira(total)}</span>
          </div>
        </div>

        <form onSubmit={pay} noValidate className={`h-fit space-y-5 border border-border bg-card p-6 ${shake ? "shake" : ""}`}>
          <div>
            <h2 className="text-2xl">Pay with Paystack</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              You'll see a bank account to send the exact amount to, or you can pay by card. Delivery details come right after your payment is confirmed.
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="em">Email for your receipt</Label>
            <Input id="em" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} className="h-12 bg-background" />
            {tried && !EMAIL_OK.test(email.trim()) && <p className="text-xs text-destructive">Please enter a valid email address.</p>}
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <Button type="submit" size="lg" disabled={busy} className="h-12 w-full rounded-none text-base">
            {busy ? <><Loader2 className="animate-spin" /> Opening Paystack…</> : <><Lock /> Pay {naira(total)}</>}
          </Button>
          <p className="text-center text-xs text-muted-foreground">Payments are handled securely by Paystack. We never see your card details.</p>
          <p className="text-center text-xs text-muted-foreground">
            Need help? <Link to="/chat" className="inline-flex items-center gap-1 text-primary"><MessageCircle className="h-3 w-3" /> Chat with us</Link>
          </p>
        </form>
      </div>
    </section>
  );
}
