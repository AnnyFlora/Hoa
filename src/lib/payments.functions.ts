import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { mismatchNotice, notifyOwner, orderNotice, paidNotice } from "@/lib/order-notify";

// Paystack checkout. The secret key never reaches the browser:
// it lives only in Cloudflare as PAYSTACK_SECRET_KEY.

const PAYSTACK = "https://api.paystack.co";

async function db() {
  const { supabase } = await import("@/integrations/supabase/client");
  return supabase as any;
}

async function hashToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function paystackKey(): string {
  const key = process.env.PAYSTACK_SECRET_KEY;
  if (!key) throw new Error("Online payment isn't switched on yet. Please chat with us to place your order.");
  return key;
}

function serverSecret(): string {
  const s = process.env.TELEGRAM_WEBHOOK_SECRET;
  if (!s) throw new Error("The shop isn't fully set up yet. Please chat with us.");
  return s;
}

/* 1) Customer taps "Pay": create the order, then open Paystack's payment page. */
export const startPaystackPayment = createServerFn({ method: "POST" })
  .validator(
    z.object({
      email: z.string().email().max(200),
      sessionToken: z.string().min(10).max(200),
      origin: z.string().url().max(200),
      items: z
        .array(
          z.object({
            productId: z.string().uuid(),
            quantity: z.number().int().min(1).max(99),
            size: z.string().max(40).optional(),
            colour: z.string().max(40).optional(),
          })
        )
        .min(1)
        .max(40),
    })
  )
  .handler(async ({ data }) => {
    const key = paystackKey();
    const client = await db();

    // The database looks up the real prices; nothing the browser says about money is trusted.
    const { data: order, error } = await client.rpc("create_paystack_order", {
      p_email: data.email,
      p_items: data.items.map((i) => ({ productId: i.productId, quantity: i.quantity, size: i.size ?? "", colour: i.colour ?? "" })),
      p_session_token_hash: await hashToken(data.sessionToken),
    });
    if (error || !order) throw new Error(error?.message || "Could not start your order. Please try again.");

    const origin = new URL(data.origin).origin;
    const res = await fetch(`${PAYSTACK}/transaction/initialize`, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        email: order.email,
        amount: Number(order.total_ngn) * 100, // Paystack counts in kobo
        currency: "NGN",
        reference: order.reference,
        callback_url: `${origin}/order/confirm`,
        metadata: { order_reference: order.reference },
      }),
    });
    const json = (await res.json().catch(() => null)) as any;
    if (!res.ok || !json?.status || !json?.data?.authorization_url) {
      console.error("Paystack initialize failed:", res.status, json?.message);
      throw new Error("We couldn't open the payment page. Please try again, or chat with us.");
    }

    return { authorizationUrl: json.data.authorization_url as string, reference: order.reference as string };
  });

/* 2) Customer comes back from Paystack: ask Paystack whether the money really arrived. */
export const confirmPayment = createServerFn({ method: "POST" })
  .validator(z.object({ reference: z.string().trim().min(4).max(60), sessionToken: z.string().min(10).max(200) }))
  .handler(async ({ data }) => {
    const key = paystackKey();
    const secret = serverSecret();
    const client = await db();

    const { data: order, error } = await client.rpc("get_order_by_reference", {
      p_reference: data.reference,
      p_session_token_hash: await hashToken(data.sessionToken),
    });
    if (error || !order) {
      throw new Error(`We couldn't find this order on this phone. Please chat with us and quote reference ${data.reference}.`);
    }

    if (order.status === "paid" || order.status === "completed" || order.status === "mismatch") {
      return { status: order.status as string, order };
    }

    const res = await fetch(`${PAYSTACK}/transaction/verify/${encodeURIComponent(order.reference)}`, {
      headers: { Authorization: `Bearer ${key}` },
    });
    const json = (await res.json().catch(() => null)) as any;
    if (!res.ok || !json?.status || !json?.data) {
      // Paystack hasn't heard of a payment yet (for example a bank transfer not made yet).
      return { status: "pending", order };
    }

    const t = json.data;
    if (t.status === "success") {
      const { data: marked, error: markErr } = await client.rpc("mark_order_paid", {
        p_reference: order.reference,
        p_amount_kobo: t.amount,
        p_currency: t.currency,
        p_paystack_id: String(t.id),
        p_channel: t.channel ?? "",
        p_secret: secret,
      });
      if (markErr || !marked) throw new Error("Your payment went through but we couldn't record it. Please chat with us and quote " + order.reference);

      if (marked.newly_paid) await notifyOwner(paidNotice(marked.order));
      if (marked.newly_flagged) await notifyOwner(mismatchNotice(marked.order));
      return { status: marked.status as string, order: marked.order };
    }

    if (["failed", "abandoned", "reversed"].includes(t.status)) return { status: "failed", order };
    return { status: "pending", order };
  });

/* 3) After payment: delivery details go to the owner's Telegram. */
export const submitOrderDetails = createServerFn({ method: "POST" })
  .validator(
    z.object({
      reference: z.string().trim().min(4).max(60),
      sessionToken: z.string().min(10).max(200),
      fullName: z.string().trim().min(2).max(120),
      phone: z.string().trim().min(7).max(30),
      address: z.string().trim().min(5).max(400),
      city: z.string().trim().min(2).max(80),
      notes: z.string().trim().max(500).optional(),
    })
  )
  .handler(async ({ data }) => {
    const client = await db();
    const { data: order, error } = await client.rpc("submit_order_details", {
      p_reference: data.reference,
      p_session_token_hash: await hashToken(data.sessionToken),
      p_full_name: data.fullName,
      p_phone: data.phone,
      p_address: data.address,
      p_city: data.city,
      p_notes: data.notes ?? "",
    });
    if (error || !order) throw new Error(error?.message || "We couldn't save your details. Please try again.");

    await notifyOwner(orderNotice(order));
    return { order };
  });
