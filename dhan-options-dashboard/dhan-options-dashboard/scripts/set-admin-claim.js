/**
 * One-off script to set admin custom claim on a Firebase Auth user.
 *
 * Usage:
 *   1. Download a service account key from Firebase Console:
 *      Firebase Console → Project Settings → Service Accounts → Generate New Private Key
 *   2. Save the JSON file as `service-account.json` in the project root
 *   3. Run:  node scripts/set-admin-claim.js
 */

const admin = require("firebase-admin");
const path = require("path");

// ── Config ───────────────────────────────────────────────────────────────────
const TARGET_EMAIL = "gowthamkumardoit@gmail.com";
const SERVICE_ACCOUNT_PATH = path.resolve(__dirname, "../service-account.json");

// ── Init ─────────────────────────────────────────────────────────────────────
try {
  const serviceAccount = require(SERVICE_ACCOUNT_PATH);
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
  });
} catch (err) {
  console.error(
    "\n❌  Could not load service-account.json\n\n" +
    "   1. Go to: https://console.firebase.google.com/project/dhan-options-81aed/settings/serviceaccounts/adminsdk\n" +
    "   2. Click 'Generate New Private Key'\n" +
    "   3. Save the file as: service-account.json  (in the project root)\n" +
    "   4. Re-run:  node scripts/set-admin-claim.js\n"
  );
  process.exit(1);
}

async function main() {
  try {
    // Look up user by email
    const user = await admin.auth().getUserByEmail(TARGET_EMAIL);
    console.log(`\n✓  Found user: ${user.email} (uid: ${user.uid})`);
    console.log(`   Current claims:`, user.customClaims || "(none)");

    // Set admin claim
    await admin.auth().setCustomUserClaims(user.uid, {
      ...user.customClaims,
      admin: true,
    });

    // Verify
    const updated = await admin.auth().getUserByEmail(TARGET_EMAIL);
    console.log(`\n✅  Admin claim set successfully!`);
    console.log(`   Updated claims:`, updated.customClaims);
    console.log(`\n   The user will need to sign out and back in for the claim to take effect.\n`);
  } catch (err) {
    console.error("\n❌  Error:", err.message, "\n");
    process.exit(1);
  }
}

main();
