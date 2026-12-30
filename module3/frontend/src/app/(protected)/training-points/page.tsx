'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/components/providers/auth-provider';
import { trainingPointsApi } from '@/lib/api/module3';
import { PERMISSIONS } from '@/lib/rbac/permissions';
import { calculateTrainingPointsSchema } from '@/lib/validations/module3.schema';
import type { TrainingPointSummaryItem } from '@/types/module3';

export default function TrainingPointsPage() {
  const { user, hasPermission } = useAuth();
  const canViewAllSummaries = user.baseRole !== 'student';
  const canCalculate = hasPermission(PERMISSIONS.TRAINING_POINTS_CALCULATE);

  const [semester, setSemester] = useState('');
  const [calcSemester, setCalcSemester] = useState('2026-1');
  const [summaries, setSummaries] = useState<TrainingPointSummaryItem[]>([]);
  const [myPoints, setMyPoints] = useState<unknown>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function load() {
    try {
      setError('');
      const meRes = await trainingPointsApi.getMine(semester || undefined);
      setMyPoints(meRes.data);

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
      <div className="rounded-lg border p-4">
        <h2 className="mb-2 font-medium">Điểm cá nhân của tôi</h2>
        <pre className="overflow-auto rounded bg-muted p-3 text-xs">{JSON.stringify(myPoints, null, 2)}</pre>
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
