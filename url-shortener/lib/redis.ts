type RedisValue = string | number | null | RedisValue[];

const baseUrl = process.env.UPSTASH_REDIS_REST_URL;
const token = process.env.UPSTASH_REDIS_REST_TOKEN;

/** Returns null when Redis is intentionally not configured (local development). */
export async function redis<T = RedisValue>(command: RedisValue[]) {
  if (!baseUrl || !token) return null;

  const response = await fetch(baseUrl, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(command),
    cache: "no-store",
  });

  if (!response.ok) throw new Error(`Redis request failed: ${response.status}`);
  const payload = (await response.json()) as { result?: T; error?: string };
  if (payload.error) throw new Error(payload.error);
  return payload.result ?? null;
}

export async function redisPipeline<T = RedisValue>(commands: RedisValue[][]) {
  if (!baseUrl || !token) return null;

  const response = await fetch(`${baseUrl}/pipeline`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(commands),
    cache: "no-store",
  });

  if (!response.ok) throw new Error(`Redis pipeline failed: ${response.status}`);
  const payload = (await response.json()) as Array<{ result?: T; error?: string }>;
  const failure = payload.find((item) => item.error);
  if (failure?.error) throw new Error(failure.error);
  return payload.map((item) => item.result ?? null);
}

export const redisConfigured = Boolean(baseUrl && token);
