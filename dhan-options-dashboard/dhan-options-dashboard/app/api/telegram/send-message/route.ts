import { NextRequest, NextResponse } from "next/server";

/**
 * POST /api/telegram/send-message
 *
 * Sends a custom message to a specific Telegram user or channel.
 * Body: { botToken, chatId, message, parseMode? }
 *
 * Use cases:
 *  - Admin broadcast to channel
 *  - Direct message to a member (using their telegramId as chatId)
 *  - Expiry reminders
 *  - Payment follow-ups
 */
export async function POST(req: NextRequest) {
  try {
    const { botToken, chatId, message, parseMode = "HTML" } = await req.json();

    if (!botToken || !chatId || !message) {
      return NextResponse.json({ error: "botToken, chatId and message required" }, { status: 400 });
    }

    const res = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text: message,
        parse_mode: parseMode,
        disable_web_page_preview: true,
      }),
    });

    const data = await res.json();
    if (data.ok) {
      return NextResponse.json({ success: true, messageId: data.result?.message_id });
    }
    return NextResponse.json({ error: data.description ?? "Failed to send" }, { status: 400 });
  } catch (err: unknown) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Internal error" }, { status: 500 });
  }
}
