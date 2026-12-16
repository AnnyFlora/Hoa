import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

// Support chat. All database work goes through secure database functions, with the public key only.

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

async function telegram(method: "sendMessage" | "sendPhoto", payload: Record<string, unknown>): Promise<number | null> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_OWNER_CHAT_ID;
  if (!token || !chatId) return null;
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, ...payload }),
    });
    if (!res.ok) {
      console.error(`Telegram ${method} failed:`, res.status, await res.text());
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

function photoUrl(path: string) {
  const base = (import.meta.env.VITE_SUPABASE_URL as string | undefined) || process.env.SUPABASE_URL || "";
  return `${base}/storage/v1/object/public/chat-attachments/${path}`;
}

export const startSupportChat = createServerFn({ method: "POST" })
  .validator(
    z.object({
      customerName: z.string().trim().min(1).max(120),
      phone: z.string().trim().min(6).max(30),
      orderRef: z.string().trim().max(40).optional(),
      sessionToken: z.string().min(10).max(200),
    })
  )
  .handler(async ({ data }) => {
    const client = await db();
    const { data: conv, error } = await client.rpc("start_support_chat", {
      p_customer_name: data.customerName,
      p_phone: data.phone,
      p_order_ref: data.orderRef || "",
      p_session_token_hash: await hashToken(data.sessionToken),
    });
    if (error || !conv) throw new Error(error?.message || "Unable to start the chat. Please try again.");

    const tgId = await telegram("sendMessage", {
      text:
        `🆘 SUPPORT CHAT #${conv.ref}\n` +
        `Customer: ${conv.customer_name}\n` +
        `Phone: ${conv.phone}\n` +
        (conv.order_ref ? `About order: ${conv.order_ref}\n` : "") +
        `\nUse Reply on this message to answer the customer.`,
    });
    await linkTelegram(conv.id, tgId);

    return { id: conv.id as string, ref: conv.ref as string, topic: conv.topic as string, customer_name: conv.customer_name as string };
  });

export const sendCustomerMessage = createServerFn({ method: "POST" })
  .validator(
    z
      .object({
        conversationId: z.string().uuid(),
        sessionToken: z.string().min(10).max(200),
        body: z.string().trim().max(2000),
        attachmentPath: z.string().max(120).optional(),
      })
      .refine((d) => d.body.length > 0 || !!d.attachmentPath, "Write a message or add a photo.")
  )
  .handler(async ({ data }) => {
    const client = await db();
    const { data: sent, error } = await client.rpc("send_customer_message", {
      p_conversation_id: data.conversationId,
      p_session_token_hash: await hashToken(data.sessionToken),
      p_body: data.body,
      p_attachment_path: data.attachmentPath ?? null,
    });
    if (error || !sent) throw new Error(error?.message || "Failed to send message");

    const head = `💬 #${sent.ref} (${sent.customer_name}):`;
    const tgId = data.attachmentPath
      ? await telegram("sendPhoto", { photo: photoUrl(data.attachmentPath), caption: `${head}\n${data.body}`.slice(0, 1000) })
      : await telegram("sendMessage", { text: `${head}\n${data.body}` });
    await linkTelegram(data.conversationId, tgId);

    return { success: true };
  });

// POST on purpose, so the session token never appears in a web address.
export const getConversationHistory = createServerFn({ method: "POST" })
  .validator(z.object({ conversationId: z.string().uuid(), sessionToken: z.string().min(10).max(200) }))
  .handler(async ({ data }) => {
    const client = await db();
    const { data: chat, error } = await client.rpc("get_order_chat", {
      p_conversation_id: data.conversationId,
      p_session_token_hash: await hashToken(data.sessionToken),
    });
    if (error || !chat) throw new Error("Not found");
    return chat as { conversation: any; messages: any[] };
  });
