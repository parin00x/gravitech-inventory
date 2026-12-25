'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { isAdminEmail } from '@/lib/admin';
import Link from 'next/link';
import {
  ArrowLeft,
  ShieldCheck,
  CheckCircle2,
  Package,
  RefreshCw,
  Loader2,
  User,
  MapPin,
  AlertCircle,
  Plus,
  Pencil,
  Trash2,
  FileText,
  X,
  Save,
  Upload,
  Download,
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

type ComponentItem = {
  id: string;
  part_number: string;
  name: string;
  category: string;
  package: string | null;
  spec: string | null;
  stock: number;
  bin_location: string | null;
  unit: string;
  datasheet_url: string | null;
};

const CATEGORIES = ['MCU / Module', 'Resistors', 'Capacitors', 'Sensors', 'Connectors'];

const EMPTY_FORM = {
  part_number: '',
  name: '',
  category: 'MCU / Module',
  package: '',
  spec: '',
  stock: 0,
  bin_location: '',
  unit: 'pcs',
  datasheet_url: '',
};

// ฟังก์ชันแยกคอลัมน์ CSV ที่รองรับเครื่องหมายคำพูด "..."
function parseCSVLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  result.push(current.trim());
  return result;
}

export default function AdminPage() {
  const router = useRouter();
  const [checkingAuth, setCheckingAuth] = useState(true);

  const [activeTab, setActiveTab] = useState<'requisitions' | 'components'>('requisitions');
  const [requisitions, setRequisitions] = useState<Requisition[]>([]);
  const [components, setComponents] = useState<ComponentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // State สำหรับฟอร์มเพิ่ม/แก้ไขอะไหล่
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  // State สำหรับนำเข้า CSV
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importing, setImporting] = useState(false);

  const fetchAll = async () => {
    setLoading(true);
    setErrorMsg(null);

    const [reqRes, compRes] = await Promise.all([
      supabase.from('requisitions').select('*').order('created_at', { ascending: false }),
      supabase.from('components').select('*').order('part_number', { ascending: true }),
    ]);

    if (reqRes.error) {
      setErrorMsg(`โหลดใบเบิกไม่ได้: ${reqRes.error.message}`);
    } else {
      setRequisitions(reqRes.data || []);
    }

    if (compRes.error) {
      setErrorMsg(`โหลดรายการอะไหล่ไม่ได้: ${compRes.error.message}`);
    } else {
      setComponents(compRes.data || []);
    }

    setLoading(false);
  };

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      const email = data?.user?.email;
      if (!isAdminEmail(email)) {
        alert('คุณไม่มีสิทธิ์เข้าถึงหน้า Admin');
        router.replace('/catalog');
        return;
      }
      setCheckingAuth(false);
      fetchAll();
    });
  }, [router]);

  // อนุมัติใบเบิก + ตัดสต๊อกอัตโนมัติ
  const handleApprove = async (req: Requisition) => {
    if (!confirm(`ยืนยันอนุมัติใบเบิก #${req.id.slice(0, 8).toUpperCase()} และตัดสต๊อกอัตโนมัติใช่หรือไม่?`)) {
      return;
    }

    setProcessingId(req.id);
    setErrorMsg(null);

    try {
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

      const { error: reqErr } = await supabase
        .from('requisitions')
        .update({ status: 'approved' })
        .eq('id', req.id);

      if (reqErr) {
        throw new Error(`อัปเดตสถานะใบเบิกไม่สำเร็จ: ${reqErr.message}`);
      }

      alert('อนุมัติใบเบิกและตัดสต๊อกเรียบร้อยแล้ว!');
      fetchAll();
    } catch (err: any) {
      setErrorMsg(err.message || 'เกิดข้อผิดพลาดในการอนุมัติ');
    } finally {
      setProcessingId(null);
    }
  };

  // เปิดฟอร์มเพิ่มอะไหล่ใหม่
  const openAddModal = () => {
    setEditingId(null);
    setFormData(EMPTY_FORM);
    setShowModal(true);
  };

  // เปิดฟอร์มแก้ไขอะไหล่เดิม
  const openEditModal = (item: ComponentItem) => {
    setEditingId(item.id);
    setFormData({
      part_number: item.part_number || '',
      name: item.name || '',
      category: item.category || 'MCU / Module',
      package: item.package || '',
      spec: item.spec || '',
      stock: item.stock ?? 0,
      bin_location: item.bin_location || '',
      unit: item.unit || 'pcs',
      datasheet_url: item.datasheet_url || '',
    });
    setShowModal(true);
  };

  // บันทึกข้อมูลอะไหล่ (เพิ่มหรือแก้ไข)
  const handleSaveComponent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.part_number.trim() || !formData.name.trim()) {
      alert('กรุณากรอก Part Number และชื่ออะไหล่');
      return;
    }

    setSaving(true);
    setErrorMsg(null);

    const payload = {
      part_number: formData.part_number.trim(),
      name: formData.name.trim(),
      category: formData.category,
      package: formData.package.trim() || null,
      spec: formData.spec.trim() || null,
      stock: Number(formData.stock) || 0,
      bin_location: formData.bin_location.trim() || null,
      unit: formData.unit.trim() || 'pcs',
      datasheet_url: formData.datasheet_url.trim() || null,
    };

    const { error } = editingId
      ? await supabase.from('components').update(payload).eq('id', editingId)
      : await supabase.from('components').insert([payload]);

    setSaving(false);

    if (error) {
      alert(`บันทึกไม่สำเร็จ: ${error.message}`);
      return;
    }

    setShowModal(false);
    fetchAll();
  };

  // ลบอะไหล่
  const handleDeleteComponent = async (item: ComponentItem) => {
    if (!confirm(`ต้องการลบอะไหล่ "${item.part_number}" ออกจากคลังใช่หรือไม่?`)) {
      return;
    }

    const { error } = await supabase.from('components').delete().eq('id', item.id);
    if (error) {
      alert(`ลบไม่สำเร็จ: ${error.message}`);
      return;
    }
    fetchAll();
  };

  // นำเข้าไฟล์ CSV จาก Google Sheets / Excel (บวกเพิ่มเข้าสต๊อกเดิมถ้า part_number ซ้ำ)
  const handleImportCSV = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setImporting(true);
    setErrorMsg(null);

    try {
      const text = await file.text();
      // ลบ BOM ถ้ามี (Excel มักใส่ติดมา)
      const cleanedText = text.replace(/^\uFEFF/, '');
      const lines = cleanedText.split(/\r?\n/).filter((l) => l.trim().length > 0);

      if (lines.length < 2) {
        throw new Error('ไฟล์ CSV ต้องมีหัวตารางอย่างน้อย 1 แถว และข้อมูลอย่างน้อย 1 แถว');
      }

      const headers = parseCSVLine(lines[0]).map((h) => h.toLowerCase());
      const rows = lines
        .slice(1)
        .map((line) => {
          const cols = parseCSVLine(line);
          const rowObj: Record<string, string> = {};
          headers.forEach((header, idx) => {
            rowObj[header] = cols[idx] ?? '';
          });

          return {
            part_number: rowObj.part_number || '',
            name: rowObj.name || '',
            category: rowObj.category || 'MCU / Module',
            package: rowObj.package || null,
            spec: rowObj.spec || null,
            stock: Number(rowObj.stock) || 0,
            bin_location: rowObj.bin_location || null,
            unit: rowObj.unit || 'pcs',
            datasheet_url: rowObj.datasheet_url || null,
          };
        })
        .filter((r) => r.part_number.trim() !== '' && r.name.trim() !== '');

      if (rows.length === 0) {
        throw new Error('ไม่พบข้อมูลที่ถูกต้อง (ต้องมีคอลัมน์ part_number และ name)');
      }

      // 1. ดึง id, part_number และ stock เดิมมาเตรียมบวกเพิ่ม
      const { data: existingData, error: fetchErr } = await supabase
        .from('components')
        .select('id, part_number, stock');

      if (fetchErr) throw new Error(fetchErr.message);

      const existingMap = new Map<string, { id: string; stock: number }>();
      (existingData || []).forEach((item) => {
        existingMap.set(item.part_number.toLowerCase(), {
          id: item.id,
          stock: Number(item.stock) || 0,
        });
      });

      let inserted = 0;
      let updated = 0;

      for (const row of rows) {
        const key = row.part_number.toLowerCase();
        const existing = existingMap.get(key);

        if (existing) {
          // 2. ถ้ามีรหัสนี้อยู่แล้ว -> บวกสต๊อกเพิ่ม
          const newStock = existing.stock + row.stock;
          const { error } = await supabase
            .from('components')
            .update({ ...row, stock: newStock })
            .eq('id', existing.id);

          if (error) throw new Error(`อัปเดต ${row.part_number} ไม่สำเร็จ: ${error.message}`);

          // อัปเดตค่าใน Map เผื่อในไฟล์ CSV เดียวกันมี part_number ซ้ำหลายแถว
          existingMap.set(key, { id: existing.id, stock: newStock });
          updated++;
        } else {
          // 3. ถ้าเป็นรหัสใหม่ -> เพิ่มแถวใหม่
          const { data: insertedRow, error } = await supabase
            .from('components')
            .insert([row])
            .select('id, stock')
            .single();

          if (error) throw new Error(`เพิ่ม ${row.part_number} ไม่สำเร็จ: ${error.message}`);

          if (insertedRow) {
            existingMap.set(key, {
              id: insertedRow.id,
              stock: Number(insertedRow.stock) || 0,
            });
          }
          inserted++;
        }
      }

      alert(
        `นำเข้าข้อมูลสำเร็จ!\n• เพิ่มรายการใหม่: ${inserted} รายการ\n• บวกสต๊อกเพิ่มในรายการเดิม: ${updated} รายการ`
      );
      fetchAll();
    } catch (err: any) {
      setErrorMsg(`นำเข้า CSV ไม่สำเร็จ: ${err.message}`);
    } finally {
      setImporting(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };
// ส่งออกรายการอะไหล่ทั้งหมดเป็นไฟล์ CSV (รองรับภาษาไทยใน Excel)
  const handleExportCSV = () => {
    if (components.length === 0) {
      alert('ไม่มีข้อมูลอะไหล่สำหรับส่งออก');
      return;
    }

    const headers = [
      'part_number',
      'name',
      'category',
      'package',
      'spec',
      'stock',
      'bin_location',
      'unit',
      'datasheet_url',
    ];

    const escapeCSV = (value: string | number | null | undefined) => {
      const str = String(value ?? '');
      if (str.includes(',') || str.includes('"') || str.includes('\n')) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };

    const csvRows = [
      headers.join(','),
      ...components.map((item) =>
        [
          escapeCSV(item.part_number),
          escapeCSV(item.name),
          escapeCSV(item.category),
          escapeCSV(item.package),
          escapeCSV(item.spec),
          escapeCSV(item.stock),
          escapeCSV(item.bin_location),
          escapeCSV(item.unit),
          escapeCSV(item.datasheet_url),
        ].join(',')
      ),
    ];

    // ใส่ \uFEFF (BOM) เพื่อให้ Excel เปิดภาษาไทยได้ถูกต้อง
    const blob = new Blob(['\uFEFF' + csvRows.join('\n')], {
      type: 'text/csv;charset=utf-8;',
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const today = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.setAttribute('download', `gravitech-inventory-${today}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const pendingCount = requisitions.filter((r) => r.status === 'pending').length;

  if (checkingAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-500 text-sm gap-2">
        <Loader2 className="w-5 h-5 animate-spin text-green-700" />
        <span>กำลังตรวจสอบสิทธิ์ Admin...</span>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200 shadow-sm">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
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
                  Admin Panel
                </h1>
                <p className="text-[11px] text-slate-500">
                  รออนุมัติ {pendingCount} ใบเบิก • อะไหล่ทั้งหมด {components.length} รายการ
                </p>
              </div>
            </div>
          </div>

          <button
            onClick={fetchAll}
            disabled={loading}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>รีเฟรช</span>
          </button>
        </div>
      </header>

      {/* Content */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-5">
        {/* แท็บสลับหน้า */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1 shadow-sm">
            <button
              onClick={() => setActiveTab('requisitions')}
              className={`px-4 py-1.5 rounded-md text-xs font-semibold transition ${
                activeTab === 'requisitions'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              อนุมัติใบเบิก ({pendingCount})
            </button>
            <button
              onClick={() => setActiveTab('components')}
              className={`px-4 py-1.5 rounded-md text-xs font-semibold transition ${
                activeTab === 'components'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              จัดการอะไหล่ & Datasheet ({components.length})
            </button>
          </div>

          {activeTab === 'components' && (
            
            <div className="flex items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,text/csv"
                onChange={handleImportCSV}
                className="hidden"
              />
              <button
                onClick={() => fileInputRef.current?.click()}
                disabled={importing}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-50 text-slate-700 text-xs font-semibold transition"
              >
                {importing ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Upload className="w-4 h-4" />
                )}
                {importing ? 'กำลังนำเข้า...' : 'นำเข้า CSV'}
              </button>

              <button
                onClick={openAddModal}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-green-700 hover:bg-green-800 text-white text-xs font-semibold transition"
              >
                <Plus className="w-4 h-4" />
                เพิ่มอะไหล่ใหม่
              </button>
              <button
                onClick={handleExportCSV}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition"
              >
                <Download className="w-4 h-4" />
                ส่งออก CSV
              </button>
            </div>
          )}
        </div>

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
              <span>กำลังโหลดข้อมูล...</span>
            </div>
          </div>
        ) : activeTab === 'requisitions' ? (
          /* แท็บ 1: อนุมัติใบเบิก */
          requisitions.length === 0 ? (
            <div className="bg-white rounded-xl border border-slate-200 p-12 text-center text-slate-500 text-sm">
              ยังไม่มีรายการใบเบิกในระบบ
            </div>
          ) : (
            <div className="space-y-4">
              {requisitions.map((req) => {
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
              })}
            </div>
          )
        ) : (
          /* แท็บ 2: จัดการอะไหล่ & Datasheet */
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                    <th className="py-3 px-4">Part Number / ชื่อ</th>
                    <th className="py-3 px-4">หมวดหมู่ / Package</th>
                    <th className="py-3 px-4 text-center">Bin</th>
                    <th className="py-3 px-4 text-right">สต๊อก</th>
                    <th className="py-3 px-4 text-center">Datasheet</th>
                    <th className="py-3 px-4 text-center">จัดการ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {components.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50/80">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-green-800">{item.part_number}</div>
                        <div className="text-xs text-slate-500">{item.name}</div>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">
                        <div>{item.category}</div>
                        <div className="font-mono text-slate-400">{item.package || '-'}</div>
                      </td>
                      <td className="py-3 px-4 text-center text-xs font-mono text-green-800">
                        {item.bin_location || '-'}
                      </td>
                      <td className="py-3 px-4 text-right font-semibold">
                        <span className={item.stock < 50 ? 'text-amber-600' : 'text-slate-800'}>
                          {item.stock.toLocaleString()}
                        </span>{' '}
                        <span className="text-xs font-normal text-slate-400">{item.unit}</span>
                      </td>
                      <td className="py-3 px-4 text-center">
                        {item.datasheet_url ? (
                          <a
                            href={item.datasheet_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            เปิดดู
                          </a>
                        ) : (
                          <span className="text-xs text-slate-300">ไม่มีลิงก์</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => openEditModal(item)}
                            className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                            title="แก้ไข"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeleteComponent(item)}
                            className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-red-50 hover:text-red-600"
                            title="ลบ"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>

      {/* Modal เพิ่ม/แก้ไขอะไหล่ */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-lg bg-white rounded-xl shadow-2xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="font-bold text-slate-900">
                {editingId ? 'แก้ไขข้อมูลอะไหล่' : 'เพิ่มอะไหล่ใหม่'}
              </h2>
              <button
                onClick={() => setShowModal(false)}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveComponent} className="p-5 space-y-3 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Part Number *
                  </label>
                  <input
                    required
                    value={formData.part_number}
                    onChange={(e) => setFormData({ ...formData, part_number: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-green-600 focus:outline-none"
                    placeholder="เช่น ESP32-WROOM-32E"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">หมวดหมู่</label>
                  <select
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-green-600 focus:outline-none"
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  ชื่ออะไหล่ / รายละเอียด *
                </label>
                <input
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-green-600 focus:outline-none"
                  placeholder="เช่น Wi-Fi & Bluetooth MCU Module"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Package</label>
                  <input
                    value={formData.package}
                    onChange={(e) => setFormData({ ...formData, package: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-green-600 focus:outline-none"
                    placeholder="เช่น 0603, SMD-38"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Bin Location
                  </label>
                  <input
                    value={formData.bin_location}
                    onChange={(e) => setFormData({ ...formData, bin_location: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-green-600 focus:outline-none"
                    placeholder="เช่น A-02-04"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">สเปก</label>
                <input
                  value={formData.spec}
                  onChange={(e) => setFormData({ ...formData, spec: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-green-600 focus:outline-none"
                  placeholder="เช่น 2.4GHz, 4MB Flash"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    จำนวนสต๊อก
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={formData.stock}
                    onChange={(e) => setFormData({ ...formData, stock: Number(e.target.value) })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-green-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">หน่วย</label>
                  <input
                    value={formData.unit}
                    onChange={(e) => setFormData({ ...formData, unit: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-green-600 focus:outline-none"
                    placeholder="pcs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  ลิงก์ Datasheet (URL)
                </label>
                <input
                  type="url"
                  value={formData.datasheet_url}
                  onChange={(e) => setFormData({ ...formData, datasheet_url: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-green-600 focus:outline-none"
                  placeholder="https://.../datasheet.pdf"
                />
              </div>

              <div className="pt-3 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-medium"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-green-700 hover:bg-green-800 disabled:opacity-50 text-white text-xs font-semibold"
                >
                  {saving ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Save className="w-3.5 h-3.5" />
                  )}
                  บันทึกข้อมูล
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}