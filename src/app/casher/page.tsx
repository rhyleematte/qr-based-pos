"use client"

export const dynamic = 'force-dynamic';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { LayoutDashboard, TrendingUp, LogOut, CheckCircle2, Wallet, UserCircle } from 'lucide-react';
import Link from 'next/link';

interface OrderItem {
  id: string;
  quantity: number;
  variant_name?: string;
  menu_items?: {
    name: string;
  };
}


interface Order {
  id: string;
  order_number: number;
  customer_name: string;
  total_amount: number;
  payment_method: string;
  payment_status: string;
  status: string;
  created_at: string;
  table_id: string;
  order_items: OrderItem[];
}

export default function CasherDashboard() {
  const router = useRouter();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState<any>(null);

  useEffect(() => {
    const s = localStorage.getItem("cashier_session");
    if (!s) {
      router.push("/casher/login");
      return;
    }
    const sessionData = JSON.parse(s);
    setSession(sessionData);
    fetchOrders(sessionData.seller_id);
    
    const channel = supabase
      .channel('orders_channel')
      .on('postgres_changes', { 
        event: '*', 
        schema: 'public', 
        table: 'orders',
        filter: `seller_id=eq.${sessionData.seller_id}`
      }, () => {
        fetchOrders(sessionData.seller_id);
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, []);

  async function fetchOrders(sid: string) {
    const { data } = await supabase
      .from('orders')
      .select(`
        *,
        order_items!order_id(
          *,
          menu_items!menu_item_id(
            name
          )
        )

      `)
      .eq('seller_id', sid)
      .order('created_at', { ascending: false });
    
    if (data) setOrders(data);
    setLoading(false);
  }

  async function updateOrderStatus(id: string, newStatus: string) {
    const { error } = await supabase.from('orders').update({ status: newStatus }).eq('id', id);
    if (!error && session) fetchOrders(session.seller_id);
  }

  async function markAsPaid(id: string) {
    if (!session) return;
    const { error } = await supabase.from('orders').update({ 
      payment_status: 'paid',
      processed_by_cashier_id: session.id
    }).eq('id', id);
    if (!error) fetchOrders(session.seller_id);
  }

  function handleLogout() {
    localStorage.removeItem("cashier_session");
    router.push("/casher/login");
  }

  if (loading || !session) {
    return (
      <div className="min-h-screen bg-black flex flex-col items-center justify-center gap-6">
        <div className="w-12 h-12 border-4 border-pink-500 border-t-transparent rounded-full animate-spin" />
        <p className="text-pink-500 font-black uppercase tracking-[0.3em] text-[10px] animate-pulse">Syncing Terminal...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black text-white p-6 md:p-10">
      <header className="mb-12 flex flex-col md:flex-row md:items-center justify-between gap-8">
        <div className="flex items-center gap-6">
           <div className="w-14 h-14 bg-gradient-to-br from-pink-500 to-red-600 rounded-2xl flex items-center justify-center text-white shadow-lg shadow-pink-500/20">
              <UserCircle size={32} />
           </div>
           <div>
            <h1 className="text-4xl font-black italic tracking-tighter uppercase leading-none">Terminal v1.0</h1>
            <p className="text-neutral-500 mt-2 font-black uppercase tracking-widest text-[9px] flex items-center gap-2">
              <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse" /> Live staff: {session.name} • ID: {session.cid}
            </p>
          </div>
        </div>
        
        <div className="flex items-center gap-3">
          <Link href="/casher/sales" className="px-6 py-3 bg-neutral-900 hover:bg-neutral-800 border border-white/5 rounded-2xl font-black text-[10px] uppercase tracking-widest flex items-center gap-2 transition-all">
            <TrendingUp size={14} className="text-pink-500" /> Sales Record
          </Link>
          <button 
            onClick={handleLogout}
            className="px-6 py-3 bg-neutral-900 hover:bg-red-500/10 hover:text-red-500 border border-white/5 rounded-2xl font-black text-[10px] uppercase tracking-widest flex items-center gap-2 transition-all"
          >
            <LogOut size={14} /> Exit
          </button>
        </div>
      </header>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
        {orders.map((order) => (
          <div key={order.id} className="bg-neutral-900 border-2 border-neutral-800 p-8 rounded-[2.5rem] relative overflow-hidden group hover:border-orange-500/50 transition-all shadow-2xl">
            <div className={`absolute top-0 right-0 px-8 py-3 rounded-bl-3xl font-black text-[10px] uppercase tracking-[0.2em] shadow-lg ${
              order.status === 'pending' ? 'bg-yellow-500 text-black' : 
              order.status === 'preparing' ? 'bg-orange-600 text-white' : 
              'bg-green-600 text-white'
            }`}>
              {order.status}
            </div>

            <div className="flex justify-between items-start mb-10">
              <div>
                <span className="text-[10px] bg-neutral-800 text-neutral-400 px-3 py-1 rounded-full font-black uppercase tracking-widest border border-neutral-700">Order #{order.order_number}</span>
                <h2 className="text-4xl font-black uppercase tracking-tighter mt-4 italic">{order.customer_name || 'Guest'}</h2>
                <p className="text-neutral-500 text-[10px] mt-1 uppercase tracking-[0.3em] font-black">Ref: {order.id.substring(0, 8)}</p>
              </div>
              <div className="text-right">
                <span className="text-5xl font-black italic tracking-tighter text-white">₱{order.total_amount.toFixed(2)}</span>
                <div className="mt-2 text-[10px] font-black uppercase tracking-widest">
                  {order.payment_method === 'online' ? (
                    <span className="text-blue-500">📱 PAID via GCASH</span>
                  ) : order.payment_status === 'paid' ? (
                    <span className="text-green-500">💵 CASH PAID</span>
                  ) : (
                    <span className="text-red-500">💵 UNPAID CASH</span>
                  )}
                </div>
              </div>
            </div>

            <div className="mb-10 space-y-4">
              <h3 className="text-[10px] font-black text-neutral-500 uppercase tracking-widest px-1">Order Items</h3>
              <div className="space-y-3">
                {order.order_items?.map((item) => (
                  <div key={item.id} className="flex flex-col gap-1">
                    <div className="flex items-center justify-between text-xs font-bold px-1">
                      <span className="text-white uppercase tracking-tight">
                        {item.quantity}x {item.menu_items?.name}
                        {item.variant_name && <span className="text-pink-500 text-[10px] ml-2">({item.variant_name})</span>}
                      </span>
                    </div>

                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {order.payment_method === 'cash' && order.payment_status === 'pending' && (
                <button 
                  onClick={() => markAsPaid(order.id)}
                  className="col-span-full sm:col-span-1 py-4 bg-green-600 hover:bg-green-700 text-white rounded-2xl font-black text-xs uppercase tracking-widest transition-all active:scale-95 shadow-xl mb-2"
                >
                  Receive Cash
                </button>
              )}
              <button 
                onClick={() => updateOrderStatus(order.id, 'preparing')}
                className="py-4 bg-neutral-800 hover:bg-neutral-700 text-white rounded-2xl font-black text-xs uppercase tracking-widest transition-all active:scale-95 border border-neutral-700"
              >
                Start Preparing
              </button>
              <button 
                onClick={() => updateOrderStatus(order.id, 'served')}
                className="py-4 bg-neutral-800 hover:bg-neutral-700 text-white rounded-2xl font-black text-xs uppercase tracking-widest transition-all active:scale-95 border border-neutral-700"
              >
                Mark Served
              </button>
              <button 
                onClick={() => updateOrderStatus(order.id, 'completed')}
                className="py-4 bg-neutral-800 hover:bg-orange-500 text-white rounded-2xl font-black text-xs uppercase tracking-widest transition-all active:scale-95 border border-neutral-700 shadow-xl"
              >
                Complete Order
              </button>
            </div>
            
            <div className="mt-8 pt-6 border-t border-neutral-800/50 flex justify-between items-center opacity-50 text-[8px] font-black uppercase tracking-[0.3em]">
              <span>Placed at: {new Date(order.created_at).toLocaleTimeString()}</span>
              <span>Unique ID: {order.id.substring(0, 13)}</span>
            </div>
          </div>
        ))}

        {orders.length === 0 && !loading && (
          <div className="col-span-full py-32 text-center">
            <h3 className="text-3xl font-black text-neutral-800 uppercase tracking-[0.5em] italic">Wait for Orders...</h3>
          </div>
        )}
      </div>
    </div>
  );
}
