import { NextRequest, NextResponse } from "next/server";

/**
 * POST /api/alerts/telegram-test
 *
 * Sends a test message to verify the Telegram bot + chat ID configuration.
 * Body: { botToken, chatId }
 */
export async function POST(req: NextRequest) {
  try {
    const { botToken, chatId } = await req.json() as { botToken: string; chatId: string };

    if (!botToken || !chatId) {
      return NextResponse.json({ error: "Bot token and chat ID required" }, { status: 400 });
    }

    const token = botToken || process.env.TELEGRAM_BOT_TOKEN;
    const text  = "\u{2705} <b>ThiranAlgo Connected!</b>\n\nYour Telegram alerts are configured successfully. You'll receive trade entries, exits, P&L alerts, and risk warnings here.\n\n<i>Send /help for commands.</i>";

    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        parse_mode: "HTML",
      }),
    });

    const data = await res.json();

    if (data.ok) {
      return NextResponse.json({ success: true, messageId: data.result?.message_id });
    } else {
      return NextResponse.json({ error: data.description ?? "Failed to send" }, { status: 400 });
    }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Internal error";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
