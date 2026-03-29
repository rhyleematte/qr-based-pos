'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { ChefHat, Timer, Table, Check, Flame, Utensils, Printer, Square, CheckSquare } from 'lucide-react';

interface OrderItem {
  id: string;
  quantity: number;
  variant_name?: string;
  is_ready: boolean;
  menu_items?: {
    name: string;
  };
}


interface Order {
  id: string;
  order_number: number;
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
  const [activeTab, setActiveTab] = useState<'queue' | 'history'>('queue');
  const [showSummary, setShowSummary] = useState(true);
  const [isLive, setIsLive] = useState(false);

  useEffect(() => {
    fetchOrders();
    
    // Comprehensive Real-time listener
    const channel = supabase
      .channel('kitchen_orders')
      .on('postgres_changes', { 
        event: '*', 
        schema: 'public', 
        table: 'orders' 
      }, (payload: any) => {
        console.log('Order Change Detected:', payload);
        fetchOrders();
      })
      .on('postgres_changes', { 
        event: '*', 
        schema: 'public', 
        table: 'order_items' 
      }, (payload: any) => {
        console.log('Items Change Detected:', payload);
        fetchOrders();
      })
      .subscribe((status: string) => {
        setIsLive(status === 'SUBSCRIBED');
      });

    // Fallback polling (every 60s) for extra reliability
    const pollInterval = setInterval(() => {
      console.log('Polling for new orders...');
      fetchOrders();
    }, 60000);

    return () => { 
      supabase.removeChannel(channel); 
      clearInterval(pollInterval);
    };
  }, [activeTab]);

  async function fetchOrders() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { data } = await supabase
      .from('orders')
      .select(`
        *,
        restaurant_tables!table_id(table_number),
        order_items(
          *,
          menu_items(
            name
          )
        )

      `)
      .eq('seller_id', user.id)
      .in('status', activeTab === 'queue' ? ['pending', 'preparing'] : ['served', 'completed'])
      .order('created_at', { ascending: activeTab === 'queue' });

    if (data) setOrders(data);
    setLoading(false);
  }

  async function updateStatus(id: string, newStatus: string) {
    await supabase.from('orders').update({ status: newStatus }).eq('id', id);
    fetchOrders(); // Local update
  }

  async function toggleItemReady(itemId: string, currentStatus: boolean) {
    const { error } = await supabase
      .from('order_items')
      .update({ is_ready: !currentStatus })
      .eq('id', itemId);
    
    if (!error) {
      setOrders(prev => prev.map(order => ({
        ...order,
        order_items: order.order_items.map(item => 
          item.id === itemId ? { ...item, is_ready: !currentStatus } : item
        )
      })));
    }
  }

  const printPrepSlip = (order: Order) => {
    const readyItems = order.order_items.filter(item => item.is_ready);
    
    if (readyItems.length === 0) {
      alert("No items are marked as 'Ready'. Click on items to cross them out before printing.");
      return;
    }

    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    const itemsHtml = readyItems.map(item => `
      <div style="display: flex; justify-content: space-between; margin-bottom: 8px; border-bottom: 1px dashed #eee; padding-bottom: 4px;">
        <span style="font-weight: bold;">${item.quantity}x ${item.menu_items?.name}${item.variant_name ? ` (${item.variant_name})` : ''}</span>
      </div>
    `).join('');

    printWindow.document.write(`
      <html>
        <head>
          <title>Prep Slip #${order.order_number}</title>
          <style>
            body { font-family: 'Courier New', Courier, monospace; width: 80mm; padding: 10px; margin: 0; }
            .header { text-align: center; border-bottom: 2px solid black; padding-bottom: 10px; margin-bottom: 10px; }
            .order-info { margin-bottom: 10px; font-size: 14px; }
            .items { margin-bottom: 20px; }
            .footer { text-align: center; font-size: 10px; border-top: 1px solid black; padding-top: 10px; }
            @media print { body { width: 80mm; } }
          </style>
        </head>
        <body>
          <div class="header">
            <h1 style="margin: 0; font-size: 24px;">#${order.order_number}</h1>
            <div style="font-weight: bold; background: black; color: white; display: inline-block; padding: 2px 8px; margin-top: 5px;">
              ${order.dining_option === 'take_away' ? 'TAKE OUT' : 'DINE IN'}
            </div>
          </div>
          <div class="order-info">
            <div>Table: ${order.restaurant_tables?.table_number || order.custom_table_number || 'N/A'}</div>
            <div>Time: ${new Date(order.created_at).toLocaleTimeString()}</div>
          </div>
          <div class="items">
            ${itemsHtml}
          </div>
          <div class="footer">
            KITCHEN READY SLIP
          </div>
          <script>
            window.onload = () => { window.print(); window.close(); };
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  const getTimeElapsed = (createdAt: string) => {
    const start = new Date(createdAt);
    const now = new Date();
    const diff = Math.floor((now.getTime() - start.getTime()) / 60000);
    return diff;
  };

  const printItemSlip = (order: Order, item: OrderItem) => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    printWindow.document.write(`
      <html>
        <head>
          <title>Item Slip - ${item.menu_items?.name}</title>
          <style>
            body { font-family: 'Courier New', Courier, monospace; width: 80mm; padding: 10px; margin: 0; }
            .header { text-align: center; border-bottom: 2px solid black; padding-bottom: 5px; margin-bottom: 5px; }
            .item-display { font-size: 24px; font-weight: bold; text-align: center; padding: 10px 0; }
            .footer { text-align: center; font-size: 10px; border-top: 1px solid black; padding-top: 5px; }
          </style>
        </head>
        <body>
          <div class="header">
            <h2 style="margin: 0; font-size: 18px;">#${order.order_number}</h2>
            <div style="font-size: 12px; font-weight: bold;">${order.restaurant_tables?.table_number || order.custom_table_number || 'Take Away'}</div>
          </div>
          <div class="item-display">
            ${item.quantity}x ${item.menu_items?.name} ${item.variant_name ? `<br/><span style="font-size: 14px;">(${item.variant_name})</span>` : ''}
          </div>
          <div class="footer">
            ${new Date().toLocaleTimeString()}
          </div>
          <script>
            window.onload = () => { window.print(); window.close(); };
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  const getConsolidatedItems = () => {
    const counts: Record<string, { quantity: number, ready: number, variant?: string }> = {};
    
    orders.forEach(order => {
      if (order.status === 'pending' || order.status === 'preparing') {
        order.order_items.forEach(item => {
          const key = `${item.menu_items?.name}${item.variant_name ? ` (${item.variant_name})` : ''}`;
          if (!counts[key]) {
            counts[key] = { quantity: 0, ready: 0 };
          }
          counts[key].quantity += item.quantity;
          if (item.is_ready) counts[key].ready += item.quantity;
        });
      }
    });
    
    return Object.entries(counts)
      .sort((a, b) => b[1].quantity - a[1].quantity);
  };

  const consolidatedItems = getConsolidatedItems();

  return (
    <div className="pb-8">
      {/* Header */}
      <div className="mb-12 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-3">
             <h1 className="text-4xl font-black text-pink-500 uppercase italic tracking-tighter">Kitchen Queue</h1>
             {isLive && (
               <div className="flex items-center gap-1.5 bg-green-500/10 border border-green-500/20 px-2 py-1 rounded-full animate-pulse shadow-lg shadow-green-500/10">
                 <div className="w-1.5 h-1.5 bg-green-500 rounded-full" />
                 <span className="text-[8px] font-black text-green-500 uppercase tracking-widest">Live Connect</span>
               </div>
             )}
          </div>
          <p className="text-neutral-500 mt-1 uppercase text-[10px] font-black tracking-widest">
            {isLive ? 'Auto-synced with Checkout POS' : 'Real-time Order Management System'}
          </p>
        </div>
        <div className="flex gap-4">
          <div className="flex bg-neutral-900/50 p-1.5 rounded-2xl border border-neutral-800">
             <button 
               onClick={() => setActiveTab('queue')}
               className={`px-6 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${activeTab === 'queue' ? 'bg-pink-500 text-black shadow-lg shadow-pink-500/20' : 'text-neutral-500 hover:text-white'}`}
             >
               Active Queue
             </button>
             <button 
               onClick={() => setActiveTab('history')}
               className={`px-6 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${activeTab === 'history' ? 'bg-pink-500 text-black shadow-lg shadow-pink-500/20' : 'text-neutral-500 hover:text-white'}`}
             >
               History
             </button>
          </div>
          <div className="px-6 py-3 bg-neutral-900/50 border border-neutral-800 rounded-2xl flex items-center gap-3">
            <div className="w-10 h-10 bg-pink-500/10 rounded-xl flex items-center justify-center text-pink-500">
               <ChefHat size={20} />
            </div>
            <div>
              <p className="text-[10px] text-neutral-500 font-bold uppercase">{activeTab === 'queue' ? 'Active Orders' : 'Past Orders'}</p>
              <p className="text-lg font-black text-white">{orders.length}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Item Summary (Only visible in queue) */}
      {activeTab === 'queue' && consolidatedItems.length > 0 && (
        <div className="mb-12">
          <div className="bg-neutral-900/50 border border-neutral-800 rounded-[3rem] p-8 relative overflow-hidden">
             <div className="absolute top-0 right-0 p-8 opacity-5">
                <Flame size={120} className="text-orange-500" />
             </div>
             <div className="flex items-center justify-between mb-8">
               <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-orange-500/10 text-orange-500 rounded-2xl flex items-center justify-center">
                    <Flame size={24} />
                  </div>
                  <div>
                    <h2 className="text-xl font-black italic uppercase tracking-tight">Consolidated Prep Summary</h2>
                    <p className="text-[10px] text-neutral-500 font-bold uppercase tracking-widest">Total items across all active orders</p>
                  </div>
               </div>
               <button 
                 onClick={() => setShowSummary(!showSummary)}
                 className="px-4 py-2 bg-neutral-800 text-[10px] font-black uppercase rounded-xl hover:bg-neutral-700 transition-all"
               >
                 {showSummary ? 'Collapse' : 'Expand'}
               </button>
             </div>

             {showSummary && (
               <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
                 {consolidatedItems.map(([name, data]) => (
                   <div key={name} className={`p-4 rounded-3xl border transition-all ${data.ready === data.quantity ? 'bg-green-500/5 border-green-500/20 opacity-40' : 'bg-black/40 border-white/5 shadow-xl'}`}>
                      <p className="text-[8px] font-black text-neutral-500 uppercase tracking-widest mb-1 truncate">{name}</p>
                      <div className="flex items-baseline gap-1">
                        <span className={`text-2xl font-black italic ${data.ready === data.quantity ? 'text-green-500' : 'text-white'}`}>{data.quantity}</span>
                        <span className="text-[10px] font-bold text-neutral-600 uppercase">Total</span>
                      </div>
                      {data.ready > 0 && data.ready < data.quantity && (
                         <div className="mt-2 w-full h-1 bg-neutral-800 rounded-full overflow-hidden">
                            <div className="h-full bg-green-500" style={{ width: `${(data.ready/data.quantity)*100}%` }} />
                         </div>
                      )}
                   </div>
                 ))}
               </div>
             )}
          </div>
        </div>
      )}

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
                     <div className="flex items-center gap-2">
                        <p className="text-[10px] text-neutral-500 font-black uppercase">#{order.order_number}</p>
                        <span className={`text-[8px] px-1.5 py-0.5 rounded font-black uppercase ${
                          order.dining_option === 'take_away' ? 'bg-orange-500/20 text-orange-500' : 'bg-pink-500/20 text-pink-500'
                        }`}>
                          {order.dining_option === 'take_away' ? 'TAKE OUT' : 'DINE IN'}
                        </span>
                     </div>
                     <p className="text-xs font-black text-white truncate max-w-[100px]">{order.dining_option === 'take_away' ? 'Take Out' : (order.restaurant_tables?.table_number || order.custom_table_number ? `Table ${order.restaurant_tables?.table_number || order.custom_table_number}` : 'Dine In')}</p>
                   </div>
                </div>
                <div className="flex flex-col items-end gap-2">
                  <div className="flex items-center gap-1.5 justify-end text-neutral-400">
                    <Timer size={12} className={getTimeElapsed(order.created_at) > 15 ? 'text-red-500 animate-pulse' : ''} />
                    <span className={`text-xs font-black ${getTimeElapsed(order.created_at) > 15 ? 'text-red-500' : ''}`}>
                      {getTimeElapsed(order.created_at)}m
                    </span>
                  </div>
                  <button 
                    onClick={() => printPrepSlip(order)}
                    className="p-1.5 bg-neutral-800 hover:bg-neutral-700 rounded-lg text-neutral-400 hover:text-white transition-all shadow-lg"
                    title="Print Ready Slip"
                  >
                    <Printer size={14} />
                  </button>
                </div>
              </div>

              <div className="p-6 flex-1 space-y-4">
                {order.order_items.map((item) => (
                  <div 
                    key={item.id} 
                    onClick={() => toggleItemReady(item.id, item.is_ready)}
                    className="flex items-center justify-between gap-3 group cursor-pointer py-1"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <span className={`text-xs font-black px-2 py-0.5 rounded-md transition-all ${
                        item.is_ready ? 'bg-green-500/10 text-green-500/40' : 'bg-pink-500/10 text-pink-500'
                      }`}>
                        {item.quantity}x
                      </span>
                      <h4 className={`font-bold text-sm leading-tight transition-all truncate ${
                        item.is_ready ? 'text-neutral-600 line-through' : 'text-white'
                      }`}>
                        {item.menu_items?.name}
                      </h4>
                      {item.variant_name && (
                        <p className={`text-[8px] font-black uppercase tracking-widest mt-0.5 ${
                          item.is_ready ? 'text-orange-950/40 line-through' : 'text-orange-500'
                        }`}>
                          {item.variant_name}
                        </p>
                      )}
                    </div>
                    {item.is_ready && (
                      <Check size={14} className="text-green-500 shrink-0" />
                    )}
                  </div>
                ))}
              </div>

              {/* Footer Actions */}
              <div className="p-6 pt-0 mt-auto">
                <button 
                  onClick={() => updateStatus(order.id, 'served')}
                  className="w-full py-4 bg-green-500 hover:bg-green-600 text-black font-black rounded-2xl shadow-lg shadow-green-500/20 transition-all flex items-center justify-center gap-2"
                >
                  <Check size={18} /> COMPLETE ORDER
                </button>
              </div>

              {/* Status Indicator */}
              {order.status === 'preparing' && (
                <div className="absolute top-4 right-20 pointer-events-none">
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
