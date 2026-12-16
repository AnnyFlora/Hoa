import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { CheckCheck, Loader2, MessageCircle, Paperclip, Send, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { haptic } from "@/components/effects";
import { pageHead } from "@/lib/head";
import { compressImage } from "@/lib/image";
import { getSessionToken } from "@/lib/session";
import { getConversationHistory, sendCustomerMessage, startSupportChat } from "@/lib/chat.functions";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/chat")({
  validateSearch: (s: Record<string, unknown>) => ({ order: typeof s.order === "string" ? s.order : undefined }),
  head: () => pageHead("Chat with us | House of Annyflora", "Reach the House of Annyflora team about an order, a payment or anything else."),
  component: ChatPage,
});

const photoUrl = (path: string) => `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/public/chat-attachments/${path}`;

function ChatPage() {
  const search = Route.useSearch();
  const [sessionToken, setSessionToken] = useState("");
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [conversation, setConversation] = useState<any>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [textInput, setTextInput] = useState("");
  const [sending, setSending] = useState(false);
  const [loadingConv, setLoadingConv] = useState(false);
  const [ghost, setGhost] = useState("");
  const [viewH, setViewH] = useState<number | null>(null);
  const [sendError, setSendError] = useState("");

  // Photo to attach
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // Start form
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [orderRef, setOrderRef] = useState("");
  const [starting, setStarting] = useState(false);
  const [tried, setTried] = useState(false);
  const [shake, setShake] = useState(false);
  const [startError, setStartError] = useState("");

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
    setSessionToken(getSessionToken());
    const savedConv = localStorage.getItem("annyflora_active_conv");
    if (savedConv) setActiveConvId(savedConv);
  }, []);

  useEffect(() => {
    if (search.order) setOrderRef(search.order);
  }, [search.order]);

  useEffect(() => {
    if (!photo) {
      setPhotoPreview(null);
      return;
    }
    const url = URL.createObjectURL(photo);
    setPhotoPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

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
    if (activeConvId && sessionToken) loadHistory(activeConvId, sessionToken);
  }, [activeConvId, sessionToken]);

  useEffect(() => {
    if (!conversation?.topic) return;
    // The channel name must match the topic the database sends to (no prefix).
    const channel = supabase.channel(conversation.topic);
    channel
      .on("broadcast", { event: "changed" }, () => {
        if (activeConvId && sessionToken) loadHistory(activeConvId, sessionToken, true);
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

  const handleStart = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sessionToken) return;
    setStartError("");
    if (!name.trim() || phone.replace(/\D/g, "").length < 6) {
      setTried(true);
      setShake(true);
      haptic(40);
      setTimeout(() => setShake(false), 500);
      return;
    }
    setStarting(true);
    try {
      const conv = await startSupportChat({
        data: { customerName: name.trim(), phone: phone.trim(), orderRef: orderRef.trim() || undefined, sessionToken },
      });
      localStorage.setItem("annyflora_active_conv", conv.id);
      setActiveConvId(conv.id);
    } catch (err) {
      setStartError(err instanceof Error ? err.message : "Could not start the chat. Please try again.");
    } finally {
      setStarting(false);
    }
  };

  const pickPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    if (!f.type.startsWith("image/")) {
      setSendError("Please choose a photo or screenshot.");
      return;
    }
    setSendError("");
    setPhoto(f);
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const body = textInput.trim();
    if ((!body && !photo) || !activeConvId || !sessionToken || sending) return;
    setSending(true);
    setSendError("");
    try {
      let attachmentPath: string | undefined;
      if (photo) {
        const blob = await compressImage(photo);
        const ext = blob.type === "image/png" ? "png" : blob.type === "image/webp" ? "webp" : "jpg";
        const path = `${activeConvId}/${crypto.randomUUID()}.${ext}`;
        const up = await supabase.storage.from("chat-attachments").upload(path, blob, { contentType: blob.type || "image/jpeg" });
        if (up.error) throw new Error("The photo couldn't be uploaded. Please try a smaller one.");
        attachmentPath = path;
      }
      setTextInput("");
      if (body) {
        setGhost(body);
        setTimeout(() => setGhost(""), 650);
      }
      setPhoto(null);
      await sendCustomerMessage({ data: { conversationId: activeConvId, sessionToken, body, attachmentPath } });
      await loadHistory(activeConvId, sessionToken, true);
    } catch (err) {
      console.error(err);
      setSendError(err instanceof Error ? err.message : "Your message didn't send. Please try again.");
    } finally {
      setSending(false);
    }
  };

  /* ───────── start screen ───────── */
  if (!activeConvId) {
    return (
      <section className="mx-auto max-w-md px-5 pb-24 pt-6 md:pt-12">
        <MessageCircle className="h-8 w-8 text-primary" />
        <h1 className="mt-4 text-4xl md:text-5xl">How can we <em className="text-primary">help?</em></h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">
          Message the team about a payment, a delivery or anything else. If something went wrong with a transaction, you can share a screenshot as proof.
        </p>
        <form onSubmit={handleStart} noValidate className={`mt-8 space-y-5 ${shake ? "shake" : ""}`}>
          <div className="space-y-2">
            <Label htmlFor="cn">Your name</Label>
            <Input id="cn" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} className="h-12 bg-background" />
            {tried && !name.trim() && <p className="text-xs text-destructive">Please tell us your name.</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="cp">Phone or WhatsApp number</Label>
            <Input id="cp" type="tel" inputMode="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className="h-12 bg-background" />
            {tried && phone.replace(/\D/g, "").length < 6 && <p className="text-xs text-destructive">Please add a number we can reach.</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="co">Order number (if you have one)</Label>
            <Input id="co" placeholder="HOA-XXXXXXXXXXXX" autoCapitalize="characters" value={orderRef} onChange={(e) => setOrderRef(e.target.value)} className="h-12 bg-background" />
          </div>
          {startError && <p className="text-sm text-destructive">{startError}</p>}
          <Button type="submit" size="lg" disabled={starting} className="h-12 w-full rounded-none text-base">
            {starting ? <><Loader2 className="animate-spin" /> Starting…</> : "Start chat"}
          </Button>
        </form>
      </section>
    );
  }

  /* ───────── conversation ───────── */
  return (
    <section
      className="mx-auto flex max-w-3xl flex-col px-4 pb-3 pt-3 md:px-8 md:pt-6"
      style={{ height: viewH ? `${viewH - 128}px` : "calc(100dvh - 128px)" }}
    >
      <div className="flex items-center justify-between gap-3 border-b border-border pb-3">
        <div className="min-w-0">
          <p className="editorial-label">Chat with the House</p>
          <p className="truncate text-sm text-muted-foreground">{conversation ? `${conversation.customer_name} · #${conversation.ref}` : "Opening…"}</p>
        </div>
        <Button
          variant="ghost"
          size="sm"
          className="text-xs text-muted-foreground"
          onClick={() => {
            localStorage.removeItem("annyflora_active_conv");
            setActiveConvId(null);
            setConversation(null);
            setMessages([]);
          }}
        >
          New chat
        </Button>
      </div>

      <div className="my-3 min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain rounded-lg border border-border/40 bg-card/20 p-4 md:p-6">
        {loadingConv && messages.length === 0 && <Loader2 className="mx-auto mt-10 h-6 w-6 animate-spin text-primary" />}
        {messages.map((m) => {
          const mine = m.sender === "customer";
          return (
            <div key={m.id} className={`msg-in flex flex-col ${mine ? "items-end" : "items-start"}`}>
              <div className={`max-w-[85%] whitespace-pre-wrap break-words px-4 py-3 text-sm leading-6 ${mine ? "bg-primary text-primary-foreground" : "border border-border bg-card"}`}>
                {m.attachment_path && (
                  <a href={photoUrl(m.attachment_path)} target="_blank" rel="noreferrer" className="mb-2 block">
                    <img src={photoUrl(m.attachment_path)} alt="Attached photo" loading="lazy" className="max-h-64 w-full rounded-sm object-cover" />
                  </a>
                )}
                {m.body}
              </div>
              <span className="mt-1 flex items-center gap-1 text-[10px] text-muted-foreground">
                {mine ? "You" : "House of Annyflora"} · {new Date(m.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                {mine && <CheckCheck className="h-3 w-3 text-primary" />}
              </span>
            </div>
          );
        })}
        <div ref={messagesEndRef} />
      </div>

      {photoPreview && (
        <div className="mb-2 flex items-center gap-3 border border-border bg-card p-2">
          <img src={photoPreview} alt="Photo to send" className="h-14 w-14 object-cover" />
          <p className="min-w-0 flex-1 truncate text-xs text-muted-foreground">{photo?.name}</p>
          <Button type="button" size="icon" variant="ghost" aria-label="Remove photo" onClick={() => setPhoto(null)}>
            <X />
          </Button>
        </div>
      )}
      {sendError && <p className="mb-2 text-xs text-destructive">{sendError}</p>}

      <form onSubmit={handleSend} className="flex gap-2 border-t border-border pt-3">
        <input ref={fileRef} type="file" accept="image/*" className="sr-only" onChange={pickPhoto} />
        <Button type="button" variant="outline" size="icon" className="h-12 w-12 shrink-0" aria-label="Attach a photo or screenshot" onClick={() => fileRef.current?.click()}>
          <Paperclip />
        </Button>
        <div className="relative flex-1">
          <Input
            value={textInput}
            onChange={(e) => setTextInput(e.target.value)}
            placeholder="Type your message…"
            className="h-12 bg-background"
            enterKeyHint="send"
            autoComplete="off"
          />
          {ghost && <span className="dissolve" aria-hidden="true">{ghost}</span>}
        </div>
        <Button type="submit" size="icon" className="h-12 w-12 shrink-0" disabled={sending || (!textInput.trim() && !photo)} aria-label="Send">
          {sending ? <Loader2 className="animate-spin" /> : <Send />}
        </Button>
      </form>
      <p className="mt-2 text-center text-[10px] text-muted-foreground">
        Our team replies here as soon as they can. <Link to="/shop" className="text-primary">Back to the shop</Link>
      </p>
    </section>
  );
}
