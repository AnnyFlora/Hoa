import { createFileRoute } from "@tanstack/react-router";
import { mismatchNotice, notifyOwner, paidNotice } from "@/lib/order-notify";

// Paystack calls this address by itself when a payment succeeds, even if the customer
// closed their browser. Set it in Paystack: Settings > API Keys & Webhooks > Webhook URL.

function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function hmacSha512Hex(key: string, message: string): Promise<string> {
  const cryptoKey = await crypto.subtle.importKey("raw", new TextEncoder().encode(key), { name: "HMAC", hash: "SHA-512" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", cryptoKey, new TextEncoder().encode(message));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export const Route = createFileRoute("/api/public/paystack-webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const key = process.env.PAYSTACK_SECRET_KEY;
        const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
        if (!key || !secret) return new Response("Not configured", { status: 503 });

        // Only Paystack knows how to sign this correctly.
        const raw = await request.text();
        const signature = (request.headers.get("x-paystack-signature") ?? "").toLowerCase();
        if (!safeEqual(signature, await hmacSha512Hex(key, raw))) {
          return new Response("Unauthorized", { status: 401 });
        }

        try {
          const event = JSON.parse(raw) as any;
          if (event?.event !== "charge.success" || !event?.data?.reference) return new Response("OK", { status: 200 });

          const t = event.data;
          const { supabase } = await import("@/integrations/supabase/client");
          const { data: marked, error } = await (supabase as any).rpc("mark_order_paid", {
            p_reference: t.reference,
            p_amount_kobo: t.amount,
            p_currency: t.currency,
            p_paystack_id: String(t.id),
            p_channel: t.channel ?? "",
            p_secret: secret,
          });

          if (error) {
            // An order we don't know about (for example a payment from somewhere else on your account).
            console.error("mark_order_paid failed:", error.message);
            return new Response("OK", { status: 200 });
          }
          if (marked?.newly_paid) await notifyOwner(paidNotice(marked.order));
          if (marked?.newly_flagged) await notifyOwner(mismatchNotice(marked.order));
          return new Response("OK", { status: 200 });
        } catch (err) {
          console.error("Paystack webhook error:", err);
          return new Response("Internal Error", { status: 500 });
        }
      },
    },
  },
});
