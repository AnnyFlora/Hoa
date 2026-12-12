import { createFileRoute } from "@tanstack/react-router";

function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function tellOwner(text: string) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_OWNER_CHAT_ID;
  if (!token || !chatId) return;
  try {
    await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text }),
    });
  } catch (err) {
    console.error("Telegram notice error:", err);
  }
}

export const Route = createFileRoute("/api/public/telegram-webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const webhookSecret = process.env.TELEGRAM_WEBHOOK_SECRET;
        const ownerChatId = process.env.TELEGRAM_OWNER_CHAT_ID;

        // Fail closed: without both settings nobody can post replies.
        if (!webhookSecret || !ownerChatId) {
          return new Response("Not configured", { status: 503 });
        }

        const secretHeader = request.headers.get("x-telegram-bot-api-secret-token") ?? "";
        if (!safeEqual(secretHeader, webhookSecret)) {
          return new Response("Unauthorized", { status: 401 });
        }

        try {
          const update = (await request.json()) as any;
          const msg = update?.message;
          if (!msg || typeof msg.text !== "string") {
            return new Response("OK", { status: 200 });
          }

          // Only the owner's chat may answer customers.
          if (String(msg.chat?.id) !== String(ownerChatId)) {
            return new Response("OK", { status: 200 });
          }

          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

          const replyTo = msg.reply_to_message?.message_id;
          let text: string = msg.text;
          let convId: string | null = null;

          if (replyTo) {
            const { data: matched } = await supabaseAdmin
              .from("messages")
              .select("conversation_id")
              .eq("telegram_message_id", replyTo)
              .limit(1)
              .maybeSingle();
            if (matched) convId = matched.conversation_id;
          }

          // Fallback: the owner typed the order reference, e.g. "#AN-1234 your order is ready".
          if (!convId) {
            const tag = text.match(/#(AN-\d{4})/i);
            if (tag) {
              const { data: conv } = await supabaseAdmin
                .from("conversations")
                .select("id")
                .eq("ref", tag[1].toUpperCase())
                .maybeSingle();
              if (conv) {
                convId = conv.id;
                text = text.replace(tag[0], "").trim();
              }
            }
          }

          if (!convId) {
            await tellOwner(
              "Couldn't tell which customer that was for. Use Reply on the customer's message, or start your text with their order number, e.g. #AN-1234."
            );
            return new Response("OK", { status: 200 });
          }

          if (!text) return new Response("OK", { status: 200 });

          await supabaseAdmin.from("messages").insert({
            conversation_id: convId,
            sender: "house",
            body: text.slice(0, 2000),
            telegram_message_id: msg.message_id,
          });

          return new Response("OK", { status: 200 });
        } catch (err) {
          console.error("Webhook processing error:", err);
          return new Response("Internal Error", { status: 500 });
        }
      },
    },
  },
});
