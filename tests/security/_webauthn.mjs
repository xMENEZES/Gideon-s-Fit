// Autenticador WebAuthn de software (P-256, atestado "none") para testar chaves de acesso sem
// aparelho. Só para os testes de segurança contra o ambiente local/homologação.
import { createHash, generateKeyPairSync, randomBytes, sign } from "node:crypto";

const b64u = (buf) => Buffer.from(buf).toString("base64url");
const sha256 = (data) => createHash("sha256").update(data).digest();

// CBOR mínimo: inteiros, byte strings, text strings e mapas.
function head(major, n) {
  if (n < 24) return Buffer.from([(major << 5) | n]);
  if (n < 256) return Buffer.from([(major << 5) | 24, n]);
  if (n < 65536) return Buffer.from([(major << 5) | 25, n >> 8, n & 255]);
  throw new Error("cbor: tamanho não suportado");
}
function cbor(value) {
  if (typeof value === "number") return value >= 0 ? head(0, value) : head(1, -1 - value);
  if (typeof value === "string") {
    const b = Buffer.from(value, "utf8");
    return Buffer.concat([head(3, b.length), b]);
  }
  if (Buffer.isBuffer(value)) return Buffer.concat([head(2, value.length), value]);
  if (value instanceof Map) {
    const parts = [head(5, value.size)];
    for (const [k, v] of value) parts.push(cbor(k), cbor(v));
    return Buffer.concat(parts);
  }
  throw new Error("cbor: tipo não suportado");
}

export function createAuthenticator() {
  const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
  const jwk = publicKey.export({ format: "jwk" });
  const credId = randomBytes(32);
  let counter = 0;
  let userHandle = null;

  function makeCredential(options, origin) {
    const rpId = options.rp?.id ?? new URL(origin).hostname;
    userHandle = options.user?.id ?? null;
    const cose = cbor(
      new Map([
        [1, 2],
        [3, -7],
        [-1, 1],
        [-2, Buffer.from(jwk.x, "base64url")],
        [-3, Buffer.from(jwk.y, "base64url")],
      ])
    );
    const len = Buffer.alloc(2);
    len.writeUInt16BE(credId.length);
    const authData = Buffer.concat([sha256(rpId), Buffer.from([0x45]), Buffer.alloc(4), Buffer.alloc(16), len, credId, cose]);
    const clientData = Buffer.from(JSON.stringify({ type: "webauthn.create", challenge: options.challenge, origin, crossOrigin: false }));
    const attestation = cbor(new Map([["fmt", "none"], ["attStmt", new Map()], ["authData", authData]]));
    return {
      id: b64u(credId),
      rawId: b64u(credId),
      type: "public-key",
      response: { clientDataJSON: b64u(clientData), attestationObject: b64u(attestation), transports: ["internal"] },
      clientExtensionResults: {},
      authenticatorAttachment: "platform",
    };
  }

  function getAssertion(options, origin) {
    const rpId = options.rpId ?? new URL(origin).hostname;
    counter += 1;
    const cnt = Buffer.alloc(4);
    cnt.writeUInt32BE(counter);
    const authData = Buffer.concat([sha256(rpId), Buffer.from([0x05]), cnt]);
    const clientData = Buffer.from(JSON.stringify({ type: "webauthn.get", challenge: options.challenge, origin, crossOrigin: false }));
    const signature = sign("sha256", Buffer.concat([authData, sha256(clientData)]), privateKey);
    return {
      id: b64u(credId),
      rawId: b64u(credId),
      type: "public-key",
      response: { clientDataJSON: b64u(clientData), authenticatorData: b64u(authData), signature: b64u(signature), userHandle: userHandle ?? undefined },
      clientExtensionResults: {},
      authenticatorAttachment: "platform",
    };
  }

  return { makeCredential, getAssertion };
}
