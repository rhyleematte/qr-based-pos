"use client"

import React, { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { supabase } from "@/lib/supabase"
import { ArrowLeft, CreditCard, Calendar, User, TrendingUp, ShoppingCart, Plus, Minus } from "lucide-react"
import Link from "next/link"

interface SalesRecord {
  id: string
  order_number: number
  total_amount: number
  payment_method: string
  created_at: string
  order_items: {
    quantity: number
    menu_items: {
      name: string
    }
  }[]
}

export default function CashierSales() {
  const router = useRouter()
  const [session, setSession] = useState<any>(null)
  const [records, setRecords] = useState<SalesRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [expandedId, setExpandedId] = useState<string | null>(null)

  useEffect(() => {
    const s = localStorage.getItem("cashier_session")
    if (!s) {
      router.push("/casher/login")
      return
    }
    const sessionData = JSON.parse(s)
    setSession(sessionData)
    fetchRecords(sessionData.id)
  }, [])

  async function fetchRecords(cashierId: string) {
    const { data } = await supabase
      .from('orders')
      .select(`
        *,
        order_items(
          quantity,
          menu_items(name)
        )
      `)
      .eq('processed_by_cashier_id', cashierId)
      .eq('payment_status', 'paid')
      .order('created_at', { ascending: false })
    
    if (data) setRecords(data)
    setLoading(false)
  }

  const totalSales = records.reduce((sum, r) => sum + r.total_amount, 0)

  if (!session) return null

  return (
    <div className="min-h-screen bg-black text-white p-6 md:p-12">
      <div className="max-w-5xl mx-auto">
        <header className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-12">
          <div className="flex items-center gap-6">
            <Link href="/casher" className="w-12 h-12 bg-neutral-900 rounded-2xl flex items-center justify-center hover:bg-neutral-800 transition-colors">
              <ArrowLeft size={20} />
            </Link>
            <div>
              <h1 className="text-4xl font-black text-pink-500 uppercase italic tracking-tighter">My Track Record</h1>
              <p className="text-neutral-500 mt-1 uppercase text-[10px] font-black tracking-widest">Sales Performance for {session.name}</p>
            </div>
          </div>
          
          <div className="flex gap-4">
             <div className="bg-neutral-900/50 border border-neutral-800 px-6 py-4 rounded-3xl">
                <p className="text-[8px] font-black text-neutral-600 uppercase tracking-widest mb-1">Total Collection</p>
                <p className="text-2xl font-black text-white italic tracking-tighter">₱{totalSales.toLocaleString()}</p>
             </div>
          </div>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
          <div className="bg-gradient-to-br from-pink-500/10 to-red-500/5 border border-pink-500/20 p-8 rounded-[2.5rem] relative overflow-hidden">
            <TrendingUp className="absolute right-6 top-6 text-pink-500/20" size={48} />
            <p className="text-[10px] font-black text-pink-400 uppercase tracking-widest mb-2">Total Orders</p>
            <p className="text-5xl font-black text-white italic tracking-tighter">{records.length}</p>
          </div>
          <div className="bg-neutral-900/50 border border-neutral-800 p-8 rounded-[2.5rem]">
            <p className="text-[10px] font-black text-neutral-500 uppercase tracking-widest mb-2">Average Ticket</p>
            <p className="text-5xl font-black text-white italic tracking-tighter">₱{(records.length ? totalSales / records.length : 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}</p>
          </div>
          <div className="bg-neutral-900/50 border border-neutral-800 p-8 rounded-[2.5rem]">
            <p className="text-[10px] font-black text-neutral-500 uppercase tracking-widest mb-2">Shift Date</p>
            <p className="text-3xl font-black text-white italic tracking-tighter flex items-center gap-3">
              <Calendar size={24} className="text-neutral-700" /> {new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
            </p>
          </div>
        </div>

        <div className="bg-neutral-900/40 border border-white/5 rounded-[3rem] overflow-hidden">
          <div className="p-8 border-b border-white/5 bg-white/5">
             <h3 className="font-black text-xs uppercase tracking-widest text-neutral-400 flex items-center gap-2">
               <ShoppingCart size={14} className="text-pink-500" /> Transaction History
             </h3>
          </div>
          
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-white/5">
                  <th className="px-8 py-6 text-[10px] font-black text-neutral-600 uppercase tracking-widest">Order #</th>
                  <th className="px-8 py-6 text-[10px] font-black text-neutral-600 uppercase tracking-widest">Method</th>
                  <th className="px-8 py-6 text-[10px] font-black text-neutral-600 uppercase tracking-widest text-right">Amount</th>
                  <th className="px-8 py-6 text-[10px] font-black text-neutral-600 uppercase tracking-widest text-right">Time</th>
                </tr>
              </thead>
              <tbody>
                {records.map((record) => (
                  <React.Fragment key={record.id}>
                    <tr 
                      onClick={() => setExpandedId(expandedId === record.id ? null : record.id)}
                      className="border-b border-white/5 hover:bg-white/5 transition-colors group cursor-pointer"
                    >
                      <td className="px-8 py-6">
                        <div className="flex items-center gap-3">
                          <span className="text-sm font-black text-white">#{record.order_number}</span>
                          {expandedId === record.id ? <Minus size={12} className="text-pink-500" /> : <Plus size={12} className="text-neutral-700 group-hover:text-pink-500" />}
                        </div>
                      </td>
                      <td className="px-8 py-6">
                         <span className={`px-4 py-1.5 rounded-full text-[9px] font-black uppercase tracking-widest border ${
                           record.payment_method === 'cash' ? 'bg-green-500/10 border-green-500/20 text-green-500' : 'bg-blue-500/10 border-blue-500/20 text-blue-500'
                         }`}>
                           {record.payment_method}
                         </span>
                      </td>
                      <td className="px-8 py-6 text-right">
                        <span className="text-lg font-black text-white italic">₱{record.total_amount.toFixed(2)}</span>
                      </td>
                      <td className="px-8 py-6 text-right text-neutral-500 text-[10px] font-bold">
                        {new Date(record.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </td>
                    </tr>
                    {expandedId === record.id && (
                      <tr className="bg-white/[0.02] border-b border-white/5 animate-in slide-in-from-top-2 duration-300">
                        <td colSpan={4} className="px-8 py-6">
                          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                            {record.order_items.map((item, idx) => (
                              <div key={idx} className="flex items-center justify-between p-3 bg-black/40 rounded-xl border border-white/5">
                                <span className="text-xs font-black uppercase text-neutral-400">{item.menu_items?.name}</span>
                                <span className="text-xs font-black text-pink-500">{item.quantity}x</span>
                              </div>
                            ))}
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                ))}
              </tbody>
            </table>
          </div>
          
          {records.length === 0 && !loading && (
            <div className="py-24 text-center">
              <p className="text-neutral-700 font-black italic uppercase tracking-widest">No transactions recorded yet</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
