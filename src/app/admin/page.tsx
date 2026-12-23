'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ShieldCheck,
  CheckCircle2,
  Clock,
  Package,
  RefreshCw,
  Loader2,
  User,
  MapPin,
  AlertCircle,
} from 'lucide-react';
import { supabase } from '@/lib/supabase/client';

type RequisitionItem = {
  id: string;
  part_number: string;
  name: string;
  bin_location: string | null;
  qty: number;
  unit: string;
};

type Requisition = {
  id: string;
  user_email: string;
  items: RequisitionItem[];
  total_items: number;
  status: string;
  created_at: string;
};

export default function AdminPage() {
  const [requisitions, setRequisitions] = useState<Requisition[]>([]);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fetchRequisitions = async () => {
    setLoading(true);
    setErrorMsg(null);
    const { data, error } = await supabase
      .from('requisitions')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      setErrorMsg(`โหลดข้อมูลไม่ได้: ${error.message}`);
    } else {
      setRequisitions(data || []);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchRequisitions();
  }, []);

  // ฟังก์ชันอนุมัติใบเบิก + ตัดสต๊อกอัตโนมัติ
  const handleApprove = async (req: Requisition) => {
    if (!confirm(`ยืนยันอนุมัติใบเบิก #${req.id.slice(0, 8).toUpperCase()} และตัดสต๊อกอัตโนมัติใช่หรือไม่?`)) {
      return;
    }

    setProcessingId(req.id);
    setErrorMsg(null);

    try {
      // 1. วนลูปตัดสต๊อกทีละรายการในตาราง components
      for (const item of req.items) {
        const { data: comp, error: fetchErr } = await supabase
          .from('components')
          .select('stock')
          .eq('id', item.id)
          .single();

        if (fetchErr || !comp) {
          throw new Error(`ไม่พบอะไหล่ ${item.part_number} ในคลัง`);
        }

        const newStock = Math.max(0, comp.stock - item.qty);

        const { error: updateErr } = await supabase
          .from('components')
          .update({ stock: newStock })
          .eq('id', item.id);

        if (updateErr) {
          throw new Error(`ตัดสต๊อก ${item.part_number} ไม่สำเร็จ: ${updateErr.message}`);
        }
      }

      // 2. อัปเดตสถานะใบเบิกเป็น approved
      const { error: reqErr } = await supabase
        .from('requisitions')
        .update({ status: 'approved' })
        .eq('id', req.id);

      if (reqErr) {
        throw new Error(`อัปเดตสถานะใบเบิกไม่สำเร็จ: ${reqErr.message}`);
      }

      alert('อนุมัติใบเบิกและตัดสต๊อกเรียบร้อยแล้ว!');
      fetchRequisitions();
    } catch (err: any) {
      setErrorMsg(err.message || 'เกิดข้อผิดพลาดในการอนุมัติ');
    } finally {
      setProcessingId(null);
    }
  };

  const pendingCount = requisitions.filter((r) => r.status === 'pending').length;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200 shadow-sm">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link
              href="/catalog"
              className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 transition"
              title="กลับไปหน้าคลังอะไหล่"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-slate-900 flex items-center justify-center text-white">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div>
                <h1 className="font-bold text-slate-900 leading-tight text-sm sm:text-base">
                  Admin • อนุมัติใบเบิก & ตัดสต๊อก
                </h1>
                <p className="text-[11px] text-slate-500">
                  รอดำเนินการ {pendingCount} รายการ
                </p>
              </div>
            </div>
          </div>

          <button
            onClick={fetchRequisitions}
            disabled={loading}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>รีเฟรช</span>
          </button>
        </div>
      </header>

      {/* Content */}
      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-4">
        {errorMsg && (
          <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {loading ? (
          <div className="py-20 text-center text-slate-400">
            <div className="inline-flex items-center gap-2">
              <Loader2 className="w-5 h-5 animate-spin text-green-700" />
              <span>กำลังโหลดรายการใบเบิก...</span>
            </div>
          </div>
        ) : requisitions.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 p-12 text-center text-slate-500 text-sm">
            ยังไม่มีรายการใบเบิกในระบบ
          </div>
        ) : (
          requisitions.map((req) => {
            const isPending = req.status === 'pending';
            const isProcessing = processingId === req.id;

            return (
              <div
                key={req.id}
                className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden"
              >
                <div className="px-5 py-3.5 bg-slate-50/70 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                    <span className="font-mono font-semibold text-slate-900">
                      #{req.id.slice(0, 8).toUpperCase()}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <User className="w-3.5 h-3.5 text-slate-400" />
                      {req.user_email}
                    </span>
                    <span className="text-slate-400">
                      {new Date(req.created_at).toLocaleString('th-TH', {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      })}
                    </span>
                  </div>

                  {isPending ? (
                    <button
                      onClick={() => handleApprove(req)}
                      disabled={isProcessing}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-green-700 hover:bg-green-800 disabled:opacity-50 text-white text-xs font-medium transition"
                    >
                      {isProcessing ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      )}
                      <span>{isProcessing ? 'กำลังตัดสต๊อก...' : 'อนุมัติ & ตัดสต๊อก'}</span>
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-green-50 text-green-700 border border-green-200 text-xs font-medium">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      อนุมัติและตัดสต๊อกแล้ว
                    </span>
                  )}
                </div>

                <div className="p-4 divide-y divide-slate-100">
                  {(req.items || []).map((item, idx) => (
                    <div
                      key={`${req.id}-${idx}`}
                      className="py-2 first:pt-0 last:pb-0 flex items-center justify-between gap-3 text-sm"
                    >
                      <div className="flex items-center gap-3">
                        <Package className="w-4 h-4 text-green-700 flex-shrink-0" />
                        <div>
                          <div className="font-semibold text-green-800">{item.part_number}</div>
                          <div className="text-xs text-slate-500 flex items-center gap-2">
                            <span>{item.name}</span>
                            {item.bin_location && (
                              <span className="inline-flex items-center gap-0.5 text-green-700 font-mono">
                                <MapPin className="w-3 h-3" />
                                {item.bin_location}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="font-semibold text-slate-800 whitespace-nowrap">
                        x{item.qty}{' '}
                        <span className="text-xs font-normal text-slate-400">{item.unit}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })
        )}
      </main>
    </div>
  );
}