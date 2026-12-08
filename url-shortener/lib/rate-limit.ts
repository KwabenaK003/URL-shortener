import { redis, redisConfigured } from "@/lib/redis";

const WINDOW_MS = 60_000;
const LIMIT = 10;

// The Lua script makes prune/count/add atomic, so simultaneous requests cannot exceed the limit.
const slidingWindowScript = `
local key = KEYS[1]
local now = tonumber(ARGV[1])
local window = tonumber(ARGV[2])
local limit = tonumber(ARGV[3])
local member = ARGV[4]
redis.call('ZREMRANGEBYSCORE', key, 0, now - window)
local count = redis.call('ZCARD', key)
if count >= limit then
  local oldest = redis.call('ZRANGE', key, 0, 0, 'WITHSCORES')[2]
  return {0, tonumber(oldest) + window - now}
end
redis.call('ZADD', key, now, member)
redis.call('PEXPIRE', key, window)
return {1, 0}
`;

export async function limitLinkCreation(ip: string) {
  if (!redisConfigured) {
    // Do not silently run an unauthenticated public creator without distributed limiting.
    return { allowed: process.env.NODE_ENV !== "production", retryAfterMs: WINDOW_MS };
  }

  const now = Date.now();
  const result = await redis<(number | string)[]>([
    "EVAL",
    slidingWindowScript,
    1,
    `rate:create:${ip}`,
    now,
    WINDOW_MS,
    LIMIT,
    `${now}:${crypto.randomUUID()}`,
  ]);
  const [allowed, retryAfterMs] = result ?? [0, WINDOW_MS];
  return { allowed: Number(allowed) === 1, retryAfterMs: Number(retryAfterMs) };
}
