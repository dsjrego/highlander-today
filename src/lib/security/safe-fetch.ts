import { lookup } from 'node:dns/promises';
import { isIP, type LookupFunction } from 'node:net';
import { Agent } from 'undici';

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'metadata.google.internal',
  'metadata.google',
]);

function isPrivateIpv4(address: string) {
  const parts = address.split('.').map(Number);
  if (parts.length !== 4 || parts.some((part) => !Number.isInteger(part))) return true;
  const [a, b] = parts;
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 0 && parts[2] === 0) ||
    (a === 192 && b === 168) ||
    (a === 192 && b === 0 && parts[2] === 2) ||
    (a === 198 && (b === 18 || b === 19)) ||
    (a === 198 && b === 51 && parts[2] === 100) ||
    (a === 203 && b === 0 && parts[2] === 113) ||
    a >= 224
  );
}

function isPrivateIpv6(address: string) {
  const normalized = address.toLowerCase().split('%')[0];
  if (normalized === '::' || normalized === '::1') return true;
  if (normalized.startsWith('fc') || normalized.startsWith('fd')) return true;
  if (/^fe[89ab]/.test(normalized)) return true;
  if (normalized.startsWith('ff')) return true;
  if (normalized.startsWith('2001:db8:')) return true;
  if (normalized.startsWith('::ffff:')) {
    const embeddedIpv4 = normalized.slice('::ffff:'.length);
    return isIP(embeddedIpv4) === 4 ? isPrivateIpv4(embeddedIpv4) : true;
  }
  return false;
}

export function isPrivateNetworkAddress(address: string) {
  const family = isIP(address);
  if (family === 4) return isPrivateIpv4(address);
  if (family === 6) return isPrivateIpv6(address);
  return true;
}

/** Validate and return the same DNS addresses used by the socket. A separate
 * preflight lookup alone permits DNS rebinding between validation and connect. */
export const publicAddressLookup: LookupFunction = (hostname, options, callback) => {
  void lookup(hostname, { all: true, verbatim: true }).then((addresses) => {
    if (!addresses.length || addresses.some(({address})=>isPrivateNetworkAddress(address))) {
      callback(new Error('Source URL resolves to a private or reserved network.'), '');
      return;
    }
    const eligible = options.family ? addresses.filter(a=>a.family===options.family) : addresses;
    if (!eligible.length) { callback(new Error('No public address for the requested family.'), ''); return; }
    if (options.all) callback(null, eligible);
    else callback(null, eligible[0].address, eligible[0].family);
  }, (error: NodeJS.ErrnoException) => callback(error, ''));
};
const publicFetchAgent = new Agent({
  connect: { lookup: publicAddressLookup, timeout: 10000 },
  connections: 5, keepAliveTimeout: 1000, keepAliveMaxTimeout: 1000,
});

export async function validatePublicHttpUrl(value: string) {
  const url = new URL(value);
  if (!['http:', 'https:'].includes(url.protocol)) {
    throw new Error('Only HTTP and HTTPS source URLs are allowed.');
  }
  if (url.username || url.password) {
    throw new Error('Source URLs cannot include credentials.');
  }

  const hostname = url.hostname
    .toLowerCase()
    .replace(/\.$/, '')
    .replace(/^\[|\]$/g, '');
  if (
    BLOCKED_HOSTNAMES.has(hostname) ||
    hostname.endsWith('.localhost') ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal')
  ) {
    throw new Error('Private or internal source URLs are not allowed.');
  }

  const addresses = isIP(hostname)
    ? [{ address: hostname }]
    : await lookup(hostname, { all: true, verbatim: true });
  if (addresses.length === 0 || addresses.some(({ address }) => isPrivateNetworkAddress(address))) {
    throw new Error('Source URL resolves to a private or reserved network.');
  }

  return url;
}

export async function fetchPublicHttpUrl(
  value: string,
  init: RequestInit,
  maxRedirects = 5
) {
  let currentUrl = value;

  for (let redirectCount = 0; redirectCount <= maxRedirects; redirectCount += 1) {
    const validatedUrl = await validatePublicHttpUrl(currentUrl);
    const options = { ...init, dispatcher: publicFetchAgent, redirect: 'manual' as const };
    const response = await fetch(validatedUrl, options);

    if (![301, 302, 303, 307, 308].includes(response.status)) {
      return response;
    }

    const location = response.headers.get('location');
    if (!location) return response;
    if (redirectCount === maxRedirects) {
      throw new Error('Source URL exceeded the redirect limit.');
    }
    await response.body?.cancel();
    currentUrl = new URL(location, validatedUrl).toString();
  }

  throw new Error('Source URL exceeded the redirect limit.');
}

export async function readResponseBytes(response: Response, maxBytes: number) {
  const contentLength = Number(response.headers.get('content-length'));
  if (Number.isFinite(contentLength) && contentLength > maxBytes) {
    throw new Error(`Source response exceeds the ${maxBytes}-byte limit.`);
  }

  if (!response.body) return new Uint8Array();
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    totalBytes += value.byteLength;
    if (totalBytes > maxBytes) {
      await reader.cancel();
      throw new Error(`Source response exceeds the ${maxBytes}-byte limit.`);
    }
    chunks.push(value);
  }

  const combined = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return combined;
}
