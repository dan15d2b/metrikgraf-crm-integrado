import { describe, expect, it } from "vitest";
import { decryptEmailSecret, encryptEmailSecret } from "@/lib/metrikgraf/email/crypto";

describe("email secret crypto", () => {
  it("cifra e decifra senha de app com AES-256-GCM e IV único", () => {
    const plain = "abcd efgh ijkl mnop";
    const enc1 = encryptEmailSecret(plain);
    const enc2 = encryptEmailSecret(plain);
    expect(enc1).not.toBe(plain);
    expect(enc1).not.toBe(enc2);
    expect(decryptEmailSecret(enc1)).toBe(plain);
    expect(decryptEmailSecret(enc2)).toBe(plain);
  });
});
