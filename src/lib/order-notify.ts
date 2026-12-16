// Messages sent to the owner's Telegram. Plain text, no formatting tricks.

const naira = (n: number | string) => "₦" + Number(n).toLocaleString("en-NG");

export async function notifyOwner(text: string): Promise<number | null> {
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

export function itemLines(items: any[]): string {
  return (items ?? [])
    .map((l) => `• ${l.quantity}x ${l.name}${l.size ? ` (${l.size})` : ""}${l.colour ? ` [${l.colour}]` : ""} — ${naira(l.priceNgn * l.quantity)}`)
    .join("\n");
}

const payLine = (o: any) => `💳 Paystack ref: ${o.reference}${o.paystack_id ? ` · Transaction ID: ${o.paystack_id}` : ""}${o.channel ? ` · ${o.channel}` : ""}`;

/** Sent the moment Paystack confirms the money. */
export function paidNotice(o: any): string {
  return (
    `💰 PAYMENT CONFIRMED — ${o.reference}\n` +
    `Total: ${naira(o.total_ngn)}\n` +
    `Email: ${o.email}\n\n` +
    `Items:\n${itemLines(o.items)}\n\n` +
    `${payLine(o)}\n\n` +
    `The customer is now filling in delivery details. You'll get a second message when they're done.`
  );
}

/** Sent when the customer has finished the delivery details form. */
export function orderNotice(o: any): string {
  return (
    `✅ NEW ORDER — ${o.reference}\n\n` +
    `Items:\n${itemLines(o.items)}\n` +
    `Total paid: ${naira(o.total_ngn)}\n\n` +
    `👤 ${o.full_name}\n` +
    `📧 ${o.email}\n` +
    `📞 ${o.phone}\n` +
    `📍 ${o.address}, ${o.city}\n` +
    (o.notes ? `📝 ${o.notes}\n` : "") +
    `\n${payLine(o)}`
  );
}

export function mismatchNotice(o: any): string {
  return (
    `⚠️ PAYMENT NEEDS A MANUAL CHECK — ${o.reference}\n` +
    `The amount Paystack received doesn't match the order total (${naira(o.total_ngn)}).\n` +
    `Email: ${o.email}\n${payLine(o)}\n` +
    `Please check this in your Paystack dashboard before sending anything.`
  );
}
