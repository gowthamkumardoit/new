import { NextRequest, NextResponse } from "next/server";

/**
 * POST /api/telegram/channel-info
 *
 * Fetches channel info and member list from Telegram Bot API.
 * Body: { botToken, chatId }
 *
 * Returns: { chat, memberCount, administrators }
 * Note: Full member list is only available for groups < 200 members via getChatMembersCount.
 *       For channels, we can get admin list + member count.
 */
export async function POST(req: NextRequest) {
  try {
    const { botToken, chatId } = await req.json();

    if (!botToken || !chatId) {
      return NextResponse.json({ error: "botToken and chatId required" }, { status: 400 });
    }

    // Fetch chat details
    const chatRes = await fetch(`https://api.telegram.org/bot${botToken}/getChat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId }),
    });
    const chatData = await chatRes.json();

    if (!chatData.ok) {
      return NextResponse.json({ error: chatData.description ?? "Failed to get chat info" }, { status: 400 });
    }

    // Fetch member count
    const countRes = await fetch(`https://api.telegram.org/bot${botToken}/getChatMemberCount`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId }),
    });
    const countData = await countRes.json();

    // Fetch administrators
    let administrators: {
      id: number; firstName: string; lastName?: string;
      username?: string; status: string; joinDate?: string;
    }[] = [];

    try {
      const adminRes = await fetch(`https://api.telegram.org/bot${botToken}/getChatAdministrators`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chat_id: chatId }),
      });
      const adminData = await adminRes.json();
      if (adminData.ok) {
        administrators = adminData.result.map((m: {
          user: { id: number; first_name: string; last_name?: string; username?: string };
          status: string; custom_title?: string;
        }) => ({
          id:        m.user.id,
          firstName: m.user.first_name,
          lastName:  m.user.last_name ?? "",
          username:  m.user.username ?? "",
          status:    m.status,
          title:     m.custom_title ?? "",
        }));
      }
    } catch {
      // Non-critical — some chat types don't support this
    }

    const chat = chatData.result;

    return NextResponse.json({
      chat: {
        id:          chat.id,
        title:       chat.title ?? chat.first_name ?? "Unknown",
        type:        chat.type,  // "group", "supergroup", "channel", "private"
        username:    chat.username ?? null,
        description: chat.description ?? "",
        photo:       chat.photo?.big_file_id ?? null,
        inviteLink:  chat.invite_link ?? null,
      },
      memberCount: countData.ok ? countData.result : 0,
      administrators,
    });
  } catch (err: unknown) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Internal error" }, { status: 500 });
  }
}
