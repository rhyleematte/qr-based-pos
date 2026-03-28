"use client"

import { useState, Suspense } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { supabase } from "@/lib/supabase"
import { ShieldCheck, Key, UserCircle, ArrowRight } from "lucide-react"

function LoginForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const sellerId = searchParams.get("sellerId")

  const [cid, setCid] = useState("")
  const [password, setPassword] = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault()
    if (!cid || !password) return

    setLoading(true)
    setError(null)

    // Lookup cashier
    let query = supabase.from('cashiers').select('*').eq('cashier_id', cid).eq('password', password)
    
    if (sellerId) {
      query = query.eq('seller_id', sellerId)
    }

    const { data: cashier, error: fetchErr } = await query.maybeSingle()

    if (fetchErr || !cashier) {
      setError("Invalid Cashier ID or Password")
      setLoading(false)
    } else {
      // Store cashier session in localStorage (Simplified for this example)
      localStorage.setItem("cashier_session", JSON.stringify({
        id: cashier.id,
        seller_id: cashier.seller_id,
        name: `${cashier.first_name} ${cashier.last_name}`,
        cid: cashier.cashier_id
      }))
      
      router.push("/casher")
    }
  }

  return (
    <div className="min-h-screen bg-black flex items-center justify-center p-6 bg-[radial-gradient(circle_at_top_right,_var(--tw-gradient-stops))] from-pink-900/40 via-black to-black">
      <div className="w-full max-w-sm">
        <div className="bg-neutral-900/40 backdrop-blur-3xl border border-white/5 p-10 rounded-[3rem] shadow-2xl relative overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-pink-500 via-red-500 to-orange-500" />
          
          <div className="mb-10 text-center">
            <div className="w-20 h-20 bg-gradient-to-br from-pink-500/20 to-red-500/20 rounded-3xl flex items-center justify-center mx-auto mb-6 border border-pink-500/30">
              <UserCircle size={40} className="text-pink-500" />
            </div>
            <h1 className="text-3xl font-black text-white italic tracking-tighter uppercase">Cashier Login</h1>
            <p className="text-neutral-500 text-[10px] uppercase font-black tracking-widest mt-2 px-8 leading-relaxed">Enter your staff credentials to access the terminal</p>
          </div>

          {error && (
            <div className="mb-8 p-4 bg-red-500/10 border border-red-500/20 rounded-2xl text-red-500 text-[10px] font-black uppercase text-center tracking-wider">
               ⚠️ {error}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div className="group">
              <label className="block text-[10px] font-black text-neutral-600 uppercase tracking-widest mb-2 px-1">Cashier ID</label>
              <div className="relative">
                <input 
                  type="text" 
                  value={cid}
                  onChange={e => setCid(e.target.value)}
                  className="w-full h-16 bg-black/60 border border-white/10 rounded-2xl px-14 text-white font-bold focus:border-pink-500 focus:bg-black transition-all outline-none"
                  placeholder="e.g. STAFF001"
                />
                <ShieldCheck className="absolute left-5 top-1/2 -translate-y-1/2 text-neutral-700 group-focus-within:text-pink-500 transition-colors" size={20} />
              </div>
            </div>

            <div className="group">
              <label className="block text-[10px] font-black text-neutral-600 uppercase tracking-widest mb-2 px-1">Access Pin/Password</label>
              <div className="relative">
                <input 
                  type="password" 
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  className="w-full h-16 bg-black/60 border border-white/10 rounded-2xl px-14 text-white font-bold tracking-widest focus:border-pink-500 focus:bg-black transition-all outline-none"
                  placeholder="••••••••"
                />
                <Key className="absolute left-5 top-1/2 -translate-y-1/2 text-neutral-700 group-focus-within:text-pink-500 transition-colors" size={20} />
              </div>
            </div>

            <button 
              type="submit"
              disabled={loading}
              className="w-full h-16 bg-gradient-to-r from-pink-500 to-red-600 hover:from-pink-600 hover:to-red-700 text-black font-black rounded-2xl shadow-xl shadow-pink-500/10 active:scale-[0.98] transition-all flex items-center justify-center gap-3 uppercase text-xs tracking-[0.2em] mt-8"
            >
              {loading ? "Verifying..." : (<>Login to Terminal <ArrowRight size={18} /></>)}
            </button>
          </form>

          <p className="mt-8 text-center text-[8px] text-neutral-600 font-bold uppercase tracking-widest">
            Restricted Access • Secure POS Terminal
          </p>
        </div>
      </div>
    </div>
  )
}

export default function CasherLoginPage() {
    return (
        <Suspense fallback={<div className="min-h-screen bg-black flex items-center justify-center text-pink-500 font-bold uppercase tracking-widest">Loading...</div>}>
            <LoginForm />
        </Suspense>
    )
}
