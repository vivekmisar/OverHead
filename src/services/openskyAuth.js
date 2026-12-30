import { UpstreamError } from "../errors/UpstreamError.js";

const TOKEN_URL =
  "https://auth.opensky-network.org/auth/realms/opensky-network/protocol/openid-connect/token";

const REFRESH_MARGIN_SECONDS = 60;
const REQUEST_TIMEOUT_MS = 10_000;

// In-memory cache: available while this Node.js process is running.
let cachedToken = null;
let tokenExpiresAt = 0;

// Prevent concurrent requests from obtaining multiple tokens.
let tokenRequest = null;

async function requestNewToken() {
  const clientId = process.env.OPENSKY_CLIENT_ID;
  const clientSecret = process.env.OPENSKY_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    throw new Error(
      "Missing OPENSKY_CLIENT_ID or OPENSKY_CLIENT_SECRET in .env"
    );
  }

  let response;

  try {
    response = await fetch(TOKEN_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        grant_type: "client_credentials",
        client_id: clientId,
        client_secret: clientSecret,
      }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (cause) {
    throw new UpstreamError(
      "Could not reach OpenSky authentication service. Check your connection.",
      { cause }
    );
  }

  let data;

  try {
    data = await response.json();
  } catch {
    throw new UpstreamError(
      `OpenSky returned an invalid token response (HTTP ${response.status}).`
    );
  }

  if (!response.ok || typeof data.access_token !== "string") {
    throw new UpstreamError(
      `OpenSky authentication failed (HTTP ${response.status}). ` +
      "Check your API client credentials and account access."
    );
  }

  const expiresIn = Number(data.expires_in) || 1800;

  cachedToken = data.access_token;

  // Refresh 60 seconds before the reported expiration.
  tokenExpiresAt =
    Date.now() +
    Math.max(0, expiresIn - REFRESH_MARGIN_SECONDS) * 1000;

  return cachedToken;
}

export async function getAccessToken() {
  // Reuse a token if it hasn't reached its refresh time.
  if (cachedToken && Date.now() < tokenExpiresAt) {
    return cachedToken;
  }

  // Share an ongoing token request between simultaneous callers.
  if (!tokenRequest) {
    tokenRequest = requestNewToken().finally(() => {
      tokenRequest = null;
    });
  }

  return tokenRequest;
}

export function invalidateAccessToken(token) {
  if (cachedToken === token) {
    cachedToken = null;
    tokenExpiresAt = 0;
  }
}
