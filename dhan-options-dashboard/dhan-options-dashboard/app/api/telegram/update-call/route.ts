import { NextRequest, NextResponse } from "next/server";

/**
 * POST /api/telegram/update-call
 *
 * Sends an update message for an existing trade call (target hit, SL hit, exit, trail SL).
 * Body: { botToken, chatId, update: { instrument, direction, status, exitPrice, targetsHit, exitReason, pnlPercent } }
 */
export async function POST(req: NextRequest) {
  try {
    const { botToken, chatId, update } = await req.json();

    if (!botToken || !chatId || !update) {
      return NextResponse.json({ error: "botToken, chatId and update required" }, { status: 400 });
    }

    const text = formatUpdateMessage(update);

    const res = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        parse_mode: "HTML",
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

function formatUpdateMessage(u: {
  instrument: string; direction: string; status: string;
  exitPrice: number | null; targetsHit: number[]; exitReason: string; pnlPercent: number | null;
}): string {
  const statusMap: Record<string, { emoji: string; label: string }> = {
    target_hit: { emoji: "\u{1F3AF}", label: "TARGET HIT" },
    sl_hit:     { emoji: "\u{1F6D1}", label: "STOP LOSS HIT" },
    partial:    { emoji: "\u{26A1}",  label: "PARTIAL BOOK" },
    closed:     { emoji: "\u{2705}",  label: "CLOSED" },
    cancelled:  { emoji: "\u{274C}",  label: "CANCELLED" },
  };

  const s = statusMap[u.status] ?? { emoji: "\u{1F514}", label: "UPDATE" };
  const pnl = u.pnlPercent !== null ? `${u.pnlPercent > 0 ? "+" : ""}${u.pnlPercent.toFixed(1)}%` : "";

  const lines = [
    `${s.emoji} <b>${s.label} — ${u.instrument}</b>`,
    ``,
  ];

  if (u.exitPrice) lines.push(`\u{1F4B0} <b>Exit Price:</b> \u{20B9}${u.exitPrice}`);
  if (pnl) lines.push(`\u{1F4C8} <b>P&L:</b> ${pnl}`);
  if (u.targetsHit?.length > 0) lines.push(`\u{1F3AF} <b>Targets Hit:</b> ${u.targetsHit.map(t => `T${t}`).join(", ")}`);
  if (u.exitReason) lines.push(``, `\u{1F4DD} ${u.exitReason}`);

  lines.push(``, `\u{2B50} <i>ThiranAlgo</i> | ${new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}`);

  return lines.join("\n");
}
