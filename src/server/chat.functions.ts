import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

// ---------- helpers ----------

async function hashToken(token: string): Promise<string> {
  const bytes = new TextEncoder().encode(token);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function sendTelegramMessage(text: string) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_OWNER_CHAT_ID;
  if (!token || !chatId) return null;

  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text: text.slice(0, 4000) }),
    });
    if (!res.ok) {
      console.error("Telegram sendMessage failed:", res.status, await res.text());
      return null;
    }
    const data = (await res.json()) as { ok: boolean; result?: { message_id: number } };
    return data.result?.message_id ?? null;
  } catch (err) {
    console.error("Telegram send error:", err);
    return null;
  }
}

const naira = (n: number) => "₦" + n.toLocaleString("en-NG");

// ---------- create order + conversation ----------

export const createCheckoutOrder = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      customerName: z.string().trim().min(1).max(120),
      phone: z.string().trim().min(6).max(30),
      email: z.string().email().max(200).optional().or(z.literal("")),
      sessionToken: z.string().min(10).max(200),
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
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // Never trust prices from the browser: re-read name, price and stock from the database.
    const ids = [...new Set(data.items.map((i) => i.productId))];
    const { data: products, error: prodErr } = await supabaseAdmin
      .from("products")
      .select("id, name, price_ngn, in_stock, published")
      .in("id", ids);

    if (prodErr || !products) throw new Error("Could not check your bag. Please try again.");

    const byId = new Map(products.map((p) => [p.id, p]));
    const lines = data.items.map((it) => {
      const p = byId.get(it.productId);
      if (!p || !p.published || !p.in_stock) {
        throw new Error("One of the pieces in your bag is no longer available.");
      }
      return {
        productId: p.id,
        name: p.name,
        quantity: it.quantity,
        priceNgn: p.price_ngn,
        size: it.size || undefined,
        colour: it.colour || undefined,
      };
    });

    const totalNgn = lines.reduce((sum, l) => sum + l.priceNgn * l.quantity, 0);
    const ref = `AN-${Math.floor(1000 + Math.random() * 9000)}`;
    const topic = `chat_${ref}_${crypto.randomUUID().slice(0, 8)}`;

    const { data: conv, error: convError } = await supabaseAdmin
      .from("conversations")
      .insert({
        ref,
        token_hash: await hashToken(data.sessionToken),
        topic,
        customer_name: data.customerName,
        phone: data.phone,
        email: data.email || null,
        items: lines,
        total_ngn: totalNgn,
      })
      .select("id, ref, topic, customer_name, phone, items, total_ngn, created_at")
      .single();

    if (convError || !conv) {
      // A rare duplicate reference is the most likely cause; the customer can just retry.
      throw new Error("Unable to start your conversation. Please try again.");
    }

    const itemLines = lines
      .map(
        (l) =>
          `• ${l.quantity}x ${l.name}${l.size ? ` (${l.size})` : ""}${l.colour ? ` [${l.colour}]` : ""} — ${naira(l.priceNgn * l.quantity)}`
      )
      .join("\n");

    // 1) The order summary, shown as the customer's first message.
    await supabaseAdmin.from("messages").insert({
      conversation_id: conv.id,
      sender: "customer",
      body: `Order ${conv.ref}\n\n${itemLines}\n\nTotal: ${naira(totalNgn)}`,
    });

    // 2) The house greeting.
    await supabaseAdmin.from("messages").insert({
      conversation_id: conv.id,
      sender: "house",
      body:
        `Thank you, ${data.customerName}! Your request ${conv.ref} has been received. ` +
        `Our team will reply shortly to finalize everything with you.`,
    });

    // 3) Notify the owner on Telegram. Her replies are matched back by this message id.
    const tgMsgId = await sendTelegramMessage(
      `🛍️ NEW ORDER #${conv.ref}\n` +
        `Customer: ${data.customerName}\n` +
        `Phone: ${data.phone}\n` +
        (data.email ? `Email: ${data.email}\n` : "") +
        `Total: ${naira(totalNgn)}\n\n` +
        `Items:\n${itemLines}\n\n` +
        `Use Reply on this message to answer the customer.`
    );

    if (tgMsgId) {
      await supabaseAdmin.from("messages").insert({
        conversation_id: conv.id,
        sender: "system",
        body: "Your order has been passed to the House.",
        telegram_message_id: tgMsgId,
      });
    }

    return conv;
  });

// ---------- customer sends a message ----------

export const sendCustomerMessage = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      conversationId: z.string().uuid(),
      sessionToken: z.string().min(10).max(200),
      body: z.string().trim().min(1).max(2000),
    })
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: conv } = await supabaseAdmin
      .from("conversations")
      .select("id, ref, customer_name, token_hash")
      .eq("id", data.conversationId)
      .maybeSingle();

    if (!conv || conv.token_hash !== (await hashToken(data.sessionToken))) {
      throw new Error("Unauthorized conversation access");
    }

    const { data: msg, error: msgErr } = await supabaseAdmin
      .from("messages")
      .insert({ conversation_id: conv.id, sender: "customer", body: data.body })
      .select("id")
      .single();

    if (msgErr || !msg) throw new Error("Failed to send message");

    const tgMsgId = await sendTelegramMessage(
      `💬 #${conv.ref} (${conv.customer_name}):\n${data.body}`
    );

    if (tgMsgId) {
      await supabaseAdmin.from("messages").update({ telegram_message_id: tgMsgId }).eq("id", msg.id);
    }

    return { success: true };
  });

// ---------- load a conversation (POST so the token never sits in a URL) ----------

export const getConversationHistory = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      conversationId: z.string().uuid(),
      sessionToken: z.string().min(10).max(200),
    })
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: conv } = await supabaseAdmin
      .from("conversations")
      .select("id, ref, topic, customer_name, phone, items, total_ngn, created_at, token_hash")
      .eq("id", data.conversationId)
      .maybeSingle();

    if (!conv || conv.token_hash !== (await hashToken(data.sessionToken))) {
      throw new Error("Not found");
    }

    const { data: messages } = await supabaseAdmin
      .from("messages")
      .select("id, sender, body, read_at, created_at")
      .eq("conversation_id", conv.id)
      .order("created_at", { ascending: true });

    return {
      conversation: {
        id: conv.id,
        ref: conv.ref,
        topic: conv.topic,
        customer_name: conv.customer_name,
        phone: conv.phone,
        items: conv.items,
        total_ngn: conv.total_ngn,
      },
      messages: messages ?? [],
    };
  });
