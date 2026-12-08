const blockedHostnames = new Set(["localhost", "localhost.localdomain", "metadata.google.internal"]);

function isPrivateIpv4(hostname: string) {
  const pieces = hostname.split(".").map(Number);
  if (pieces.length !== 4 || pieces.some((piece) => !Number.isInteger(piece) || piece < 0 || piece > 255)) return false;
  const [a, b] = pieces;
  return a === 0 || a === 10 || a === 127 || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && (b === 0 || b === 168)) || (a === 198 && (b === 18 || b === 19));
}

export function validateDestination(value: string, appHost: string) {
  let destination: URL;
  try {
    destination = new URL(value);
  } catch {
    return "Enter a valid absolute URL";
  }

  if (destination.protocol !== "http:" && destination.protocol !== "https:") return "Only http(s) URLs are allowed";
  const hostname = destination.hostname.toLowerCase();
  if (hostname === appHost.toLowerCase()) return "You cannot shorten a link to this service";
  if (blockedHostnames.has(hostname) || hostname.endsWith(".localhost") || isPrivateIpv4(hostname) || hostname === "::1" || hostname === "[::1]") {
    return "Local, private, and metadata addresses are not allowed";
  }
  if (destination.username || destination.password) return "URLs with embedded credentials are not allowed";
  return null;
}
