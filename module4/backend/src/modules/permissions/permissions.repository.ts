import { Injectable } from '@nestjs/common';
import type { PermissionDTO } from '@/common/types/auth.types';
import { PrismaService } from '@/modules/prisma/prisma.service';

function toPermissionDTO(row: {
  id: bigint;
  code: string;
  name: string;
  module: string;
  description: string | null;
}): PermissionDTO {
  return {
    id: row.id.toString(),
    code: row.code,
    name: row.name,
    module: row.module,
    description: row.description,
  };
}

@Injectable()
export class PermissionsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async listAllPermissions(): Promise<PermissionDTO[]> {
    const rows = await this.prisma.permissions.findMany({
      orderBy: [{ module: 'asc' }, { id: 'asc' }],
    });
    return rows.map(toPermissionDTO);
  }

  async findPermissionsByIds(ids: bigint[]): Promise<PermissionDTO[]> {
    if (ids.length === 0) return [];
    const rows = await this.prisma.permissions.findMany({
      where: { id: { in: ids } },
      orderBy: [{ module: 'asc' }, { id: 'asc' }],
    });
    return rows.map(toPermissionDTO);
  }
}
