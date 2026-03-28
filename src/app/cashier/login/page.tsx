'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { UserCircle, Key, ArrowRight, Loader2, ChefHat, ShieldCheck } from 'lucide-react';

export default function CashierLogin() {
  const router = useRouter();
  const [cashierId, setCashierId] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Auto-login if already has session
  useEffect(() => {
    const session = localStorage.getItem('cashier_session');
    if (session) {
      router.push('/cashier');
    }
  }, [router]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const res = await fetch('/api/cashier/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cashierId: cashierId.trim(), password: password.trim() }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Login failed');
      }

      // 3. Save session to localStorage
      localStorage.setItem('cashier_session', JSON.stringify({
        ...data.cashier,
        login_at: new Date().toISOString()
      }));

      // 4. Redirect to POS
      router.push('/cashier');

    } catch (err: any) {
      setError(err.message || 'Incorrect ID or Password');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-black flex items-center justify-center p-6 relative overflow-hidden">
      {/* Background Decorative Element */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-pink-500/10 blur-[120px] rounded-full" />
      
      <div className="w-full max-w-md relative z-10">
        <div className="text-center mb-10">
          <div className="w-20 h-20 bg-gradient-to-br from-pink-500 to-red-600 rounded-[2rem] flex items-center justify-center mx-auto mb-6 shadow-2xl shadow-pink-500/20">
            <ChefHat size={40} className="text-white" />
          </div>
          <h1 className="text-3xl font-black text-white italic tracking-tight uppercase">Staff Portal</h1>
          <p className="text-neutral-500 text-sm font-bold uppercase tracking-widest mt-2 flex items-center justify-center gap-2">
            <ShieldCheck size={14} className="text-pink-500" />
            Cashier POS Access
          </p>
        </div>

        <div className="bg-neutral-900/50 backdrop-blur-xl border border-white/5 rounded-[2.5rem] p-8 sm:p-10 shadow-2xl shadow-black shadow-inner">
          <form onSubmit={handleLogin} className="space-y-6">
            {error && (
              <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-2xl text-red-400 text-xs font-bold text-center animate-in fade-in zoom-in duration-300 uppercase tracking-wider">
                {error}
              </div>
            )}

            <div className="space-y-2">
              <label className="text-[10px] font-black text-neutral-500 uppercase tracking-widest ml-1">Cashier ID</label>
              <div className="relative group">
                <div className="absolute left-4 top-1/2 -translate-y-1/2 text-neutral-500 group-focus-within:text-pink-500 transition-colors">
                  <UserCircle size={20} />
                </div>
                <input
                  type="text"
                  value={cashierId}
                  onChange={e => setCashierId(e.target.value)}
                  placeholder="Enter ID"
                  className="w-full bg-black/40 border border-neutral-800 focus:border-pink-500 rounded-2xl py-4 pl-12 pr-4 text-white placeholder:text-neutral-700 focus:outline-none transition-all"
                  required
                  autoFocus
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-[10px] font-black text-neutral-500 uppercase tracking-widest ml-1">Password</label>
              <div className="relative group">
                <div className="absolute left-4 top-1/2 -translate-y-1/2 text-neutral-500 group-focus-within:text-pink-500 transition-colors">
                  <Key size={20} />
                </div>
                <input
                  type="password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="Enter Password"
                  className="w-full bg-black/40 border border-neutral-800 focus:border-pink-500 rounded-2xl py-4 pl-12 pr-4 text-white placeholder:text-neutral-700 focus:outline-none transition-all"
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-gradient-to-r from-pink-500 to-red-600 hover:scale-[1.02] active:scale-95 text-white font-black rounded-2xl py-5 transition-all shadow-xl shadow-pink-500/20 flex items-center justify-center gap-3 disabled:opacity-50 disabled:grayscale uppercase italic tracking-tighter"
            >
              {loading ? (
                <Loader2 size={24} className="animate-spin" />
              ) : (
                <>
                  Connect POS <ArrowRight size={20} />
                </>
              )}
            </button>
          </form>
        </div>

        <p className="text-center mt-10 text-[10px] text-neutral-600 font-bold uppercase tracking-widest">
          Authorized Personnel Only. Logins are Monitored.
        </p>
      </div>
    </div>
  );
}
