import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import multer from 'multer';
import { AppError } from '../errors';

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

/** extension → canonical MIME + MIME types browsers are known to send for it. */
export const ALLOWED_TYPES: Record<string, { mime: string; accept: string[] }> = {
  '.pdf': { mime: 'application/pdf', accept: ['application/pdf'] },
  '.png': { mime: 'image/png', accept: ['image/png'] },
  '.jpg': { mime: 'image/jpeg', accept: ['image/jpeg', 'image/pjpeg'] },
  '.jpeg': { mime: 'image/jpeg', accept: ['image/jpeg', 'image/pjpeg'] },
  '.webp': { mime: 'image/webp', accept: ['image/webp'] },
  '.md': { mime: 'text/markdown; charset=utf-8', accept: ['text/markdown', 'text/x-markdown', 'text/plain', 'application/octet-stream'] },
  '.txt': { mime: 'text/plain; charset=utf-8', accept: ['text/plain'] },
  '.docx': {
    mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    accept: ['application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/octet-stream'],
  },
  '.pptx': {
    mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    accept: ['application/vnd.openxmlformats-officedocument.presentationml.presentation', 'application/octet-stream'],
  },
  '.xlsx': {
    mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    accept: ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'application/octet-stream'],
  },
  '.zip': { mime: 'application/zip', accept: ['application/zip', 'application/x-zip-compressed', 'application/x-zip', 'application/octet-stream'] },
};

/** Normalizes the client-provided original name (multer gives latin1-decoded bytes). */
export function normalizeOriginalName(raw: string): string {
  let name = raw;
  // busboy decodes header bytes as latin1; recover UTF-8 names (e.g. Korean) when the bytes form valid UTF-8.
  const recovered = Buffer.from(raw, 'latin1').toString('utf8');
  if (!recovered.includes('\uFFFD')) name = recovered;
  name = path.basename(name.replace(/\\/g, '/'));
  // strip control chars and characters invalid on common file systems
  // eslint-disable-next-line no-control-regex
  name = name.replace(/[\u0000-\u001f\u007f<>:"/\\|?*]/g, '_').trim();
  if (name.length > 200) {
    const ext = path.extname(name).slice(0, 10);
    name = name.slice(0, 200 - ext.length) + ext;
  }
  return name || 'file';
}

export function checkFileType(originalName: string, mime: string): { ext: string; mime: string } {
  const ext = path.extname(originalName).toLowerCase();
  const rule = ALLOWED_TYPES[ext];
  const base = (mime || '').split(';')[0]!.trim().toLowerCase();
  if (!rule || !rule.accept.includes(base)) {
    throw new AppError('UNSUPPORTED_MEDIA_TYPE', '허용되지 않는 파일 형식입니다 (pdf, png, jpg, webp, md, txt, docx, pptx, xlsx, zip).');
  }
  return { ext, mime: rule.mime };
}

/** Resolves a stored file name inside the upload dir; rejects anything that escapes it. */
export function safeUploadPath(uploadDir: string, storedName: string): string {
  if (!/^[0-9a-f-]{36}\.[a-z0-9]{1,5}$/.test(storedName)) throw new AppError('NOT_FOUND', '파일을 찾을 수 없습니다.');
  const root = path.resolve(uploadDir);
  const full = path.resolve(root, storedName);
  if (path.dirname(full) !== root) throw new AppError('NOT_FOUND', '파일을 찾을 수 없습니다.');
  return full;
}

/** RFC 6266 / 5987 Content-Disposition with ASCII fallback. */
export function contentDisposition(fileName: string, type: 'attachment' | 'inline' = 'attachment'): string {
  const ascii = fileName.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '_') || 'file';
  const encoded = encodeURIComponent(fileName).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
  return `${type}; filename="${ascii}"; filename*=UTF-8''${encoded}`;
}

export function createUploader(uploadDir: string) {
  fs.mkdirSync(uploadDir, { recursive: true });
  return multer({
    storage: multer.diskStorage({
      destination: uploadDir,
      filename: (_req, file, cb) => {
        try {
          const { ext } = checkFileType(normalizeOriginalName(file.originalname), file.mimetype);
          cb(null, `${crypto.randomUUID()}${ext}`);
        } catch (err) {
          cb(err as Error, '');
        }
      },
    }),
    limits: { fileSize: MAX_UPLOAD_BYTES, files: 1, fields: 20, fieldSize: 300 * 1024 },
    fileFilter: (_req, file, cb) => {
      try {
        checkFileType(normalizeOriginalName(file.originalname), file.mimetype);
        cb(null, true);
      } catch (err) {
        cb(err as Error);
      }
    },
  });
}

export async function removeStoredFile(uploadDir: string, storedName: string | null | undefined): Promise<void> {
  if (!storedName) return;
  try {
    await fs.promises.unlink(safeUploadPath(uploadDir, storedName));
  } catch {
    /* already gone */
  }
}
