'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/components/providers/auth-provider';
import { trainingPointsApi } from '@/lib/api/module3';
import { PERMISSIONS } from '@/lib/rbac/permissions';
import { calculateTrainingPointsSchema } from '@/lib/validations/module3.schema';
import type { TrainingPointSummaryItem } from '@/types/module3';

interface MyTrainingPointsData {
  student?: {
    id?: string;
    studentCode?: string | null;
    fullName?: string | null;
    email?: string | null;
    faculty?: string | null;
    className?: string | null;
  };
  semester?: string;
  semesters?: string[];
  totalPoints?: number;
  bySemester?: Array<{ semester: string; totalPoints: number }>;
  byCategory?: Array<{ categoryCode?: string; categoryName?: string; name?: string; totalPoints?: number; points?: number }>;
  records?: Array<{
    id?: string;
    eventTitle?: string;
    title?: string;
    categoryName?: string;
    semester?: string;
    points?: number;
    awardedAt?: string;
  }>;
}

export default function TrainingPointsPage() {
  const { user, hasPermission } = useAuth();
  const canViewAllSummaries = user.baseRole !== 'student';
  const canCalculate = hasPermission(PERMISSIONS.TRAINING_POINTS_CALCULATE);

  const [semester, setSemester] = useState('');
  const [calcSemester, setCalcSemester] = useState('2026-1');
  const [summaries, setSummaries] = useState<TrainingPointSummaryItem[]>([]);
  const [myPoints, setMyPoints] = useState<MyTrainingPointsData | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function load() {
    try {
      setError('');
      const meRes = await trainingPointsApi.getMine(semester || undefined);
      setMyPoints((meRes.data ?? null) as MyTrainingPointsData | null);

      if (canViewAllSummaries) {
        const summaryRes = await trainingPointsApi.listSummary({
          semester: semester || undefined,
          page: 1,
          pageSize: 20,
        });
        setSummaries(summaryRes.data ?? []);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không tải được dữ liệu điểm rèn luyện');
    }
  }

  useEffect(() => {
    void load();
  }, [semester, canViewAllSummaries]);

  async function handleCalculate(e: React.FormEvent) {
    e.preventDefault();
    const parsed = calculateTrainingPointsSchema.safeParse({ semester: calcSemester });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Học kỳ không hợp lệ');
      return;
    }
    try {
      setError('');
      setMessage('');
      await trainingPointsApi.calculate(parsed.data);
      setMessage(`Đã tính và đồng bộ điểm cho học kỳ ${parsed.data.semester}`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Tính điểm thất bại');
    }
  }

  return (
    <div className="space-y-6 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Điểm rèn luyện</h1>
        <input className="rounded border px-3 py-2 text-sm" placeholder="Lọc học kỳ (vd: 2026-1)" value={semester} onChange={(e) => setSemester(e.target.value)} />
      </div>
      {error && <div className="rounded border border-red-300 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      {message && <div className="rounded border border-green-300 bg-green-50 p-3 text-sm text-green-700">{message}</div>}
      {canCalculate && (
        <form onSubmit={handleCalculate} className="flex flex-wrap items-center gap-3 rounded-lg border p-4">
          <span className="text-sm font-medium">Tính & đồng bộ điểm:</span>
          <input className="rounded border px-3 py-2 text-sm" placeholder="YYYY-1..3" value={calcSemester} onChange={(e) => setCalcSemester(e.target.value)} />
          <button className="rounded bg-primary px-4 py-2 text-sm font-medium text-primary-foreground" type="submit">Tính điểm</button>
        </form>
      )}
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl border bg-card p-5 sm:col-span-2">
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Thông tin sinh viên
            </p>
            <div className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <h2 className="text-lg font-semibold">
                {myPoints?.student?.fullName ?? user.fullName}
              </h2>
              {myPoints?.student?.studentCode && (
                <span className="rounded-md bg-muted px-2 py-0.5 font-mono text-xs text-muted-foreground">
                  {myPoints.student.studentCode}
                </span>
              )}
            </div>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
              <span>{myPoints?.student?.email ?? user.email}</span>
              {(myPoints?.student?.faculty || myPoints?.student?.className) && (
                <span>
                  {[myPoints?.student?.faculty, myPoints?.student?.className]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-xl border bg-card p-5">
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Tổng điểm rèn luyện
            </p>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-4xl font-bold tabular-nums text-primary">
                {myPoints?.totalPoints ?? 0}
              </span>
              <span className="text-sm text-muted-foreground">điểm</span>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Học kỳ: {myPoints?.semester && myPoints.semester !== 'all' ? myPoints.semester : 'Tất cả'}
            </p>
          </div>
        </div>

        {(myPoints?.byCategory?.length ?? 0) > 0 && (
          <div className="rounded-xl border bg-card p-5">
            <h3 className="mb-3 text-sm font-semibold">Điểm theo danh mục</h3>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {myPoints!.byCategory!.map((cat, idx) => (
                <div
                  key={cat.categoryCode ?? idx}
                  className="flex items-center justify-between rounded-lg border bg-muted/30 px-3.5 py-2.5 text-sm"
                >
                  <span className="truncate">{cat.categoryName ?? cat.name ?? cat.categoryCode ?? 'Danh mục'}</span>
                  <span className="ml-2 font-semibold tabular-nums text-primary">
                    {cat.totalPoints ?? cat.points ?? 0}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="overflow-x-auto rounded-xl border bg-card">
          <div className="border-b px-5 py-3.5">
            <h3 className="text-sm font-semibold">Lịch sử cộng điểm</h3>
          </div>
          <table className="w-full text-sm">
            <thead className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
              <tr>
                <th className="p-3.5">Sự kiện</th>
                <th className="hidden p-3.5 sm:table-cell">Danh mục</th>
                <th className="hidden p-3.5 sm:table-cell">Học kỳ</th>
                <th className="p-3.5 text-right">Điểm</th>
              </tr>
            </thead>
            <tbody>
              {(myPoints?.records?.length ?? 0) === 0 ? (
                <tr>
                  <td colSpan={4} className="p-8 text-center text-sm text-muted-foreground">
                    Chưa có lịch sử điểm rèn luyện nào.
                  </td>
                </tr>
              ) : (
                myPoints!.records!.map((rec, idx) => (
                  <tr key={rec.id ?? idx} className="border-b last:border-0">
                    <td className="p-3.5 font-medium">{rec.eventTitle ?? rec.title ?? '—'}</td>
                    <td className="hidden p-3.5 text-muted-foreground sm:table-cell">{rec.categoryName ?? '—'}</td>
                    <td className="hidden p-3.5 text-muted-foreground sm:table-cell">{rec.semester ?? '—'}</td>
                    <td className="p-3.5 text-right font-semibold tabular-nums text-primary">
                      +{rec.points ?? 0}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
      {canViewAllSummaries && (
        <div className="rounded-lg border">
          <table className="w-full text-sm">
            <thead className="border-b bg-muted/50 text-left">
              <tr>
                <th className="p-3">MSSV</th>
                <th className="p-3">Họ tên</th>
                <th className="p-3">Khoa / Lớp</th>
                <th className="p-3">Học kỳ</th>
                <th className="p-3 text-right">Tổng điểm</th>
              </tr>
            </thead>
            <tbody>
              {summaries.length === 0 ? (
                <tr><td colSpan={5} className="p-4 text-center text-muted-foreground">Chưa có dữ liệu tổng hợp điểm</td></tr>
              ) : summaries.map((row) => (
                <tr key={`${row.userId}-${row.semester ?? ''}`} className="border-b last:border-0">
                  <td className="p-3">{row.studentCode ?? row.userId}</td>
                  <td className="p-3 font-medium">{row.fullName ?? '—'}</td>
                  <td className="p-3">{[row.faculty, row.className].filter(Boolean).join(' / ') || '—'}</td>
                  <td className="p-3">{row.semester ?? '—'}</td>
                  <td className="p-3 text-right font-semibold">{row.totalPoints}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
