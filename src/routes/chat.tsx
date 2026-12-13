import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { pageHead } from "@/lib/head";
import { useStore } from "@/lib/store-state";
import { naira } from "@/lib/site";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ArrowLeft, ArrowRight, CheckCheck, Loader2, Send, ShoppingBag } from "lucide-react";
import {
  createCheckoutOrder,
  getConversationHistory,
  sendCustomerMessage,
} from "@/lib/chat.functions";
import { supabase } from "@/integrations/supabase/client";
import { GoldBurst, haptic } from "@/components/effects";

export const Route = createFileRoute("/chat")({
  head: () =>
    pageHead(
      "Concierge & Order Consultation | House of Annyflora",
      "Speak directly with the House of Annyflora concierge regarding your curated order."
    ),
  component: ChatPage,
});

function ChatPage() {
  const store = useStore();
  const [sessionToken, setSessionToken] = useState<string>("");
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [conversation, setConversation] = useState<any>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [textInput, setTextInput] = useState("");
  const [sending, setSending] = useState(false);
  const [loadingConv, setLoadingConv] = useState(false);

  // Form fields
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [tried, setTried] = useState(false);
  const [shake, setShake] = useState(false);
  const [burst, setBurst] = useState(false);
  const [ghost, setGhost] = useState("");
  const [viewH, setViewH] = useState<number | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  // On phones the keyboard shrinks the visible area; keep the message box above it.
  useEffect(() => {
    const vv = window.visualViewport;
    const update = () => setViewH(vv ? vv.height : window.innerHeight);
    update();
    vv?.addEventListener("resize", update);
    window.addEventListener("resize", update);
    return () => {
      vv?.removeEventListener("resize", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  useEffect(() => {
    let tok = localStorage.getItem("annyflora_chat_token");
    if (!tok) {
      tok = crypto.randomUUID().replace(/-/g, "");
      localStorage.setItem("annyflora_chat_token", tok);
    }
    setSessionToken(tok);

    const savedConv = localStorage.getItem("annyflora_active_conv");
    if (savedConv) {
      setActiveConvId(savedConv);
    }
  }, []);

  const loadHistory = async (convId: string, token: string, silent = false) => {
    try {
      if (!silent) setLoadingConv(true);
      const res = await getConversationHistory({ data: { conversationId: convId, sessionToken: token } });
      setConversation(res.conversation);
      setMessages(res.messages);
    } catch (e) {
      console.error(e);
      // Only forget the chat on the first load; a brief network blip while polling must not kick the customer out.
      if (!silent) {
        localStorage.removeItem("annyflora_active_conv");
        setActiveConvId(null);
      }
    } finally {
      if (!silent) setLoadingConv(false);
    }
  };

  useEffect(() => {
    if (activeConvId && sessionToken) {
      loadHistory(activeConvId, sessionToken);
    }
  }, [activeConvId, sessionToken]);

  useEffect(() => {
    if (!conversation?.topic) return;

    // The channel name must match the topic the database sends to (no prefix).
    const channel = supabase.channel(conversation.topic);
    channel
      .on("broadcast", { event: "changed" }, () => {
        if (activeConvId && sessionToken) {
          loadHistory(activeConvId, sessionToken, true);
        }
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [conversation?.topic, activeConvId, sessionToken]);

  // Safety net: also check for new replies every few seconds while the chat is open.
  useEffect(() => {
    if (!activeConvId || !sessionToken) return;
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") loadHistory(activeConvId, sessionToken, true);
    }, 6000);
    return () => clearInterval(timer);
  }, [activeConvId, sessionToken]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleStartOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (store.bag.length === 0 || !sessionToken) return;
    if (!name.trim() || phone.replace(/\D/g, "").length < 6) {
      setTried(true);
      setShake(true);
      haptic(40);
      setTimeout(() => setShake(false), 500);
      return;
    }

    try {
      setSubmittingOrder(true);
      const itemsPayload = store.bag.map((b) => ({
        productId: b.product.id,
        name: b.product.name,
        quantity: b.quantity,
        priceNgn: b.product.price_ngn,
        size: b.size || undefined,
        colour: b.colour || undefined,
      }));

      const conv = await createCheckoutOrder({
        data: {
          customerName: name,
          phone,
          email,
          sessionToken,
          items: itemsPayload,
        },
      });

      store.clearBag();
      setBurst(true);
      haptic(25);
      localStorage.setItem("annyflora_active_conv", conv.id);
      setActiveConvId(conv.id);
    } catch (err) {
      console.error(err);
      alert("Could not start conversation. Please try again.");
    } finally {
      setSubmittingOrder(false);
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!textInput.trim() || !activeConvId || !sessionToken || sending) return;

    const body = textInput.trim();
    setTextInput("");
    setGhost(body);
    setTimeout(() => setGhost(""), 650);
    setSending(true);

    try {
      await sendCustomerMessage({
        data: {
          conversationId: activeConvId,
          sessionToken,
          body,
        },
      });
      await loadHistory(activeConvId, sessionToken, true);
    } catch (err) {
      console.error(err);
    } finally {
      setSending(false);
    }
  };

  if (activeConvId) {
    return (
      <section
        className="mx-auto flex max-w-3xl flex-col px-4 pb-3 pt-3 md:px-8 md:pt-6"
        style={{ height: viewH ? `${viewH - 128}px` : "calc(100dvh - 128px)" }}
      >
        {burst && <GoldBurst onDone={() => setBurst(false)} />}
        <div className="flex items-center justify-between border-b border-border pb-4">
          <div>
            <p className="editorial-label">Direct Concierge</p>
            <h1 className="font-display text-2xl md:text-3xl">
              Order Consultation <span className="text-primary">#{conversation?.ref}</span>
            </h1>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              localStorage.removeItem("annyflora_active_conv");
              setActiveConvId(null);
            }}
          >
            New enquiry
          </Button>
        </div>

        <div className="my-3 min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain rounded-lg border border-border/40 bg-card/20 p-4 md:p-6">
          {loadingConv && messages.length === 0 ? (
            <div className="flex justify-center py-10">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          ) : (
            messages.map((m) => {
              const isCustomer = m.sender === "customer";
              const isSystem = m.sender === "system";

              if (isSystem) {
                return (
                  <p key={m.id} className="text-center text-xs text-muted-foreground/70 italic py-1">
                    {m.body}
                  </p>
                );
              }

              return (
                <div
                  key={m.id}
                  className={`msg-in flex flex-col ${isCustomer ? "items-end" : "items-start"}`}
                >
                  <span className="mb-1 text-[11px] text-muted-foreground">
                    {isCustomer ? "You" : "House of Annyflora"}
                  </span>
                  <div
                    className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm leading-6 shadow-sm md:max-w-[75%] ${
                      isCustomer
                        ? "bg-primary text-primary-foreground"
                        : "border border-border bg-secondary text-secondary-foreground"
                    }`}
                  >
                    {m.body}
                  </div>
                  <div className="mt-1 flex items-center gap-1 text-[10px] text-muted-foreground">
                    <span>{new Date(m.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
                    {isCustomer && <CheckCheck className="h-3 w-3 text-primary" />}
                  </div>
                </div>
              );
            })
          )}
          <div ref={messagesEndRef} />
        </div>

        <form onSubmit={handleSend} className="flex gap-2 border-t border-border pt-3">
          <div className="relative flex-1">
            <Input
              value={textInput}
              onChange={(e) => setTextInput(e.target.value)}
              placeholder="Type your message to the House..."
              className="h-12 bg-background"
              enterKeyHint="send"
              autoComplete="off"
            />
            {ghost && <span className="dissolve" aria-hidden="true">{ghost}</span>}
          </div>
          <Button type="submit" size="icon" className="h-12 w-12 shrink-0" disabled={sending || !textInput.trim()}>
            {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          </Button>
        </form>
      </section>
    );
  }

  const bagCount = store.bag.reduce((n, x) => n + x.quantity, 0);
  const bagTotal = store.bag.reduce((n, x) => n + x.product.price_ngn * x.quantity, 0);

  return (
    <section className="mx-auto min-h-[75vh] max-w-2xl px-6 py-14">
      <Link to="/shop" className="inline-flex items-center gap-2 text-xs text-muted-foreground hover:text-primary mb-6">
        <ArrowLeft className="h-3 w-3" /> Return to shopping
      </Link>

      <p className="editorial-label">A Personal Touch</p>
      <h1 className="mt-2 text-4xl md:text-5xl font-display">
        Checkout with <em className="text-primary">the House.</em>
      </h1>
      <p className="mt-4 leading-7 text-muted-foreground text-sm">
        Every luxury order at House of Annyflora concludes in a private direct conversation with the owner.
        Provide your details below to reserve your pieces and initiate delivery arrangements.
      </p>

      {bagCount === 0 ? (
        <div className="mt-12 rounded-xl border border-dashed border-border p-10 text-center">
          <ShoppingBag className="mx-auto mb-4 h-10 w-10 text-primary" />
          <h2 className="font-display text-2xl">Your bag is currently empty</h2>
          <p className="mt-2 text-sm text-muted-foreground">Select your pieces first to begin checkout consultation.</p>
          <Button asChild className="mt-6">
            <Link to="/shop">Explore Collection <ArrowRight className="ml-2 h-4 w-4" /></Link>
          </Button>
        </div>
      ) : (
        <div className="mt-10 space-y-8">
          <div className="rounded-xl border border-border bg-card/30 p-5">
            <h2 className="font-display text-lg mb-3">Order Summary ({bagCount} pieces)</h2>
            <div className="divide-y divide-border/60 text-sm">
              {store.bag.map((b) => (
                <div key={`${b.product.id}-${b.size}-${b.colour}`} className="py-2.5 flex justify-between items-center">
                  <div>
                    <span className="font-medium">{b.product.name}</span>
                    <span className="text-xs text-muted-foreground block">
                      Qty: {b.quantity} {[b.size, b.colour].filter(Boolean).join(" · ")}
                    </span>
                  </div>
                  <span className="text-primary">{naira(b.product.price_ngn * b.quantity)}</span>
                </div>
              ))}
            </div>
            <div className="mt-4 pt-3 border-t border-border flex justify-between font-display text-lg">
              <span>Estimated Total</span>
              <span className="text-primary">{naira(bagTotal)}</span>
            </div>
          </div>

          <form onSubmit={handleStartOrder} noValidate className={`space-y-4 ${shake ? "shake" : ""}`}>
            <div>
              <label className="block text-xs uppercase tracking-wider text-muted-foreground mb-1">Full Name</label>
              <Input
                required
                placeholder="e.g. Anny Johnson"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="h-12 bg-background"
                autoComplete="name"
              />
              {tried && !name.trim() && <p className="mt-1 text-xs text-destructive">Please tell us your name.</p>}
            </div>
            <div>
              <label className="block text-xs uppercase tracking-wider text-muted-foreground mb-1">Phone / WhatsApp Number</label>
              <Input
                required
                type="tel"
                placeholder="e.g. +234 801 234 5678"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="h-12 bg-background"
                autoComplete="tel"
              />
              {tried && phone.replace(/\D/g, "").length < 6 && <p className="mt-1 text-xs text-destructive">Please add a phone or WhatsApp number we can reach.</p>}
            </div>
            <div>
              <label className="block text-xs uppercase tracking-wider text-muted-foreground mb-1">Email Address (Optional)</label>
              <Input
                type="email"
                placeholder="e.g. anny@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-12 bg-background"
              />
            </div>

            <Button type="submit" disabled={submittingOrder} className="w-full h-12 text-base mt-2">
              {submittingOrder ? <Loader2 className="h-4 w-4 animate-spin" /> : "Initiate Checkout Conversation"}
            </Button>
          </form>
        </div>
      )}
    </section>
  );
}
