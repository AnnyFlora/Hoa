import { supabase } from "@/integrations/supabase/client";

export type Product = {
  id: string; name: string; category: string; price_ngn: number;
  image_url: string | null; description: string; in_stock: boolean; published: boolean;
};
export type Slot = { id: string; service: string; slot_date: string; start_time: string; spaces: number; is_open: boolean };

export const naira = (n: number) => "₦" + n.toLocaleString("en-NG");

export async function fetchProducts(): Promise<Product[]> {
  const { data, error } = await supabase.from("products").select("*").order("created_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
}
export async function fetchSlots(): Promise<Slot[]> {
  const { data, error } = await supabase.from("service_slots").select("*").order("slot_date").order("start_time");
  if (error) throw error;
  return data ?? [];
}
export async function fetchContent(): Promise<Record<string, string>> {
  const { data, error } = await supabase.from("site_content").select("key,value");
  if (error) throw error;
  return Object.fromEntries((data ?? []).map((r) => [r.key, r.value]));
}

export const CONTENT_FIELDS: { key: string; label: string; long?: boolean }[] = [
  { key: "hero_headline", label: "Main headline" },
  { key: "hero_subtitle", label: "Text under the headline", long: true },
  { key: "founder_note", label: "Founder's note", long: true },
  { key: "contact_phone", label: "Phone number" },
  { key: "contact_address", label: "Address" },
  { key: "opening_hours", label: "Opening hours" },
];
