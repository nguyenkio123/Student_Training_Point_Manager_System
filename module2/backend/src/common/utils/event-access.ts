import { HttpStatus } from '@nestjs/common';
import { AppException } from '@/common/errors/app.exception';
import type { AuthUserDTO } from '@/common/types/auth.types';
import { parseBigIntId } from '@/common/utils/bigint';

export function assertCanManageEvent(actor: AuthUserDTO, eventManagerId: bigint): void {
  if (actor.baseRole === 'admin') return;
  if (actor.baseRole === 'manager' && parseBigIntId(actor.id, 'userId') === eventManagerId) return;
  throw new AppException(
    HttpStatus.FORBIDDEN,
    'FORBIDDEN',
    'You can only manage events that you created'
  );
}
