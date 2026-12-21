// Messages are shown to users for status < 500, or when `expose` is set.
export class ServiceError extends Error {
  constructor(message, status = 500, { expose = status < 500 } = {}) {
    super(message);
    this.name = "ServiceError";
    this.status = status;
    this.expose = expose;
  }
}
