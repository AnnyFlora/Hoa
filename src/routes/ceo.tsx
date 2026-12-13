import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { Session } from "@supabase/supabase-js";
import { toast } from "sonner";
import {
  CalendarClock, ExternalLink, Eye, EyeOff, FileText, ImagePlus, KeyRound, LayoutDashboard,
  LogOut, Package, Pencil, Plus, Search, Tags, Trash2, type LucideIcon,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
import { CountUp } from "@/components/effects";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import {
  CONTENT_FIELDS, categoryLabel, fetchCategories, fetchContent, fetchProducts, fetchSlots, naira,
  type Category, type Product, type Slot,
} from "@/lib/site";

export const Route = createFileRoute("/ceo")({
  head: () => ({
    meta: [
      { title: "Studio — House of Annyflora" },
      { name: "description", content: "Owner studio for House of Annyflora." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Studio — House of Annyflora" },
      { property: "og:description", content: "Owner studio." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CeoPage,
});

const LOGO = "/images/annyflora-logo.png";
const card = "rounded-lg border border-border bg-card";
const selectClass = "h-9 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring";

// Tables and functions added after the generated types, so they are called loosely.
const db = supabase as any;

/** Phone photos are huge. Shrink them before upload so the shop stays fast for shoppers. */
async function compressImage(file: File, max = 1400, quality = 0.82): Promise<Blob> {
  try {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.src = url;
    await img.decode();
    const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(img, 0, 0, w, h);
    URL.revokeObjectURL(url);
    const blob: Blob | null = await new Promise((res) => canvas.toBlob(res, "image/jpeg", quality));
    return blob && blob.size < file.size ? blob : file;
  } catch {
    return file;
  }
}

/* ───────────────────────────── page + sign-in ───────────────────────────── */

function CeoPage() {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [recovering, setRecovering] = useState(false);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s);
      if (event === "PASSWORD_RECOVERY") setRecovering(true);
    });
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setReady(true); });
    return () => data.subscription.unsubscribe();
  }, []);

  const isCeo = useQuery({
    queryKey: ["is-ceo", session?.user.id],
    enabled: !!session,
    queryFn: async () => {
      if (!session) return false;
      const { data } = await supabase.from("user_roles").select("role").eq("user_id", session.user.id).eq("role", "admin").maybeSingle();
      return !!data;
    },
  });

  if (!ready) return <div className="min-h-screen" />;
  if (!session) return <AuthShell><SignIn /></AuthShell>;
  if (recovering) return <AuthShell><NewPassword onDone={() => setRecovering(false)} /></AuthShell>;
  if (isCeo.isLoading) return <div className="min-h-screen" />;
  if (!isCeo.data) {
    return (
      <AuthShell>
        <div className={cn(card, "space-y-4 p-8 text-center")}>
          <h1 className="text-3xl">No access</h1>
          <p className="text-sm text-muted-foreground">This account isn't the CEO account.</p>
          <Button variant="outline" onClick={() => supabase.auth.signOut()}>Sign out</Button>
        </div>
      </AuthShell>
    );
  }
  return <Studio session={session} />;
}

function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-5 py-10">
      <div className="page-enter w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center text-center">
          <img src={LOGO} alt="" className="h-20 w-20 object-contain" />
          <p className="mt-4 font-display text-xl uppercase tracking-[0.2em]">House of Annyflora</p>
          <p className="editorial-label mt-2 tracking-[0.35em]">Studio</p>
        </div>
        {children}
        <Link to="/" className="mt-6 block text-center text-sm text-muted-foreground hover:text-primary">← Back to the website</Link>
      </div>
    </div>
  );
}

async function toEmail(identifier: string): Promise<string | null> {
  const v = identifier.trim();
  if (!v) return null;
  if (v.includes("@")) return v;
  const { data } = await db.rpc("ceo_login_email", { p_username: v });
  return typeof data === "string" && data ? data : null;
}

function SignIn() {
  const [mode, setMode] = useState<"in" | "up" | "forgot">("in");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [shake, setShake] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === "up") {
        const { data, error } = await supabase.auth.signUp({
          email: identifier.trim(), password,
          options: { emailRedirectTo: window.location.origin + "/ceo" },
        });
        if (error) throw error;
        if (!data.session) toast.success("Check your email to confirm your account.");
        return;
      }
      const email = await toEmail(identifier);
      if (mode === "forgot") {
        if (email) {
          const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin + "/ceo" });
          if (error) throw error;
        }
        toast.success("If that account exists, a reset link is on its way to its email.");
        return;
      }
      if (!email) throw new Error("Wrong username or password.");
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
    } catch (err) {
      setShake(true);
      setTimeout(() => setShake(false), 500);
      toast.error(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  const title = mode === "in" ? "Welcome back" : mode === "up" ? "Create the CEO account" : "Reset password";
  return (
    <form onSubmit={submit} className={cn(card, "space-y-5 p-8", shake && "shake")}>
      <h1 className="text-3xl">{title}</h1>
      <div className="space-y-2">
        <Label htmlFor="who">{mode === "up" ? "Email" : "Username or email"}</Label>
        <Input id="who" required type={mode === "up" ? "email" : "text"} autoCapitalize="none" autoCorrect="off" value={identifier} onChange={(e) => setIdentifier(e.target.value)} />
      </div>
      {mode !== "forgot" && (
        <div className="space-y-2">
          <Label htmlFor="pw">Password</Label>
          <Input id="pw" type="password" required minLength={mode === "up" ? 8 : 1} value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
      )}
      <Button type="submit" className="w-full" disabled={busy}>
        {mode === "in" ? "Sign in" : mode === "up" ? "Create account" : "Send reset link"}
      </Button>
      {mode === "up" && <p className="text-xs text-muted-foreground">Only the very first account created here becomes the CEO.</p>}
      <div className="flex flex-col items-center gap-2 text-sm text-muted-foreground">
        {mode === "in" && <button type="button" className="hover:text-primary" onClick={() => setMode("forgot")}>Forgot your password?</button>}
        <button type="button" className="hover:text-primary" onClick={() => setMode(mode === "in" ? "up" : "in")}>
          {mode === "in" ? "First time? Create the CEO account" : "Back to sign in"}
        </button>
      </div>
    </form>
  );
}

function NewPassword({ onDone }: { onDone: () => void }) {
  const [pw, setPw] = useState("");
  const [again, setAgain] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (pw !== again) { toast.error("The two passwords don't match."); return; }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: pw });
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Password updated");
    onDone();
  }
  return (
    <form onSubmit={submit} className={cn(card, "space-y-5 p-8")}>
      <h1 className="text-3xl">Choose a new password</h1>
      <div className="space-y-2"><Label htmlFor="np">New password</Label><Input id="np" type="password" required minLength={8} value={pw} onChange={(e) => setPw(e.target.value)} /></div>
      <div className="space-y-2"><Label htmlFor="np2">Repeat it</Label><Input id="np2" type="password" required minLength={8} value={again} onChange={(e) => setAgain(e.target.value)} /></div>
      <Button type="submit" className="w-full" disabled={busy}>Save password</Button>
    </form>
  );
}

/* ───────────────────────────── studio shell ───────────────────────────── */

type Section = "overview" | "products" | "categories" | "slots" | "website" | "settings";
const NAV: { id: Section; label: string; icon: LucideIcon }[] = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "products", label: "Products", icon: Package },
  { id: "categories", label: "Categories", icon: Tags },
  { id: "slots", label: "Booking slots", icon: CalendarClock },
  { id: "website", label: "Website text", icon: FileText },
  { id: "settings", label: "Settings", icon: KeyRound },
];

function Studio({ session }: { session: Session }) {
  const [section, setSection] = useState<Section>("overview");
  const profile = useQuery({
    queryKey: ["ceo-profile", session.user.id],
    queryFn: async () => {
      const { data } = await db.from("ceo_profiles").select("username").eq("user_id", session.user.id).maybeSingle();
      return (data?.username as string | undefined) ?? null;
    },
  });
  const signOut = () => supabase.auth.signOut();

  return (
    <div className="min-h-screen bg-background">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-border bg-sidebar md:flex">
        <div className="flex items-center gap-3 px-6 py-8">
          <img src={LOGO} alt="" className="h-11 w-11 object-contain" />
          <div>
            <p className="font-display text-lg uppercase leading-none tracking-[0.14em]">Annyflora</p>
            <p className="editorial-label mt-2 tracking-[0.35em]">Studio</p>
          </div>
        </div>
        <nav className="flex-1 space-y-1 px-3">
          {NAV.map((n) => (
            <button key={n.id} onClick={() => setSection(n.id)}
              className={cn("flex w-full items-center gap-3 border-l-2 px-4 py-3 text-left text-sm transition-colors",
                section === n.id ? "border-primary bg-accent text-foreground" : "border-transparent text-muted-foreground hover:bg-accent/60 hover:text-foreground")}>
              <n.icon className="h-4 w-4" />{n.label}
            </button>
          ))}
        </nav>
        <div className="space-y-1 border-t border-border p-3">
          <Link to="/" className="flex items-center gap-3 px-4 py-3 text-sm text-muted-foreground hover:text-foreground"><ExternalLink className="h-4 w-4" />View website</Link>
          <button onClick={signOut} className="flex w-full items-center gap-3 px-4 py-3 text-sm text-muted-foreground hover:text-foreground"><LogOut className="h-4 w-4" />Sign out</button>
        </div>
      </aside>

      <div className="md:pl-64">
        <header className="sticky top-0 z-20 border-b border-border bg-background/90 backdrop-blur md:hidden">
          <div className="flex items-center justify-between px-5 py-3">
            <div className="flex items-center gap-3">
              <img src={LOGO} alt="" className="h-8 w-8 object-contain" />
              <p className="font-display text-base uppercase tracking-[0.16em]">Studio</p>
            </div>
            <button onClick={signOut} aria-label="Sign out" className="text-muted-foreground"><LogOut className="h-5 w-5" /></button>
          </div>
          <nav className="flex gap-2 overflow-x-auto px-5 pb-3 store-carousel">
            {NAV.map((n) => (
              <button key={n.id} onClick={() => setSection(n.id)}
                className={cn("shrink-0 rounded-full border px-4 py-1.5 text-xs", section === n.id ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground")}>
                {n.label}
              </button>
            ))}
          </nav>
        </header>

        <main key={section} className="page-enter mx-auto max-w-5xl px-5 py-8 md:px-10 md:py-12">
          {section === "overview" && <Overview username={profile.data ?? null} profileLoaded={!profile.isLoading} onGo={setSection} />}
          {section === "products" && <ProductsPanel />}
          {section === "categories" && <CategoriesPanel />}
          {section === "slots" && <SlotsPanel />}
          {section === "website" && <ContentPanel />}
          {section === "settings" && <SettingsPanel session={session} username={profile.data ?? null} />}
        </main>
      </div>
    </div>
  );
}

function PageHeader({ eyebrow, title, subtitle, action }: { eyebrow: string; title: string; subtitle?: string; action?: React.ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="editorial-label tracking-[0.3em]">{eyebrow}</p>
        <h1 className="mt-2 text-4xl md:text-5xl">{title}</h1>
        {subtitle && <p className="mt-2 max-w-xl text-sm text-muted-foreground">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

function Empty({ icon: Icon, text }: { icon: LucideIcon; text: string }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-border py-16 text-center text-sm text-muted-foreground">
      <Icon className="h-6 w-6 text-primary" />{text}
    </div>
  );
}

/* ───────────────────────────── overview ───────────────────────────── */

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

function Overview({ username, profileLoaded, onGo }: { username: string | null; profileLoaded: boolean; onGo: (s: Section) => void }) {
  const { data: products = [] } = useQuery({ queryKey: ["products"], queryFn: fetchProducts });
  const { data: slots = [] } = useQuery({ queryKey: ["slots"], queryFn: fetchSlots });
  const today = new Date().toISOString().slice(0, 10);
  const stats = [
    { label: "Live on the website", value: products.filter((p) => p.published).length },
    { label: "Sold out", value: products.filter((p) => !p.in_stock).length },
    { label: "Hidden", value: products.filter((p) => !p.published).length },
    { label: "Open booking slots", value: slots.filter((s) => s.is_open && s.slot_date >= today).length },
  ];
  const actions: { to: Section; title: string; text: string; icon: LucideIcon }[] = [
    { to: "products", title: "Post a product", text: "Add something new to the shop.", icon: Package },
    { to: "slots", title: "Open a booking slot", text: "Let clients book a time.", icon: CalendarClock },
    { to: "website", title: "Edit the website", text: "Headline, founder's note, contact.", icon: FileText },
  ];
  return (
    <>
      <PageHeader eyebrow={greeting()} title="Welcome back" subtitle="Here is your house at a glance." />
      {profileLoaded && !username && (
        <button onClick={() => onGo("settings")} className={cn(card, "mb-8 flex w-full items-center gap-4 border-l-2 border-l-primary p-5 text-left")}>
          <KeyRound className="h-5 w-5 shrink-0 text-primary" />
          <span className="text-sm"><span className="font-medium">Choose a username</span> <span className="text-muted-foreground">so you can sign in without typing your email.</span></span>
        </button>
      )}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className={cn(card, "p-5")}>
            <p className="font-display text-5xl leading-none text-primary"><CountUp value={s.value} /></p>
            <p className="mt-3 text-xs text-muted-foreground">{s.label}</p>
          </div>
        ))}
      </div>
      <p className="editorial-label mb-4 mt-12 tracking-[0.3em]">Quick actions</p>
      <div className="grid gap-4 md:grid-cols-3">
        {actions.map((a) => (
          <button key={a.title} onClick={() => onGo(a.to)} className={cn(card, "group p-6 text-left transition-colors hover:border-primary")}>
            <a.icon className="h-5 w-5 text-primary" />
            <p className="mt-5 font-display text-2xl">{a.title}</p>
            <p className="mt-1 text-sm text-muted-foreground">{a.text}</p>
          </button>
        ))}
      </div>
    </>
  );
}

/* ───────────────────────────── products ───────────────────────────── */

type ProductForm = {
  id?: string; name: string; category: string; category_id: string | null; price_ngn: number;
  description: string; image_url: string | null; in_stock: boolean; published: boolean;
};
const emptyProduct: ProductForm = { name: "", category: "Fashion", category_id: null, price_ngn: 0, description: "", image_url: null, in_stock: true, published: true };

function ProductsPanel() {
  const qc = useQueryClient();
  const { data = [] } = useQuery({ queryKey: ["products"], queryFn: fetchProducts });
  const { data: cats = [] } = useQuery({ queryKey: ["categories"], queryFn: fetchCategories });
  const [search, setSearch] = useState("");
  const [dept, setDept] = useState<"All" | "Fashion" | "Beauty">("All");
  const [form, setForm] = useState<ProductForm | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const refresh = () => qc.invalidateQueries({ queryKey: ["products"] });

  const preview = useMemo(() => (file ? URL.createObjectURL(file) : form?.image_url ?? null), [file, form?.image_url]);
  const shown = data.filter((p) =>
    (dept === "All" || p.category === dept) &&
    (p.name + " " + categoryLabel(p.category_id, cats)).toLowerCase().includes(search.toLowerCase()));

  function close() { setForm(null); setFile(null); }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!form) return;
    setBusy(true);
    try {
      let image_url = form.image_url;
      if (file) {
        const small = await compressImage(file);
        const base = file.name.replace(/\.[^.]+$/, "").replace(/[^a-zA-Z0-9]/g, "_");
        const path = `${Date.now()}-${base}.${small === file ? (file.name.split(".").pop() || "jpg") : "jpg"}`;
        const up = await supabase.storage.from("product-images").upload(path, small, { contentType: small.type || file.type });
        if (up.error) throw up.error;
        const signed = await supabase.storage.from("product-images").createSignedUrl(path, 60 * 60 * 24 * 365 * 10);
        if (signed.error) throw signed.error;
        image_url = signed.data.signedUrl;
      }
      const { id, ...rest } = form;
      const row = { ...rest, image_url };
      const { error } = id ? await supabase.from("products").update(row).eq("id", id) : await supabase.from("products").insert(row);
      if (error) throw error;
      toast.success(id ? "Product updated" : "Product posted");
      close(); refresh();
    } catch (err) { toast.error(err instanceof Error ? err.message : "Could not save"); }
    setBusy(false);
  }

  async function patch(p: Product, row: { in_stock?: boolean; published?: boolean }) {
    const { error } = await supabase.from("products").update(row).eq("id", p.id);
    if (error) toast.error(error.message); else refresh();
  }
  async function remove(p: Product) {
    if (!confirm(`Delete "${p.name}"?`)) return;
    const { error } = await supabase.from("products").delete().eq("id", p.id);
    if (error) toast.error(error.message); else refresh();
  }

  return (
    <>
      <PageHeader eyebrow="Your collection" title="Products" subtitle={`${data.length} piece${data.length === 1 ? "" : "s"} in the shop.`}
        action={<Button onClick={() => setForm(emptyProduct)}><Plus />New product</Button>} />

      <div className="mb-6 flex flex-wrap items-center gap-3">
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input aria-label="Search products" placeholder="Search products" value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
        </div>
        <div className="flex gap-2">
          {(["All", "Fashion", "Beauty"] as const).map((d) => (
            <button key={d} onClick={() => setDept(d)} className={cn("rounded-full border px-4 py-1.5 text-xs", dept === d ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground hover:text-foreground")}>{d}</button>
          ))}
        </div>
      </div>

      {shown.length === 0 ? <Empty icon={Package} text="Nothing here yet. Tap “New product” to post your first piece." /> : (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
          {shown.map((p) => (
            <article key={p.id} className={cn(card, "overflow-hidden")}>
              <div className="relative aspect-[4/5] bg-muted">
                {p.image_url && <img src={p.image_url} alt="" className={cn("h-full w-full object-cover", !p.published && "opacity-40")} />}
                <div className="absolute left-2 top-2 flex gap-1">
                  {!p.in_stock && <span className="rounded-full bg-background/90 px-2 py-0.5 text-[10px] uppercase tracking-wider">Sold out</span>}
                  {!p.published && <span className="rounded-full bg-background/90 px-2 py-0.5 text-[10px] uppercase tracking-wider">Hidden</span>}
                </div>
              </div>
              <div className="space-y-3 p-4">
                <div className="min-w-0">
                  <p className="truncate font-display text-xl leading-tight">{p.name}</p>
                  <p className="truncate text-xs text-muted-foreground">{categoryLabel(p.category_id, cats) || p.category}</p>
                  <p className="mt-1 text-sm text-primary">{naira(p.price_ngn)}</p>
                </div>
                <div className="flex items-center justify-between gap-2 border-t border-border pt-3">
                  <label className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Switch checked={p.in_stock} aria-label={`${p.name} in stock`} onCheckedChange={(v) => patch(p, { in_stock: v })} />In stock
                  </label>
                  <div className="flex">
                    <Button size="icon" variant="ghost" aria-label="Edit" onClick={() => setForm({ id: p.id, name: p.name, category: p.category, category_id: p.category_id ?? null, price_ngn: p.price_ngn, description: p.description, image_url: p.image_url, in_stock: p.in_stock, published: p.published })}><Pencil /></Button>
                    <Button size="icon" variant="ghost" aria-label={p.published ? "Hide from website" : "Show on website"} onClick={() => patch(p, { published: !p.published })}>{p.published ? <Eye /> : <EyeOff />}</Button>
                    <Button size="icon" variant="ghost" aria-label="Delete" onClick={() => remove(p)}><Trash2 /></Button>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <Sheet open={!!form} onOpenChange={(o) => { if (!o) close(); }}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-md">
          <SheetHeader>
            <SheetTitle className="text-3xl">{form?.id ? "Edit product" : "New product"}</SheetTitle>
            <SheetDescription>{form?.id ? "Change anything, then save." : "Fill this in and it appears on the shop."}</SheetDescription>
          </SheetHeader>
          {form && (
            <form onSubmit={save} className="mt-6 space-y-5 pb-8">
              <label className="relative flex aspect-[4/3] cursor-pointer items-center justify-center overflow-hidden rounded-lg border border-dashed border-input bg-muted text-sm text-muted-foreground">
                {preview ? <img src={preview} alt="" className="h-full w-full object-cover" /> : <span className="flex flex-col items-center gap-2"><ImagePlus className="h-6 w-6 text-primary" />Tap to add a photo</span>}
                <input type="file" accept="image/*" className="sr-only" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
              </label>
              <div className="space-y-2"><Label htmlFor="pn">Name</Label><Input id="pn" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
              <div className="space-y-2">
                <Label htmlFor="pc">Category</Label>
                <select id="pc" required className={selectClass} value={form.category_id ?? ""}
                  onChange={(e) => { const c = cats.find((x) => x.id === e.target.value); setForm({ ...form, category_id: c?.id ?? null, category: c?.department ?? form.category }); }}>
                  <option value="" disabled>Choose a category</option>
                  {cats.filter((c) => !c.parent_id).map((t) => {
                    const subs = cats.filter((c) => c.parent_id === t.id);
                    return subs.length
                      ? <optgroup key={t.id} label={`${t.department} — ${t.name}`}>{subs.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</optgroup>
                      : <option key={t.id} value={t.id}>{t.department} — {t.name}</option>;
                  })}
                </select>
              </div>
              <div className="space-y-2"><Label htmlFor="pp">Price (₦)</Label><Input id="pp" type="number" min={0} required value={form.price_ngn} onChange={(e) => setForm({ ...form, price_ngn: Number(e.target.value) })} /></div>
              <div className="space-y-2"><Label htmlFor="pd">Description</Label><Textarea id="pd" rows={4} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
              <div className="space-y-4 rounded-lg border border-border p-4">
                <div className="flex items-center justify-between"><Label htmlFor="ps">In stock</Label><Switch id="ps" checked={form.in_stock} onCheckedChange={(v) => setForm({ ...form, in_stock: v })} /></div>
                <div className="flex items-center justify-between"><Label htmlFor="pv">Show on website</Label><Switch id="pv" checked={form.published} onCheckedChange={(v) => setForm({ ...form, published: v })} /></div>
              </div>
              <div className="flex gap-3">
                <Button type="submit" className="flex-1" disabled={busy}>{busy ? "Saving…" : form.id ? "Save changes" : "Post product"}</Button>
                <Button type="button" variant="outline" onClick={close}>Cancel</Button>
              </div>
            </form>
          )}
        </SheetContent>
      </Sheet>
    </>
  );
}

/* ───────────────────────────── categories ───────────────────────────── */

function CategoriesPanel() {
  const qc = useQueryClient();
  const { data: cats = [] } = useQuery({ queryKey: ["categories"], queryFn: fetchCategories });
  const [dept, setDept] = useState("Fashion");
  const [name, setName] = useState("");
  const refresh = () => qc.invalidateQueries({ queryKey: ["categories"] });

  async function add(row: { department: string; name: string; parent_id: string | null }) {
    if (!row.name.trim()) return false;
    const sort_order = cats.filter((c) => c.parent_id === row.parent_id).length;
    const { error } = await supabase.from("categories").insert({ ...row, name: row.name.trim(), sort_order });
    if (error) { toast.error(error.message); return false; }
    toast.success("Category added"); refresh(); return true;
  }

  return (
    <>
      <PageHeader eyebrow="Organise the shop" title="Categories" subtitle="Rename anything by tapping its name. Sub-categories sit inside each main category." />
      <form onSubmit={async (e) => { e.preventDefault(); if (await add({ department: dept, name, parent_id: null })) setName(""); }}
        className={cn(card, "mb-10 grid gap-3 p-5 sm:grid-cols-[150px_minmax(0,1fr)_auto] sm:items-end")}>
        <div className="space-y-2"><Label htmlFor="cd">Department</Label><select id="cd" className={selectClass} value={dept} onChange={(e) => setDept(e.target.value)}><option>Fashion</option><option>Beauty</option></select></div>
        <div className="space-y-2"><Label htmlFor="cn">New main category</Label><Input id="cn" placeholder="e.g. Kids' Wear" value={name} onChange={(e) => setName(e.target.value)} /></div>
        <Button type="submit"><Plus />Add</Button>
      </form>
      {["Fashion", "Beauty"].map((d) => (
        <section key={d} className="mb-10">
          <h2 className="mb-4 border-b border-border pb-3 text-3xl">{d}</h2>
          <div className="grid gap-4 md:grid-cols-2">
            {cats.filter((c) => !c.parent_id && c.department === d).map((t) => (
              <TopCategory key={t.id} top={t} subs={cats.filter((c) => c.parent_id === t.id)} onAdd={(n) => add({ department: d, name: n, parent_id: t.id })} refresh={refresh} />
            ))}
          </div>
        </section>
      ))}
    </>
  );
}

function CategoryName({ cat, refresh }: { cat: Category; refresh: () => void }) {
  const [value, setValue] = useState(cat.name);
  const qc = useQueryClient();
  useEffect(() => setValue(cat.name), [cat.name]);
  async function rename() {
    if (!value.trim() || value === cat.name) { setValue(cat.name); return; }
    const { error } = await supabase.from("categories").update({ name: value.trim() }).eq("id", cat.id);
    if (error) toast.error(error.message); else { toast.success("Renamed"); refresh(); }
  }
  async function remove() {
    if (!confirm(`Delete "${cat.name}"${cat.parent_id ? "" : " and all its sub-categories"}? Its products stay but lose this category.`)) return;
    const { error } = await supabase.from("categories").delete().eq("id", cat.id);
    if (error) toast.error(error.message); else { refresh(); qc.invalidateQueries({ queryKey: ["products"] }); }
  }
  return (
    <div className="flex items-center gap-1">
      <Input aria-label={`Rename ${cat.name}`} value={value} onChange={(e) => setValue(e.target.value)} onBlur={rename}
        onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }}
        className={cn("border-transparent bg-transparent shadow-none focus-visible:border-input", cat.parent_id ? "h-8 text-sm" : "h-10 font-display text-xl")} />
      <Button type="button" size="icon" variant="ghost" aria-label={`Delete ${cat.name}`} onClick={remove}><Trash2 /></Button>
    </div>
  );
}

function TopCategory({ top, subs, onAdd, refresh }: { top: Category; subs: Category[]; onAdd: (n: string) => Promise<boolean>; refresh: () => void }) {
  const [n, setN] = useState("");
  return (
    <div className={cn(card, "space-y-2 p-4")}>
      <CategoryName cat={top} refresh={refresh} />
      <div className="space-y-1 border-l border-border pl-3">
        {subs.map((c) => <CategoryName key={c.id} cat={c} refresh={refresh} />)}
        {subs.length === 0 && <p className="py-1 text-xs text-muted-foreground">No sub-categories. Products go straight into {top.name}.</p>}
        <form onSubmit={async (e) => { e.preventDefault(); if (await onAdd(n)) setN(""); }} className="flex gap-2 pt-2">
          <Input aria-label={`New sub-category in ${top.name}`} placeholder="Add sub-category" value={n} onChange={(e) => setN(e.target.value)} className="h-8 text-sm" />
          <Button type="submit" size="sm" variant="outline">Add</Button>
        </form>
      </div>
    </div>
  );
}

/* ───────────────────────────── booking slots ───────────────────────────── */

const prettyDate = (d: string) => new Date(d + "T00:00:00").toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });

function SlotsPanel() {
  const qc = useQueryClient();
  const { data = [] } = useQuery({ queryKey: ["slots"], queryFn: fetchSlots });
  const [open, setOpen] = useState(false);
  const [s, setS] = useState({ service: "", slot_date: "", start_time: "", spaces: 1 });
  const refresh = () => qc.invalidateQueries({ queryKey: ["slots"] });
  const today = new Date().toISOString().slice(0, 10);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await supabase.from("service_slots").insert(s);
    if (error) { toast.error(error.message); return; }
    toast.success("Slot added"); setS({ ...s, start_time: "" }); setOpen(false); refresh();
  }
  async function patch(id: string, row: { is_open?: boolean }) {
    const { error } = await supabase.from("service_slots").update(row).eq("id", id);
    if (error) toast.error(error.message); else refresh();
  }
  async function remove(id: string) {
    const { error } = await supabase.from("service_slots").delete().eq("id", id);
    if (error) toast.error(error.message); else refresh();
  }

  const upcoming = data.filter((x) => x.slot_date >= today);
  const past = data.filter((x) => x.slot_date < today);
  const days = [...new Set(upcoming.map((x) => x.slot_date))];

  const row = (x: Slot, dim = false) => (
    <li key={x.id} className={cn("flex items-center gap-4 px-5 py-4", dim && "opacity-50")}>
      <span className="w-14 shrink-0 font-display text-xl text-primary">{x.start_time.slice(0, 5)}</span>
      <div className="min-w-0 flex-1">
        <p className="truncate">{x.service}</p>
        <p className="text-xs text-muted-foreground">{x.spaces} space{x.spaces === 1 ? "" : "s"}</p>
      </div>
      <label className="flex items-center gap-2 text-xs text-muted-foreground"><Switch checked={x.is_open} onCheckedChange={(v) => patch(x.id, { is_open: v })} aria-label="Open for booking" />{x.is_open ? "Open" : "Closed"}</label>
      <Button size="icon" variant="ghost" aria-label="Delete slot" onClick={() => remove(x.id)}><Trash2 /></Button>
    </li>
  );

  return (
    <>
      <PageHeader eyebrow="Spa & salon" title="Booking slots" subtitle="Add the times clients can book, and close them when they fill up."
        action={<Button onClick={() => setOpen(true)}><Plus />New slot</Button>} />
      {data.length === 0 ? <Empty icon={CalendarClock} text="No slots yet. Tap “New slot” to open your first one." /> : (
        <div className="space-y-8">
          {days.map((d) => (
            <section key={d}>
              <h2 className="mb-3 text-2xl">{prettyDate(d)}</h2>
              <ul className={cn(card, "divide-y divide-border")}>{upcoming.filter((x) => x.slot_date === d).map((x) => row(x))}</ul>
            </section>
          ))}
          {past.length > 0 && (
            <section>
              <h2 className="mb-3 text-2xl text-muted-foreground">Past</h2>
              <ul className={cn(card, "divide-y divide-border")}>{past.map((x) => row(x, true))}</ul>
            </section>
          )}
        </div>
      )}
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent className="w-full sm:max-w-md">
          <SheetHeader>
            <SheetTitle className="text-3xl">New slot</SheetTitle>
            <SheetDescription>Pick a service, a day and a time.</SheetDescription>
          </SheetHeader>
          <form onSubmit={add} className="mt-6 space-y-5">
            <div className="space-y-2"><Label htmlFor="ss">Service</Label><Input id="ss" required placeholder="e.g. Signature Facial" value={s.service} onChange={(e) => setS({ ...s, service: e.target.value })} /></div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2"><Label htmlFor="sd">Date</Label><Input id="sd" type="date" required value={s.slot_date} onChange={(e) => setS({ ...s, slot_date: e.target.value })} /></div>
              <div className="space-y-2"><Label htmlFor="st">Time</Label><Input id="st" type="time" required value={s.start_time} onChange={(e) => setS({ ...s, start_time: e.target.value })} /></div>
            </div>
            <div className="space-y-2"><Label htmlFor="sp">Spaces</Label><Input id="sp" type="number" min={1} value={s.spaces} onChange={(e) => setS({ ...s, spaces: Number(e.target.value) })} /></div>
            <Button type="submit" className="w-full">Add slot</Button>
          </form>
        </SheetContent>
      </Sheet>
    </>
  );
}

/* ───────────────────────────── website text ───────────────────────────── */

function ContentPanel() {
  const qc = useQueryClient();
  const { data } = useQuery({ queryKey: ["content"], queryFn: fetchContent });
  const [vals, setVals] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (data) setVals(data); }, [data]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const rows = CONTENT_FIELDS.map((f) => ({ key: f.key, value: vals[f.key] ?? "", updated_at: new Date().toISOString() }));
    const { error } = await supabase.from("site_content").upsert(rows);
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Website updated");
    qc.invalidateQueries({ queryKey: ["content"] });
  }

  const groups = [
    { title: "Homepage", fields: CONTENT_FIELDS.filter((f) => f.key.startsWith("hero_") || f.key.startsWith("founder_")) },
    { title: "Contact & hours", fields: CONTENT_FIELDS.filter((f) => !f.key.startsWith("hero_") && !f.key.startsWith("founder_")) },
  ];

  return (
    <>
      <PageHeader eyebrow="Your words" title="Website text" subtitle="Change what visitors read. Saved changes appear on the website straight away." />
      <form onSubmit={save} className="space-y-8">
        {groups.map((g) => (
          <section key={g.title} className={cn(card, "space-y-5 p-6")}>
            <h2 className="text-2xl">{g.title}</h2>
            {g.fields.map((f) => (
              <div key={f.key} className="space-y-2">
                <Label htmlFor={f.key}>{f.label}</Label>
                {f.long
                  ? <Textarea id={f.key} rows={4} value={vals[f.key] ?? ""} onChange={(e) => setVals({ ...vals, [f.key]: e.target.value })} />
                  : <Input id={f.key} value={vals[f.key] ?? ""} onChange={(e) => setVals({ ...vals, [f.key]: e.target.value })} />}
              </div>
            ))}
          </section>
        ))}
        <Button type="submit" size="lg" disabled={busy}>{busy ? "Saving…" : "Save website text"}</Button>
      </form>
    </>
  );
}

/* ───────────────────────────── settings ───────────────────────────── */

function SettingsPanel({ session, username }: { session: Session; username: string | null }) {
  const qc = useQueryClient();
  const [name, setName] = useState(username ?? "");
  const [savingName, setSavingName] = useState(false);
  const [pw, setPw] = useState("");
  const [again, setAgain] = useState("");
  const [savingPw, setSavingPw] = useState(false);
  useEffect(() => setName(username ?? ""), [username]);

  async function saveName(e: React.FormEvent) {
    e.preventDefault();
    setSavingName(true);
    const { data, error } = await db.rpc("set_ceo_username", { p_username: name });
    setSavingName(false);
    if (error) {
      toast.error(error.code === "PGRST202" ? "The username feature isn't switched on in the database yet." : error.message);
      return;
    }
    toast.success(`Username saved. You can now sign in as “${data}”.`);
    qc.invalidateQueries({ queryKey: ["ceo-profile"] });
  }

  async function savePassword(e: React.FormEvent) {
    e.preventDefault();
    if (pw !== again) { toast.error("The two passwords don't match."); return; }
    setSavingPw(true);
    const { error } = await supabase.auth.updateUser({ password: pw });
    setSavingPw(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Password changed");
    setPw(""); setAgain("");
  }

  return (
    <>
      <PageHeader eyebrow="Your account" title="Settings" subtitle="Choose how you sign in to this studio." />
      <div className="max-w-xl space-y-8">
        <form onSubmit={saveName} className={cn(card, "space-y-5 p-6")}>
          <div>
            <h2 className="text-2xl">Username</h2>
            <p className="mt-1 text-sm text-muted-foreground">Sign in with this username instead of your email. You can change it any time.</p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="un">Username</Label>
            <Input id="un" required minLength={3} maxLength={30} autoCapitalize="none" autoCorrect="off" placeholder="e.g. anny" value={name} onChange={(e) => setName(e.target.value)} />
            <p className="text-xs text-muted-foreground">3 to 30 letters, numbers, dots, dashes or underscores. Capital letters don't matter.</p>
          </div>
          <Button type="submit" disabled={savingName}>{savingName ? "Saving…" : "Save username"}</Button>
        </form>

        <div className={cn(card, "space-y-2 p-6")}>
          <h2 className="text-2xl">Email</h2>
          <p className="text-sm">{session.user.email}</p>
          <p className="text-xs text-muted-foreground">Password reset links are sent here, so keep it an email you can open.</p>
        </div>

        <form onSubmit={savePassword} className={cn(card, "space-y-5 p-6")}>
          <h2 className="text-2xl">Password</h2>
          <div className="space-y-2"><Label htmlFor="p1">New password</Label><Input id="p1" type="password" required minLength={8} value={pw} onChange={(e) => setPw(e.target.value)} /></div>
          <div className="space-y-2"><Label htmlFor="p2">Repeat it</Label><Input id="p2" type="password" required minLength={8} value={again} onChange={(e) => setAgain(e.target.value)} /></div>
          <Button type="submit" disabled={savingPw}>{savingPw ? "Saving…" : "Change password"}</Button>
        </form>
      </div>
    </>
  );
}
