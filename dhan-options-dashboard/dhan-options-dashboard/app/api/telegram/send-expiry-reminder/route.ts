import { NextRequest, NextResponse } from "next/server";

/**
 * POST /api/telegram/send-expiry-reminder
 *
 * Sends a subscription expiry/renewal reminder to a member via Telegram DM.
 * Body: { botToken, telegramId, memberName, plan, endDate, channelName, paymentLink? }
 */
export async function POST(req: NextRequest) {
  try {
    const { botToken, telegramId, memberName, plan, endDate, channelName, paymentLink } =
      await req.json() as {
        botToken: string; telegramId: string; memberName: string;
        plan: string; endDate: string; channelName: string; paymentLink?: string;
      };

    if (!botToken || !telegramId) {
      return NextResponse.json({ error: "botToken and telegramId required" }, { status: 400 });
    }

    const planLabels: Record<string, string> = {
      monthly: "Monthly", "3months": "3 Months", "6months": "6 Months",
      yearly: "Yearly", lifetime: "Lifetime", free_trial: "Free Trial",
    };

    const isExpired = new Date(endDate) < new Date();
    const daysLeft  = Math.ceil((new Date(endDate).getTime() - Date.now()) / 86400000);

    let text: string;

    if (isExpired) {
      text = [
        `\u{1F534} <b>Subscription Expired</b>`,
        ``,
        `Hi ${memberName},`,
        ``,
        `Your <b>${planLabels[plan] ?? plan}</b> subscription to <b>${channelName}</b> expired on <b>${new Date(endDate).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}</b>.`,
        ``,
        `To continue receiving premium trade calls, please renew your subscription.`,
        paymentLink ? `\n\u{1F4B3} <b>Renew now:</b> ${paymentLink}` : "",
        ``,
        `If you've already paid, please share the screenshot with the admin.`,
        ``,
        `\u{2B50} <i>ThiranAlgo</i>`,
      ].filter(Boolean).join("\n");
    } else if (daysLeft <= 3) {
      text = [
        `\u{26A0} <b>Subscription Expiring Soon!</b>`,
        ``,
        `Hi ${memberName},`,
        ``,
        `Your <b>${planLabels[plan] ?? plan}</b> subscription to <b>${channelName}</b> expires in <b>${daysLeft} day${daysLeft !== 1 ? "s" : ""}</b> (${new Date(endDate).toLocaleDateString("en-IN", { day: "numeric", month: "long" })}).`,
        ``,
        `Renew now to avoid any interruption in trade calls.`,
        paymentLink ? `\n\u{1F4B3} <b>Renew:</b> ${paymentLink}` : "",
        ``,
        `\u{2B50} <i>ThiranAlgo</i>`,
      ].filter(Boolean).join("\n");
    } else {
      text = [
        `\u{1F4CB} <b>Subscription Reminder</b>`,
        ``,
        `Hi ${memberName},`,
        ``,
        `Your <b>${planLabels[plan] ?? plan}</b> subscription to <b>${channelName}</b> is valid until <b>${new Date(endDate).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}</b> (${daysLeft} days remaining).`,
        ``,
        `\u{2B50} <i>ThiranAlgo</i>`,
      ].join("\n");
    }

    const res = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: telegramId,
        text,
        parse_mode: "HTML",
        disable_web_page_preview: true,
      }),
    });

    const data = await res.json();
    if (data.ok) {
      return NextResponse.json({ success: true, messageId: data.result?.message_id, isExpired, daysLeft });
    }
    return NextResponse.json({ error: data.description ?? "Failed to send" }, { status: 400 });
  } catch (err: unknown) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Internal error" }, { status: 500 });
  }
}
