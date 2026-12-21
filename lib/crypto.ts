import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

export type EncryptedValue = { version: 1; iv: string; tag: string; ciphertext: string };

function encryptionKey(): Buffer {
  const raw = process.env.APP_ENCRYPTION_KEY;
  if (!raw) throw new Error("APP_ENCRYPTION_KEY is required to store uploaded reports.");
  const key = /^[a-f0-9]{64}$/i.test(raw) ? Buffer.from(raw, "hex") : Buffer.from(raw, "base64");
  if (key.byteLength !== 32) throw new Error("APP_ENCRYPTION_KEY must be a 32-byte base64 or 64-character hex value.");
  return key;
}

/** Encrypts a JSON record with authenticated AES-256-GCM before database storage. */
export function encryptJson(value: unknown): EncryptedValue {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(JSON.stringify(value), "utf8"), cipher.final()]);
  return { version: 1, iv: iv.toString("base64"), tag: cipher.getAuthTag().toString("base64"), ciphertext: ciphertext.toString("base64") };
}

export function decryptJson<T>(value: EncryptedValue): T {
  if (value.version !== 1) throw new Error("Stored report encryption version is not supported.");
  const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), Buffer.from(value.iv, "base64"));
  decipher.setAuthTag(Buffer.from(value.tag, "base64"));
  const plain = Buffer.concat([decipher.update(Buffer.from(value.ciphertext, "base64")), decipher.final()]).toString("utf8");
  return JSON.parse(plain) as T;
}
