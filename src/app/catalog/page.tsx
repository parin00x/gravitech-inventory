'use client';
import Link from "next/link";
import { useState, useMemo, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  Search,
  ShoppingCart,
  Cpu,
  MapPin,
  Plus,
  Minus,
  LogOut,
  Package,
  Filter,
  CheckCircle2,
  X,
  Loader2,
  RefreshCw,
  FileText,
} from 'lucide-react';
import { supabase } from '@/lib/supabase/client';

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
  datasheet_url: string | null; //
};

const CATEGORIES = ['ทั้งหมด', 'MCU / Module', 'Resistors', 'Capacitors', 'Sensors', 'Connectors'];

export default function CatalogPage() {
  const router = useRouter();
  const [components, setComponents] = useState<ComponentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedPackage, setSelectedPackage] = useState<string>("All");
  const [lowStockOnly, setLowStockOnly] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ทั้งหมด');
  const [cart, setCart] = useState<Record<string, number>>({});
  const [showCart, setShowCart] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // ดึงข้อมูลอะไหล่จาก Supabase
  const fetchComponents = async () => {
    setLoading(true);
    setErrorMsg(null);
    const { data, error } = await supabase
      .from('components')
      .select('*')
      .order('part_number', { ascending: true });

    if (error) {
      console.error('Error fetching components:', error.message, error.details, error.code);
      setErrorMsg(`โหลดข้อมูลไม่ได้: ${error.message || JSON.stringify(error)}`);
    } else {
      setComponents(data || []);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchComponents();
    supabase.auth.getUser().then(({ data }) => {
      if (data?.user?.email) {
        setUserEmail(data.user.email);
      }
    });
  }, []);

  // 1. ดึงรายชื่อ Package ไม่ซ้ำจากข้อมูลที่มีจริง
  const packages = [
    "All",
    ...Array.from(new Set(components.map((c) => c.package).filter((p): p is string => Boolean(p)))),
  ];

  // 2. กรองข้อมูลทั้ง Search, Category, Package และของใกล้หมด
  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return components.filter((item) => {
      const matchesCategory = selectedCategory === "ทั้งหมด" || item.category === selectedCategory;
      const matchesPackage = selectedPackage === "All" || item.package === selectedPackage;
      const matchesLowStock = !lowStockOnly || item.stock < 50;
      const matchesSearch =
        !q ||
        item.part_number?.toLowerCase().includes(q) ||
        item.name?.toLowerCase().includes(q) ||
        (item.spec || "").toLowerCase().includes(q) ||
        (item.bin_location || "").toLowerCase().includes(q);

      return matchesCategory && matchesPackage && matchesLowStock && matchesSearch;
    });
  }, [components, searchQuery, selectedCategory, selectedPackage, lowStockOnly]);

  const totalCartItems = Object.values(cart).reduce((sum, qty) => sum + qty, 0);

  const updateCart = (id: string, delta: number, maxStock: number) => {
    setCart((prev) => {
      const nextQty = (prev[id] || 0) + delta;
      if (nextQty <= 0) {
        const copy = { ...prev };
        delete copy[id];
        return copy;
      }
      if (nextQty > maxStock) return prev;
      return { ...prev, [id]: nextQty };
    });
  };

  const handleSubmitRequisition = async () => {
    if (totalCartItems === 0) return;
    setSubmitting(true);

    const itemsPayload = Object.entries(cart)
      .map(([id, qty]) => {
        const item = components.find((c) => c.id === id);
        if (!item) return null;
        return {
          id: item.id,
          part_number: item.part_number,
          name: item.name,
          bin_location: item.bin_location,
          qty,
          unit: item.unit,
        };
      })
      .filter(Boolean);

    const { error } = await supabase.from('requisitions').insert([
      {
        user_email: userEmail || 'guest@gravitech.com',
        items: itemsPayload,
        total_items: totalCartItems,
        status: 'pending',
      },
    ]);

    setSubmitting(false);

    if (error) {
      console.error('Error submitting requisition:', error);
      alert('เกิดข้อผิดพลาดในการส่งใบเบิก: ' + error.message);
      return;
    }

    alert('ส่งใบเบิกเรียบร้อย! ข้อมูลถูกบันทึกลงระบบแล้ว');
    setCart({});
    setShowCart(false);
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push('/login');
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Navbar ด้านบน */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          {/* โลโก้ */}
          <div className="flex items-center gap-2.5 flex-shrink-0">
            <div className="w-9 h-9 rounded-lg bg-green-700 flex items-center justify-center text-white">
              <Cpu className="w-5 h-5" />
            </div>
            <div className="hidden sm:block">
              <h1 className="font-bold text-slate-900 leading-tight">Gravitech Thai</h1>
              <p className="text-[11px] text-slate-500">Component Warehouse</p>
            </div>
          </div>

          {/* ช่องค้นหา */}
          <div className="flex-1 max-w-2xl relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ค้นหา Part Number, ชื่ออะไหล่, สเปก หรือ Bin Location (เช่น ESP32, 0603, A-02)..."
              className="w-full pl-10 pr-4 py-2 rounded-lg border border-slate-300 bg-slate-50 focus:bg-white text-sm focus:outline-none focus:ring-2 focus:ring-green-600 focus:border-green-600 transition"
            />
          </div>

          {/* ปุ่มประวัติใบเบิก, Admin, ตะกร้า & ออกจากระบบ */}
          <div className="flex items-center gap-2">
            <Link
              href="/requisitions"
              className="hidden md:inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50"
            >
              ประวัติใบเบิก
            </Link>
            <Link
              href="/admin"
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50"
            >
              จัดการสต็อก (Admin)
            </Link>
            <button
              onClick={() => setShowCart(true)}
              className="relative flex items-center gap-2 px-3.5 py-2 rounded-lg bg-green-700 hover:bg-green-800 text-white text-sm font-medium transition"
            >
              <ShoppingCart className="w-4 h-4" />
              <span className="hidden sm:inline">ใบเบิก</span>
              {totalCartItems > 0 && (
                <span className="ml-0.5 px-1.5 py-0.5 text-xs rounded-full bg-white text-green-800 font-bold">
                  {totalCartItems}
                </span>
              )}
            </button>
            <button
              onClick={handleLogout}
              title="ออกจากระบบ"
              className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-red-600 transition"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* เนื้อหาหลัก */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-5">
        {/* แถบตัวกรองหมวดหมู่ + Package + ของใกล้หมด */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="flex items-center gap-1.5 text-sm font-medium text-slate-600 mr-1">
              <Filter className="w-4 h-4" />
              หมวดหมู่:
            </span>
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-medium border transition ${
                  selectedCategory === cat
                    ? 'bg-green-700 text-white border-green-700'
                    : 'bg-white text-slate-600 border-slate-200 hover:border-green-600 hover:text-green-700'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedPackage}
              onChange={(e) => setSelectedPackage(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 focus:border-green-600 focus:outline-none"
            >
              {packages.map((pkg) => (
                <option key={pkg} value={pkg}>
                  {pkg === "All" ? "Package: ทั้งหมด" : `Package: ${pkg}`}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setLowStockOnly(!lowStockOnly)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                lowStockOnly
                  ? "border-amber-500 bg-amber-50 text-amber-700"
                  : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              {lowStockOnly ? "✓ เฉพาะของใกล้หมด (< 50)" : "ของใกล้หมด (< 50)"}
            </button>
          </div>
        </div>

        {/* ตารางรายการอะไหล่ */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50/70">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
              <Package className="w-4 h-4 text-green-700" />
              <span>รายการอะไหล่ในคลัง ({filteredItems.length} รายการ)</span>
            </div>
            <button
              onClick={fetchComponents}
              disabled={loading}
              className="flex items-center gap-1.5 text-xs text-slate-600 hover:text-green-700 transition"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>รีเฟรช</span>
            </button>
          </div>

          {errorMsg && (
            <div className="p-4 bg-red-50 border-b border-red-100 text-sm text-red-700">
              {errorMsg}
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  <th className="py-3 px-4">Part Number / รายละเอียด</th>
                  <th className="py-3 px-4">หมวดหมู่</th>
                  <th className="py-3 px-4">Package</th>
                  <th className="py-3 px-4">สเปก</th>
                  <th className="py-3 px-4 text-center">Bin Location</th>
                  <th className="py-3 px-4 text-right">สต๊อกคงเหลือ</th>
                  <th className="py-3 px-4 text-center">เบิกใช้งาน</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-400">
                      <div className="inline-flex items-center gap-2">
                        <Loader2 className="w-5 h-5 animate-spin text-green-700" />
                        <span>กำลังโหลดข้อมูลจากคลังอะไหล่...</span>
                      </div>
                    </td>
                  </tr>
                ) : filteredItems.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-400">
                      ไม่พบอะไหล่ที่ตรงกับคำค้นหา
                    </td>
                  </tr>
                ) : (
                  filteredItems.map((item) => {
                    const qty = cart[item.id] || 0;
                    const isLowStock = item.stock < 50;
                    return (
                      <tr key={item.id} className="hover:bg-green-50/40 transition">
                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-green-800">{item.part_number}</div>
                          <div className="text-xs text-slate-500">{item.name}</div>
                          {item.datasheet_url && (
                            <a
                              href={item.datasheet_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-blue-600 hover:text-blue-800 hover:underline"
                            >
                              <FileText className="w-3 h-3" />
                              @ Datasheet
                            </a>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-slate-600 text-xs">{item.category}</td>
                        <td className="py-3.5 px-4">
                          <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-xs font-mono">
                            {item.package || '-'}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-slate-600 text-xs">{item.spec || '-'}</td>
                        <td className="py-3.5 px-4 text-center">
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-green-50 text-green-800 border border-green-200 text-xs font-mono font-medium">
                            <MapPin className="w-3 h-3" />
                            {item.bin_location || '-'}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <span
                            className={`font-semibold ${
                              isLowStock ? 'text-amber-600' : 'text-slate-800'
                            }`}
                          >
                            {item.stock.toLocaleString()}
                          </span>{' '}
                          <span className="text-xs text-slate-400">{item.unit}</span>
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          {qty === 0 ? (
                            <button
                              onClick={() => updateCart(item.id, 1, item.stock)}
                              disabled={item.stock === 0}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-green-700 hover:bg-green-800 disabled:opacity-40 text-white text-xs font-medium transition"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              ใส่ใบเบิก
                            </button>
                          ) : (
                            <div className="inline-flex items-center gap-2 bg-green-50 border border-green-200 rounded-lg px-1.5 py-1">
                              <button
                                onClick={() => updateCart(item.id, -1, item.stock)}
                                className="p-0.5 rounded hover:bg-green-200 text-green-800"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <span className="w-6 text-center text-xs font-bold text-green-900">
                                {qty}
                              </span>
                              <button
                                onClick={() => updateCart(item.id, 1, item.stock)}
                                className="p-0.5 rounded hover:bg-green-200 text-green-800"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>

      {/* Drawer สรุปใบเบิก */}
      {showCart && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-[1px]">
          <div className="w-full max-w-md bg-white h-full shadow-2xl flex flex-col">
            <div className="p-5 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2 font-bold text-slate-900">
                <ShoppingCart className="w-5 h-5 text-green-700" />
                <span>รายการใบเบิก ({totalCartItems} ชิ้น)</span>
              </div>
              <button
                onClick={() => setShowCart(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-3">
              {Object.keys(cart).length === 0 ? (
                <div className="text-center py-16 text-slate-400 text-sm">
                  ยังไม่มีรายการอะไหล่ในใบเบิก
                </div>
              ) : (
                Object.entries(cart).map(([id, qty]) => {
                  const item = components.find((c) => c.id === id);
                  if (!item) return null;
                  return (
                    <div
                      key={id}
                      className="p-3.5 rounded-lg border border-slate-200 flex items-center justify-between gap-3"
                    >
                      <div>
                        <div className="font-semibold text-sm text-green-800">
                          {item.part_number}
                        </div>
                        <div className="text-xs text-slate-500">
                          Bin: {item.bin_location || '-'} • {item.package || '-'}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => updateCart(id, -1, item.stock)}
                          className="w-7 h-7 rounded bg-slate-100 hover:bg-slate-200 flex items-center justify-center"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-6 text-center text-sm font-bold">{qty}</span>
                        <button
                          onClick={() => updateCart(id, 1, item.stock)}
                          className="w-7 h-7 rounded bg-slate-100 hover:bg-slate-200 flex items-center justify-center"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="p-5 border-t border-slate-200 bg-slate-50">
              <button
                disabled={totalCartItems === 0 || submitting}
                onClick={handleSubmitRequisition}
                className="w-full py-3 rounded-lg bg-green-700 hover:bg-green-800 disabled:opacity-50 text-white font-semibold flex items-center justify-center gap-2 transition"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    <span>กำลังบันทึกใบเบิก...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-5 h-5" />
                    <span>ยืนยันส่งใบเบิก</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}