'use client';

import { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { 
  ShoppingBag, 
  Trash2, 
  Plus, 
  Minus, 
  Check, 
  ChefHat, 
  Utensils, 
  ChevronRight, 
  LogOut, 
  Search, 
  DollarSign, 
  TrendingUp, 
  User, 
  Clock, 
  X, 
  Printer,
  Table as TableIcon,
  Loader2,
  Layers
} from 'lucide-react';

interface MenuItem {
  id: string;
  name: string;
  price: number;
  image_url?: string | null;
  category_id: string;
  is_available: boolean;
}

interface Variant {
  id: string;
  menu_item_id: string;
  name: string;
  price: number;
  is_available: boolean;
}

interface CartItem extends MenuItem {
  quantity: number;
  variant_id?: string;
  variant_name?: string;
}

export default function CashierPOS() {
  const router = useRouter();
  const [cashier, setCashier] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [variants, setVariants] = useState<Variant[]>([]);
  const [activeCategoryId, setActiveCategoryId] = useState<string | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  
  const [cart, setCart] = useState<CartItem[]>([]);
  const [todaySales, setTodaySales] = useState(0);
  const [orderCount, setOrderCount] = useState(0);
  
  const [processing, setProcessing] = useState(false);
  const [showReceipt, setShowReceipt] = useState(false);
  const [lastOrder, setLastOrder] = useState<any>(null);
  const [cashTendered, setCashTendered] = useState<string>('');
  const [diningOption, setDiningOption] = useState<'dine_in' | 'take_away'>('dine_in');
  const [selectedTableId, setSelectedTableId] = useState<string | null>(null);
  const [manualTableNumber, setManualTableNumber] = useState<string>('');
  const [showCheckoutDetails, setShowCheckoutDetails] = useState(false);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [tables, setTables] = useState<any[]>([]);

  // Variant Modal State
  const [showVariantModal, setShowVariantModal] = useState(false);
  const [selectedItemForVariant, setSelectedItemForVariant] = useState<MenuItem | null>(null);

  // 1. Session & Init
  useEffect(() => {
    const session = localStorage.getItem('cashier_session');
    if (!session) {
      router.push('/cashier/login');
      return;
    }
    const parsed = JSON.parse(session);
    setCashier(parsed);
    loadPODData(parsed);
  }, [router]);

  async function loadPODData(session: any) {
    setLoading(true);
    const sid = session.seller_id;
    
    const [menuRes, catRes, salesRes, tableRes, varRes] = await Promise.all([
      supabase.from('menu_items').select('*').eq('seller_id', sid).eq('is_available', true).order('name'),
      supabase.from('categories').select('*').eq('seller_id', sid).order('name'),
      supabase.from('orders')
        .select('total_amount')
        .eq('seller_id', sid)
        .eq('processed_by_cashier_id', session.id)
        .gte('created_at', new Date().toISOString().split('T')[0]),
      supabase.from('restaurant_tables').select('*').eq('seller_id', sid).order('table_number'),
      supabase.from('menu_item_variants').select('*'),
    ]);

    if (menuRes.data) setMenuItems(menuRes.data);
    if (catRes.data) setCategories(catRes.data);
    if (tableRes.data) setTables(tableRes.data);
    if (varRes.data) setVariants(varRes.data);
    
      if (salesRes.data) {
        const total = salesRes.data.reduce((sum: number, o: any) => sum + Number(o.total_amount), 0);
        setTodaySales(total);
        setOrderCount(salesRes.data.length);
      }
    
    setLoading(false);
  }

  // 2. Cart Logic
  const addToCart = (item: MenuItem, variant?: Variant) => {
    const itemVariants = variants.filter(v => v.menu_item_id === item.id);
    
    if (itemVariants.length > 0 && !variant) {
      setSelectedItemForVariant(item);
      setShowVariantModal(true);
      return;
    }

    setCart(prev => {
      const cartKey = variant ? `${item.id}-${variant.id}` : item.id;
      const existing = prev.find(i => (variant ? `${i.id}-${i.variant_id}` : i.id) === cartKey);
      
      if (existing) {
        return prev.map(i => (variant ? `${i.id}-${i.variant_id}` : i.id) === cartKey 
          ? { ...i, quantity: i.quantity + 1 } 
          : i
        );
      }
      
      const newCartItem: CartItem = {
        ...item,
        quantity: 1,
        variant_id: variant?.id,
        variant_name: variant?.name,
        price: variant ? variant.price : item.price
      };
      
      return [...prev, newCartItem];
    });

    if (showVariantModal) setShowVariantModal(false);
  };

  const removeFromCart = (itemId: string, variantId?: string) => {
    setCart(prev => {
      const cartKey = variantId ? `${itemId}-${variantId}` : itemId;
      const existingIdx = prev.findIndex(i => (variantId ? `${i.id}-${i.variant_id}` : i.id) === cartKey);
      
      if (existingIdx > -1) {
        const item = prev[existingIdx];
        if (item.quantity > 1) {
          const newCart = [...prev];
          newCart[existingIdx] = { ...item, quantity: item.quantity - 1 };
          return newCart;
        }
        return prev.filter((_, i) => i !== existingIdx);
      }
      return prev;
    });
  };

  const totalAmount = cart.reduce((sum, i) => sum + (i.price * i.quantity), 0);

  // 3. Checkout
  async function handleCashCheckout() {
    if (cart.length === 0 || processing) return;
    setProcessing(true);
    
    try {
      // Create Order
      const { data: order, error: orderErr } = await supabase
        .from('orders')
        .insert([{
          seller_id: cashier.seller_id,
          table_id: selectedTableId || null,
          custom_table_number: manualTableNumber || null,
          total_amount: totalAmount,
          payment_method: 'cash',
          payment_status: 'paid',
          status: 'pending', // Send to kitchen queue by default
          processed_by_cashier_id: cashier.id,
          dining_option: diningOption,
          notes: cashTendered ? `Tendered: ₱${Number(cashTendered).toFixed(2)}, Change: ₱${(Number(cashTendered) - totalAmount).toFixed(2)}` : ''
        }])
        .select()
        .single();

      if (orderErr) throw orderErr;

      // Create Order Items
      const orderItems = cart.map(item => ({
        order_id: order.id,
        menu_item_id: item.id,
        quantity: item.quantity,
        price_at_time: item.price,
        variant_name: item.variant_name || null
      }));

      const { error: itemsErr } = await supabase.from('order_items').insert(orderItems);
      if (itemsErr) throw itemsErr;

      // Update Sales UI
      setTodaySales(prev => prev + totalAmount);
      setOrderCount(prev => prev + 1);
      
      setLastOrder({ 
        ...order, 
        items: cart, 
        tendered: Number(cashTendered) || totalAmount, 
        change: Math.max(0, (Number(cashTendered) || totalAmount) - totalAmount) 
      });
      setShowReceipt(true);
      setCart([]);
      setCashTendered('');
      setManualTableNumber('');
      setShowCheckoutDetails(false);
      setSelectedTableId(null);

    } catch (err: any) {
      alert('Checkout Failed: ' + err.message);
    } finally {
      setProcessing(false);
    }
  }

  function handleLogout() {
    localStorage.removeItem('cashier_session');
    router.push('/cashier/login');
  }

  if (loading || !cashier) {
    return (
      <div className="min-h-screen bg-black flex flex-col items-center justify-center gap-4 text-pink-500">
        <Loader2 className="animate-spin w-12 h-12" />
        <p className="font-black uppercase tracking-widest text-[10px]">Initializing POS...</p>
      </div>
    );
  }

  const filteredItems = menuItems.filter(item => {
    const matchesCategory = activeCategoryId === 'all' || item.category_id === activeCategoryId;
    const matchesSearch = item.name.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  return (
    <div 
      className="h-[100dvh] bg-neutral-950 flex flex-col md:flex-row overflow-hidden text-white font-sans"
      style={{ height: '100dvh', minHeight: '-webkit-fill-available' }}
    >
      {/* Sidebar - Small Stats & Nav (Desktop/Landscape) */}
      <div className="hidden md:flex w-20 sm:w-24 bg-neutral-900 border-r border-white/5 flex-col items-center py-8 gap-10 shrink-0">
        <div className="w-12 h-12 bg-pink-500 rounded-2xl flex items-center justify-center shadow-lg shadow-pink-500/20 shadow-inner">
           <ChefHat className="text-black" size={24} />
        </div>
        
        <div className="flex-1 flex flex-col gap-6">
           <button onClick={() => router.push('/cashier')} className="w-12 h-12 bg-white/5 text-pink-500 rounded-2xl flex items-center justify-center hover:bg-white/10 transition-all group relative">
              <ShoppingBag size={20} />
              <span className="absolute left-full ml-4 px-2 py-1 bg-neutral-800 text-[8px] font-black uppercase rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap z-50">New Order</span>
           </button>
           <button onClick={handleLogout} className="w-12 h-12 text-neutral-500 rounded-2xl flex items-center justify-center hover:bg-red-500/20 hover:text-red-500 transition-all group relative mt-auto">
              <LogOut size={20} />
              <span className="absolute left-full ml-4 px-2 py-1 bg-neutral-800 text-[8px] font-black uppercase rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap z-50">Logout</span>
           </button>
        </div>
      </div>

      {/* Main POS Grid */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0 bg-black relative h-full">
        {/* Header Stats & Search */}
        <div className="p-6 pb-2">
           <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 mb-8">
              <div>
                 <h1 className="text-2xl font-black italic tracking-tight uppercase leading-none mb-2">POS DASHBOARD</h1>
                 <div className="flex items-center gap-3">
                    <div className="px-2 py-0.5 bg-neutral-800 text-neutral-500 text-[10px] font-black uppercase rounded">ID: {cashier.id.slice(0,8)}</div>
                    <div className="flex items-center gap-1.5 text-pink-500 text-[10px] font-bold uppercase">
                       <User size={12} /> {cashier.first_name} {cashier.last_name}
                    </div>
                 </div>
              </div>

              <div className="flex flex-wrap items-center gap-4">
                 <div className="bg-neutral-900/50 border border-white/5 p-4 rounded-3xl flex items-center gap-4 shadow-xl">
                    <div className="w-10 h-10 bg-green-500/10 text-green-500 rounded-xl flex items-center justify-center">
                       <DollarSign size={20} />
                    </div>
                    <div>
                       <p className="text-[10px] font-black text-neutral-500 uppercase tracking-widest leading-none mb-1">Today's Sales</p>
                       <p className="text-xl font-black text-green-500 leading-none">₱{todaySales.toFixed(2)}</p>
                    </div>
                 </div>
                 <div className="bg-neutral-900/50 border border-white/5 p-4 rounded-3xl flex items-center gap-4 shadow-xl">
                    <div className="w-10 h-10 bg-blue-500/10 text-blue-500 rounded-xl flex items-center justify-center">
                       <TrendingUp size={20} />
                    </div>
                    <div>
                       <p className="text-[10px] font-black text-neutral-500 uppercase tracking-widest leading-none mb-1">Orders</p>
                       <p className="text-xl font-black text-blue-500 leading-none">{orderCount}</p>
                    </div>
                 </div>
              </div>
           </div>

           {/* Filters & Search */}
           <div className="flex flex-col md:flex-row gap-4 mb-4">
              <div className="relative flex-1">
                 <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-neutral-600" size={18} />
                 <input 
                   type="text" 
                   value={searchQuery}
                   onChange={e => setSearchQuery(e.target.value)}
                   placeholder="Search menu items..." 
                   className="w-full bg-neutral-900/50 border border-white/5 rounded-2xl py-3.5 pl-12 pr-4 text-sm focus:outline-none focus:border-pink-500 transition-all font-medium"
                 />
              </div>
              <div className="flex overflow-x-auto no-scrollbar gap-2 pb-2 md:pb-0">
                 <button 
                   onClick={() => setActiveCategoryId('all')}
                   className={`px-6 py-3.5 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all whitespace-nowrap border ${activeCategoryId === 'all' ? 'bg-pink-500 text-black border-pink-500' : 'bg-neutral-900 border-white/5 text-neutral-500 hover:text-white'}`}
                 >
                   All Items
                 </button>
                 {categories.map(cat => (
                   <button 
                     key={cat.id}
                     onClick={() => setActiveCategoryId(cat.id)}
                     className={`px-6 py-3.5 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all whitespace-nowrap border ${activeCategoryId === cat.id ? 'bg-pink-500 text-black border-pink-500' : 'bg-neutral-900 border-white/5 text-neutral-500 hover:text-white'}`}
                   >
                     {cat.name}
                   </button>
                 ))}
              </div>
           </div>
        </div>

        {/* Product Grid */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 pb-40 md:pb-6 min-h-0" style={{ WebkitOverflowScrolling: 'touch' }}>
           <div className="grid grid-cols-2 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-3 sm:gap-6">
              {filteredItems.map(item => {
                const itemVariants = variants.filter(v => v.menu_item_id === item.id);
                const hasVariants = itemVariants.length > 0;
                const itemQtyInCart = cart.filter(i => i.id === item.id).reduce((sum, i) => sum + i.quantity, 0);

                return (
                  <button 
                    key={item.id}
                    onClick={() => addToCart(item)}
                    className="group bg-neutral-900 border border-white/5 hover:border-pink-500/50 rounded-[2.5rem] p-5 flex flex-col items-center text-center transition-all active:scale-95 shadow-xl hover:shadow-pink-500/10 relative overflow-visible"
                  >
                     {/* Card Quantity Badge */}
                     {itemQtyInCart > 0 && (
                       <div className="absolute -top-2 -right-1 z-30 bg-pink-500 text-black text-[10px] font-black w-7 h-7 rounded-full flex items-center justify-center border-4 border-black shadow-lg shadow-pink-500/20">
                         {itemQtyInCart}
                       </div>
                     )}

                     <div className="w-full aspect-square bg-neutral-800 rounded-3xl overflow-hidden mb-4 relative shadow-2xl border border-white/5">
                       {item.image_url ? (
                         <img src={item.image_url} alt={item.name} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" />
                       ) : (
                         <div className="w-full h-full flex items-center justify-center text-neutral-700">
                           <Utensils size={32} />
                         </div>
                       )}
                       
                       {hasVariants && (
                         <div className="absolute bottom-2 left-1/2 -translate-x-1/2 px-2 py-0.5 bg-black/80 backdrop-blur-md rounded-lg border border-white/10 z-10 flex items-center gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
                            <Layers size={10} className="text-pink-500" />
                            <span className="text-[8px] font-black uppercase text-pink-500 tracking-widest leading-none">Variants</span>
                         </div>
                       )}
                     </div>

                     <div className="w-full flex flex-col items-center gap-1">
                        <h3 className="text-[10px] font-black uppercase tracking-tight line-clamp-2 h-8 flex items-center leading-tight">{item.name}</h3>
                        <div className="flex flex-col items-center">
                           <p className="text-pink-500 font-black text-sm">
                             {hasVariants && <span className="text-[10px] text-neutral-600 lowercase font-bold mr-1 italic">from</span>}
                             ₱{item.price.toFixed(2)}
                           </p>
                           {hasVariants && (
                             <span className="text-[8px] font-black bg-pink-500/10 text-pink-500/40 px-1.5 py-0.5 rounded uppercase tracking-tighter mt-1 border border-pink-500/10">Options available</span>
                           )}
                        </div>
                     </div>
                  </button>
                );
              })}
              {filteredItems.length === 0 && (
                <div className="col-span-full py-20 text-center bg-neutral-900/30 rounded-[3rem] border border-dashed border-white/10">
                   <p className="text-neutral-500 font-bold uppercase tracking-widest text-xs">No matching items found</p>
                </div>
              )}
           </div>
        </div>
      </div>

      {/* Right Sidebar - Checkout / Cart (Desktop/Landscape) */}
      <div className="hidden md:flex w-80 lg:w-[400px] bg-neutral-900 border-l border-white/5 flex flex-col shrink-0">
         <div className="p-8 pb-4 flex items-center justify-between">
            <h2 className="text-xl font-black italic uppercase tracking-tighter">Current Order</h2>
            <div className="flex items-center gap-2">
               <span className="w-8 h-8 bg-pink-500 text-black rounded-full flex items-center justify-center text-xs font-black">{cart.reduce((a,b)=>a+b.quantity, 0)}</span>
            </div>
         </div>

         {/* Cart Items */}
         <div className="flex-1 overflow-y-auto px-8 py-4 space-y-4 no-scrollbar">
            {cart.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center opacity-20 py-20">
                 <ShoppingBag size={64} className="mb-4" />
                 <p className="font-bold text-sm">Cart is empty</p>
              </div>
            ) : (
              cart.map(item => {
                const cartKey = item.variant_id ? `${item.id}-${item.variant_id}` : item.id;
                return (
                  <div key={cartKey} className="flex items-center gap-4 py-2 border-b border-white/5 last:border-0 group">
                    <div className="flex-1 min-w-0">
                       <h4 className="text-[10px] font-black uppercase truncate leading-tight text-white group-hover:text-pink-500 transition-colors">
                         {item.name}
                         {item.variant_name && <span className="text-pink-500/50 block mt-0.5 text-[8px] tracking-widest">{item.variant_name}</span>}
                       </h4>
                       <div className="flex items-center gap-2 mt-1">
                          <span className="text-[9px] font-bold text-neutral-500 uppercase tracking-widest">Qty: {item.quantity}</span>
                          <span className="text-pink-500 font-black text-[10px]">₱{(item.price * item.quantity).toFixed(2)}</span>
                       </div>
                    </div>
                    <div className="flex items-center gap-1.5 bg-neutral-800 rounded-lg p-1 shrink-0 scale-90">
                       <button onClick={() => removeFromCart(item.id, item.variant_id)} className="w-6 h-6 flex items-center justify-center text-neutral-500 hover:text-red-500"><Minus size={12} /></button>
                       <span className="text-xs font-black w-4 text-center">{item.quantity}</span>
                       <button 
                         onClick={() => {
                           const variantObj = variants.find(v => v.id === item.variant_id);
                           addToCart(item, variantObj);
                         }} 
                         className="w-6 h-6 flex items-center justify-center text-pink-500"
                       >
                         <Plus size={12} />
                       </button>
                    </div>
                  </div>
                );
              })
            )}
         </div>

          {/* Totals & Confirm */}
          <div className="p-6 pt-4 bg-neutral-900 border-t border-white/10 space-y-4">
             <div className="space-y-1.5">
                <div className="flex items-center justify-between text-neutral-500">
                   <span className="text-[9px] font-black uppercase tracking-widest text-neutral-600">Subtotal</span>
                   <span className="text-xs font-bold">₱{totalAmount.toFixed(2)}</span>
                </div>
                <div className="flex items-center justify-between">
                   <span className="text-[10px] font-black uppercase tracking-widest">Total Amount</span>
                   <span className="text-xl font-black text-pink-500 italic">₱{totalAmount.toFixed(2)}</span>
                </div>
             </div>

            <button 
              disabled={cart.length === 0 || processing}
              onClick={() => setShowCheckoutDetails(true)}
              className="w-full py-3.5 bg-gradient-to-r from-pink-500 to-red-600 rounded-2xl text-white font-black uppercase italic tracking-tighter disabled:opacity-30 disabled:grayscale transition-all shadow-xl shadow-pink-500/30 flex items-center justify-center gap-2 group text-xs"
            >
               {processing ? <Loader2 className="small-animate-spin" /> : (
                 <>
                   CONFIRM CASH PAYMENT
                   <ChevronRight size={16} className="group-hover:translate-x-1 transition-transform" />
                 </>
               )}
            </button>

            <p className="text-[7px] text-center text-neutral-600 font-black uppercase tracking-widest">Only cash transactions are possible via staff POS</p>
          </div>
       </div>

       {/* Mobile/Tablet Bottom Bar (Only on Small screens) */}
       <div className="md:hidden fixed bottom-0 left-0 right-0 bg-neutral-900 border-t border-white/5 p-4 flex items-center justify-between gap-4 z-[50] shadow-2xl">
          <button 
            onClick={() => setIsCartOpen(true)}
            className="flex-1 flex items-center gap-3 bg-neutral-800 p-3 rounded-2xl relative"
          >
             <div className="w-10 h-10 bg-pink-500 text-black rounded-xl flex items-center justify-center">
                <ShoppingBag size={20} />
             </div>
             <div className="text-left">
                <p className="text-[8px] font-black text-neutral-500 uppercase tracking-widest">Review Order</p>
                <p className="text-sm font-black text-white">₱{totalAmount.toFixed(2)}</p>
             </div>
             <div className="absolute -top-2 -left-2 w-6 h-6 bg-white text-black text-[10px] font-black rounded-full flex items-center justify-center border-2 border-neutral-900">
                {cart.reduce((a,b)=>a+b.quantity, 0)}
             </div>
          </button>
          <button 
             disabled={cart.length === 0 || processing}
             onClick={() => setShowCheckoutDetails(true)}
             className="bg-pink-500 text-black px-6 py-4 rounded-2xl font-black uppercase italic tracking-tighter disabled:opacity-30 flex items-center gap-2"
          >
             PAY <ChevronRight size={18} />
          </button>
       </div>

       {/* Mobile Cart Drawer */}
       {isCartOpen && (
         <div className="md:hidden fixed inset-0 z-[100] animate-in fade-in duration-300">
            <div className="absolute inset-0 bg-black/80 backdrop-blur-md" onClick={() => setIsCartOpen(false)} />
            <div className="absolute inset-y-0 right-0 w-full max-w-sm bg-neutral-900 shadow-2xl animate-in slide-in-from-right duration-500 flex flex-col">
               <div className="p-6 flex items-center justify-between border-b border-white/5">
                  <h2 className="text-xl font-black italic uppercase italic tracking-tight">Order Details</h2>
                  <button onClick={() => setIsCartOpen(false)} className="text-neutral-500"><X size={24} /></button>
               </div>
               
               <div className="flex-1 overflow-y-auto p-6 space-y-4">
                  {cart.map(item => {
                    const cartKey = item.variant_id ? `${item.id}-${item.variant_id}` : item.id;
                    return (
                      <div key={cartKey} className="flex items-center gap-4 py-2 border-b border-white/5 last:border-0">
                         <div className="flex-1">
                            <h4 className="text-xs font-black uppercase text-white">
                              {item.name}
                              {item.variant_name && <span className="text-pink-500/50 block mt-0.5 text-[9px] tracking-widest">{item.variant_name}</span>}
                            </h4>
                            <p className="text-pink-500 font-bold text-xs">₱{(item.price * item.quantity).toFixed(2)}</p>
                         </div>
                         <div className="flex items-center gap-1.5 bg-neutral-800 rounded-lg p-1">
                            <button onClick={() => removeFromCart(item.id, item.variant_id)} className="w-8 h-8 flex items-center justify-center text-neutral-500"><Minus size={14} /></button>
                            <span className="text-xs font-black w-6 text-center">{item.quantity}</span>
                            <button 
                              onClick={() => {
                                const variantObj = variants.find(v => v.id === item.variant_id);
                                addToCart(item, variantObj);
                              }} 
                              className="w-8 h-8 flex items-center justify-center text-pink-500"
                            >
                              <Plus size={14} />
                            </button>
                         </div>
                      </div>
                    );
                  })}
               </div>

               <div className="p-6 bg-black/40 border-t border-white/10 space-y-4">
                  <div className="flex items-center justify-between">
                     <span className="text-[10px] font-black uppercase text-neutral-500 tracking-widest">Total Amount</span>
                     <span className="text-2xl font-black text-pink-500 italic">₱{totalAmount.toFixed(2)}</span>
                  </div>
                  <button 
                    onClick={() => { setIsCartOpen(false); setShowCheckoutDetails(true); }}
                    className="w-full py-5 bg-pink-500 text-black font-black uppercase italic tracking-tighter rounded-2xl shadow-xl shadow-pink-500/20"
                  >
                    CONTINUE TO PAYMENT
                  </button>
               </div>
            </div>
         </div>
       )}

      {/* Checkout Selection Modal */}
      {showCheckoutDetails && (
        <div className="fixed inset-0 bg-black/95 backdrop-blur-xl z-[150] flex items-center justify-center p-6 animate-in fade-in zoom-in duration-300">
           <div className="w-full max-w-xl bg-neutral-900 border border-white/5 rounded-[3rem] p-10 shadow-2xl relative overflow-hidden">
              <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-pink-500 to-red-500" />
              <button 
                onClick={() => setShowCheckoutDetails(false)}
                className="absolute top-8 right-8 text-neutral-500 hover:text-white"
              >
                <X size={24} />
              </button>

              <h2 className="text-2xl font-black italic uppercase tracking-tight mb-8">Order Finish</h2>

              <div className="space-y-8 max-h-[75vh] overflow-y-auto no-scrollbar pr-2">
                 {/* Order Preview & Quantity Adjustment */}
                 <div className="space-y-3">
                    <label className="text-[10px] font-black uppercase tracking-widest text-neutral-500">Review & Adjust Quantity</label>
                    <div className="space-y-2 bg-black/40 rounded-2xl p-4 border border-white/5">
                        {cart.length === 0 ? (
                            <p className="text-center py-4 text-xs text-neutral-600 font-bold italic">Order is empty - closing...</p>
                        ) : cart.map(item => {
                            const cartKey = item.variant_id ? `${item.id}-${item.variant_id}` : item.id;
                            return (
                              <div key={cartKey} className="flex items-center justify-between py-2 border-b border-white/5 last:border-0">
                                  <div className="flex flex-col min-w-0 max-w-[150px]">
                                      <span className="text-xs font-black uppercase text-white truncate">{item.name}</span>
                                      {item.variant_name && <span className="text-pink-500/50 text-[8px] font-black uppercase tracking-widest leading-none mt-1">{item.variant_name}</span>}
                                  </div>
                                  <div className="flex items-center gap-3">
                                      <div className="flex items-center gap-2 bg-neutral-800 rounded-lg p-1 scale-90">
                                          <button onClick={() => removeFromCart(item.id, item.variant_id)} className="w-6 h-6 flex items-center justify-center text-neutral-500 hover:text-red-500"><Minus size={12} /></button>
                                          <span className="text-xs font-black w-4 text-center">{item.quantity}</span>
                                          <button 
                                            onClick={() => {
                                              const variantObj = variants.find(v => v.id === item.variant_id);
                                              addToCart(item, variantObj);
                                            }} 
                                            className="w-6 h-6 flex items-center justify-center text-pink-500"
                                          >
                                            <Plus size={12} />
                                          </button>
                                      </div>
                                      <span className="text-[10px] font-black w-14 text-right">₱{(item.price * item.quantity).toFixed(2)}</span>
                                  </div>
                              </div>
                            );
                        })}
                    </div>
                 </div>

                 {/* Dining Choice */}
                 <div className="space-y-3">
                    <label className="text-[10px] font-black uppercase tracking-widest text-neutral-500">Dining Option</label>
                    <div className="grid grid-cols-2 gap-3">
                       <button 
                         onClick={() => setDiningOption('dine_in')}
                         className={`py-4 rounded-2xl text-[10px] font-black uppercase tracking-widest border transition-all flex items-center justify-center gap-2 ${diningOption === 'dine_in' ? 'bg-white text-black border-white shadow-xl' : 'bg-neutral-800 border-white/5 text-neutral-500 hover:text-white'}`}
                       >
                         <Utensils size={18} /> Dine In
                       </button>
                       <button 
                         onClick={() => { setDiningOption('take_away'); setSelectedTableId(null); setManualTableNumber(''); }}
                         className={`py-4 rounded-2xl text-[10px] font-black uppercase tracking-widest border transition-all flex items-center justify-center gap-2 ${diningOption === 'take_away' ? 'bg-orange-500 text-black border-orange-500 shadow-xl shadow-orange-500/20' : 'bg-neutral-800 border-white/5 text-neutral-500 hover:text-white'}`}
                       >
                         <ShoppingBag size={18} /> Take Out
                       </button>
                    </div>
                 </div>

                 {/* Table Selection */}
                 {diningOption === 'dine_in' && (
                    <div className="space-y-3 animate-in fade-in slide-in-from-top-4 duration-500">
                       <label className="text-[10px] font-black uppercase tracking-widest text-neutral-500">Pick a Table or Enter Custom</label>
                       
                       <div className="grid grid-cols-4 sm:grid-cols-6 gap-2 mb-4">
                          {tables.map(t => (
                             <button 
                               key={t.id}
                               onClick={() => { setSelectedTableId(selectedTableId === t.id ? null : t.id); setManualTableNumber(''); }}
                               className={`h-10 rounded-xl text-[10px] font-black transition-all border ${selectedTableId === t.id ? 'bg-white text-black border-white' : 'bg-neutral-800 border-white/5 text-neutral-500'}`}
                             >
                               T-{t.table_number}
                             </button>
                          ))}
                       </div>

                       {!selectedTableId && (
                         <div className="relative animate-in zoom-in duration-300">
                            <TableIcon className="absolute left-4 top-1/2 -translate-y-1/2 text-neutral-600" size={16} />
                            <input 
                              type="text"
                              value={manualTableNumber}
                              onChange={e => { setManualTableNumber(e.target.value); setSelectedTableId(null); }}
                              placeholder="Manual Table # (Kitchen Window, Counter...)"
                              className="w-full bg-black border border-neutral-800 focus:border-pink-500 rounded-2xl py-3 pl-12 pr-4 text-[10px] font-bold text-white placeholder:text-neutral-700 outline-none transition-all"
                            />
                         </div>
                       )}
                    </div>
                 )}

                 {/* Cash Tendered */}
                 <div className="space-y-3 border-t border-white/5 pt-6">
                    <div className="flex items-center justify-between">
                       <label className="text-[10px] font-black uppercase tracking-widest text-neutral-500">Cash Received</label>
                       <div className="text-right flex items-center gap-3">
                          <span className="text-[10px] font-black text-pink-500 uppercase italic">Total: ₱{totalAmount.toFixed(2)}</span>
                          <button onClick={() => setCashTendered('')} className="text-[10px] font-black text-white bg-neutral-800 px-2 py-1 rounded-lg hover:bg-neutral-700 transition-colors uppercase">Clear</button>
                          {cashTendered && Number(cashTendered) > 0 && (
                            Number(cashTendered) < totalAmount ? (
                              <span className="text-[10px] font-black text-red-500 uppercase italic">
                                Due: ₱{(totalAmount - Number(cashTendered)).toFixed(2)}
                              </span>
                            ) : (
                              <span className="text-[10px] font-black text-green-500 uppercase italic">
                                Chg: ₱{(Number(cashTendered) - totalAmount).toFixed(2)}
                              </span>
                            )
                          )}
                       </div>
                    </div>

                    <div className="relative group">
                       <DollarSign className="absolute left-4 top-1/2 -translate-y-1/2 text-neutral-500 group-focus-within:text-pink-500 transition-colors" size={18} />
                       <input 
                         type="number"
                         value={cashTendered}
                         onChange={e => setCashTendered(e.target.value)}
                         placeholder="How much did they pay?"
                         className="w-full bg-black border border-neutral-800 focus:border-pink-500 rounded-2xl py-4 pl-12 pr-4 text-sm font-black text-white placeholder:text-neutral-700 outline-none transition-all"
                         autoFocus
                       />
                    </div>

                    <div className="grid grid-cols-4 gap-2">
                       {[100, 200, 500, 1000].map(amt => (
                         <button 
                           key={amt}
                           onClick={() => setCashTendered(prev => (Number(prev || 0) + amt).toString())}
                           className="py-3 bg-neutral-800 hover:bg-white hover:text-black rounded-xl text-[10px] font-black transition-all border border-white/5 active:scale-95 transition-transform"
                         >
                           +₱{amt}
                         </button>
                       ))}
                    </div>
                 </div>

                 <div className="pt-4">
                    <button 
                      onClick={handleCashCheckout}
                      disabled={processing || cart.length === 0 || !cashTendered || Number(cashTendered) < totalAmount}
                      className="w-full py-5 bg-pink-500 hover:bg-white hover:text-black text-black font-black uppercase italic tracking-tighter rounded-2xl transition-all shadow-xl shadow-pink-500/20 flex items-center justify-center gap-2 disabled:opacity-30 disabled:grayscale"
                    >
                       {processing ? <Loader2 className="animate-spin" /> : (
                         <>
                           COMPLETE & PRINT RECEIPT <Check size={20} strokeWidth={3} />
                         </>
                       )}
                    </button>
                 </div>
              </div>
           </div>
        </div>
      )}

      {showReceipt && lastOrder && (
        <div className="fixed inset-0 bg-black/90 backdrop-blur-xl z-[100] flex items-center justify-center p-6 animate-in fade-in zoom-in duration-300">
           {/* ... existing Receipt Modal content ... */}
           <div className="bg-white text-black w-full max-w-sm rounded-[2.5rem] p-10 overflow-hidden shadow-2xl relative">
              <button 
                onClick={() => setShowReceipt(false)}
                className="absolute top-6 right-6 text-neutral-300 hover:text-black transition-colors"
                title="Close"
              >
                 <X size={20} />
              </button>

              <div className="text-center mb-8">
                 <div className="w-16 h-16 bg-black text-white rounded-full flex items-center justify-center mx-auto mb-4">
                    <Check size={32} strokeWidth={3} />
                 </div>
                 <h2 className="text-2xl font-black italic uppercase tracking-tight">Payment Received</h2>
                 <div className="flex items-center justify-center gap-2 mt-2">
                    <p className="text-[10px] font-bold text-neutral-400 uppercase tracking-widest">Order #{lastOrder.order_number}</p>
                    <span className={`px-2 py-0.5 rounded text-[8px] font-black uppercase ${lastOrder.dining_option === 'take_away' ? 'bg-orange-100 text-orange-600' : 'bg-blue-100 text-blue-600'}`}>
                       {lastOrder.dining_option === 'take_away' ? 'Take Out' : 'Dine In'}
                     </span>
                     {(lastOrder.restaurant_tables?.table_number || lastOrder.custom_table_number) && (
                       <span className="px-2 py-0.5 bg-neutral-100 text-neutral-600 rounded text-[8px] font-black uppercase">
                         Table: {lastOrder.restaurant_tables?.table_number || lastOrder.custom_table_number}
                       </span>
                     )}
                  </div>
               </div>
 
               <div className="space-y-6 border-y border-dashed border-neutral-200 py-8 mb-8">
                  <div className="space-y-4">
                     {lastOrder.items.map((i: any) => (
                        <div key={i.id} className="flex justify-between items-center text-sm font-medium">
                           <span>{i.quantity}x {i.name} {i.variant_name ? `(${i.variant_name})` : ''}</span>
                           <span className="font-bold whitespace-nowrap">₱{(i.price * i.quantity).toFixed(2)}</span>
                        </div>
                     ))}
                  </div>
                  <div className="pt-4 space-y-2 border-t border-neutral-100">
                     <div className="flex justify-between items-center text-[10px] font-black uppercase text-neutral-400">
                        <span>Total Amount Due</span>
                        <span className="text-neutral-900">₱{Number(lastOrder.total_amount).toFixed(2)}</span>
                     </div>
                     <div className="flex justify-between items-center text-[10px] font-black uppercase text-neutral-400">
                        <span>Cash Given</span>
                        <span className="text-neutral-900">₱{Number(lastOrder.tendered).toFixed(2)}</span>
                     </div>
                     
                     {lastOrder.tendered < lastOrder.total_amount ? (
                       <div className="flex justify-between items-center pt-2">
                          <span className="text-[10px] font-black uppercase tracking-widest text-red-500">Balance Due</span>
                          <span className="text-3xl font-black italic tracking-tighter leading-none text-red-500">₱{(Number(lastOrder.total_amount) - Number(lastOrder.tendered)).toFixed(2)}</span>
                       </div>
                     ) : (
                       <div className="flex justify-between items-center pt-2">
                          <span className="text-[10px] font-black uppercase tracking-widest text-neutral-400">Change Given</span>
                          <span className="text-3xl font-black italic tracking-tighter leading-none">₱{Number(lastOrder.change).toFixed(2)}</span>
                       </div>
                     )}
                  </div>
               </div>
 
               <div className="flex flex-col gap-3">
                  <button 
                    onClick={() => window.print()} 
                    className="w-full py-4 bg-black text-white rounded-2xl font-black uppercase tracking-widest flex items-center justify-center gap-2 hover:scale-[1.02] active:scale-95 transition-all text-xs"
                  >
                     <Printer size={16} /> Print Receipt
                  </button>
                  <button 
                    onClick={() => setShowReceipt(false)} 
                    className="w-full py-4 bg-neutral-100 text-neutral-400 hover:text-black rounded-2xl font-black uppercase tracking-widest transition-all text-[10px]"
                  >
                     Close & New Order
                  </button>
               </div>
 
               <div className="text-center mt-10 space-y-1">
                  <p className="text-[10px] font-black uppercase text-neutral-300">Thank you for dining with us!</p>
                  <p className="text-[8px] font-bold text-neutral-300">{cashier.restaurant_name}</p>
                  <p className="text-[8px] font-bold text-neutral-300 uppercase tracking-widest">{new Date().toLocaleString()}</p>
               </div>
            </div>
         </div>
       )}

      {/* Variant Selection Modal */}
      {showVariantModal && selectedItemForVariant && (
        <div className="fixed inset-0 bg-black/95 backdrop-blur-xl z-[200] flex items-center justify-center p-6 animate-in fade-in zoom-in duration-300">
           <div className="w-full max-w-lg bg-neutral-900 border border-white/10 rounded-[2.5rem] p-10 shadow-2xl relative overflow-hidden">
              <div className="absolute top-0 left-0 w-full h-1 bg-pink-500" />
              <button 
                onClick={() => { setShowVariantModal(false); setSelectedItemForVariant(null); }}
                className="absolute top-8 right-8 text-neutral-500 hover:text-white"
              >
                <X size={24} />
              </button>

              <div className="mb-8">
                 <h2 className="text-2xl font-black italic uppercase tracking-tight leading-none mb-2">{selectedItemForVariant.name}</h2>
                 <p className="text-[10px] font-black uppercase text-neutral-500 tracking-[0.2em]">Select an Option</p>
              </div>

              <div className="space-y-3">
                 {variants
                   .filter(v => v.menu_item_id === selectedItemForVariant.id)
                   .map(variant => (
                     <button 
                       key={variant.id}
                       onClick={() => addToCart(selectedItemForVariant, variant)}
                       className="w-full flex items-center justify-between p-6 bg-neutral-800/80 hover:bg-neutral-800 border border-white/5 hover:border-pink-500/50 rounded-2xl transition-all group"
                     >
                        <span className="text-sm font-black uppercase tracking-widest text-neutral-400 group-hover:text-white transition-colors">{variant.name}</span>
                        <span className="text-pink-500 font-black italic">₱{variant.price.toFixed(2)}</span>
                     </button>
                   ))
                 }
              </div>

              <p className="mt-8 text-center text-[8px] font-black uppercase text-neutral-600 tracking-widest">Pricing will adjust based on the selected variant</p>
           </div>
        </div>
      )}
    </div>
  );
}
