import CryptoJS from "crypto-js";

const SECRET = process.env.NEXT_PUBLIC_ENCRYPTION_SECRET ?? "CHANGE_ME_32_CHAR_SECRET_KEY_HERE";

/**
 * Encrypt a Dhan access token before storing in Firestore.
 * Uses AES-256 with the app-level secret.
 */
export function encryptToken(plainText: string): string {
  return CryptoJS.AES.encrypt(plainText, SECRET).toString();
}

/**
 * Decrypt a Dhan access token after reading from Firestore.
 */
export function decryptToken(cipherText: string): string {
  const bytes = CryptoJS.AES.decrypt(cipherText, SECRET);
  return bytes.toString(CryptoJS.enc.Utf8);
}