const admin = require("firebase-admin");
const path = require("path");

const TARGET_UID = "5dMua307B4Uedjsmz80prAQkNpS2";

if (!admin.apps.length) {
  const sa = require(path.resolve(__dirname, "../service-account.json"));
  admin.initializeApp({ credential: admin.credential.cert(sa) });
}

admin.firestore().collection("subscriptions").doc(TARGET_UID)
  .update({ plan: "starter", role: "admin" })
  .then(() => console.log("✅  Updated plan to 'starter' + role 'admin'"))
  .catch(err => { console.error("❌", err.message); process.exit(1); });
