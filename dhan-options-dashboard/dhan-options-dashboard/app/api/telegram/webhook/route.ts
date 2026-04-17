import { NextRequest, NextResponse } from "next/server";
import admin from "@/lib/firebase-admin";

const adminFirestore = admin.firestore();

/**
 * POST /api/telegram/webhook
 *
 * Telegram sends updates here when:
 *  - A user joins the channel/group (chat_member / new_chat_members)
 *  - A user leaves the channel/group
 *  - A user sends /start to the bot (for DM capability)
 *
 * Setup: Call this URL to register the webhook with Telegram:
 *   https://api.telegram.org/bot<TOKEN>/setWebhook?url=https://yourdomain.com/api/telegram/webhook
 */
export async function POST(req: NextRequest) {
  try {
    const update = await req.json();

    // ── 1. Handle chat_member updates (join/leave channel) ────────────
    const chatMember = update.chat_member ?? update.my_chat_member;
    if (chatMember) {
      const chat      = chatMember.chat;
      const newMember = chatMember.new_chat_member;
      const user      = newMember?.user;

      if (!user || !chat) return NextResponse.json({ ok: true });

      const chatId    = String(chat.id);
      const userId    = String(user.id);
      const status    = newMember.status; // "member", "administrator", "creator", "left", "kicked"
      const displayName = `${user.first_name ?? ""} ${user.last_name ?? ""}`.trim();
      const username  = user.username ?? "";

      // Find which channel this chatId belongs to
      const channelsSnap = await adminFirestore
        .collection("telegram_channels")
        .where("chatId", "==", chatId)
        .get();

      if (channelsSnap.empty) {
        // Also try with negative prefix for supergroups
        const altSnap = await adminFirestore
          .collection("telegram_channels")
          .where("chatId", "==", `-100${chatId.replace("-100", "")}`)
          .get();
        if (altSnap.empty) return NextResponse.json({ ok: true });
        // Use alt
        await processJoinLeave(altSnap.docs[0], userId, displayName, username, status);
      } else {
        await processJoinLeave(channelsSnap.docs[0], userId, displayName, username, status);
      }

      return NextResponse.json({ ok: true });
    }

    // ── 2. Handle new_chat_members (group join event) ─────────────────
    const message = update.message ?? update.channel_post;
    if (message?.new_chat_members) {
      const chatId = String(message.chat.id);
      const channelsSnap = await adminFirestore
        .collection("telegram_channels")
        .where("chatId", "==", chatId)
        .get();

      if (!channelsSnap.empty) {
        const channelDoc = channelsSnap.docs[0];
        for (const user of message.new_chat_members) {
          const displayName = `${user.first_name ?? ""} ${user.last_name ?? ""}`.trim();
          await processJoinLeave(channelDoc, String(user.id), displayName, user.username ?? "", "member");
        }
      }

      return NextResponse.json({ ok: true });
    }

    // ── 3. Handle left_chat_member ────────────────────────────────────
    if (message?.left_chat_member) {
      const chatId = String(message.chat.id);
      const user   = message.left_chat_member;
      const channelsSnap = await adminFirestore
        .collection("telegram_channels")
        .where("chatId", "==", chatId)
        .get();

      if (!channelsSnap.empty) {
        await processJoinLeave(channelsSnap.docs[0], String(user.id), "", user.username ?? "", "left");
      }

      return NextResponse.json({ ok: true });
    }

    // ── 4. Handle /start command (enables DM) ─────────────────────────
    if (message?.text === "/start" && message?.chat?.type === "private") {
      const user = message.from;
      console.log(`[Webhook] User started bot: ${user.first_name} (${user.id}) @${user.username ?? "no-username"}`);
      // We could auto-register them, but for now just acknowledge
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[Telegram Webhook] Error:", err);
    return NextResponse.json({ ok: true }); // Always return 200 to Telegram
  }
}

// ── Process join/leave ───────────────────────────────────────────────────────

async function processJoinLeave(
  channelDoc: FirebaseFirestore.QueryDocumentSnapshot,
  telegramId: string,
  displayName: string,
  username: string,
  status: string,
) {
  const channelId    = channelDoc.id;
  const channelData  = channelDoc.data();
  const channelOwner = channelData.userId;

  // Check if member already exists
  const existingSnap = await adminFirestore
    .collection("channel_members")
    .where("channelId", "==", channelId)
    .where("telegramId", "==", telegramId)
    .get();

  if (status === "left" || status === "kicked") {
    // Mark as left but don't delete (preserve subscription data)
    if (!existingSnap.empty) {
      await existingSnap.docs[0].ref.update({
        notes: `Left channel on ${new Date().toISOString().slice(0, 10)}`,
      });
    }
    console.log(`[Webhook] ${displayName} left channel ${channelData.name}`);
    return;
  }

  if (existingSnap.empty) {
    // New member — auto-add to Firestore
    const today = new Date().toISOString().slice(0, 10);
    await adminFirestore.collection("channel_members").add({
      channelId,
      userId:         channelOwner,
      telegramId,
      displayName:    displayName || "Unknown",
      username:       username || "",
      phone:          "",
      plan:           "free_trial",
      amount:         0,
      startDate:      today,
      endDate:        today, // No subscription yet — admin assigns later
      subStatus:      "active",
      autoRemind:     true,
      notes:          `Auto-joined via Telegram on ${today}`,
      addedAt:        admin.firestore.FieldValue.serverTimestamp(),
      lastRemindedAt: null,
    });
    console.log(`[Webhook] Auto-added ${displayName} (@${username}) to ${channelData.name}`);
  } else {
    // Update display name/username if changed
    await existingSnap.docs[0].ref.update({
      displayName: displayName || existingSnap.docs[0].data().displayName,
      username:    username || existingSnap.docs[0].data().username,
    });
  }
}
