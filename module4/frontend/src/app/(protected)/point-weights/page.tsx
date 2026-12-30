'use client';

import { useEffect, useState } from 'react';
import { pointWeightsApi } from '@/lib/api/module3';
import { createPointWeightSchema } from '@/lib/validations/module3.schema';
import type { PointWeightItem, PointWeightMeta } from '@/types/module3';

export default function PointWeightsPage() {
  const [meta, setMeta] = useState<PointWeightMeta>({ categories: [], participationTypes: [] });
  const [items, setItems] = useState<PointWeightItem[]>([]);
  const [categoryId, setCategoryId] = useState('');
  const [participationTypeId, setParticipationTypeId] = useState('');
  const [points, setPoints] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');

  async function load() {
    try {
      setError('');
      const [metaRes, listRes] = await Promise.all([pointWeightsApi.getMeta(), pointWeightsApi.list()]);
      setMeta(metaRes.data);
      setItems(listRes.data ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không tải được cấu hình trọng số điểm');
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const parsed = createPointWeightSchema.safeParse({
      categoryId,
      participationTypeId,
      points: Number(points),
      description: description || null,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Dữ liệu không hợp lệ');
      return;
    }
    try {
      await pointWeightsApi.create(parsed.data);
      setPoints('');
      setDescription('');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Tạo quy tắc thất bại');
    }
  }

  async function handleDelete(id: string) {
    try {
      await pointWeightsApi.remove(id);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể xóa quy tắc này');
    }
  }

  return (
    <div className="space-y-6 p-6">
      <h1 className="text-2xl font-semibold">Quy tắc & trọng số điểm</h1>
      {error && <div className="rounded border border-red-300 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      <form onSubmit={handleCreate} className="grid gap-3 rounded-lg border p-4 md:grid-cols-4">
        <select className="rounded border px-3 py-2 text-sm" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
          <option value="">Chọn danh mục</option>
          {meta.categories.map((c) => (<option key={c.id} value={c.id}>{c.name}</option>))}
        </select>
        <select className="rounded border px-3 py-2 text-sm" value={participationTypeId} onChange={(e) => setParticipationTypeId(e.target.value)}>
          <option value="">Loại tham gia</option>
          {meta.participationTypes.map((p) => (<option key={p.id} value={p.id}>{p.name}</option>))}
        </select>
        <input type="number" step="0.01" min="0" max="999.99" className="rounded border px-3 py-2 text-sm" placeholder="Số điểm" value={points} onChange={(e) => setPoints(e.target.value)} />
        <button className="rounded bg-primary px-4 py-2 text-sm font-medium text-primary-foreground" type="submit">Thêm quy tắc</button>
        <input className="rounded border px-3 py-2 text-sm md:col-span-4" placeholder="Mô tả (không bắt buộc)" value={description} onChange={(e) => setDescription(e.target.value)} />
      </form>
      <div className="rounded-lg border">
        <table className="w-full text-sm">
          <thead className="border-b bg-muted/50 text-left">
            <tr>
              <th className="p-3">Danh mục</th>
              <th className="p-3">Loại tham gia</th>
              <th className="p-3">Điểm</th>
              <th className="p-3">Mô tả</th>
              <th className="p-3 text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {items.length === 0 ? (
              <tr><td colSpan={5} className="p-4 text-center text-muted-foreground">Chưa có quy tắc nào</td></tr>
            ) : items.map((item) => (
              <tr key={item.id} className="border-b last:border-0">
                <td className="p-3">{item.categoryName ?? item.categoryId}</td>
                <td className="p-3">{item.participationTypeName ?? item.participationTypeId}</td>
                <td className="p-3 font-medium">{item.points}</td>
                <td className="p-3 text-muted-foreground">{item.description ?? '—'}</td>
                <td className="p-3 text-right">
                  <button onClick={() => void handleDelete(item.id)} className="text-xs text-red-600 hover:underline" type="button">Xóa</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
