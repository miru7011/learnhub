import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';
import multer from 'multer';

export type ErrorCode =
  | 'BAD_REQUEST'
  | 'VALIDATION_FAILED'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'PAYLOAD_TOO_LARGE'
  | 'UNSUPPORTED_MEDIA_TYPE'
  | 'RATE_LIMITED'
  | 'SERVICE_UNAVAILABLE'
  | 'INTERNAL';

const STATUS: Record<ErrorCode, number> = {
  BAD_REQUEST: 400,
  VALIDATION_FAILED: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  PAYLOAD_TOO_LARGE: 413,
  UNSUPPORTED_MEDIA_TYPE: 415,
  RATE_LIMITED: 429,
  SERVICE_UNAVAILABLE: 503,
  INTERNAL: 500,
};

export class AppError extends Error {
  readonly status: number;
  constructor(
    readonly code: ErrorCode,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.status = STATUS[code];
  }
}

export const notFound = (what = '리소스') => new AppError('NOT_FOUND', `${what}를 찾을 수 없습니다.`);
export const forbidden = (msg = '권한이 없습니다.') => new AppError('FORBIDDEN', msg);
export const unauthorized = (msg = '로그인이 필요합니다.') => new AppError('UNAUTHORIZED', msg);

export function sendError(res: Parameters<RequestHandler>[1], err: AppError) {
  res.status(err.status).json({
    error: { code: err.code, message: err.message, ...(err.details ? { details: err.details } : {}) },
  });
}

export const notFoundHandler: RequestHandler = (_req, res) => {
  sendError(res, new AppError('NOT_FOUND', '요청한 API가 없습니다.'));
};

export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  let appErr: AppError;
  if (err instanceof AppError) appErr = err;
  else if (err instanceof ZodError)
    appErr = new AppError(
      'VALIDATION_FAILED',
      '입력값이 올바르지 않습니다.',
      err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
    );
  else if (err instanceof multer.MulterError) {
    appErr =
      err.code === 'LIMIT_FILE_SIZE'
        ? new AppError('PAYLOAD_TOO_LARGE', '파일은 최대 10MB까지 올릴 수 있습니다.')
        : new AppError('BAD_REQUEST', `업로드 형식이 올바르지 않습니다 (${err.code}).`);
  } else if (err?.type === 'entity.too.large') appErr = new AppError('PAYLOAD_TOO_LARGE', '요청 본문이 너무 큽니다.');
  else if (err?.type === 'entity.parse.failed') appErr = new AppError('BAD_REQUEST', 'JSON 형식이 올바르지 않습니다.');
  else appErr = new AppError('INTERNAL', '서버 오류가 발생했습니다.');

  const log = req.log;
  if (appErr.status >= 500) log?.error({ err, code: appErr.code }, 'request failed');
  else log?.warn({ code: appErr.code, msg: appErr.message }, 'request rejected');
  if (res.headersSent) return;
  sendError(res, appErr);
};
