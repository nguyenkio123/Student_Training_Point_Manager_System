import { HttpStatus, Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { AppException } from '@/common/errors/app.exception';
import type { AuthUserDTO } from '@/common/types/auth.types';
import { parseBigIntId } from '@/common/utils/bigint';
import type { ReportQueryInput } from '@/common/validations/module4.schema';
import { PrismaService } from '@/modules/prisma/prisma.service';
import { buildWorkbook, toLocalExcelDate } from './workbook';

const DATE_FMT = 'dd/mm/yyyy hh:mm';

const TEXT = {
  vi: {
    summarySheet: 'Tổng hợp', detailSheet: 'Chi tiết', listSheet: 'Danh sách', byEventSheet: 'Theo sự kiện',
    pointsTitle: 'BÁO CÁO ĐIỂM RÈN LUYỆN', participationTitle: 'BÁO CÁO THAM GIA SỰ KIỆN',
    semester: 'Học kỳ', allSemesters: 'Tất cả học kỳ', no: 'STT', code: 'MSSV', name: 'Họ và tên',
    className: 'Lớp', faculty: 'Khoa', eventCount: 'Số sự kiện', total: 'Tổng điểm', event: 'Sự kiện',
    category: 'Danh mục', type: 'Hình thức', points: 'Điểm', awardedAt: 'Ngày cộng điểm',
    startTime: 'Bắt đầu', result: 'Kết quả', registeredAt: 'Ngày đăng ký',
    registered: 'Số đăng ký', successful: 'Thành công', unsuccessful: 'Không thành công', pending: 'Chờ xác nhận',
  },
  en: {
    summarySheet: 'Summary', detailSheet: 'Details', listSheet: 'Registrations', byEventSheet: 'By event',
    pointsTitle: 'TRAINING POINT REPORT', participationTitle: 'EVENT PARTICIPATION REPORT',
    semester: 'Semester', allSemesters: 'All semesters', no: 'No.', code: 'Student ID', name: 'Full name',
    className: 'Class', faculty: 'Faculty', eventCount: 'Events', total: 'Total points', event: 'Event',
    category: 'Category', type: 'Participation type', points: 'Points', awardedAt: 'Awarded at',
    startTime: 'Starts', result: 'Result', registeredAt: 'Registered at',
    registered: 'Registrations', successful: 'Successful', unsuccessful: 'Unsuccessful', pending: 'Pending',
  },
} as const;

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  // Reports contain other students' data, so a student base role is refused
  // even if a custom role grants reports:export.
  private assertStaff(actor: AuthUserDTO) {
    if (actor.baseRole === 'student') {
      throw new AppException(HttpStatus.FORBIDDEN, 'FORBIDDEN', 'Students cannot export reports');
    }
  }

  // Managers only see participation for events they created (same rule as Module 2).
  private eventScope(actor: AuthUserDTO): Prisma.eventsWhereInput {
    return actor.baseRole === 'admin' ? {} : { manager_id: parseBigIntId(actor.id, 'userId') };
  }

  private studentFilter(query: ReportQueryInput): Prisma.usersWhereInput {
    return {
      ...(query.faculty ? { faculty: query.faculty } : {}),
      ...(query.className ? { class_name: query.className } : {}),
    };
  }

  async getMeta(actor: AuthUserDTO) {
    this.assertStaff(actor);
    const [semesters, students, events] = await Promise.all([
      this.prisma.events.findMany({
        select: { semester: true },
        distinct: ['semester'],
        orderBy: { semester: 'desc' },
      }),
      this.prisma.users.findMany({
        where: { role: 'student' },
        select: { faculty: true, class_name: true },
        distinct: ['faculty', 'class_name'],
      }),
      this.prisma.events.findMany({
        where: this.eventScope(actor),
        select: { id: true, title: true, semester: true },
        orderBy: { start_time: 'desc' },
      }),
    ]);

    const unique = (values: Array<string | null>) =>
      [...new Set(values.filter((v): v is string => Boolean(v)))].sort((a, b) => a.localeCompare(b, 'vi'));

    return {
      semesters: semesters.map((s) => s.semester),
      faculties: unique(students.map((s) => s.faculty)),
      classNames: unique(students.map((s) => s.class_name)),
      events: events.map((e) => ({ id: e.id.toString(), title: e.title, semester: e.semester })),
    };
  }

  async exportTrainingPoints(actor: AuthUserDTO, query: ReportQueryInput): Promise<Buffer> {
    this.assertStaff(actor);
    const t = TEXT[query.lang];

    const students = await this.prisma.users.findMany({
      where: { role: 'student', ...this.studentFilter(query) },
      select: {
        student_code: true,
        full_name: true,
        faculty: true,
        class_name: true,
        training_points: {
          where: query.semester ? { semester: query.semester } : {},
          include: {
            event_registrations: {
              include: {
                participation_types: true,
                events: { include: { event_categories: true } },
              },
            },
          },
          orderBy: [{ semester: 'desc' }, { awarded_at: 'asc' }],
        },
      },
      orderBy: [{ class_name: 'asc' }, { student_code: 'asc' }],
    });

    const scope = `${t.semester}: ${query.semester || t.allSemesters}`;

    return buildWorkbook([
      {
        name: t.summarySheet,
        title: `${t.pointsTitle} — ${scope}`,
        columns: [
          { header: t.no, width: 6 },
          { header: t.code, width: 14 },
          { header: t.name, width: 28 },
          { header: t.className, width: 12 },
          { header: t.faculty, width: 30 },
          { header: t.eventCount, width: 12 },
          { header: t.total, width: 12, numFmt: '0.00' },
        ],
        rows: students.map((s, index) => [
          index + 1,
          s.student_code,
          s.full_name,
          s.class_name,
          s.faculty,
          s.training_points.length,
          s.training_points.reduce((sum, p) => sum + Math.round(Number(p.points) * 100), 0) / 100,
        ]),
      },
      {
        name: t.detailSheet,
        title: `${t.pointsTitle} — ${scope}`,
        columns: [
          { header: t.code, width: 14 },
          { header: t.name, width: 28 },
          { header: t.semester, width: 10 },
          { header: t.event, width: 40 },
          { header: t.category, width: 24 },
          { header: t.type, width: 18 },
          { header: t.points, width: 10, numFmt: '0.00' },
          { header: t.awardedAt, width: 18, numFmt: DATE_FMT },
        ],
        rows: students.flatMap((s) =>
          s.training_points.map((p) => [
            s.student_code,
            s.full_name,
            p.semester,
            p.event_registrations.events.title,
            p.event_registrations.events.event_categories.name,
            p.event_registrations.participation_types.name,
            Number(p.points),
            toLocalExcelDate(p.awarded_at),
          ])
        ),
      },
    ]);
  }

  async exportParticipation(actor: AuthUserDTO, query: ReportQueryInput): Promise<Buffer> {
    this.assertStaff(actor);
    const t = TEXT[query.lang];

    const rows = await this.prisma.event_registrations.findMany({
      where: {
        events: {
          ...this.eventScope(actor),
          ...(query.semester ? { semester: query.semester } : {}),
        },
        ...(query.eventId ? { event_id: parseBigIntId(query.eventId, 'eventId') } : {}),
        users: this.studentFilter(query),
      },
      include: {
        events: true,
        participation_types: true,
        training_points: true,
        users: { select: { student_code: true, full_name: true, class_name: true, faculty: true } },
      },
      orderBy: [{ events: { start_time: 'desc' } }, { users: { student_code: 'asc' } }],
    });

    const byEvent = new Map<
      string,
      { title: string; semester: string; start: Date; total: number; successful: number; unsuccessful: number; pending: number }
    >();
    for (const row of rows) {
      const key = row.event_id.toString();
      const entry = byEvent.get(key) ?? {
        title: row.events.title,
        semester: row.events.semester,
        start: row.events.start_time,
        total: 0,
        successful: 0,
        unsuccessful: 0,
        pending: 0,
      };
      entry.total += 1;
      entry[row.result] += 1;
      byEvent.set(key, entry);
    }

    const scope = `${t.semester}: ${query.semester || t.allSemesters}`;

    return buildWorkbook([
      {
        name: t.listSheet,
        title: `${t.participationTitle} — ${scope}`,
        columns: [
          { header: t.event, width: 40 },
          { header: t.semester, width: 10 },
          { header: t.code, width: 14 },
          { header: t.name, width: 28 },
          { header: t.className, width: 12 },
          { header: t.faculty, width: 30 },
          { header: t.type, width: 18 },
          { header: t.result, width: 18 },
          { header: t.points, width: 10, numFmt: '0.00' },
          { header: t.registeredAt, width: 18, numFmt: DATE_FMT },
        ],
        rows: rows.map((r) => [
          r.events.title,
          r.events.semester,
          r.users.student_code,
          r.users.full_name,
          r.users.class_name,
          r.users.faculty,
          r.participation_types.name,
          t[r.result],
          r.training_points ? Number(r.training_points.points) : 0,
          toLocalExcelDate(r.registered_at),
        ]),
      },
      {
        name: t.byEventSheet,
        title: `${t.participationTitle} — ${scope}`,
        columns: [
          { header: t.event, width: 40 },
          { header: t.semester, width: 10 },
          { header: t.startTime, width: 18, numFmt: DATE_FMT },
          { header: t.registered, width: 14 },
          { header: t.successful, width: 14 },
          { header: t.unsuccessful, width: 18 },
          { header: t.pending, width: 16 },
        ],
        rows: [...byEvent.values()].map((e) => [
          e.title,
          e.semester,
          toLocalExcelDate(e.start),
          e.total,
          e.successful,
          e.unsuccessful,
          e.pending,
        ]),
      },
    ]);
  }
}
