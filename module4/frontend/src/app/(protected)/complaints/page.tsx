'use client';

import { useEffect, useState } from 'react';
import { complaintsApi } from '@/lib/api/module3';
import { createComplaintSchema } from '@/lib/validations/module3.schema';
import type { ComplaintItem } from '@/types/module3';

export default function ComplaintsPage() {
  const [items, setItems] = useState<ComplaintItem[]>([]);
  const [registrationId, setRegistrationId] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function load() {
    try {
      setError('');
      const res = await complaintsApi.listMine({ page: 1, pageSize: 20 });
      setItems(res.data ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không tải được danh sách khiếu nại');
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = createComplaintSchema.safeParse({
      registrationId: registrationId || null,
      title,
      description,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Dữ liệu không hợp lệ');
      return;
    }
    setLoading(true);
    setError('');
    try {
      await complaintsApi.create(parsed.data);
      setRegistrationId('');
      setTitle('');
      setDescription('');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gửi khiếu nại thất bại');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6 p-6">
      <h1 className="text-2xl font-semibold">Khiếu nại điểm rèn luyện</h1>
      {error && <div className="rounded border border-red-300 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      <form onSubmit={handleSubmit} className="space-y-3 rounded-lg border p-4">
        <h2 className="font-medium">Gửi khiếu nại mới</h2>
        <input className="w-full rounded border px-3 py-2 text-sm" placeholder="Mã đăng ký sự kiện (không bắt buộc)" value={registrationId} onChange={(e) => setRegistrationId(e.target.value)} />
        <input className="w-full rounded border px-3 py-2 text-sm" placeholder="Tiêu đề khiếu nại *" value={title} onChange={(e) => setTitle(e.target.value)} />
        <textarea className="w-full rounded border px-3 py-2 text-sm" rows={3} placeholder="Nội dung chi tiết *" value={description} onChange={(e) => setDescription(e.target.value)} />
        <button disabled={loading} className="rounded bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50" type="submit">
          {loading ? 'Đang gửi...' : 'Gửi khiếu nại'}
        </button>
      </form>
      <div className="rounded-lg border">
        <table className="w-full text-sm">
          <thead className="border-b bg-muted/50 text-left">
            <tr>
              <th className="p-3">ID</th>
              <th className="p-3">Tiêu đề</th>
              <th className="p-3">Trạng thái</th>
              <th className="p-3">Phản hồi</th>
            </tr>
          </thead>
          <tbody>
            {items.length === 0 ? (
              <tr><td colSpan={4} className="p-4 text-center text-muted-foreground">Chưa có khiếu nại nào</td></tr>
            ) : items.map((item) => (
              <tr key={item.id} className="border-b last:border-0">
                <td className="p-3">{item.id}</td>
                <td className="p-3 font-medium">{item.title}</td>
                <td className="p-3">{item.status}</td>
                <td className="p-3 text-muted-foreground">{item.response ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
