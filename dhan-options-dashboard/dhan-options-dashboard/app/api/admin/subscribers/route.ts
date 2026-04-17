import { NextResponse } from "next/server";
import { adminAuth, adminFirestore } from "@/lib/firebase-admin";

export const dynamic = "force-dynamic";

/**
 * GET /api/admin/subscribers
 *
 * Returns all subscription docs merged with Firebase Auth user profiles.
 * Admin-only — called from the Subscribers dashboard page.
 */
export async function GET() {
  try {
    // 1. Fetch all subscription docs
    const subsSnap = await adminFirestore
      .collection("subscriptions")
      .orderBy("createdAt", "desc")
      .get();

    const subscriptions = subsSnap.docs.map(d => ({
      userId: d.id,
      ...d.data(),
      // Convert Firestore Timestamps to ms for JSON serialization
      createdAt:          d.data().createdAt?.toMillis()          ?? null,
      updatedAt:          d.data().updatedAt?.toMillis()          ?? null,
      currentPeriodStart: d.data().currentPeriodStart?.toMillis() ?? null,
      currentPeriodEnd:   d.data().currentPeriodEnd?.toMillis()   ?? null,
      trialStart:         d.data().trialStart?.toMillis()         ?? null,
      trialEnd:           d.data().trialEnd?.toMillis()           ?? null,
    }));

    // 2. Batch-fetch Auth profiles for all user IDs
    const uids = subscriptions.map(s => ({ uid: s.userId }));
    let authUsers: Record<string, {
      email: string | undefined;
      displayName: string | undefined;
      photoURL: string | undefined;
      phoneNumber: string | undefined;
      disabled: boolean;
      emailVerified: boolean;
      creationTime: string | undefined;
      lastSignInTime: string | undefined;
      lastRefreshTime: string | undefined;
    }> = {};

    if (uids.length > 0) {
      // getUsers accepts up to 100 identifiers at a time
      const chunks = [];
      for (let i = 0; i < uids.length; i += 100) {
        chunks.push(uids.slice(i, i + 100));
      }

      for (const chunk of chunks) {
        const result = await adminAuth.getUsers(chunk);
        for (const user of result.users) {
          authUsers[user.uid] = {
            email:           user.email,
            displayName:     user.displayName,
            photoURL:        user.photoURL,
            phoneNumber:     user.phoneNumber,
            disabled:        user.disabled,
            emailVerified:   user.emailVerified,
            creationTime:    user.metadata.creationTime,
            lastSignInTime:  user.metadata.lastSignInTime,
            lastRefreshTime: user.metadata.lastRefreshTime ?? undefined,
          };
        }
      }
    }

    // 3. Merge subscription data with auth profiles
    const merged = subscriptions.map(sub => ({
      ...sub,
      auth: authUsers[sub.userId] ?? null,
    }));

    return NextResponse.json({ subscribers: merged });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Internal error";
    console.error("[Admin Subscribers]", msg);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
