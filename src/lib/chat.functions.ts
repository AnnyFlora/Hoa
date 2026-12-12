import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

// All database work goes through secure database functions (0006_chat_rpc.sql),
// called with the normal public key. No admin key is needed on Cloudflare.

async function db() {
  const { supabase } = await import("@/integrations/supabase/client");
  // The generated types don't know the new functions yet, so loosen the type here.
  return supabase as any;
}

async function hashToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function sendTelegramMessage(text: string): Promise<number | null> {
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
    const data = (await res.json()) as { result?: { message_id: number } };
    return data.result?.message_id ?? null;
  } catch (err) {
    console.error("Telegram send error:", err);
    return null;
  }
}

// Remember which Telegram message belongs to which customer, so the owner's Reply finds them.
async function linkTelegram(conversationId: string, tgMessageId: number | null) {
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
  if (!tgMessageId || !secret) return;
  const client = await db();
  const { error } = await client.rpc("link_telegram_message", {
    p_conversation_id: conversationId,
    p_tg_message_id: tgMessageId,
    p_secret: secret,
  });
  if (error) console.error("link_telegram_message failed:", error.message);
}

export const createCheckoutOrder = createServerFn({ method: "POST" })
  .validator(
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
    const client = await db();

    const { data: conv, error } = await client.rpc("create_checkout_order", {
      p_customer_name: data.customerName,
      p_phone: data.phone,
      p_email: data.email || "",
      // Only ids, quantities and options are sent. The database looks up the real prices.
      p_items: data.items.map((i) => ({
        productId: i.productId,
        quantity: i.quantity,
        size: i.size ?? "",
        colour: i.colour ?? "",
      })),
      p_session_token_hash: await hashToken(data.sessionToken),
    });

    if (error || !conv) {
      throw new Error(error?.message || "Unable to start your conversation. Please try again.");
    }

    const total = Number(conv.total_ngn).toLocaleString("en-NG");
    const tgMsgId = await sendTelegramMessage(
      `🛍️ NEW ORDER #${conv.ref}\n` +
        `Customer: ${conv.customer_name}\n` +
        `Phone: ${conv.phone}\n` +
        (conv.email ? `Email: ${conv.email}\n` : "") +
        `Total: ₦${total}\n\n` +
        `Items:\n${conv.summary}\n` +
        `Use Reply on this message to answer the customer.`
    );
    await linkTelegram(conv.id, tgMsgId);

    return {
      id: conv.id as string,
      ref: conv.ref as string,
      topic: conv.topic as string,
      customer_name: conv.customer_name as string,
      total_ngn: conv.total_ngn as number,
    };
  });

export const sendCustomerMessage = createServerFn({ method: "POST" })
  .validator(
    z.object({
      conversationId: z.string().uuid(),
      sessionToken: z.string().min(10).max(200),
      body: z.string().trim().min(1).max(2000),
    })
  )
  .handler(async ({ data }) => {
    const client = await db();

    const { data: sent, error } = await client.rpc("send_customer_message", {
      p_conversation_id: data.conversationId,
      p_session_token_hash: await hashToken(data.sessionToken),
      p_body: data.body,
    });
    if (error || !sent) throw new Error(error?.message || "Failed to send message");

    const tgMsgId = await sendTelegramMessage(`💬 #${sent.ref} (${sent.customer_name}):\n${data.body}`);
    await linkTelegram(data.conversationId, tgMsgId);

    return { success: true };
  });

// POST on purpose, so the session token never appears in a web address.
export const getConversationHistory = createServerFn({ method: "POST" })
  .validator(
    z.object({
      conversationId: z.string().uuid(),
      sessionToken: z.string().min(10).max(200),
    })
  )
  .handler(async ({ data }) => {
    const client = await db();

    const { data: chat, error } = await client.rpc("get_order_chat", {
      p_conversation_id: data.conversationId,
      p_session_token_hash: await hashToken(data.sessionToken),
    });
    if (error || !chat) throw new Error("Not found");

    return chat as { conversation: any; messages: any[] };
  });
