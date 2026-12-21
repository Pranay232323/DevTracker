const dns = require("dns").promises;
const net = require("net");

function isPrivateIpv4(ip) {
  const parts = ip.split(".").map(Number);
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) return true;
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true; // unspecified, RFC1918, loopback
  if (a === 169 && b === 254) return true; // link-local / cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true; // RFC1918
  if (a === 192 && b === 168) return true; // RFC1918
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
  if (a >= 224) return true; // multicast / reserved
  return false;
}

function isPrivateIpv6(ip) {
  const normalized = ip.toLowerCase().split("%")[0];
  if (normalized === "::" || normalized === "::1") return true;
  if (normalized.startsWith("fc") || normalized.startsWith("fd")) return true; // unique local
  if (normalized.startsWith("fe80:")) return true; // link-local
  if (normalized.startsWith("ff")) return true; // multicast
  if (normalized.startsWith("::ffff:")) {
    const mapped = normalized.slice(7);
    if (net.isIPv4(mapped)) return isPrivateIpv4(mapped);
  }
  return false;
}

function isPrivateIp(ip) {
  const version = net.isIP(ip);
  if (version === 4) return isPrivateIpv4(ip);
  if (version === 6) return isPrivateIpv6(ip);
  return true;
}

function validateWebhookUrlSyntax(rawUrl) {
  let parsed;
  try {
    parsed = new URL(String(rawUrl || "").trim());
  } catch {
    return { valid: false, reason: "Webhook URL must be a valid URL." };
  }

  if (parsed.protocol !== "https:") {
    return { valid: false, reason: "Webhook URL must use https://." };
  }

  if (parsed.username || parsed.password) {
    return { valid: false, reason: "Webhook URL must not include embedded credentials." };
  }

  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (!host || host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal")) {
    return { valid: false, reason: "Webhook URL cannot target localhost or internal hostnames." };
  }

  if (net.isIP(host) && isPrivateIp(host)) {
    return { valid: false, reason: "Webhook URL cannot target private or loopback IP addresses." };
  }

  return { valid: true, url: parsed.toString(), hostname: host };
}

async function assertSafeWebhookUrl(rawUrl) {
  const check = validateWebhookUrlSyntax(rawUrl);
  if (!check.valid) return check;

  if (!net.isIP(check.hostname)) {
    try {
      const addresses = await dns.lookup(check.hostname, { all: true });
      if (!addresses.length || addresses.some((entry) => isPrivateIp(entry.address))) {
        return { valid: false, reason: "Webhook host resolves to a private or disallowed IP address." };
      }
    } catch {
      return { valid: false, reason: "Webhook host could not be resolved safely." };
    }
  }

  return check;
}

function isSafeHttpUrl(rawUrl) {
  try {
    const parsed = new URL(String(rawUrl || "").trim());
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

module.exports = { isPrivateIp, validateWebhookUrlSyntax, assertSafeWebhookUrl, isSafeHttpUrl };
