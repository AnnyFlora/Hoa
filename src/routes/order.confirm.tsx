import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { CheckCircle2, Clock, Loader2, MessageCircle, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { CheckDraw, GoldBurst, haptic } from "@/components/effects";
import { pageHead } from "@/lib/head";
import { naira } from "@/lib/site";
import { useStore } from "@/lib/store-state";
import { getSessionToken } from "@/lib/session";
import { confirmPayment, submitOrderDetails } from "@/lib/payments.functions";

export const Route = createFileRoute("/order/confirm")({
  validateSearch: (s: Record<string, unknown>) => ({
    reference: typeof s.reference === "string" ? s.reference : typeof s.trxref === "string" ? s.trxref : "",
  }),
  head: () => pageHead("Confirming your payment", "Confirming your House of Annyflora payment."),
  component: ConfirmPage,
});

type Phase = "checking" | "pending" | "paid" | "completed" | "failed" | "mismatch" | "error";

function ConfirmPage() {
  const search = Route.useSearch();
  const store = useStore();
  const [reference, setReference] = useState("");
  const [phase, setPhase] = useState<Phase>("checking");
  const [order, setOrder] = useState<any>(null);
  const [message, setMessage] = useState("");
  const [attempts, setAttempts] = useState(0);
  const cleared = useRef(false);

  // Details form
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [notes, setNotes] = useState("");
  const [tried, setTried] = useState(false);
  const [shake, setShake] = useState(false);
  const [sending, setSending] = useState(false);
  const [formError, setFormError] = useState("");
  const [burst, setBurst] = useState(false);

  useEffect(() => {
    setReference(search.reference || localStorage.getItem("annyflora_last_order") || "");
  }, [search.reference]);

  const check = useCallback(
    async (quiet = false) => {
      if (!reference) return;
      if (!quiet) setPhase("checking");
      try {
        const res = await confirmPayment({ data: { reference, sessionToken: getSessionToken() } });
        setOrder(res.order);
        if (res.status === "paid" || res.status === "completed") {
          if (!cleared.current) {
            cleared.current = true;
            store.clearBag();
            localStorage.removeItem("annyflora_checkout_email");
          }
          setPhase(res.status as Phase);
        } else {
          setPhase(res.status as Phase);
        }
        setAttempts((n) => n + 1);
      } catch (err) {
        setMessage(err instanceof Error ? err.message : "Something went wrong.");
        setPhase("error");
      }
    },
    [reference] // eslint-disable-line react-hooks/exhaustive-deps
  );

  useEffect(() => {
    if (reference) check();
  }, [reference, check]);

  // A bank transfer can take a few minutes to arrive, so keep checking for a while.
  useEffect(() => {
    if (phase !== "pending" || attempts > 24) return;
    const t = setTimeout(() => check(true), 5000);
    return () => clearTimeout(t);
  }, [phase, attempts, check]);

  async function sendDetails(e: React.FormEvent) {
    e.preventDefault();
    setFormError("");
    const ok = fullName.trim().length >= 2 && phone.replace(/\D/g, "").length >= 7 && address.trim().length >= 5 && city.trim().length >= 2;
    if (!ok) {
      setTried(true);
      setShake(true);
      haptic(40);
      setTimeout(() => setShake(false), 500);
      return;
    }
    setSending(true);
    try {
      const res = await submitOrderDetails({
        data: { reference, sessionToken: getSessionToken(), fullName, phone, address, city, notes },
      });
      setOrder(res.order);
      setPhase("completed");
      setBurst(true);
      haptic(25);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "We couldn't save your details. Please try again.");
    } finally {
      setSending(false);
    }
  }

  const help = (
    <Button asChild variant="outline" className="rounded-none">
      <Link to="/chat" search={{ order: reference }}><MessageCircle /> Chat with us about this order</Link>
    </Button>
  );

  if (!reference) {
    return (
      <Shell>
        <XCircle className="mx-auto h-10 w-10 text-primary" />
        <h1 className="mt-5 text-4xl">No order found</h1>
        <p className="mt-3 text-sm text-muted-foreground">Start from your bag to place an order.</p>
        <Button asChild className="mt-8 rounded-none"><Link to="/shop">Back to the shop</Link></Button>
      </Shell>
    );
  }

  if (phase === "checking") {
    return (
      <Shell>
        <Loader2 className="mx-auto h-10 w-10 animate-spin text-primary" />
        <h1 className="mt-5 text-4xl">Confirming your payment</h1>
        <p className="mt-3 text-sm text-muted-foreground">Checking with Paystack. Please don't close this page.</p>
      </Shell>
    );
  }

  if (phase === "pending") {
    return (
      <Shell>
        <Clock className="mx-auto h-10 w-10 text-primary" />
        <h1 className="mt-5 text-4xl">Waiting for your payment</h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">
          We haven't received it yet. If you paid by bank transfer, it can take a few minutes. We're checking automatically.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Button className="rounded-none" onClick={() => check()}>Check again</Button>
          {help}
        </div>
        <p className="mt-6 text-xs text-muted-foreground">Order reference: {reference}</p>
      </Shell>
    );
  }

  if (phase === "failed") {
    return (
      <Shell>
        <XCircle className="mx-auto h-10 w-10 text-destructive" />
        <h1 className="mt-5 text-4xl">Payment wasn't completed</h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">No money was taken for this order. If you were charged, tell us and we'll sort it out right away.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Button asChild className="rounded-none"><Link to="/checkout">Try again</Link></Button>
          {help}
        </div>
        <p className="mt-6 text-xs text-muted-foreground">Order reference: {reference}</p>
      </Shell>
    );
  }

  if (phase === "mismatch") {
    return (
      <Shell>
        <XCircle className="mx-auto h-10 w-10 text-primary" />
        <h1 className="mt-5 text-4xl">We need to check this payment</h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">The amount received didn't match your order. Our team has been told. Please chat with us and quote your reference.</p>
        <div className="mt-8 flex justify-center">{help}</div>
        <p className="mt-6 text-xs text-muted-foreground">Order reference: {reference}</p>
      </Shell>
    );
  }

  if (phase === "error") {
    return (
      <Shell>
        <XCircle className="mx-auto h-10 w-10 text-primary" />
        <h1 className="mt-5 text-4xl">We couldn't open this order</h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">{message}</p>
        <div className="mt-8 flex justify-center">{help}</div>
      </Shell>
    );
  }

  const summary = order && (
    <div className="border border-border bg-card p-5">
      <p className="editorial-label mb-3">Your order · {order.reference}</p>
      <ul className="space-y-2 text-sm">
        {(order.items ?? []).map((l: any, i: number) => (
          <li key={i} className="flex justify-between gap-3">
            <span>{l.quantity}× {l.name}{l.size ? ` (${l.size})` : ""}{l.colour ? ` · ${l.colour}` : ""}</span>
            <span className="text-primary">{naira(l.priceNgn * l.quantity)}</span>
          </li>
        ))}
      </ul>
      <div className="mt-4 flex justify-between border-t border-border pt-3">
        <span className="text-sm text-muted-foreground">Total paid</span>
        <span className="font-display text-2xl text-primary">{naira(order.total_ngn)}</span>
      </div>
      {order.paystack_id && <p className="mt-3 text-xs text-muted-foreground">Payment ID: {order.paystack_id}</p>}
    </div>
  );

  if (phase === "completed") {
    return (
      <section className="mx-auto max-w-xl px-5 pb-24 pt-8 text-center">
        {burst && <GoldBurst onDone={() => setBurst(false)} />}
        <span className="mx-auto grid h-16 w-16 place-items-center rounded-full border border-primary text-primary"><CheckDraw className="h-8 w-8" /></span>
        <h1 className="mt-6 text-4xl md:text-5xl">Thank you, <em className="text-primary">{(order?.full_name ?? "").split(" ")[0]}.</em></h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">
          Your order is confirmed and on its way to being prepared. We'll contact you on {order?.phone} about delivery. A receipt has been sent to {order?.email}.
        </p>
        <div className="mt-8 text-left">{summary}</div>
        <div className="mt-6 text-left text-sm">
          <p className="editorial-label mb-2">Delivering to</p>
          <p>{order?.full_name}</p>
          <p className="text-muted-foreground">{order?.address}, {order?.city}</p>
        </div>
        <div className="mt-10 flex flex-wrap justify-center gap-3">
          <Button asChild className="rounded-none"><Link to="/shop">Keep browsing</Link></Button>
          {help}
        </div>
      </section>
    );
  }

  // phase === "paid": payment confirmed, now the delivery details
  return (
    <section className="mx-auto max-w-xl px-5 pb-24 pt-6 md:pt-10">
      <div className="flex items-center gap-3 text-primary">
        <CheckCircle2 className="h-6 w-6" />
        <p className="editorial-label">Payment confirmed</p>
      </div>
      <h1 className="mt-3 text-4xl md:text-5xl">Where should we <em className="text-primary">send it?</em></h1>
      <p className="mt-3 text-sm text-muted-foreground">Thank you. Your payment is confirmed. Just a few details so we can deliver.</p>
      <div className="mt-8">{summary}</div>

      <form onSubmit={sendDetails} noValidate className={`mt-8 space-y-5 ${shake ? "shake" : ""}`}>
        <div className="space-y-2">
          <Label htmlFor="fn">Full name</Label>
          <Input id="fn" autoComplete="name" value={fullName} onChange={(e) => setFullName(e.target.value)} className="h-12 bg-background" />
          {tried && fullName.trim().length < 2 && <p className="text-xs text-destructive">Please enter your full name.</p>}
        </div>
        <div className="space-y-2">
          <Label htmlFor="ee">Email</Label>
          <Input id="ee" value={order?.email ?? ""} readOnly className="h-12 bg-muted" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="ph">Active phone number</Label>
          <Input id="ph" type="tel" inputMode="tel" autoComplete="tel" placeholder="So our rider can reach you" value={phone} onChange={(e) => setPhone(e.target.value)} className="h-12 bg-background" />
          {tried && phone.replace(/\D/g, "").length < 7 && <p className="text-xs text-destructive">Please enter a phone number we can reach.</p>}
        </div>
        <div className="space-y-2">
          <Label htmlFor="ad">Delivery address</Label>
          <Textarea id="ad" rows={3} autoComplete="street-address" value={address} onChange={(e) => setAddress(e.target.value)} className="bg-background" />
          {tried && address.trim().length < 5 && <p className="text-xs text-destructive">Please enter your full delivery address.</p>}
        </div>
        <div className="space-y-2">
          <Label htmlFor="ct">City / State</Label>
          <Input id="ct" autoComplete="address-level2" value={city} onChange={(e) => setCity(e.target.value)} className="h-12 bg-background" />
          {tried && city.trim().length < 2 && <p className="text-xs text-destructive">Please enter your city or state.</p>}
        </div>
        <div className="space-y-2">
          <Label htmlFor="nt">Notes for delivery (optional)</Label>
          <Input id="nt" placeholder="Landmark, gate code, preferred time…" value={notes} onChange={(e) => setNotes(e.target.value)} className="h-12 bg-background" />
        </div>
        {formError && <p className="text-sm text-destructive">{formError}</p>}
        <Button type="submit" size="lg" disabled={sending} className="h-12 w-full rounded-none text-base">
          {sending ? <><Loader2 className="animate-spin" /> Sending…</> : "Send my delivery details"}
        </Button>
      </form>
      <div className="mt-8 flex justify-center">{help}</div>
    </section>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return <section className="mx-auto max-w-lg px-6 py-20 text-center">{children}</section>;
}
