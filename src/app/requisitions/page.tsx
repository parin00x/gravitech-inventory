'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ClipboardList,
  Clock,
  CheckCircle2,
  Package,
  MapPin,
  RefreshCw,
  Loader2,
  User,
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

export default function RequisitionsPage() {
  const [requisitions, setRequisitions] = useState<Requisition[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fetchRequisitions = async () => {
    setLoading(true);
    setErrorMsg(null);
    const { data, error } = await supabase
      .from('requisitions')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching requisitions:', error.message);
      setErrorMsg(`โหลดข้อมูลไม่ได้: ${error.message}`);
    } else {
      setRequisitions(data || []);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchRequisitions();
  }, []);

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'approved':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-green-50 text-green-700 border border-green-200 text-xs font-medium">
            <CheckCircle2 className="w-3.5 h-3.5" />
            อนุมัติแล้ว
          </span>
        );
      case 'completed':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-200 text-xs font-medium">
            <CheckCircle2 className="w-3.5 h-3.5" />
            เบิกสำเร็จ
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200 text-xs font-medium">
            <Clock className="w-3.5 h-3.5" />
            รอดำเนินการ
          </span>
        );
    }
  };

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
              <div className="w-8 h-8 rounded-lg bg-green-700 flex items-center justify-center text-white">
                <ClipboardList className="w-4 h-4" />
              </div>
              <div>
                <h1 className="font-bold text-slate-900 leading-tight text-sm sm:text-base">
                  ประวัติใบเบิกอะไหล่
                </h1>
                <p className="text-[11px] text-slate-500">Gravitech Thai Warehouse</p>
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
          <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
            {errorMsg}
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
          <div className="bg-white rounded-xl border border-slate-200 p-12 text-center space-y-3">
            <ClipboardList className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="text-slate-500 text-sm">ยังไม่มีประวัติใบเบิกในระบบ</p>
            <Link
              href="/catalog"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-green-700 hover:bg-green-800 text-white text-xs font-medium transition"
            >
              กลับไปเลือกอะไหล่
            </Link>
          </div>
        ) : (
          requisitions.map((req) => (
            <div
              key={req.id}
              className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden"
            >
              {/* หัวการ์ด */}
              <div className="px-5 py-3.5 bg-slate-50/70 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                  <span className="font-mono font-semibold text-slate-800">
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
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-slate-500">
                    รวม {req.total_items} ชิ้น
                  </span>
                  {getStatusBadge(req.status)}
                </div>
              </div>

              {/* รายการอะไหล่ในใบเบิก */}
              <div className="p-4 divide-y divide-slate-100">
                {(req.items || []).map((item, idx) => (
                  <div
                    key={`${req.id}-${idx}`}
                    className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3 text-sm"
                  >
                    <div className="flex items-center gap-3">
                      <Package className="w-4 h-4 text-green-700 flex-shrink-0" />
                      <div>
                        <div className="font-semibold text-green-800">
                          {item.part_number}
                        </div>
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
                      <span className="text-xs font-normal text-slate-400">
                        {item.unit}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))
        )}
      </main>
    </div>
  );
}