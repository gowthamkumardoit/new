import { NextRequest, NextResponse } from "next/server";
import { adminFirestore } from "@/lib/firebase-admin";

export const dynamic = "force-dynamic";

interface SendAlertBody {
  userId:  string;
  title:   string;
  message: string;
  type:    "trade" | "pnl" | "risk" | "signal" | "system";
}

/**
 * POST /api/alerts/send
 *
 * Sends an alert to the user's configured channels (Telegram, WhatsApp).
 * Called internally by trade execution, risk engine, etc.
 */
export async function POST(req: NextRequest) {
  try {
    const { userId, title, message, type } = await req.json() as SendAlertBody;

    if (!userId || !message) {
      return NextResponse.json({ error: "userId and message required" }, { status: 400 });
    }

    // Fetch user's alert preferences
    const prefsSnap = await adminFirestore.collection("alert_preferences").doc(userId).get();
    const prefs = prefsSnap.data() ?? {};

    const results: { channel: string; success: boolean; error?: string }[] = [];

    // ── Telegram ─────────────────────────────────────────────────────────
    if (prefs.telegramEnabled && prefs.telegramChatId) {
      const botToken = prefs.telegramBotToken || process.env.TELEGRAM_BOT_TOKEN;
      if (botToken) {
        try {
          const text = formatTelegramMessage(title, message, type);
          const res = await fetch(
            `https://api.telegram.org/bot${botToken}/sendMessage`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                chat_id:    prefs.telegramChatId,
                text,
                parse_mode: "HTML",
                disable_web_page_preview: true,
              }),
            }
          );
          const data = await res.json();
          results.push({
            channel: "telegram",
            success: data.ok === true,
            error: data.ok ? undefined : data.description,
          });
        } catch (err: unknown) {
          results.push({
            channel: "telegram",
            success: false,
            error: err instanceof Error ? err.message : "Telegram send failed",
          });
        }
      }
    }

    // ── WhatsApp (via Twilio) ────────────────────────────────────────────
    if (prefs.whatsappEnabled && prefs.whatsappNumber) {
      const accountSid = process.env.TWILIO_ACCOUNT_SID;
      const authToken  = process.env.TWILIO_AUTH_TOKEN;
      const fromNumber = process.env.TWILIO_WHATSAPP_FROM; // e.g. "whatsapp:+14155238886"

      if (accountSid && authToken && fromNumber) {
        try {
          const toNumber = `whatsapp:${prefs.whatsappNumber}`;
          const body = formatWhatsAppMessage(title, message, type);

          const res = await fetch(
            `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`,
            {
              method: "POST",
              headers: {
                "Content-Type": "application/x-www-form-urlencoded",
                "Authorization": "Basic " + btoa(`${accountSid}:${authToken}`),
              },
              body: new URLSearchParams({ From: fromNumber, To: toNumber, Body: body }),
            }
          );
          const data = await res.json();
          results.push({
            channel: "whatsapp",
            success: !data.code,
            error: data.code ? data.message : undefined,
          });
        } catch (err: unknown) {
          results.push({
            channel: "whatsapp",
            success: false,
            error: err instanceof Error ? err.message : "WhatsApp send failed",
          });
        }
      }
    }

    return NextResponse.json({ sent: results });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Internal error";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

// ── Message formatters ───────────────────────────────────────────────────────

function getEmoji(type: string) {
  switch (type) {
    case "trade":  return "\u{1F4C8}"; // chart
    case "pnl":    return "\u{1F4B0}"; // money bag
    case "risk":   return "\u{26A0}";  // warning
    case "signal": return "\u{26A1}";  // lightning
    case "system": return "\u{2699}";  // gear
    default:       return "\u{1F514}"; // bell
  }
}

function formatTelegramMessage(title: string, message: string, type: string): string {
  const emoji = getEmoji(type);
  return `${emoji} <b>${escapeHtml(title)}</b>\n\n${escapeHtml(message)}\n\n<i>ThiranAlgo</i>`;
}

function formatWhatsAppMessage(title: string, message: string, type: string): string {
  const emoji = getEmoji(type);
  return `${emoji} *${title}*\n\n${message}\n\n_ThiranAlgo_`;
}

function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
