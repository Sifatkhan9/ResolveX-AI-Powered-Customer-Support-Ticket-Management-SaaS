// An Error that carries an HTTP status code.
// Throw it anywhere in a route: `throw new HttpError(404, "Ticket not found")`
// and the error handler will send the right response.
class HttpError extends Error {
  constructor(statusCode, message, details) {
    super(message);
    this.statusCode = statusCode;
    this.details = details;
  }
}

export default HttpError;
