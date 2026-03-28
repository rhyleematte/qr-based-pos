'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { ChefHat, Timer, Table, Check, Flame, Utensils } from 'lucide-react';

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
  table_id: string;
  custom_table_number?: string;
  restaurant_tables: {
    table_number: string;
  };
  total_amount: number;
  status: 'pending' | 'preparing' | 'served' | 'completed';
  dining_option: 'dine_in' | 'take_away';
  created_at: string;
  order_items: OrderItem[];
}

export default function KitchenQueue() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchOrders();
    
    // Real-time listener
    const channel = supabase
      .channel('kitchen_orders')
      .on('postgres_changes', { 
        event: 'INSERT', 
        schema: 'public', 
        table: 'orders' 
      }, () => fetchOrders())
      .on('postgres_changes', { 
        event: 'UPDATE', 
        schema: 'public', 
        table: 'orders' 
      }, () => fetchOrders())
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, []);

  async function fetchOrders() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { data } = await supabase
      .from('orders')
      .select(`
        *,
        restaurant_tables!table_id(table_number),
        order_items!order_id(
          *,
          menu_items!menu_item_id(
            name
          )
        )

      `)
      .eq('seller_id', user.id)
      .in('status', ['pending', 'preparing'])
      .order('created_at', { ascending: true });

    if (data) setOrders(data);
    setLoading(false);
  }

  async function updateStatus(id: string, newStatus: string) {
    await supabase.from('orders').update({ status: newStatus }).eq('id', id);
    fetchOrders(); // Local update
  }

  const getTimeElapsed = (createdAt: string) => {
    const start = new Date(createdAt);
    const now = new Date();
    const diff = Math.floor((now.getTime() - start.getTime()) / 60000);
    return diff;
  };

  return (
    <div className="pb-8">
      {/* Header */}
      <div className="mb-12 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h1 className="text-4xl font-black text-pink-500 uppercase italic tracking-tighter">Kitchen Queue</h1>
          <p className="text-neutral-500 mt-1 uppercase text-[10px] font-black tracking-widest">Real-time Order Management System</p>
        </div>
        <div className="flex gap-4">
          <div className="px-6 py-3 bg-neutral-900/50 border border-neutral-800 rounded-2xl flex items-center gap-3">
            <div className="w-10 h-10 bg-pink-500/10 rounded-xl flex items-center justify-center text-pink-500">
               <ChefHat size={20} />
            </div>
            <div>
              <p className="text-[10px] text-neutral-500 font-bold uppercase">Active Orders</p>
              <p className="text-lg font-black text-white">{orders.length}</p>
            </div>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-24">
          <div className="w-10 h-10 border-4 border-pink-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : orders.length === 0 ? (
        <div className="text-center py-32 rounded-[3rem] border-2 border-dashed border-neutral-900 bg-neutral-950/20">
          <div className="w-24 h-24 bg-neutral-900 rounded-full flex items-center justify-center mx-auto mb-6 text-neutral-700">
             <Utensils size={48} />
          </div>
          <h2 className="text-2xl font-black text-neutral-600">NO PENDING ORDERS</h2>
          <p className="text-neutral-700 text-sm mt-2">The kitchen is currently caught up. Take a break!</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {orders.map((order) => (
            <div 
              key={order.id} 
              className={`bg-neutral-900 border overflow-hidden rounded-[2.5rem] transition-all shadow-2xl relative flex flex-col ${
                order.status === 'preparing' ? 'border-orange-500/40 shadow-orange-500/5' : 'border-neutral-800'
              }`}
            >
              <div className={`p-6 flex items-center justify-between ${
                order.status === 'preparing' ? 'bg-orange-500/10' : 'bg-pink-500/10'
              }`}>
                <div className="flex items-center gap-3">
                   <div className={`w-12 h-12 rounded-2xl flex items-center justify-center font-black text-lg ${
                     order.dining_option === 'take_away' ? 'bg-orange-500 text-black' : 'bg-pink-500 text-black'
                   }`}>
                     {order.restaurant_tables?.table_number || order.custom_table_number || (order.dining_option === 'take_away' ? 'TA' : 'DI')}
                   </div>
                   <div>
                     <p className="text-[10px] text-neutral-500 font-black uppercase">{order.dining_option === 'take_away' ? 'PACKING' : 'TABLE'}</p>
                     <p className="text-xs font-black text-white truncate max-w-[100px]">{order.dining_option === 'take_away' ? 'Take Out' : (order.restaurant_tables?.table_number || order.custom_table_number ? `Table ${order.restaurant_tables?.table_number || order.custom_table_number}` : 'Dine In')}</p>
                   </div>
                </div>
                <div className="text-right">
                  <div className="flex items-center gap-1.5 justify-end text-neutral-400">
                    <Timer size={12} className={getTimeElapsed(order.created_at) > 15 ? 'text-red-500 animate-pulse' : ''} />
                    <span className={`text-xs font-black ${getTimeElapsed(order.created_at) > 15 ? 'text-red-500' : ''}`}>
                      {getTimeElapsed(order.created_at)}m
                    </span>
                  </div>
                  <p className="text-[10px] text-neutral-500 font-bold uppercase mt-1">Elapsed</p>
                </div>
              </div>

              {/* Items List */}
              <div className="p-6 flex-1 space-y-4">
                {order.order_items.map((item) => (
                  <div key={item.id} className="flex items-start gap-4">
                    <div className="w-8 h-8 rounded-lg bg-neutral-800 flex items-center justify-center text-xs font-black text-neutral-400 group-hover:bg-pink-500 group-hover:text-black transition-colors">
                      {item.quantity}x
                    </div>
                    <div>
                      <h4 className="font-bold text-sm text-white leading-tight">
                        {item.menu_items?.name}
                        {item.variant_name && <span className="text-orange-500 text-[10px] ml-2 font-black uppercase tracking-tight">({item.variant_name})</span>}
                      </h4>

                      <p className="text-[10px] text-neutral-600 font-medium uppercase mt-0.5">Quantity: {item.quantity}</p>
                    </div>
                  </div>
                ))}
              </div>

              {/* Footer Actions */}
              <div className="p-6 pt-0 mt-auto">
                {order.status === 'pending' ? (
                  <button 
                    onClick={() => updateStatus(order.id, 'preparing')}
                    className="w-full py-4 bg-orange-500 hover:bg-orange-600 text-black font-black rounded-2xl shadow-lg shadow-orange-500/20 transition-all flex items-center justify-center gap-2"
                  >
                    <Flame size={18} /> START COOKING
                  </button>
                ) : (
                  <button 
                    onClick={() => updateStatus(order.id, 'served')}
                    className="w-full py-4 bg-green-500 hover:bg-green-600 text-black font-black rounded-2xl shadow-lg shadow-green-500/20 transition-all flex items-center justify-center gap-2"
                  >
                    <Check size={18} /> MARK AS SERVED
                  </button>
                )}
              </div>

              {/* Status Indicator */}
              {order.status === 'preparing' && (
                <div className="absolute top-4 right-6 pointer-events-none">
                   <div className="flex items-center gap-2 bg-black/40 backdrop-blur-md border border-orange-500/30 px-3 py-1 rounded-full">
                     <div className="w-1.5 h-1.5 bg-orange-500 rounded-full animate-ping" />
                     <span className="text-[9px] font-black text-orange-500 uppercase tracking-widest">Preparing</span>
                   </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
