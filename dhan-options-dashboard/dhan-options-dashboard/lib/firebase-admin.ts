import admin from "firebase-admin";

if (!admin.apps.length) {
  const serviceAccount = JSON.parse(
    process.env.FIREBASE_SERVICE_ACCOUNT_JSON ??
    // Fallback: read from file at build/runtime (works locally)
    require("fs").readFileSync(
      require("path").resolve(process.cwd(), "service-account.json"),
      "utf-8"
    )
  );

  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
  });
}

export const adminAuth      = admin.auth();
export const adminFirestore = admin.firestore();
export default admin;
