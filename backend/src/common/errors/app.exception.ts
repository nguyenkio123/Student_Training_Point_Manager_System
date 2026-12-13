import { HttpException, HttpStatus } from '@nestjs/common';

export class AppException extends HttpException {
  readonly code: string;
  readonly details?: unknown;

  constructor(
    statusCode: HttpStatus | number,
    code: string,
    message: string,
    details?: unknown
  ) {
    super(message, statusCode);
    this.code = code;
    this.details = details;
  }
}
