// Thrown when OpenSky fails, as opposed to a bug in our own code.
// `message` is for our logs; clients only ever see a generic message.
export class UpstreamError extends Error {
  constructor(message, { status = 502, retryAfterSeconds = null, cause } = {}) {
    super(message, { cause });
    this.name = "UpstreamError";
    this.status = status;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}
