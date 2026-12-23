// Single-admin demonstration deployment: secure, time-limited signed session cookie.
// No credentials are returned to the browser or stored in localStorage.
import {
  createHmac,
  createHash,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";
const COOKIE = "__Host-flow_session";
const MAX_AGE = 8 * 60 * 60;
const hash = (x) => createHash("sha256").update(String(x)).digest();
export function configured(env) {
  return (
    typeof env.ERP_ACCESS_PASSWORD === "string" &&
    env.ERP_ACCESS_PASSWORD.length >= 6 &&
    !env.ERP_ACCESS_PASSWORD.startsWith("YOUR_") &&
    typeof env.ERP_API_TOKEN === "string" &&
    env.ERP_API_TOKEN.length >= 32 &&
    env.ERP_ACCESS_PASSWORD !== env.ERP_API_TOKEN
  );
}
function secret(env) {
  return createHmac("sha256", env.ERP_API_TOKEN)
    .update("FLOW ERP session v1:" + env.ERP_ACCESS_PASSWORD)
    .digest();
}
function sign(value, env) {
  return createHmac("sha256", secret(env)).update(value).digest("base64url");
}
function safe(a, b) {
  return timingSafeEqual(hash(a), hash(b));
}
export function sameOrigin(req) {
  const host = req.headers.host || "";
  return !!host && req.headers.origin === "https://" + host;
}
export function authenticated(req, env, now = Date.now()) {
  if (!configured(env)) return false;
  const cookie = String(req.headers.cookie || "")
    .split(";")
    .map((x) => x.trim())
    .find((x) => x.startsWith(COOKIE + "="));
  if (!cookie) return false;
  const [expiry, nonce, signature, ...rest] = cookie
    .slice(COOKIE.length + 1)
    .split(".");
  if (
    rest.length ||
    !/^\d+$/.test(expiry || "") ||
    !/^[-_A-Za-z0-9]{24}$/.test(nonce || "") ||
    !/^[-_A-Za-z0-9]{43}$/.test(signature || "")
  )
    return false;
  const end = Number(expiry);
  if (end <= now || end > now + MAX_AGE * 1000) return false;
  return safe(signature, sign(expiry + "." + nonce, env));
}
export function createCookie(env, now = Date.now()) {
  const value =
    now + MAX_AGE * 1000 + "." + randomBytes(18).toString("base64url");
  return (
    COOKIE +
    "=" +
    value +
    "." +
    sign(value, env) +
    "; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=" +
    MAX_AGE
  );
}
export const clearCookie = () =>
  COOKIE + "=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0";
export const authorized = (req, env) =>
  sameOrigin(req) && authenticated(req, env);
function reply(res, code, data) {
  res.statusCode = code;
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(data));
}
async function json(req) {
  if (!/^application\/json(?:;|$)/i.test(req.headers["content-type"] || ""))
    throw Error("JSON only");
  let raw;
  if (req.body !== undefined) {
    raw =
      typeof req.body === "string"
        ? req.body
        : Buffer.isBuffer(req.body)
          ? req.body.toString("utf8")
          : JSON.stringify(req.body);
  } else {
    let chunks = [],
      length = 0;
    for await (const c of req) {
      length += c.length;
      if (length > 4096) throw Error("too large");
      chunks.push(c);
    }
    raw = Buffer.concat(chunks).toString("utf8");
  }
  if (Buffer.byteLength(raw) > 4096) throw Error("too large");
  return JSON.parse(raw);
}
export function sessionHandler(env) {
  return async (req, res) => {
    if (req.method === "GET")
      return reply(res, 200, {
        configured: configured(env),
        authenticated: authenticated(req, env),
      });
    if (!sameOrigin(req))
      return reply(res, 403, { success: false, message: "잘못된 요청입니다." });
    if (req.method === "DELETE") {
      res.setHeader("Set-Cookie", clearCookie());
      return reply(res, 200, { success: true });
    }
    if (req.method !== "POST")
      return reply(res, 405, {
        success: false,
        message: "지원하지 않는 요청입니다.",
      });
    if (!configured(env))
      return reply(res, 503, {
        success: false,
        message: "서버의 관리자 비밀번호 및 인증 설정을 확인하세요.",
      });
    let password;
    try {
      password = (await json(req))?.password;
    } catch {
      return reply(res, 400, {
        success: false,
        message: "요청 형식을 확인하세요.",
      });
    }
    if (
      typeof password !== "string" ||
      password.length > 512 ||
      !safe(password, env.ERP_ACCESS_PASSWORD)
    ) {
      return reply(res, 401, {
        success: false,
        message: "비밀번호가 올바르지 않습니다.",
      });
    }
    res.setHeader("Set-Cookie", createCookie(env));
    return reply(res, 200, { success: true });
  };
}
