import { HttpStatus } from '@nestjs/common';
import { AppException } from '@/common/errors/app.exception';

export function parseBigIntId(raw: string, field = 'id'): bigint {
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) {
    throw new AppException(HttpStatus.BAD_REQUEST, 'INVALID_ID', `Invalid ${field}`);
  }
  try {
    const parsed = BigInt(trimmed);
    if (parsed <= BigInt(0)) {
      throw new AppException(HttpStatus.BAD_REQUEST, 'INVALID_ID', `Invalid ${field}`);
    }
    return parsed;
  } catch (err) {
    if (err instanceof AppException) throw err;
    throw new AppException(HttpStatus.BAD_REQUEST, 'INVALID_ID', `Invalid ${field}`);
  }
}

export function parseBigIntIds(rawIds: readonly string[], field = 'ids'): bigint[] {
  const seen = new Set<string>();
  const result: bigint[] = [];
  for (const raw of rawIds) {
    const id = parseBigIntId(raw, field);
    const key = id.toString();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(id);
    }
  }
  return result;
}
