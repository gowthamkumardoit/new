import { NextRequest, NextResponse } from "next/server";

/**
 * POST /api/telegram/post-call
 *
 * Posts a formatted trade call to a Telegram channel/group.
 * Body: { botToken, chatId, call: { segment, callType, instrument, direction,
 *         entryPrice, entryRangeHigh, targets, stopLoss, rationale, riskReward, validity, notes } }
 *
 * Returns: { success, messageId }
 */
export async function POST(req: NextRequest) {
  try {
    const { botToken, chatId, call } = await req.json();

    if (!botToken || !chatId || !call) {
      return NextResponse.json({ error: "botToken, chatId and call required" }, { status: 400 });
    }

    const text = formatCallMessage(call);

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

function formatCallMessage(call: {
  segment: string; callType: string; instrument: string; direction: string;
  entryPrice: number; entryRangeHigh: number | null;
  targets: number[]; stopLoss: number;
  rationale: string; riskReward: string; validity: string; notes: string;
}): string {
  const isBuy = call.direction === "BUY";
  const arrow = isBuy ? "\u{1F7E2}" : "\u{1F534}"; // green/red circle
  const dir   = isBuy ? "BUY" : "SELL";

  const segLabel  = call.segment === "options" ? "OPTIONS" : call.segment === "futures" ? "FUTURES" : "EQUITY";
  const typeLabel = call.callType.toUpperCase().replace("BTST", "BTST").replace("_", " ");

  let entry = `\u{20B9}${call.entryPrice}`;
  if (call.entryRangeHigh) entry += ` - \u{20B9}${call.entryRangeHigh}`;

  const targetLines = call.targets.map((t, i) =>
    `   T${i + 1}: \u{20B9}${t}`
  ).join("\n");

  const lines = [
    `${arrow} <b>${dir} ${call.instrument}</b>`,
    ``,
    `\u{1F4CB} <b>Segment:</b> ${segLabel}`,
    `\u{23F0} <b>Type:</b> ${typeLabel}`,
    ``,
    `\u{1F4B0} <b>Entry:</b> ${entry}`,
    ``,
    `\u{1F3AF} <b>Targets:</b>`,
    targetLines,
    ``,
    `\u{1F6D1} <b>Stop Loss:</b> \u{20B9}${call.stopLoss}`,
  ];

  if (call.riskReward) lines.push(`\u{2696} <b>R:R:</b> ${call.riskReward}`);
  if (call.validity)   lines.push(`\u{1F4C5} <b>Validity:</b> ${call.validity}`);
  if (call.rationale)  lines.push(``, `\u{1F4DD} <b>Rationale:</b> ${call.rationale}`);
  if (call.notes)      lines.push(``, `\u{1F4AC} ${call.notes}`);

  lines.push(``, `\u{2B50} <i>ThiranAlgo</i> | ${new Date().toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}`);

  return lines.join("\n");
}
