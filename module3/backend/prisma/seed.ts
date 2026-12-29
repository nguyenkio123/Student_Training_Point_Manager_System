import { PrismaClient, user_role } from '@prisma/client';
import bcrypt from 'bcryptjs';
import {
  DEFAULT_ROLE_PERMISSIONS,
  PERMISSION_CATALOG,
} from '../src/common/constants/permissions';

const prisma = new PrismaClient();

async function seedPermissions() {
  const permissionMap = new Map<string, bigint>();

  for (const perm of PERMISSION_CATALOG) {
    const saved = await prisma.permissions.upsert({
      where: { code: perm.code },
      update: {
        name: perm.name,
        module: perm.module,
        description: perm.description,
      },
      create: {
        code: perm.code,
        name: perm.name,
        module: perm.module,
        description: perm.description,
      },
    });
    permissionMap.set(saved.code, saved.id);
  }

  return permissionMap;
}

async function seedRoles(permissionMap: Map<string, bigint>) {
  const roleDefs: Array<{
    code: 'ADMIN' | 'MANAGER' | 'STUDENT';
    name: string;
    description: string;
    base_role: user_role;
  }> = [
    {
      code: 'ADMIN',
      name: 'Administrator',
      description: 'Full system administrator with protected core governance permissions',
      base_role: 'admin',
    },
    {
      code: 'MANAGER',
      name: 'Event & Point Manager',
      description: 'Staff/advisor managing events, training point calculation, and complaints',
      base_role: 'manager',
    },
    {
      code: 'STUDENT',
      name: 'Student',
      description: 'Student participant accessing events, training points, and complaints',
      base_role: 'student',
    },
  ];

  const roleMap = new Map<string, bigint>();

  for (const def of roleDefs) {
    const existing = await prisma.system_roles.findUnique({
      where: { code: def.code },
      select: { id: true },
    });

    const role = await prisma.system_roles.upsert({
      where: { code: def.code },
      update: {
        name: def.name,
        description: def.description,
        base_role: def.base_role,
        is_system: true,
      },
      create: {
        code: def.code,
        name: def.name,
        description: def.description,
        base_role: def.base_role,
        is_system: true,
      },
    });

    roleMap.set(def.code, role.id);

    // Seed default role permissions only when creating the role for the first time
    // (or always ensure ADMIN keeps its full defaults when newly provisioned)
    if (!existing) {
      const codes = DEFAULT_ROLE_PERMISSIONS[def.code];
      const rows = codes
        .map((code) => permissionMap.get(code))
        .filter((pid): pid is bigint => pid !== undefined)
        .map((permission_id) => ({
          role_id: role.id,
          permission_id,
        }));

      if (rows.length > 0) {
        await prisma.role_permissions.createMany({
          data: rows,
          skipDuplicates: true,
        });
      }
    }
  }

  return roleMap;
}

async function seedUsers(roleMap: Map<string, bigint>) {
  const adminRoleId = roleMap.get('ADMIN');
  const managerRoleId = roleMap.get('MANAGER');
  const studentRoleId = roleMap.get('STUDENT');

  if (!adminRoleId || !managerRoleId || !studentRoleId) {
    throw new Error('Required system roles were not created.');
  }

  const accounts = [
    {
      email: 'admin@system.edu.vn',
      passwordPlain: 'Admin@123',
      full_name: 'System Administrator',
      role: 'admin' as user_role,
      custom_role_id: adminRoleId,
      student_code: null,
      faculty: 'Phòng Công tác Sinh viên',
      class_name: null,
    },
    {
      email: 'manager@system.edu.vn',
      passwordPlain: 'Manager@123',
      full_name: 'Event Manager',
      role: 'manager' as user_role,
      custom_role_id: managerRoleId,
      student_code: null,
      faculty: 'Khoa Công nghệ Thông tin',
      class_name: null,
    },
    {
      email: 'student@system.edu.vn',
      passwordPlain: 'Student@123',
      full_name: 'Nguyễn Văn An',
      role: 'student' as user_role,
      custom_role_id: studentRoleId,
      student_code: 'SV2024001',
      faculty: 'Khoa Công nghệ Thông tin',
      class_name: '24CNTT1',
    },
  ];

  for (const acc of accounts) {
    const password_hash = await bcrypt.hash(acc.passwordPlain, 10);
    await prisma.users.upsert({
      where: { email: acc.email },
      update: {},
      create: {
        email: acc.email,
        password_hash,
        full_name: acc.full_name,
        role: acc.role,
        custom_role_id: acc.custom_role_id,
        student_code: acc.student_code,
        faculty: acc.faculty,
        class_name: acc.class_name,
        is_active: true,
      },
    });
  }
}

async function main() {
  const permissionMap = await seedPermissions();
  const roleMap = await seedRoles(permissionMap);
  await seedUsers(roleMap);
  console.log(
    `Seed completed: ${permissionMap.size} permissions, ${roleMap.size} system roles, 3 demo accounts.`
  );
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
