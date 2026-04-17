import { NextRequest, NextResponse } from "next/server";

/**
 * POST /api/alerts/whatsapp-test
 *
 * Sends a test message to verify WhatsApp (Twilio) configuration.
 * Body: { phoneNumber }
 */
export async function POST(req: NextRequest) {
  try {
    const { phoneNumber } = await req.json() as { phoneNumber: string };

    if (!phoneNumber) {
      return NextResponse.json({ error: "Phone number required" }, { status: 400 });
    }

    const accountSid = process.env.TWILIO_ACCOUNT_SID;
    const authToken  = process.env.TWILIO_AUTH_TOKEN;
    const fromNumber = process.env.TWILIO_WHATSAPP_FROM;

    if (!accountSid || !authToken || !fromNumber) {
      return NextResponse.json({ error: "WhatsApp (Twilio) not configured on server. Add TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_WHATSAPP_FROM to .env.local" }, { status: 500 });
    }

    const toNumber = `whatsapp:${phoneNumber}`;
    const body = "\u{2705} *ThiranAlgo Connected!*\n\nYour WhatsApp alerts are configured successfully. You'll receive trade entries, exits, P&L alerts, and risk warnings here.";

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

    if (!data.code) {
      return NextResponse.json({ success: true, sid: data.sid });
    } else {
      return NextResponse.json({ error: data.message ?? "Failed to send" }, { status: 400 });
    }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Internal error";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
