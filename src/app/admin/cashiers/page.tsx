"use client"

import { useEffect, useState } from "react"
import { supabase } from "@/lib/supabase"
import { UserPlus, Trash2, ShieldCheck, UserCircle, Key, CreditCard, Edit2, X, ExternalLink } from "lucide-react"

interface Cashier {
  id: string
  first_name: string
  last_name: string
  cashier_id: string
  password?: string
  created_at: string
}

export default function AdminCashiers() {
  const [cashiers, setCashiers] = useState<Cashier[]>([])
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [editingCashier, setEditingCashier] = useState<Cashier | null>(null)
  
  // Form state
  const [fname, setFname] = useState("")
  const [lname, setLname] = useState("")
  const [cid, setCid] = useState("")
  const [password, setPassword] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [localIp, setLocalIp] = useState<string | null>(null)

  useEffect(() => {
    fetchCashiers()
    fetchLocalIp()
  }, [])

  async function fetchLocalIp() {
    try {
      const res = await fetch('/api/get-local-ip')
      const data = await res.json()
      if (data.ip) setLocalIp(data.ip)
    } catch (e) {
      console.error('Failed to fetch local IP', e)
    }
  }

  async function fetchCashiers() {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    const { data } = await supabase
      .from('cashiers')
      .select('*')
      .eq('seller_id', user.id)
      .order('created_at', { ascending: false })
    
    if (data) setCashiers(data)
    setLoading(false)
  }

  function openAdd() {
    setEditingCashier(null)
    setFname(""); setLname(""); setCid(""); setPassword("")
    setError(null)
    setShowModal(true)
  }

  function openEdit(cashier: Cashier) {
    setEditingCashier(cashier)
    setFname(cashier.first_name)
    setLname(cashier.last_name)
    setCid(cashier.cashier_id)
    setPassword(cashier.password || "")
    setError(null)
    setShowModal(true)
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    if (!fname || !lname || !cid || !password) {
      setError("Please fill in all fields")
      return
    }

    setSubmitting(true)
    setError(null)

    if (editingCashier) {
      // Update
      const { error: updErr } = await supabase
        .from('cashiers')
        .update({
          first_name: fname,
          last_name: lname,
          cashier_id: cid,
          password: password
        })
        .eq('id', editingCashier.id)
      
      if (updErr) setError(updErr.message)
      else closeModal()
    } else {
      // Create
      const { error: insErr } = await supabase.from('cashiers').insert([{
        seller_id: user.id,
        first_name: fname,
        last_name: lname,
        cashier_id: cid,
        password: password
      }])
      
      if (insErr) setError(insErr.message)
      else closeModal()
    }
    
    fetchCashiers()
    setSubmitting(false)
  }

  function closeModal() {
    setShowModal(false)
    setEditingCashier(null)
  }

  async function handleDelete(id: string) {
    if (!confirm("Are you sure you want to remove this cashier?")) return
    const { error } = await supabase.from('cashiers').delete().eq('id', id)
    if (!error) fetchCashiers()
  }

  return (
    <div className="pb-12">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-12">
        <div>
          <h1 className="text-4xl font-black text-pink-500 uppercase italic tracking-tighter">Manage Staff</h1>
          <p className="text-neutral-500 mt-1 uppercase text-[10px] font-black tracking-widest transition-all">Create and manage cashier credentials</p>
        </div>
        <button 
          onClick={openAdd}
          className="px-8 py-4 bg-gradient-to-r from-pink-500 to-red-500 text-black font-black rounded-2xl shadow-xl shadow-pink-500/20 hover:scale-105 transition-all flex items-center gap-2 uppercase text-xs"
        >
          <UserPlus size={18} /> Add New Cashier
        </button>
      </div>

      {/* Staff Portal Link */}
      <div className="mb-10 p-6 bg-neutral-900/50 border border-white/5 rounded-[2.5rem] flex flex-col md:flex-row items-center justify-between gap-6 shadow-2xl">
         <div className="flex items-center gap-5">
            <div className="w-14 h-14 bg-pink-500/10 text-pink-500 rounded-2xl flex items-center justify-center shrink-0">
               <ShieldCheck size={28} />
            </div>
            <div>
               <h3 className="text-sm font-black text-white uppercase tracking-widest mb-1">Staff Portal Access</h3>
               <p className="text-xs text-neutral-500 font-medium">Give these links to your cashiers for login.</p>
               
               <div className="flex flex-col sm:flex-row gap-3 mt-4">
                  <div className="flex-1 bg-black/50 px-4 py-3 rounded-2xl border border-white/5">
                     <p className="text-[8px] font-black text-pink-500 uppercase tracking-widest mb-1">Local Network (IP)</p>
                     <code className="text-[10px] text-white font-mono">{localIp ? `http://${localIp}:3000/cashier/login` : 'Detecting...'}</code>
                  </div>
                  <div className="flex-1 bg-black/50 px-4 py-3 rounded-2xl border border-white/5">
                     <p className="text-[8px] font-black text-blue-500 uppercase tracking-widest mb-1">Production (Vercel)</p>
                     <code className="text-[10px] text-white font-mono italic">
                        {typeof window !== 'undefined' && window.location.hostname.includes('vercel.app') 
                           ? `https://${window.location.host}/cashier/login` 
                           : 'https://qr-based-pos.vercel.app/cashier/login'}
                     </code>
                  </div>
               </div>
            </div>
         </div>
         <div className="flex flex-col gap-2">
            <a 
              href="/cashier/login" 
              target="_blank"
              className="px-6 py-3 bg-pink-500 hover:bg-white hover:text-black text-black text-[10px] font-black uppercase tracking-widest rounded-xl transition-all flex items-center justify-center gap-2"
            >
              Open Active <ExternalLink size={14} />
            </a>
         </div>
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-xl z-[100] flex items-center justify-center p-6 animate-in fade-in duration-300">
          <div className="w-full max-w-md bg-neutral-900 border border-pink-500/20 rounded-[2.5rem] p-8 shadow-2xl relative overflow-hidden">
             <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-pink-500 to-red-500" />
             <h2 className="text-2xl font-black text-white italic mb-6 flex items-center gap-3">
               <UserCircle className="text-pink-500" /> {editingCashier ? "EDIT STAFF MEMBER" : "NEW STAFF ACCOUNT"}
             </h2>

             {error && (
               <div className="mb-6 p-4 bg-red-500/10 border border-red-500/20 rounded-2xl text-red-400 text-xs font-bold uppercase tracking-wider">
                 ⚠️ {error}
               </div>
             )}

             <form onSubmit={handleSubmit} className="space-y-4">
               <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[10px] font-black text-neutral-500 uppercase tracking-widest mb-2 px-1">First Name</label>
                    <input 
                      type="text" 
                      value={fname} 
                      onChange={e => setFname(e.target.value)}
                      className="w-full bg-black border border-neutral-800 rounded-2xl px-5 py-4 text-white focus:border-pink-500 transition-all outline-none"
                      placeholder="Juan"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-neutral-500 uppercase tracking-widest mb-2 px-1">Last Name</label>
                    <input 
                      type="text" 
                      value={lname} 
                      onChange={e => setLname(e.target.value)}
                      className="w-full bg-black border border-neutral-800 rounded-2xl px-5 py-4 text-white focus:border-pink-500 transition-all outline-none"
                      placeholder="Dela Cruz"
                    />
                  </div>
               </div>

               <div>
                 <label className="block text-[10px] font-black text-neutral-500 uppercase tracking-widest mb-2 px-1">Cashier ID (Login ID)</label>
                 <div className="relative">
                   <input 
                    type="text" 
                    value={cid} 
                    onChange={e => setCid(e.target.value)}
                    className="w-full bg-neutral-950 border border-neutral-800 rounded-2xl px-5 py-4 pl-12 text-white font-bold focus:border-pink-500 transition-all outline-none"
                    placeholder="STAFF001"
                   />
                   <ShieldCheck className="absolute left-4 top-1/2 -translate-y-1/2 text-neutral-700" size={18} />
                 </div>
               </div>

               <div>
                 <label className="block text-[10px] font-black text-neutral-500 uppercase tracking-widest mb-2 px-1">Access Password</label>
                 <div className="relative">
                   <input 
                    type="password" 
                    value={password} 
                    onChange={e => setPassword(e.target.value)}
                    className="w-full bg-neutral-950 border border-neutral-800 rounded-2xl px-5 py-4 pl-12 text-white font-bold focus:border-pink-500 transition-all outline-none tracking-widest"
                    placeholder="••••••••"
                   />
                   <Key className="absolute left-4 top-1/2 -translate-y-1/2 text-neutral-700" size={18} />
                 </div>
               </div>

               <div className="flex gap-4 pt-4">
                 <button 
                  type="button" 
                  onClick={closeModal}
                  className="flex-1 py-4 bg-neutral-800 text-neutral-400 font-black rounded-2xl uppercase text-[10px] tracking-widest hover:bg-neutral-700 transition-all"
                 >
                   Cancel
                 </button>
                 <button 
                  type="submit" 
                  disabled={submitting}
                  className="flex-2 px-8 py-4 bg-pink-500 disabled:opacity-50 text-black font-black rounded-2xl uppercase text-[10px] tracking-[0.2em] shadow-lg shadow-pink-500/20 active:scale-95 transition-all"
                 >
                   {submitting ? "Wait..." : (editingCashier ? "Save Changes" : "Create Account")}
                 </button>
               </div>
             </form>
          </div>
        </div>
      )}

      {loading ? (
        <div className="flex justify-center py-24">
          <div className="w-12 h-12 border-4 border-pink-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : cashiers.length === 0 ? (
        <div className="text-center py-32 rounded-[3.5rem] border-2 border-dashed border-neutral-900 bg-neutral-950/20">
          <div className="w-24 h-24 bg-neutral-900 rounded-full flex items-center justify-center mx-auto mb-6 text-neutral-700">
             <UserPlus size={48} />
          </div>
          <h2 className="text-2xl font-black text-neutral-700 italic">No Staff Registered</h2>
          <p className="text-neutral-800 text-sm mt-2 max-w-sm mx-auto">Create specialized accounts for your cashiers to track their sales and manage live orders.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {cashiers.map((cashier) => (
            <div key={cashier.id} className="group bg-neutral-900/50 border border-neutral-800 p-8 rounded-[2.5rem] hover:border-pink-500/30 transition-all relative overflow-hidden">
               <div className="absolute -right-8 -top-8 w-24 h-24 bg-pink-500/5 rounded-full group-hover:bg-pink-500/10 transition-colors" />
               
               <div className="flex justify-between items-start mb-6">
                 <div className="w-14 h-14 bg-gradient-to-br from-neutral-800 to-neutral-900 rounded-2xl flex items-center justify-center text-pink-500 font-black text-xl shadow-inner border border-white/5">
                   {cashier.first_name[0]}{cashier.last_name[0]}
                 </div>
                 <div className="flex gap-2">
                   <button 
                    onClick={() => openEdit(cashier)}
                    className="w-10 h-10 rounded-xl bg-pink-500/10 text-pink-500 flex items-center justify-center hover:bg-pink-500 hover:text-white transition-all opacity-0 group-hover:opacity-100"
                   >
                     <Edit2 size={16} />
                   </button>
                   <button 
                    onClick={() => handleDelete(cashier.id)}
                    className="w-10 h-10 rounded-xl bg-red-500/10 text-red-500 flex items-center justify-center hover:bg-red-500 hover:text-white transition-all opacity-0 group-hover:opacity-100"
                   >
                     <Trash2 size={16} />
                   </button>
                 </div>
               </div>

               <div className="space-y-1">
                 <p className="text-[10px] font-black text-neutral-600 uppercase tracking-[0.3em]">Cashier Account</p>
                 <h3 className="text-2xl font-black text-white italic">{cashier.first_name} {cashier.last_name}</h3>
               </div>

               <div className="mt-8 flex items-center justify-between border-t border-white/5 pt-6">
                 <div>
                   <p className="text-[8px] font-bold text-neutral-500 uppercase tracking-widest mb-1">Staff ID</p>
                   <p className="text-sm font-black text-pink-500 tracking-tighter">{cashier.cashier_id}</p>
                 </div>
                 <div className="text-right">
                   <p className="text-[8px] font-bold text-neutral-500 uppercase tracking-widest mb-1">Date Joined</p>
                   <p className="text-[10px] font-bold text-neutral-400">{new Date(cashier.created_at).toLocaleDateString()}</p>
                 </div>
               </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
