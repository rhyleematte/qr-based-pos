"use client"

export const dynamic = 'force-dynamic';

import { useState } from "react"
import { supabase } from "@/lib/supabase"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import Link from "next/link"

export default function LoginPage() {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const router = useRouter()

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    })

    if (error) {
      setError(error.message)
    } else {
      router.push("/admin")
    }
    setLoading(false)
  }

  return (
    <div className="min-h-screen bg-black flex items-center justify-center p-4 relative overflow-hidden">
      {/* Background Glows */}
      <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-pink-500/10 blur-[120px] rounded-full animate-pulse" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-red-500/10 blur-[120px] rounded-full" />

      <div className="w-full max-w-md bg-neutral-900/40 backdrop-blur-xl border border-white/5 p-10 rounded-[2.5rem] shadow-2xl relative z-10">
        <div className="mb-10 text-center">
          <div className="w-16 h-16 bg-gradient-to-br from-pink-500 to-red-600 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-lg shadow-pink-500/20 rotate-3 group-hover:rotate-0 transition-transform">
            <span className="text-white font-black text-2xl italic italic-active">QR</span>
          </div>
          <h1 className="text-4xl font-black text-white italic tracking-tighter mb-2">
            WELCOME BACK
          </h1>
          <p className="text-neutral-500 text-xs font-bold uppercase tracking-widest">
            Sign in to manage your restaurant
          </p>
        </div>

        <form onSubmit={handleLogin} className="space-y-6">
          <div className="space-y-4">
            <div className="group">
              <label className="block text-[10px] font-black text-neutral-500 uppercase tracking-[0.2em] mb-2 ml-1">Email Address</label>
              <div className="relative">
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full bg-neutral-950/50 border border-neutral-800 rounded-2xl px-5 py-4 text-white focus:outline-none focus:border-pink-500/50 focus:ring-4 focus:ring-pink-500/5 transition-all outline-none"
                  placeholder="name@restaurant.com"
                  required
                />
              </div>
            </div>
            
            <div className="group">
              <label className="block text-[10px] font-black text-neutral-500 uppercase tracking-[0.2em] mb-2 ml-1">Password</label>
              <div className="relative">
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-neutral-950/50 border border-neutral-800 rounded-2xl px-5 py-4 text-white focus:outline-none focus:border-pink-500/50 focus:ring-4 focus:ring-pink-500/5 transition-all outline-none"
                  placeholder="••••••••"
                  required
                />
              </div>
            </div>
          </div>

          {error && (
            <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-4 animate-in fade-in slide-in-from-top-2 duration-300">
              <p className="text-red-400 text-xs font-bold text-center leading-relaxed">{error}</p>
            </div>
          )}

          <Button
            type="submit"
            disabled={loading}
            className="w-full h-16 bg-gradient-to-r from-pink-500 to-red-600 hover:from-pink-600 hover:to-red-700 text-white font-black rounded-2xl shadow-xl shadow-pink-500/20 transition-all active:scale-[0.98] text-sm uppercase tracking-widest"
          >
            {loading ? (
               <div className="flex items-center gap-2">
                 <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                 <span>Authenticating...</span>
               </div>
            ) : "Enter Seller Portal"}
          </Button>

          <div className="pt-4 text-center">
            <p className="text-xs text-neutral-600 font-bold uppercase tracking-wider">
              New here?{" "}
              <Link href="/signup" className="text-pink-500 hover:text-pink-400 transition-colors">
                Create a Seller Account
              </Link>
            </p>
          </div>
        </form>
      </div>
    </div>
  )
}
