'use client';

import { useEffect, useState, useRef } from 'react';
import { useParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { Utensils, ShoppingBag, Plus, Minus, Check, Edit3, Settings, Camera, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { Card, CardContent } from '@/components/ui/card';

interface MenuItem {
  id: string;
  name: string;
  description?: string;
  price: number;
  image_url?: string;
  is_available: boolean;
  category_id: string;
  is_add_on?: boolean;
}

interface Variant {
  id: string;
  menu_item_id: string;
  name: string;
  price: number;
}

interface Category {
  id: string;
  seller_id: string;
  name: string;
  created_at?: string;
}

interface CartItem extends MenuItem {
  quantity: number;
  variant_id?: string;
  variant_name?: string;
}

export default function CustomerMenu() {
  const { qrCodeId } = useParams();
  const [loading, setLoading] = useState(true);
  const [table, setTable] = useState<any>(null);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [variants, setVariants] = useState<Variant[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [showCart, setShowCart] = useState(false);
  const [orderStatus, setOrderStatus] = useState<'idle' | 'submitting' | 'success'>('idle');
  const [sellerProfile, setSellerProfile] = useState<any>(null);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [uploading, setUploading] = useState<'avatar' | 'cover' | null>(null);

  const logoInputRef = useRef<HTMLInputElement>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);
  
  // Selection
  const [selectedItem, setSelectedItem] = useState<MenuItem | null>(null);
  const [showVariantModal, setShowVariantModal] = useState(false);

  useEffect(() => {
    if (qrCodeId) fetchData();
  }, [qrCodeId]);

  async function fetchData() {
    // 1. Get Table
    const { data: tableData } = await supabase
      .from('restaurant_tables')
      .select('*')
      .eq('qr_code_id', qrCodeId)
      .maybeSingle();

    if (!tableData) {
      setLoading(false);
      return;
    }
    setTable(tableData);

    // 2. Get Seller Menu
    const [menuRes, catRes, varRes] = await Promise.all([
      supabase.from('menu_items').select('*').eq('seller_id', tableData.seller_id).order('name'),
      supabase.from('categories').select('*').eq('seller_id', tableData.seller_id).order('name'),
      supabase.from('menu_item_variants').select('*'),
    ]);
 
    if (menuRes.data) setMenuItems(menuRes.data);
    if (catRes.data) setCategories(catRes.data);
    if (varRes.data) setVariants(varRes.data);

    // 2.5 Get Current User
    const { data: { user } } = await supabase.auth.getUser();
    setCurrentUser(user);

    // 3. Get Seller Profile
    const { data: profData } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', tableData.seller_id)
      .maybeSingle();

    if (profData) {
      setSellerProfile(profData);
    } else if (user && user.id === tableData.seller_id) {
      // Fallback for Admin setup
      setSellerProfile({
        id: user.id,
        restaurant_name: user.user_metadata?.restaurant_name || 'My Kitchen',
        primary_color: '#ec4899',
        is_setup_fallback: true
      });
    }

    setLoading(false);
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>, type: 'avatar' | 'cover') {
    const file = e.target.files?.[0];
    if (!file || !table?.seller_id) return;

    setUploading(type);
    const ext = file.name.split('.').pop();
    const fileName = `${type}-${Date.now()}.${ext}`;
    const path = `branding/${table.seller_id}/${fileName}`;

    try {
      const { error: uploadError } = await supabase.storage
        .from('images')
        .upload(path, file, { contentType: file.type, upsert: true });

      if (uploadError) throw uploadError;

      const { data } = supabase.storage.from('images').getPublicUrl(path);
      let publicUrl = data.publicUrl;

      // Handle Supabase URL format if needed
      if (publicUrl && !publicUrl.includes('/public/')) {
        publicUrl = publicUrl.replace('/storage/v1/object/', '/storage/v1/object/public/');
      }

      const { error: updateError } = await supabase
        .from('profiles')
        .upsert({ 
          id: table.seller_id, 
          [type === 'avatar' ? 'avatar_url' : 'cover_url']: publicUrl,
          updated_at: new Date().toISOString()
        });

      if (updateError) throw updateError;

      // Update local state
      setSellerProfile((prev: any) => ({
        ...prev,
        [type === 'avatar' ? 'avatar_url' : 'cover_url']: publicUrl
      }));
    } catch (err: any) {
      console.error('Upload failed:', err);
      alert(`Upload failed: ${err.message || 'Check your internet or permissions'}`);
    } finally {
      setUploading(null);
    }
  }

  const addToCart = (item: MenuItem, variant?: Variant) => {
    if (!item.is_available) return;
    
    const itemVariants = variants.filter(v => v.menu_item_id === item.id);
    if (itemVariants.length > 0 && !variant) {
      setSelectedItem(item);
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
      return [...prev, { 
        ...item, 
        quantity: 1, 
        variant_id: variant?.id, 
        variant_name: variant?.name,
        price: variant ? variant.price : item.price 
      }];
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
        return prev.filter((_, idx) => idx !== existingIdx);
      }
      return prev;
    });
  };

  const totalAmount = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);

  async function handleCheckout() {
    if (cart.length === 0 || orderStatus === 'submitting') return;
    setOrderStatus('submitting');
    
    // 1. Create Order
    const { data: order, error: orderErr } = await supabase
      .from('orders')
      .insert([{
        seller_id: table.seller_id,
        table_id: table.id,
        total_amount: totalAmount,
        status: 'pending'
      }])
      .select()
      .single();

    if (orderErr) {
      alert('Checkout failed: ' + orderErr.message);
      setOrderStatus('idle');
      return;
    }

    // 2. Add Items
    const orderItems = cart.map(item => ({
      order_id: order.id,
      menu_item_id: item.id,
      quantity: item.quantity,
      price_at_time: item.price,
      variant_id: item.variant_id || null,
      variant_name: item.variant_name || null
    }));

    const { error: itemsErr } = await supabase.from('order_items').insert(orderItems);
    
    if (itemsErr) {
      alert('Failed to add items: ' + itemsErr.message);
      setOrderStatus('idle');
    } else {
      setOrderStatus('success');
      setCart([]);
      setTimeout(() => {
        setOrderStatus('idle');
        setShowCart(false);
      }, 3000);
    }
  }

  if (loading) return (
    <div className="min-h-screen bg-black flex flex-col items-center justify-center gap-4 text-pink-500">
      <div className="w-12 h-12 border-4 border-pink-500 border-t-transparent rounded-full animate-spin" />
      <p className="font-bold uppercase tracking-widest text-xs">Loading Menu...</p>
    </div>
  );

  if (!table) return (
    <div className="min-h-screen bg-black flex flex-col items-center justify-center p-8 text-center gap-4">
      <div className="w-20 h-20 bg-neutral-900 rounded-3xl flex items-center justify-center text-4xl">🔎</div>
      <h1 className="text-2xl font-black text-white">Table Not Found</h1>
      <p className="text-neutral-500 text-sm">Please make sure you scanned the correct QR code.</p>
    </div>
  );

  const primaryColor = sellerProfile?.primary_color || '#ec4899';

  return (
    <div className="min-h-screen bg-black text-white pb-32" style={{ '--primary': primaryColor } as any}>
      {/* Hero Header with Branding */}
      <div 
        className={`relative h-48 overflow-hidden border-b border-white/5 ${currentUser?.id === table?.seller_id ? 'cursor-pointer group' : ''}`}
        onClick={() => currentUser?.id === table?.seller_id && coverInputRef.current?.click()}
      >
        {/* Cover Photo */}
        <div className="absolute inset-0 bg-neutral-900 shadow-2xl shadow-black/50">
          {sellerProfile?.cover_url ? (
            <img src={sellerProfile.cover_url} alt="Cover" className="w-full h-full object-cover opacity-60 transition-transform group-hover:scale-105 duration-700" />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-neutral-800 via-neutral-900 to-black" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent" />
          
          {currentUser?.id === table?.seller_id && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity">
              <div className="flex flex-col items-center gap-2">
                {uploading === 'cover' ? <Loader2 className="animate-spin text-white" /> : <Camera className="text-white" />}
                <span className="text-[10px] font-black uppercase tracking-widest text-white shadow-sm">Change Cover</span>
              </div>
            </div>
          )}
        </div>

        <div className="absolute inset-x-0 bottom-0 p-8 flex flex-col justify-end gap-4 h-full">
           {/* Floating elements if needed */}
        </div>
      </div>

      <div className="px-8 pb-4 -mt-16 relative z-10 flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="flex items-end gap-6">
             {/* Profile Photo / Logo */}
             <div 
               className={`w-32 h-32 rounded-3xl bg-neutral-900 border-4 border-black overflow-hidden shadow-2xl shrink-0 relative z-20 ${currentUser?.id === table?.seller_id ? 'cursor-pointer group' : ''}`}
               onClick={() => currentUser?.id === table?.seller_id && logoInputRef.current?.click()}
             >
               {sellerProfile?.avatar_url ? (
                 <img src={sellerProfile.avatar_url} alt="Logo" className="w-full h-full object-cover transition-transform group-hover:scale-110" />
               ) : (
                 <div className="w-full h-full flex items-center justify-center text-3xl font-black text-white bg-neutral-800 uppercase italic">
                    {sellerProfile?.restaurant_name?.[0] || 'O'}
                 </div>
               )}

               {currentUser?.id === table?.seller_id && (
                 <div className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity">
                   <div className="flex flex-col items-center gap-1">
                     {uploading === 'avatar' ? <Loader2 size={16} className="animate-spin text-[var(--primary)]" /> : <Camera size={16} className="text-[var(--primary)]" />}
                     <span className="text-[8px] font-black uppercase tracking-widest text-white">Logo</span>
                   </div>
                 </div>
               )}
             </div>
             <div className="pb-2 flex-1">
                <div className="flex items-center justify-between gap-4 mb-1">
                  <p className="text-[10px] font-black uppercase tracking-[0.4em] text-white/40">Welcome to</p>
                  {currentUser?.id === table?.seller_id && (
                    <Link 
                      href="/admin/profile"
                      className="px-3 py-1 bg-white/10 hover:bg-white/20 border border-white/10 rounded-full text-[10px] font-black uppercase tracking-widest flex items-center gap-2 transition-all"
                    >
                      <Settings size={12} />
                      Edit Store
                    </Link>
                  )}
                </div>
                <h1 
                  className="text-3xl font-black italic tracking-tighter uppercase leading-none mb-2"
                  style={{ color: primaryColor }}
                >
                  {sellerProfile?.restaurant_name || 'My Kitchen'}
                </h1>
                <div className="flex items-center gap-2">
                   <div 
                    className="px-3 py-1 text-black text-[10px] font-black rounded-lg"
                    style={{ backgroundColor: primaryColor }}
                   >
                     TABLE {table.table_number}
                   </div>
                   <p className="text-white/40 text-[10px] font-bold uppercase tracking-widest flex items-center gap-2">
                     <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ backgroundColor: primaryColor }} />
                     Digital Menu
                   </p>
                </div>
             </div>
          </div>
      </div>

      {/* Menu Categories */}
      <div className="p-6 space-y-12">
        {categories.map(category => {
          const items = menuItems.filter(i => i.category_id === category.id && !i.is_add_on);
          // if (items.length === 0) return null; // Show even if empty as requested

          return (
            <div key={category.id} className="space-y-6">
              <h2 className="text-sm font-black text-neutral-500 uppercase tracking-[0.3em] border-l-4 border-[var(--primary)] pl-4">
                {category.name}
              </h2>
              
              <div className="grid grid-cols-1 gap-4">
                {items.map(item => (
                  <Card 
                    key={item.id} 
                    className={`bg-neutral-900/50 border-neutral-800 overflow-hidden transition-all ${!item.is_available ? 'opacity-40 grayscale pointer-events-none' : 'active:scale-95'}`}
                    onClick={() => addToCart(item)}
                  >
                    <CardContent className="p-0 flex items-stretch h-32">
                      <div className="w-32 shrink-0 bg-neutral-800 flex items-center justify-center overflow-hidden">
                        {item.image_url ? (
                          <img src={item.image_url} alt={item.name} className="w-full h-full object-cover" />
                        ) : (
                          <Utensils size={24} className="text-neutral-700" />
                        )}
                      </div>
                      <div className="flex-1 p-4 flex flex-col justify-between">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex-1">
                            <div className="flex items-center gap-2">
                              <h3 className="font-bold text-base leading-tight">{item.name}</h3>
                              {variants.some(v => v.menu_item_id === item.id) && 
                                <span className="text-[8px] font-black bg-[var(--primary)]/10 text-[var(--primary)] px-1.5 py-0.5 rounded uppercase tracking-tighter">Variants</span>
                              }
                            </div>
                            {item.description && <p className="text-[10px] text-neutral-500 mt-1 line-clamp-2">{item.description}</p>}
                          </div>
                          {currentUser?.id === table?.seller_id && (
                            <Link 
                               href="/admin/menu"
                               className="p-2 bg-pink-500/10 hover:bg-pink-500/20 text-pink-500 rounded-lg transition-all shrink-0"
                               onClick={(e) => e.stopPropagation()}
                               title="Edit Item"
                            >
                               <Edit3 size={14} />
                            </Link>
                          )}
                        </div>
                        <div className="flex items-center justify-between">
                          <p className="font-black text-[var(--primary)] text-sm">₱{item.price.toFixed(2)}</p>
                          {!item.is_available && <p className="text-[10px] font-black text-red-500 uppercase">Unavailable</p>}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
                {items.length === 0 && (
                   <div className="py-8 text-center rounded-2xl border border-dashed border-neutral-800 bg-neutral-900/20">
                      <p className="text-[10px] text-neutral-500 font-bold uppercase tracking-widest">No items in this category yet</p>
                   </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Cart Button */}
      {cart.length > 0 && (
        <div className="fixed bottom-8 left-6 right-6 z-50">
          <button 
            onClick={() => setShowCart(true)}
            className="w-full h-16 bg-gradient-to-r from-[var(--primary)] to-red-600 rounded-2xl shadow-2xl shadow-[var(--primary)]/20 flex items-center justify-between px-6 text-black font-black"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-black/10 rounded-xl flex items-center justify-center">
                <ShoppingBag size={20} />
              </div>
              <span className="text-sm">{cart.reduce((a, b) => a + b.quantity, 0)} ITEMS</span>
            </div>
            <span className="text-lg">₱{totalAmount.toFixed(2)}</span>
          </button>
        </div>
      )}

      {/* Cart Modal */}
      {showCart && (
        <div className="fixed inset-0 bg-black/90 backdrop-blur-xl z-[100] p-6 animate-in fade-in zoom-in duration-300">
           <div className="max-w-md mx-auto h-full flex flex-col">
              <div className="flex items-center justify-between mb-8">
                <h2 className="text-3xl font-black italic">MY ORDER</h2>
                <button onClick={() => setShowCart(false)} className="w-10 h-10 bg-neutral-900 rounded-full flex items-center justify-center text-xl">✕</button>
              </div>

              {orderStatus === 'success' ? (
                <div className="flex-1 flex flex-col items-center justify-center text-center gap-6">
                   <div className="w-24 h-24 bg-green-500 text-black rounded-full flex items-center justify-center">
                     <Check size={48} strokeWidth={4} />
                   </div>
                   <h3 className="text-2xl font-black">ORDER REVIEVED!</h3>
                   <p className="text-neutral-500 text-sm">Please wait while we prepare your delicious meal. Our staff will assist you shortly.</p>
                </div>
              ) : (
                <>
                  <div className="flex-1 space-y-4 overflow-y-auto pr-2 custom-scrollbar">
                    {cart.map(item => (
                      <div key={item.variant_id ? `${item.id}-${item.variant_id}` : item.id} className="flex items-center justify-between bg-neutral-900/40 p-4 rounded-3xl border border-neutral-800">
                        <div className="flex-1">
                          <h4 className="font-bold text-sm">
                            {item.name}
                             {item.variant_name && <span className="text-[var(--primary)]/60 text-[10px] ml-2 font-medium">({item.variant_name})</span>}
                          </h4>
                          <p className="text-[var(--primary)] text-xs font-black">₱{(item.price * item.quantity).toFixed(2)}</p>
                        </div>
                        <div className="flex items-center gap-4 bg-black rounded-2xl p-2 border border-neutral-800">
                          <button onClick={() => removeFromCart(item.id, item.variant_id)} className="w-8 h-8 flex items-center justify-center rounded-xl hover:bg-neutral-900"><Minus size={14} /></button>
                          <span className="font-black text-sm w-4 text-center">{item.quantity}</span>
                           <button onClick={() => addToCart(item, variants.find(v => v.id === item.variant_id))} className="w-8 h-8 flex items-center justify-center rounded-xl hover:bg-neutral-900 text-[var(--primary)]"><Plus size={14} /></button>
                        </div>
                      </div>
                    ))}

                    {/* Recommendations */}
                    {menuItems.some(i => i.is_add_on && i.is_available) && (
                      <div className="space-y-4 pt-4">
                        <h3 className="text-[10px] font-black text-neutral-500 uppercase tracking-widest pl-2">Highly Recommended</h3>
                        <div className="flex gap-4 overflow-x-auto pb-4 no-scrollbar">
                          {menuItems.filter(i => i.is_add_on && i.is_available).map(addOn => (
                            <div 
                              key={addOn.id} 
                              onClick={() => addToCart(addOn)}
                              className="w-32 shrink-0 bg-neutral-900/60 border border-neutral-800 rounded-2xl p-3 space-y-2 active:scale-95 transition-all"
                            >
                              <div className="aspect-square bg-neutral-800 rounded-xl overflow-hidden">
                                {addOn.image_url ? (
                                  <img src={addOn.image_url} alt={addOn.name} className="w-full h-full object-cover" />
                                ) : (
                                  <div className="w-full h-full flex items-center justify-center text-neutral-700">🍕</div>
                                )}
                              </div>
                               <h4 className="text-[10px] font-bold truncate">{addOn.name}</h4>
                              <p className="text-[var(--primary)] text-[10px] font-black">+ ₱{addOn.price.toFixed(2)}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="pt-8 border-t border-neutral-800 space-y-6">
                    <div className="flex items-center justify-between text-neutral-400">
                      <span className="text-xs font-bold uppercase tracking-widest">Grand Total</span>
                      <span className="text-2xl font-black text-[var(--primary)]">₱{totalAmount.toFixed(2)}</span>
                    </div>
                    <button 
                      onClick={handleCheckout}
                      disabled={orderStatus === 'submitting'}
                      className="w-full py-5 bg-gradient-to-r from-[var(--primary)] to-red-600 rounded-2xl text-black font-black shadow-xl shadow-[var(--primary)]/20 disabled:opacity-50"
                    >
                      {orderStatus === 'submitting' ? 'PLACING ORDER...' : 'PLACE ORDER NOW'}
                    </button>
                  </div>
                </>
              )}
           </div>
        </div>
      )}

      {/* Variant Selection Modal */}
      {showVariantModal && selectedItem && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-[110] flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-neutral-950 w-full max-w-sm rounded-t-[2.5rem] sm:rounded-[2.5rem] border border-white/5 shadow-2xl overflow-hidden animate-in slide-in-from-bottom duration-300">
            <div className="p-8 pb-4 flex items-center justify-between">
              <h2 className="text-xl font-black uppercase italic tracking-tight">Select Option</h2>
              <button onClick={() => setShowVariantModal(false)} className="text-neutral-500">✕</button>
            </div>
            <div className="px-8 pb-8 space-y-3">
              <p className="text-xs text-neutral-400 mb-6">{selectedItem.name}</p>
              {variants.filter(v => v.menu_item_id === selectedItem.id).map(v => (
                <button
                  key={v.id}
                  onClick={() => addToCart(selectedItem, v)}
                  className="w-full p-4 bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 rounded-2xl flex items-center justify-between group transition-all"
                >
                   <span className="font-bold text-sm group-hover:text-[var(--primary)] transition-colors uppercase tracking-tight">{v.name}</span>
                  <span className="font-black text-xs">₱{v.price.toFixed(2)}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
       {/* Hidden File Inputs */}
       {currentUser?.id === table?.seller_id && (
         <>
           <input 
             type="file" 
             ref={logoInputRef} 
             className="hidden" 
             accept="image/*"
             onChange={(e) => handleFileUpload(e, 'avatar')}
           />
           <input 
             type="file" 
             ref={coverInputRef} 
             className="hidden" 
             accept="image/*"
             onChange={(e) => handleFileUpload(e, 'cover')}
           />
         </>
       )}
    </div>
  );
}
