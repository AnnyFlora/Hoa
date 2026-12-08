import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { Session } from "@supabase/supabase-js";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CONTENT_FIELDS, categoryLabel, fetchCategories, fetchContent, fetchProducts, fetchSlots, naira, type Category, type Product } from "@/lib/site";

export const Route = createFileRoute("/ceo")({
  head: () => ({
    meta: [
      { title: "CEO — House of Annyflora" },
      { name: "description", content: "Owner dashboard for House of Annyflora." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "CEO — House of Annyflora" },
      { property: "og:description", content: "Owner dashboard." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CeoPage,
});

function CeoPage() {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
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

  return (
    <div className="min-h-screen">
      <header className="flex items-center justify-between border-b border-border px-6 py-4">
        <Link to="/" className="font-display text-xl tracking-[0.2em] uppercase">House of Annyflora</Link>
        <div className="flex items-center gap-4">
          <span className="text-xs uppercase tracking-widest text-primary">CEO</span>
          {session && <Button variant="outline" size="sm" onClick={() => supabase.auth.signOut()}>Sign out</Button>}
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-6 py-10">
        {!ready ? null : !session ? <SignIn /> : isCeo.isLoading ? null : !isCeo.data ? (
          <p className="text-center text-muted-foreground">This account doesn't have CEO access.</p>
        ) : <Dashboard />}
      </main>
    </div>
  );
}

function SignIn() {
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true);
    const { data, error } = mode === "in"
      ? await supabase.auth.signInWithPassword({ email, password })
      : await supabase.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin + "/ceo" } });
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    if (mode === "up" && !data.session) toast.success("Check your email to confirm your account.");
  }
  return (
    <form onSubmit={submit} className="mx-auto max-w-sm space-y-4 border border-border bg-card p-8">
      <h1 className="text-3xl">{mode === "in" ? "Welcome back" : "Create CEO account"}</h1>
      <div className="space-y-2"><Label htmlFor="email">Email</Label><Input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
      <div className="space-y-2"><Label htmlFor="pw">Password</Label><Input id="pw" type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} /></div>
      <Button type="submit" className="w-full" disabled={busy}>{mode === "in" ? "Sign in" : "Create account"}</Button>
      <button type="button" className="w-full text-sm text-muted-foreground hover:text-primary" onClick={() => setMode(mode === "in" ? "up" : "in")}>
        {mode === "in" ? "First time? Create the CEO account" : "Already have an account? Sign in"}
      </button>
    </form>
  );
}

function Dashboard() {
  return (
    <Tabs defaultValue="products">
      <TabsList>
        <TabsTrigger value="products">Products</TabsTrigger>
        <TabsTrigger value="categories">Categories</TabsTrigger>
        <TabsTrigger value="slots">Booking slots</TabsTrigger>
        <TabsTrigger value="content">Website text</TabsTrigger>
      </TabsList>
      <TabsContent value="products"><ProductsPanel /></TabsContent>
      <TabsContent value="categories"><CategoriesPanel /></TabsContent>
      <TabsContent value="slots"><SlotsPanel /></TabsContent>
      <TabsContent value="content"><ContentPanel /></TabsContent>
    </Tabs>
  );
}

const emptyProduct = { name: "", category: "Fashion", category_id: null as string | null, price_ngn: 0, description: "", image_url: null as string | null, in_stock: true, published: true };

function ProductsPanel() {
  const qc = useQueryClient();
  const { data = [] } = useQuery({ queryKey: ["products"], queryFn: fetchProducts });
  const { data: cats = [] } = useQuery({ queryKey: ["categories"], queryFn: fetchCategories });
  const [filter, setFilter] = useState("");
  const [form, setForm] = useState<typeof emptyProduct & { id?: string }>(emptyProduct);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault(); setBusy(true);
    try {
      let image_url = form.image_url;
      if (file) {
        const path = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9.]/g, "_")}`;
        const up = await supabase.storage.from("product-images").upload(path, file);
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
      setForm(emptyProduct); setFile(null);
      qc.invalidateQueries({ queryKey: ["products"] });
    } catch (err) { toast.error(err instanceof Error ? err.message : "Could not save"); }
    setBusy(false);
  }
  async function remove(p: Product) {
    if (!confirm(`Delete "${p.name}"?`)) return;
    const { error } = await supabase.from("products").delete().eq("id", p.id);
    if (error) { toast.error(error.message); return; }
    qc.invalidateQueries({ queryKey: ["products"] });
  }

  return (
    <div className="mt-6 grid gap-10 md:grid-cols-[340px_minmax(0,1fr)]">
      <form onSubmit={save} className="space-y-3 border border-border bg-card p-6">
        <h2 className="text-2xl">{form.id ? "Edit product" : "Post a new product"}</h2>
        <div className="space-y-1"><Label htmlFor="pn">Name</Label><Input id="pn" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
        <div className="space-y-1"><Label htmlFor="pc">Category</Label><select id="pc" required className="w-full border border-border bg-background px-3 py-2 text-sm" value={form.category_id ?? ""} onChange={(e) => { const c = cats.find((x) => x.id === e.target.value); setForm({ ...form, category_id: c?.id ?? null, category: c?.department ?? form.category }); }}><option value="" disabled>Choose a category</option>{cats.filter((c) => !c.parent_id).map((t) => { const subs = cats.filter((c) => c.parent_id === t.id); return subs.length ? <optgroup key={t.id} label={`${t.department} — ${t.name}`}>{subs.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</optgroup> : <option key={t.id} value={t.id}>{t.department} — {t.name}</option>; })}</select></div>
        <div className="space-y-1"><Label htmlFor="pp">Price (₦)</Label><Input id="pp" type="number" min={0} required value={form.price_ngn} onChange={(e) => setForm({ ...form, price_ngn: Number(e.target.value) })} /></div>
        <div className="space-y-1"><Label htmlFor="pd">Description</Label><Textarea id="pd" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
        <div className="space-y-1"><Label htmlFor="pi">Photo</Label><Input id="pi" type="file" accept="image/*" onChange={(e) => setFile(e.target.files?.[0] ?? null)} /></div>
        <div className="flex items-center justify-between"><Label htmlFor="ps">In stock</Label><Switch id="ps" checked={form.in_stock} onCheckedChange={(v) => setForm({ ...form, in_stock: v })} /></div>
        <div className="flex items-center justify-between"><Label htmlFor="pv">Show on website</Label><Switch id="pv" checked={form.published} onCheckedChange={(v) => setForm({ ...form, published: v })} /></div>
        <div className="flex gap-2">
          <Button type="submit" disabled={busy}>{form.id ? "Save changes" : "Post product"}</Button>
          {form.id && <Button type="button" variant="outline" onClick={() => setForm(emptyProduct)}>Cancel</Button>}
        </div>
      </form>
      <div className="min-w-0"><Input aria-label="Search your products" placeholder="Search your products" value={filter} onChange={(e) => setFilter(e.target.value)} className="mb-3" /><p className="mb-2 text-xs text-muted-foreground">Tap the price or stock to change it quickly.</p>
      <ul className="divide-y divide-border">
        {data.filter((p) => (p.name + categoryLabel(p.category_id, cats)).toLowerCase().includes(filter.toLowerCase())).map((p) => (
          <li key={p.id} className="grid grid-cols-[56px_minmax(0,1fr)_auto] items-center gap-4 py-3">
            <div className="h-14 w-14 bg-muted">{p.image_url && <img src={p.image_url} alt="" className="h-full w-full object-cover" />}</div>
            <div className="min-w-0">
              <p className="truncate font-display text-lg">{p.name}</p>
              <p className="truncate text-sm text-muted-foreground">{categoryLabel(p.category_id, cats) || p.category} · {naira(p.price_ngn)}{!p.published && " · hidden"}</p>
              <label className="mt-1 flex items-center gap-2 text-xs text-muted-foreground"><Switch checked={p.in_stock} aria-label={`${p.name} in stock`} onCheckedChange={async (v) => { const { error } = await supabase.from("products").update({ in_stock: v }).eq("id", p.id); if (error) toast.error(error.message); else qc.invalidateQueries({ queryKey: ["products"] }); }} />{p.in_stock ? "In stock" : "Sold out"}</label>
            </div>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" onClick={() => setForm({ id: p.id, name: p.name, category: p.category, category_id: p.category_id ?? null, price_ngn: p.price_ngn, description: p.description, image_url: p.image_url, in_stock: p.in_stock, published: p.published })}>Edit</Button>
              <Button size="sm" variant="ghost" onClick={() => remove(p)}>Delete</Button>
            </div>
          </li>
        ))}
      </ul></div>
    </div>
  );
}

function SlotsPanel() {
  const qc = useQueryClient();
  const { data = [] } = useQuery({ queryKey: ["slots"], queryFn: fetchSlots });
  const [s, setS] = useState({ service: "", slot_date: "", start_time: "", spaces: 1 });
  async function add(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await supabase.from("service_slots").insert(s);
    if (error) { toast.error(error.message); return; }
    toast.success("Slot added"); setS({ ...s, start_time: "" });
    qc.invalidateQueries({ queryKey: ["slots"] });
  }
  async function patch(id: string, row: { is_open?: boolean }) {
    const { error } = await supabase.from("service_slots").update(row).eq("id", id);
    if (error) { toast.error(error.message); return; }
    qc.invalidateQueries({ queryKey: ["slots"] });
  }
  async function remove(id: string) {
    const { error } = await supabase.from("service_slots").delete().eq("id", id);
    if (error) { toast.error(error.message); return; }
    qc.invalidateQueries({ queryKey: ["slots"] });
  }
  return (
    <div className="mt-6 space-y-8">
      <form onSubmit={add} className="grid gap-3 border border-border bg-card p-6 sm:grid-cols-5 sm:items-end">
        <div className="space-y-1 sm:col-span-2"><Label htmlFor="ss">Service</Label><Input id="ss" required placeholder="e.g. Signature Facial" value={s.service} onChange={(e) => setS({ ...s, service: e.target.value })} /></div>
        <div className="space-y-1"><Label htmlFor="sd">Date</Label><Input id="sd" type="date" required value={s.slot_date} onChange={(e) => setS({ ...s, slot_date: e.target.value })} /></div>
        <div className="space-y-1"><Label htmlFor="st">Time</Label><Input id="st" type="time" required value={s.start_time} onChange={(e) => setS({ ...s, start_time: e.target.value })} /></div>
        <div className="space-y-1"><Label htmlFor="sp">Spaces</Label><Input id="sp" type="number" min={1} value={s.spaces} onChange={(e) => setS({ ...s, spaces: Number(e.target.value) })} /></div>
        <Button type="submit" className="sm:col-span-5 sm:justify-self-start">Add slot</Button>
      </form>
      <ul className="divide-y divide-border">
        {data.map((x) => (
          <li key={x.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 py-3">
            <div className="min-w-0">
              <p className="truncate font-display text-lg">{x.service}</p>
              <p className="text-sm text-muted-foreground">{x.slot_date} · {x.start_time.slice(0, 5)} · {x.spaces} space{x.spaces === 1 ? "" : "s"}</p>
            </div>
            <div className="flex items-center gap-3">
              <Label className="text-sm text-muted-foreground">Open</Label>
              <Switch checked={x.is_open} onCheckedChange={(v) => patch(x.id, { is_open: v })} aria-label="Open for booking" />
              <Button size="sm" variant="ghost" onClick={() => remove(x.id)}>Delete</Button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ContentPanel() {
  const qc = useQueryClient();
  const { data } = useQuery({ queryKey: ["content"], queryFn: fetchContent });
  const [vals, setVals] = useState<Record<string, string>>({});
  useEffect(() => { if (data) setVals(data); }, [data]);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    const rows = CONTENT_FIELDS.map((f) => ({ key: f.key, value: vals[f.key] ?? "", updated_at: new Date().toISOString() }));
    const { error } = await supabase.from("site_content").upsert(rows);
    if (error) { toast.error(error.message); return; }
    toast.success("Website updated");
    qc.invalidateQueries({ queryKey: ["content"] });
  }
  return (
    <form onSubmit={save} className="mt-6 max-w-2xl space-y-4">
      {CONTENT_FIELDS.map((f) => (
        <div key={f.key} className="space-y-1">
          <Label htmlFor={f.key}>{f.label}</Label>
          {f.long
            ? <Textarea id={f.key} value={vals[f.key] ?? ""} onChange={(e) => setVals({ ...vals, [f.key]: e.target.value })} />
            : <Input id={f.key} value={vals[f.key] ?? ""} onChange={(e) => setVals({ ...vals, [f.key]: e.target.value })} />}
        </div>
      ))}
      <Button type="submit">Save website text</Button>
    </form>
  );
}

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
    <div className="mt-6 space-y-8">
      <form onSubmit={async (e) => { e.preventDefault(); if (await add({ department: dept, name, parent_id: null })) setName(""); }} className="grid gap-3 border border-border bg-card p-6 sm:grid-cols-[160px_minmax(0,1fr)_auto] sm:items-end">
        <div className="space-y-1"><Label htmlFor="cd">Department</Label><select id="cd" className="w-full border border-border bg-background px-3 py-2 text-sm" value={dept} onChange={(e) => setDept(e.target.value)}><option>Fashion</option><option>Beauty</option></select></div>
        <div className="space-y-1"><Label htmlFor="cn">New main category</Label><Input id="cn" placeholder="e.g. Kids' Wear" value={name} onChange={(e) => setName(e.target.value)} /></div>
        <Button type="submit">Add category</Button>
      </form>
      {["Fashion", "Beauty"].map((d) => (
        <section key={d}>
          <h2 className="mb-3 text-3xl">{d}</h2>
          <div className="grid gap-4 md:grid-cols-2">
            {cats.filter((c) => !c.parent_id && c.department === d).map((t) => <TopCategory key={t.id} top={t} subs={cats.filter((c) => c.parent_id === t.id)} onAdd={(n) => add({ department: d, name: n, parent_id: t.id })} refresh={refresh} />)}
          </div>
        </section>
      ))}
    </div>
  );
}

function CategoryName({ cat, refresh }: { cat: Category; refresh: () => void }) {
  const [value, setValue] = useState(cat.name);
  const qc = useQueryClient();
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
  return <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2"><Input aria-label={`Rename ${cat.name}`} value={value} onChange={(e) => setValue(e.target.value)} onBlur={rename} onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }} className={cat.parent_id ? "h-8 text-sm" : "font-display text-lg"} /><Button type="button" size="sm" variant="ghost" onClick={remove}>Delete</Button></div>;
}

function TopCategory({ top, subs, onAdd, refresh }: { top: Category; subs: Category[]; onAdd: (n: string) => Promise<boolean>; refresh: () => void }) {
  const [n, setN] = useState("");
  return (
    <div className="space-y-2 border border-border bg-card p-4">
      <CategoryName cat={top} refresh={refresh} />
      <div className="space-y-1 pl-4">
        {subs.map((c) => <CategoryName key={c.id} cat={c} refresh={refresh} />)}
        {subs.length === 0 && <p className="text-xs text-muted-foreground">No sub-categories — products go straight into {top.name}.</p>}
        <form onSubmit={async (e) => { e.preventDefault(); if (await onAdd(n)) setN(""); }} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 pt-1"><Input aria-label={`New sub-category in ${top.name}`} placeholder="Add sub-category" value={n} onChange={(e) => setN(e.target.value)} className="h-8 text-sm" /><Button type="submit" size="sm" variant="outline">Add</Button></form>
      </div>
    </div>
  );
}
