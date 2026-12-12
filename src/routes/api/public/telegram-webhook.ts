import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/telegram-webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const webhookSecret = process.env.TELEGRAM_WEBHOOK_SECRET;
        const secretHeader = request.headers.get("x-telegram-bot-api-secret-token");

        if (webhookSecret && secretHeader !== webhookSecret) {
          return new Response("Unauthorized", { status: 401 });
        }

        try {
          const update = (await request.json()) as any;
          const msg = update?.message;
          if (!msg || !msg.text) {
            return new Response("OK", { status: 200 });
          }

          const replyTo = msg.reply_to_message?.message_id;
          const text: string = msg.text;

          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

          let convId: string | null = null;

          if (replyTo) {
            const { data: matchedMsg } = await supabaseAdmin
              .from("messages")
              .select("conversation_id")
              .eq("telegram_message_id", replyTo)
              .limit(1)
              .maybeSingle();

            if (matchedMsg) {
              convId = matchedMsg.conversation_id;
            }
          }

          if (!convId) {
            const match = text.match(/#AN-\d{4}/i);
            if (match && match[0]) {
              const cleanRef = match[0].replace("#", "").toUpperCase();
              const { data: conv } = await supabaseAdmin
                .from("conversations")
                .select("id")
                .eq("ref", cleanRef)
                .maybeSingle();

              if (conv) convId = conv.id;
            }
          }

          if (convId) {
            await supabaseAdmin.from("messages").insert({
              conversation_id: convId,
              sender: "house",
              body: text,
              telegram_message_id: msg.message_id,
            });
          }

          return new Response("OK", { status: 200 });
        } catch (err) {
          console.error("Webhook processing error:", err);
          return new Response("Internal Error", { status: 500 });
        }
      },
    },
  },
});
