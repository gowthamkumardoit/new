import { NextRequest, NextResponse } from "next/server";

/**
 * POST /api/telegram/setup-webhook
 *
 * Registers the webhook URL with Telegram Bot API so the bot
 * receives updates when members join/leave.
 *
 * Body: { botToken, webhookUrl }
 *
 * Also enables chat_member updates which are OFF by default.
 */
export async function POST(req: NextRequest) {
  try {
    const { botToken, webhookUrl } = await req.json();

    if (!botToken || !webhookUrl) {
      return NextResponse.json({ error: "botToken and webhookUrl required" }, { status: 400 });
    }

    // Set webhook with allowed_updates to capture join/leave events
    const res = await fetch(`https://api.telegram.org/bot${botToken}/setWebhook`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        url: webhookUrl,
        allowed_updates: ["chat_member", "my_chat_member", "message", "channel_post"],
        drop_pending_updates: false,
      }),
    });

    const data = await res.json();

    if (data.ok) {
      return NextResponse.json({ success: true, description: data.description });
    }
    return NextResponse.json({ error: data.description ?? "Failed to set webhook" }, { status: 400 });
  } catch (err: unknown) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Internal error" }, { status: 500 });
  }
}
