import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const CATEGORIES = [
  { code: 'ACADEMIC', name: 'Học tập & Nghiên cứu khoa học' },
  { code: 'CULTURE_SPORT', name: 'Văn hóa – Văn nghệ – Thể thao' },
  { code: 'VOLUNTEER', name: 'Tình nguyện – Công tác xã hội' },
  { code: 'CIVIC', name: 'Chính trị – Xã hội' },
  { code: 'CAREER', name: 'Hướng nghiệp & Kỹ năng' },
] as const;

const PARTICIPATION_TYPES = [
  { code: 'PARTICIPANT', name: 'Người tham gia', description: 'Tham dự trực tiếp hoạt động' },
  { code: 'CHEERER', name: 'Cổ vũ', description: 'Tham gia cổ vũ, hỗ trợ tinh thần' },
  { code: 'ORGANIZER', name: 'Ban tổ chức', description: 'Thành viên ban tổ chức' },
] as const;

const WEIGHTS: Record<string, Record<string, number>> = {
  ACADEMIC: { PARTICIPANT: 3, CHEERER: 1, ORGANIZER: 5 },
  CULTURE_SPORT: { PARTICIPANT: 3, CHEERER: 1.5, ORGANIZER: 5 },
  VOLUNTEER: { PARTICIPANT: 4, CHEERER: 2, ORGANIZER: 6 },
  CIVIC: { PARTICIPANT: 3, CHEERER: 1, ORGANIZER: 4 },
  CAREER: { PARTICIPANT: 3, CHEERER: 1, ORGANIZER: 5 },
};

async function main() {
  const categoryIds = new Map<string, bigint>();
  for (const c of CATEGORIES) {
    const row = await prisma.event_categories.upsert({
      where: { code: c.code },
      update: {},
      create: { code: c.code, name: c.name },
    });
    categoryIds.set(c.code, row.id);
  }

  const typeIds = new Map<string, bigint>();
  for (const t of PARTICIPATION_TYPES) {
    const row = await prisma.participation_types.upsert({
      where: { code: t.code },
      update: {},
      create: { code: t.code, name: t.name, description: t.description },
    });
    typeIds.set(t.code, row.id);
  }

  for (const [categoryCode, byType] of Object.entries(WEIGHTS)) {
    for (const [typeCode, points] of Object.entries(byType)) {
      const category_id = categoryIds.get(categoryCode)!;
      const participation_type_id = typeIds.get(typeCode)!;
      await prisma.point_weights.upsert({
        where: { category_id_participation_type_id: { category_id, participation_type_id } },
        update: {},
        create: { category_id, participation_type_id, points },
      });
    }
  }

  if (process.env.SEED_SAMPLE_EVENTS === 'true') {
    const manager = await prisma.users.findUnique({ where: { email: 'manager@system.edu.vn' } });
    if (!manager) throw new Error('manager@system.edu.vn not found — run `npm run db:seed` first');

    const existing = await prisma.events.count({ where: { manager_id: manager.id } });
    if (existing === 0) {
      const day = 24 * 60 * 60 * 1000;
      const now = Date.now();
      const at = (offsetMs: number) => new Date(now + offsetMs);
      await prisma.events.createMany({
        data: [
          {
            title: 'Hội thảo Định hướng nghề nghiệp CNTT',
            description: 'Gặp gỡ doanh nghiệp, chia sẻ lộ trình nghề nghiệp.',
            semester: '2026-1',
            location: 'Hội trường A',
            category_id: categoryIds.get('CAREER')!,
            manager_id: manager.id,
            start_time: at(7 * day),
            end_time: at(7 * day + 3 * 60 * 60 * 1000),
            max_participants: 100,
          },
          {
            title: 'Chiến dịch Mùa hè xanh',
            description: 'Hoạt động tình nguyện tại địa phương.',
            semester: '2026-1',
            location: 'Xã Phong Điền',
            category_id: categoryIds.get('VOLUNTEER')!,
            manager_id: manager.id,
            start_time: at(-60 * 60 * 1000),
            end_time: at(5 * 60 * 60 * 1000),
            max_participants: 30,
          },
          {
            title: 'Giải bóng đá sinh viên',
            description: 'Giải đấu giao hữu giữa các khoa.',
            semester: '2026-1',
            location: 'Sân vận động trường',
            category_id: categoryIds.get('CULTURE_SPORT')!,
            manager_id: manager.id,
            start_time: at(-5 * day),
            end_time: at(-5 * day + 4 * 60 * 60 * 1000),
            max_participants: null,
          },
        ],
      });
    }
  }

  console.log('Module 2 seed completed');
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
