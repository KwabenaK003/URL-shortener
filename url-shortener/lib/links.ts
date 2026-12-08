import { redis } from "@/lib/redis";

export type CachedLink = {
  id: string;
  targetUrl: string;
  expiresAt: string | null;
};

const CACHE_PREFIX = "link:";

export function cacheKey(code: string) {
  return `${CACHE_PREFIX}${code}`;
}

export async function getCachedLink(code: string): Promise<CachedLink | null> {
  const raw = await redis<string>(["GET", cacheKey(code)]);
  if (!raw) return null;

  try {
    return JSON.parse(raw) as CachedLink;
  } catch {
    return null;
  }
}

export async function cacheLink(code: string, link: CachedLink) {
  const secondsUntilExpiry = link.expiresAt
    ? Math.floor((new Date(link.expiresAt).getTime() - Date.now()) / 1000)
    : 60 * 60 * 24;
  if (secondsUntilExpiry <= 0) return;

  await redis(["SET", cacheKey(code), JSON.stringify(link), "EX", secondsUntilExpiry]);
}

export async function invalidateLink(code: string) {
  await redis(["DEL", cacheKey(code)]);
}
