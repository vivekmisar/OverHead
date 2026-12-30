// Thrown when the client's request is the problem (400, 404...).
// The message is sent to the client.
export class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.name = "HttpError";
    this.status = status;
    this.details = details;
  }
}
