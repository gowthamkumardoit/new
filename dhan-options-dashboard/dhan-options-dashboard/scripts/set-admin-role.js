/**
 * One-off script to set role: "admin" on a user's Firestore subscription doc.
 */
const admin = require("firebase-admin");
const path = require("path");

const TARGET_UID = "5dMua307B4Uedjsmz80prAQkNpS2";

if (!admin.apps.length) {
  const serviceAccount = require(path.resolve(__dirname, "../service-account.json"));
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
  });
}

const db = admin.firestore();

async function main() {
  const ref = db.collection("subscriptions").doc(TARGET_UID);
  const snap = await ref.get();

  if (!snap.exists) {
    console.log("\n⚠  No subscription doc found for this user yet.");
    console.log("   The role will be set to 'admin' when they subscribe.\n");
    return;
  }

  await ref.update({ role: "admin" });
  console.log(`\n✅  Set role: "admin" on subscriptions/${TARGET_UID}`);
  console.log(`   Current doc:`, snap.data(), "\n");
}

main().catch(err => { console.error("❌", err.message); process.exit(1); });
