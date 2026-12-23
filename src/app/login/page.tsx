'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import { Mail, Lock, Eye, EyeOff, ArrowRight, Check, Loader2, Cpu } from 'lucide-react';
import { supabase } from '@/lib/supabase/client';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const { error: authError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (authError) {
        setError('อีเมลหรือรหัสผ่านไม่ถูกต้อง กรุณาลองใหม่อีกครั้ง');
        return;
      }

      // เข้าสู่ระบบสำเร็จ พาไปหน้าค้นหาอะไหล่
      router.push('/catalog');
    } catch {
      setError('เกิดข้อผิดพลาดในการเชื่อมต่อระบบ');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full grid grid-cols-1 lg:grid-cols-2 bg-white">
      {/* ฝั่งซ้าย: Branding & Mascot */}
      <div className="relative hidden lg:flex flex-col justify-between p-12 text-white overflow-hidden bg-gradient-to-br from-green-700 via-green-800 to-green-950">
        {/* ลวดลายตารางแผงวงจรจาง ๆ */}
        <div
          className="absolute inset-0 opacity-10 pointer-events-none"
          style={{
            backgroundImage:
              'radial-gradient(circle at 2px 2px, rgba(255,255,255,0.6) 1px, transparent 0)',
            backgroundSize: '32px 32px',
          }}
        />

        {/* โลโก้ด้านบน */}
        <div className="relative z-10 flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-white/15 backdrop-blur-sm border border-white/20 flex items-center justify-center">
            <Cpu className="w-7 h-7 text-green-300" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Gravitech Thai</h1>
            <p className="text-green-100/90 text-sm">
              ระบบคลังสินค้าและเบิกจ่ายชิ้นส่วนอิเล็กทรอนิกส์ภายใน
            </p>
          </div>
        </div>

        {/* มาสคอตตรงกลาง */}
        <div className="relative z-10 flex flex-col items-center my-8">
          <div className="relative w-72 h-72 drop-shadow-[0_20px_35px_rgba(0,0,0,0.35)]">
            <Image
              src="/images/mascot-1.png"
              alt="Gravitech Mascot"
              fill
              className="object-contain"
              priority
            />
          </div>
        </div>

        {/* จุดเด่นระบบ */}
        <div className="relative z-10 space-y-3 text-sm text-green-50/95">
          {[
            'ค้นหาเบอร์อะไหล่และสเปกได้ในคลิกเดียว',
            'ตรวจสอบยอดสต๊อกและ Bin Location เรียลไทม์',
            'ส่งใบเบิกและติดตามสถานะออนไลน์',
          ].map((item) => (
            <div key={item} className="flex items-center gap-2.5">
              <span className="flex-shrink-0 w-5 h-5 rounded-full bg-green-500/30 flex items-center justify-center">
                <Check className="w-3.5 h-3.5 text-green-200" />
              </span>
              <span>{item}</span>
            </div>
          ))}
        </div>
      </div>

      {/* ฝั่งขวา: ฟอร์มเข้าสู่ระบบ */}
      <div className="flex flex-col justify-center items-center px-6 py-12 sm:px-12 lg:px-20 bg-slate-50/50">
        <div className="w-full max-w-md space-y-8">
          {/* หัวข้อ */}
          <div className="text-center space-y-2">
            <div className="mx-auto w-14 h-14 rounded-2xl bg-green-50 border border-green-100 flex items-center justify-center mb-4">
              <Cpu className="w-8 h-8 text-green-700" />
            </div>
            <h2 className="text-3xl font-bold text-slate-900 tracking-tight">
              ยินดีต้อนรับกลับมา
            </h2>
            <p className="text-slate-500 text-sm">
              เข้าสู่ระบบคลังสินค้าและเบิกจ่ายชิ้นส่วนอิเล็กทรอนิกส์ภายใน
            </p>
          </div>

          {/* แจ้งเตือน Error */}
          {error && (
            <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm text-center">
              {error}
            </div>
          )}

          {/* ฟอร์ม */}
          <form onSubmit={handleLogin} className="space-y-5">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                รหัสพนักงาน / อีเมล
              </label>
              <div className="relative">
                <Mail className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@gravitech.com"
                  className="w-full pl-11 pr-4 py-2.5 rounded-lg border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-green-600 focus:border-green-600 transition"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                รหัสผ่าน
              </label>
              <div className="relative">
                <Lock className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full pl-11 pr-11 py-2.5 rounded-lg border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-green-600 focus:border-green-600 transition"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  aria-label="แสดงหรือซ่อนรหัสผ่าน"
                >
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between text-sm">
              <label className="flex items-center gap-2 text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-green-700 focus:ring-green-600 accent-green-700"
                />
                <span>จดจำการเข้าสู่ระบบ</span>
              </label>
              <a
                href="#"
                className="font-medium text-green-700 hover:text-green-800 hover:underline"
              >
                ลืมรหัสผ่าน?
              </a>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-lg bg-green-700 hover:bg-green-800 text-white font-semibold shadow-sm transition disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {loading ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>กำลังเข้าสู่ระบบ...</span>
                </>
              ) : (
                <>
                  <span>เข้าสู่ระบบ</span>
                  <ArrowRight className="w-5 h-5" />
                </>
              )}
            </button>
          </form>

          {/* ข้อความช่วยเหลือด้านล่าง */}
          <div className="pt-6 border-t border-slate-200 text-center text-xs text-slate-500 space-y-1">
            <p>หากยังไม่มีบัญชีใช้งาน กรุณาติดต่อฝ่าย IT / Admin</p>
            <p>ติดต่อฝ่าย IT: it-support@gravitech.com</p>
          </div>
        </div>
      </div>
    </div>
  );
}