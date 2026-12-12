import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

async function sendTelegramMessage(text: string, replyToMessageId?: number) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_OWNER_CHAT_ID;
  if (!token || !chatId) return null;

  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        reply_to_message_id: replyToMessageId,
      }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { ok: boolean; result?: { message_id: number } };
    return data.result?.message_id ?? null;
  } catch (err) {
    console.error("Telegram send error:", err);
    return null;
  }
}

export const createCheckoutOrder = createServerFn({ method: "POST" })
  .validator(
    z.object({
      customerName: z.string().min(1),
      phone: z.string().min(6),
      email: z.string().email().optional().or(z.literal("")),
      sessionToken: z.string().min(10),
      items: z.array(
        z.object({
          productId: z.string(),
          name: z.string(),
          quantity: z.number().int().positive(),
          priceNgn: z.number().int(),
          size: z.string().optional(),
          colour: z.string().optional(),
        })
      ),
    })
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const totalNgn = data.items.reduce((sum, item) => sum + item.priceNgn * item.quantity, 0);
    const ref = `AN-${Math.floor(1000 + Math.random() * 9000)}`;
    const topic = `chat_${ref}_${crypto.randomUUID().slice(0, 8)}`;

    const { data: conv, error: convError } = await supabaseAdmin
      .from("conversations")
      .insert({
        ref,
        token_hash: data.sessionToken,
        topic,
        customer_name: data.customerName,
        phone: data.phone,
        email: data.email || null,
        items: data.items,
        total_ngn: totalNgn,
      })
      .select("id, ref, topic, customer_name, phone, items, total_ngn, created_at")
      .single();

    if (convError || !conv) {
      throw new Error("Unable to create checkout conversation");
    }

    const itemLines = data.items
      .map(
        (it) =>
          `• ${it.quantity}x ${it.name}${it.size ? ` (${it.size})` : ""}${it.colour ? ` [${it.colour}]` : ""} — ₦${(it.priceNgn * it.quantity).toLocaleString()}`
      )
      .join("\n");

    const welcomeGreeting =
      `Welcome to House of Annyflora, ${data.customerName}.\n\n` +
      `We have received your order reservation #${conv.ref} (Total: ₦${totalNgn.toLocaleString()}).\n` +
      `Our concierge will confirm your delivery address and payment details with you right here.`;

    await supabaseAdmin.from("messages").insert({
      conversation_id: conv.id,
      sender: "house",
      body: welcomeGreeting,
    });

    const telegramText =
      `🛍️ NEW ORDER #${conv.ref}\n` +
      `Customer: ${data.customerName}\n` +
      `Phone: ${data.phone}\n` +
      (data.email ? `Email: ${data.email}\n` : "") +
      `Total: ₦${totalNgn.toLocaleString()}\n\n` +
      `Items:\n${itemLines}\n\n` +
      `Reply to this message in Telegram to answer the customer on-site!`;

    const tgMsgId = await sendTelegramMessage(telegramText);

    if (tgMsgId) {
      await supabaseAdmin.from("messages").insert({
        conversation_id: conv.id,
        sender: "system",
        body: `Order notification delivered to the House on Telegram.`,
        telegram_message_id: tgMsgId,
      });
    }

    return conv;
  });

export const sendCustomerMessage = createServerFn({ method: "POST" })
  .validator(
    z.object({
      conversationId: z.string().uuid(),
      sessionToken: z.string(),
      body: z.string().min(1).max(2000),
    })
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: conv } = await supabaseAdmin
      .from("conversations")
      .select("id, ref, customer_name, token_hash")
      .eq("id", data.conversationId)
      .single();

    if (!conv || conv.token_hash !== data.sessionToken) {
      throw new Error("Unauthorized conversation access");
    }

    const { data: msg, error: msgErr } = await supabaseAdmin
      .from("messages")
      .insert({
        conversation_id: conv.id,
        sender: "customer",
        body: data.body,
      })
      .select("id, created_at")
      .single();

    if (msgErr) throw new Error("Failed to send message");

    const textToTelegram = `💬 #${conv.ref} (${conv.customer_name}):\n${data.body}`;
    const tgMsgId = await sendTelegramMessage(textToTelegram);

    if (tgMsgId && msg) {
      await supabaseAdmin
        .from("messages")
        .update({ telegram_message_id: tgMsgId })
        .eq("id", msg.id);
    }

    return { success: true };
  });

export const getConversationHistory = createServerFn({ method: "GET" })
  .validator(
    z.object({
      conversationId: z.string().uuid(),
      sessionToken: z.string(),
    })
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: conv } = await supabaseAdmin
      .from("conversations")
      .select("id, ref, topic, customer_name, phone, items, total_ngn, created_at, token_hash")
      .eq("id", data.conversationId)
      .single();

    if (!conv || conv.token_hash !== data.sessionToken) {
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
