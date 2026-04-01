'use client';

import { useEffect, useState, useRef } from 'react';
import { supabase } from '@/lib/supabase';
import { Utensils, ShoppingBag, Plus, Minus, Check, Edit3, Settings, Camera, Loader2, Trash2, ToggleLeft, ToggleRight, ShieldCheck, X, Pencil, QrCode, RefreshCw } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import Link from 'next/link';
import { Card, CardContent } from '@/components/ui/card';
import { UserNav } from '@/components/admin/user-nav';

interface MenuItem {
  id: string;
  name: string;
  description?: string;
  price: number;
  image_url?: string | null;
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

interface StorefrontProps {
  qrCodeId?: string;
  sellerParamId?: string | null;
}

export default function Storefront({ qrCodeId, sellerParamId }: StorefrontProps) {
  // ── Core State ─────────────────────────
  const [loading, setLoading] = useState(true);
  const [table, setTable] = useState<any>(null);
  const [resolvedSellerId, setResolvedSellerId] = useState<string | null>(null);

  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [variants, setVariants] = useState<Variant[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [sellerProfile, setSellerProfile] = useState<any>(null);
  const [currentUser, setCurrentUser] = useState<any>(null);

  // ── Customer Shopping State ────────────
  const [cart, setCart] = useState<CartItem[]>([]);
  const [showCart, setShowCart] = useState(false);
  const [orderStatus, setOrderStatus] = useState<'idle' | 'submitting' | 'success'>('idle');
  const [selectedItem, setSelectedItem] = useState<MenuItem | null>(null);
  const [showVariantModal, setShowVariantModal] = useState(false);

  // ── QR Payment Modal ───────────────────
  const [qrModal, setQrModal] = useState<{
    open: boolean;
    qrCodeUrl: string | null;
    qrRawData: string | null;
    paymentIntentId: string;
    clientKey: string;
    orderId: string;
    orderNumber?: number;
    amount: number;
    pollStatus: 'waiting' | 'succeeded' | 'error';
  } | null>(null);
  const qrPollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const qrExpiryRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ── Filters ────────────────────────────
  const [activeCategoryId, setActiveCategoryId] = useState<string | 'all'>('all');

  // ── Admin Edit Mode ────────────────────
  const isCustomerMode = !!qrCodeId;
  const isOwner = !!(currentUser && currentUser.id === resolvedSellerId);
  const [adminMode, setAdminMode] = useState(!isCustomerMode); // default true if not customer

  // ── Admin Modals / Uploading ───────────
  const [uploading, setUploading] = useState<'avatar' | 'cover' | null>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);

  const [isEditingName, setIsEditingName] = useState(false);
  const [editStoreName, setEditStoreName] = useState('');
  const [savingName, setSavingName] = useState(false);
  const [editColor, setEditColor] = useState('#ec4899');
  const [savingColor, setSavingColor] = useState(false);
  const [colorChanged, setColorChanged] = useState(false);

  // Add Item
  const [showAddModal, setShowAddModal] = useState(false);
  const [addCatId, setAddCatId] = useState('');
  const [addName, setAddName] = useState('');
  const [addDesc, setAddDesc] = useState('');
  const [addPrice, setAddPrice] = useState('');
  const [addImgUrl, setAddImgUrl] = useState('');
  const [addImgPreview, setAddImgPreview] = useState('');
  const [addImgUploading, setAddImgUploading] = useState(false);
  const [submittingAdd, setSubmittingAdd] = useState(false);

  // Edit Item
  const [showEditModal, setShowEditModal] = useState(false);
  const [editItem, setEditItem] = useState<MenuItem | null>(null);
  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editPrice, setEditPrice] = useState('');
  const [editImgUrl, setEditImgUrl] = useState('');
  const [editImgPreview, setEditImgPreview] = useState('');
  const [editImgUploading, setEditImgUploading] = useState(false);
  const [submittingEdit, setSubmittingEdit] = useState(false);

  // Add Category
  const [showAddCat, setShowAddCat] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [submittingCat, setSubmittingCat] = useState(false);

  // ── Cleanup QR poll on unmount ─────────
  useEffect(() => {
    return () => {
      if (qrPollRef.current) clearInterval(qrPollRef.current);
    };
  }, []);

  // ── 1. Init: Resolve Seller ID ──────────
  useEffect(() => {
    async function init() {
      let user = null;
      try {
        const { data } = await supabase.auth.getUser();
        user = data.user;
      } catch (err) { }
      setCurrentUser(user);

      if (qrCodeId) {
        // Find table -> seller_id
        const { data: tableData } = await supabase
          .from('restaurant_tables')
          .select('*')
          .eq('qr_code_id', qrCodeId)
          .maybeSingle();

        if (tableData) {
          setTable(tableData);
          setResolvedSellerId(tableData.seller_id);
        } else {
          setLoading(false); // Invalid table
        }
      } else {
        // No QR Code -> Use parameter OR logged in user
        const sid = (sellerParamId && sellerParamId !== 'undefined') ? sellerParamId : user?.id ?? null;
        setResolvedSellerId(sid);
      }
    }
    init();
  }, [qrCodeId, sellerParamId]);

  // ── 2. Fetch Store Data ─────────────────
  useEffect(() => {
    if (resolvedSellerId) fetchData();
    else if (resolvedSellerId === null && !loading) setLoading(false);
  }, [resolvedSellerId]);

  async function fetchData() {
    setLoading(true);
    await refetch();
    setLoading(false);
  }

  async function refetch() {
    if (!resolvedSellerId) return;

    let user = currentUser;
    if (!user) {
      const { data } = await supabase.auth.getUser();
      user = data.user;
      setCurrentUser(user);
    }

    // Always check if admin mode should be true locally
    if (user && user.id === resolvedSellerId && !isCustomerMode && !loading) {
      setAdminMode(true);
    }

    const [menuRes, catRes, varRes, profRes] = await Promise.all([
      supabase.from('menu_items').select('*').eq('seller_id', resolvedSellerId).order('name'),
      supabase.from('categories').select('*').eq('seller_id', resolvedSellerId).order('created_at'),
      supabase.from('menu_item_variants').select('*'),
      supabase.from('profiles').select('*').eq('id', resolvedSellerId).maybeSingle(),
    ]);

    if (menuRes.data) setMenuItems(menuRes.data);
    if (catRes.data) {
      setCategories(catRes.data);
      if (catRes.data.length > 0 && !addCatId) setAddCatId(catRes.data[0].id);
    }
    if (varRes.data) setVariants(varRes.data);

    if (profRes.data) {
      setSellerProfile(profRes.data);
      setEditStoreName(profRes.data.restaurant_name || '');
      setEditColor(profRes.data.primary_color || '#ec4899');
    } else if (user && user.id === resolvedSellerId) {
      const fb = {
        id: user.id,
        restaurant_name: user.user_metadata?.restaurant_name || 'My Kitchen',
        primary_color: '#ec4899',
      };
      setSellerProfile(fb);
      setEditStoreName(fb.restaurant_name);
      setEditColor(fb.primary_color);
    }
  }

  // ── 3. Customer Actions ──────────────────
  const addToCart = (item: MenuItem, variant?: Variant) => {
    if (!isCustomerMode) return; // Prevent ordering in purely admin view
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
    if (cart.length === 0 || orderStatus === 'submitting' || !table) return;
    
    // Enforce minimum amount for QR PH
    if (totalAmount < 100) {
      alert('Minimum order amount is ₱100.00 for online payment.');
      return;
    }
    
    setOrderStatus('submitting');

    const { data: order, error: orderErr } = await supabase
      .from('orders')
      .insert([{
        seller_id: table.seller_id,
        table_id: table.id,
        total_amount: totalAmount,
        payment_method: 'qrph',
        status: 'awaiting_payment'
      }])
      .select()
      .single();

    if (orderErr) {
      alert('Checkout failed: ' + orderErr.message);
      setOrderStatus('idle');
      return;
    }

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
      try {
        const res = await fetch('/api/checkout', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ orderId: order.id, sellerId: table.seller_id, paymentType: 'qrph' }),
        });
        const result = await res.json();
        if (!res.ok) throw new Error(result.error || 'Failed to generate QR code');

        if (result.qrCodeUrl || result.qrRawData) {
          // Open QR modal — no redirect
          setQrModal({
            open: true,
            qrCodeUrl: result.qrCodeUrl || null,
            qrRawData: result.qrRawData || null,
            paymentIntentId: result.paymentIntentId,
            clientKey: result.clientKey,
            orderId: result.orderId,
            orderNumber: order.order_number,
            amount: totalAmount,
            pollStatus: 'waiting',
          });
          setCart([]);
          setShowCart(false);
          setOrderStatus('idle');
          startQrPolling(result.paymentIntentId, result.clientKey, table.seller_id);
          return;
        }

      } catch (err: any) {
        alert('Failed to initialize online payment: ' + err.message);
        setOrderStatus('idle');
        return;
      }
    }
  }

  function startQrPolling(paymentIntentId: string, clientKey: string, sellerId: string) {
    if (!paymentIntentId || !sellerId) return;
    if (qrPollRef.current) clearInterval(qrPollRef.current);
    if (qrExpiryRef.current) clearTimeout(qrExpiryRef.current);

    qrPollRef.current = setInterval(async () => {
      try {
        const res = await fetch(
          `/api/payment-status?paymentIntentId=${paymentIntentId}&clientKey=${encodeURIComponent(clientKey)}&sellerId=${sellerId}`
        );
        const data = await res.json();
        if (data.status === 'succeeded') {
          clearInterval(qrPollRef.current!);
          qrPollRef.current = null;
          if (qrExpiryRef.current) { clearTimeout(qrExpiryRef.current); qrExpiryRef.current = null; }
          setQrModal(prev => prev ? { ...prev, pollStatus: 'succeeded' } : null);
          setTimeout(() => setQrModal(null), 4000);
        } else if (data.status === 'payment_error' || data.status === 'expired') {
          clearInterval(qrPollRef.current!);
          qrPollRef.current = null;
          if (qrExpiryRef.current) { clearTimeout(qrExpiryRef.current); qrExpiryRef.current = null; }
          setQrModal(prev => prev ? { ...prev, pollStatus: 'error' } : null);
        }
      } catch (_) {}
    }, 3000);

    // QR PH codes expire after 30 minutes — auto-fail if not paid
    qrExpiryRef.current = setTimeout(() => {
      if (qrPollRef.current) { clearInterval(qrPollRef.current); qrPollRef.current = null; }
      qrExpiryRef.current = null;
      setQrModal(prev => prev && prev.pollStatus === 'waiting' ? { ...prev, pollStatus: 'error' } : prev);
    }, 30 * 60 * 1000);
  }

  function closeQrModal() {
    if (qrPollRef.current) { clearInterval(qrPollRef.current); qrPollRef.current = null; }
    if (qrExpiryRef.current) { clearTimeout(qrExpiryRef.current); qrExpiryRef.current = null; }
    setQrModal(null);
  }

  // ── 4. Admin Actions ────────────────────
  async function saveProfile(fields: Record<string, any>) {
    if (!resolvedSellerId) return;
    const { error } = await supabase
      .from('profiles')
      .upsert({ id: resolvedSellerId, role: 'seller', ...fields, updated_at: new Date().toISOString() });
    if (error) alert('Failed to save profile: ' + error.message);
  }

  async function handleBrandingUpload(e: React.ChangeEvent<HTMLInputElement>, type: 'avatar' | 'cover') {
    const file = e.target.files?.[0];
    if (!file || !resolvedSellerId) return;
    setUploading(type);
    const ext = file.name.split('.').pop();
    const path = `branding/${resolvedSellerId}/${type}-${Date.now()}.${ext}`;
    try {
      const { error: upErr } = await supabase.storage.from('images').upload(path, file, { contentType: file.type, upsert: true });
      if (upErr) throw upErr;
      const { data } = supabase.storage.from('images').getPublicUrl(path);
      let url = data.publicUrl;
      if (url && !url.includes('/public/')) url = url.replace('/storage/v1/object/', '/storage/v1/object/public/');
      setSellerProfile((p: any) => ({ ...p, [type === 'avatar' ? 'avatar_url' : 'cover_url']: url }));
      await saveProfile({ [type === 'avatar' ? 'avatar_url' : 'cover_url']: url });
      await refetch();
    } catch (err: any) {
      alert('Upload failed: ' + err.message);
    } finally {
      setUploading(null);
    }
  }

  async function uploadMenuImage(file: File, setUrl: (u: string) => void, setPreview: (u: string) => void, setProgress: (b: boolean) => void) {
    setProgress(true);
    const ext = file.name.split('.').pop();
    const path = `menu/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
    try {
      const { error } = await supabase.storage.from('images').upload(path, file, { contentType: file.type, upsert: true });
      if (error) throw error;
      const { data } = supabase.storage.from('images').getPublicUrl(path);
      let url = data.publicUrl;
      if (url && !url.includes('/public/')) url = url.replace('/storage/v1/object/', '/storage/v1/object/public/');
      setUrl(url);
      setPreview(url);
    } catch (err: any) {
      alert('Image upload failed: ' + err.message);
    } finally {
      setProgress(false);
    }
  }

  async function saveStoreName() {
    if (!resolvedSellerId || !editStoreName.trim()) return;
    setSavingName(true);
    await saveProfile({ restaurant_name: editStoreName.trim() });
    setSavingName(false);
    setIsEditingName(false);
    await refetch();
  }

  async function savePrimaryColor() {
    if (!resolvedSellerId) return;
    setSavingColor(true);
    await saveProfile({ primary_color: editColor });
    setSavingColor(false);
    setColorChanged(false);
    await refetch();
  }

  async function handleAddItem(e: React.FormEvent) {
    e.preventDefault();
    if (!resolvedSellerId || !addName.trim() || !addPrice || !addCatId) return;
    setSubmittingAdd(true);
    const { error } = await supabase.from('menu_items').insert({
      seller_id: resolvedSellerId,
      category_id: addCatId,
      name: addName.trim(),
      description: addDesc.trim() || null,
      price: parseFloat(addPrice),
      image_url: addImgUrl || null,
      is_available: true,
      is_add_on: false,
    });
    if (!error) {
      setShowAddModal(false);
      setAddName(''); setAddDesc(''); setAddPrice(''); setAddImgUrl(''); setAddImgPreview('');
      await refetch();
    } else {
      alert('Failed to add item: ' + error?.message);
    }
    setSubmittingAdd(false);
  }

  function openEdit(item: MenuItem) {
    setEditItem(item);
    setEditName(item.name);
    setEditDesc(item.description || '');
    setEditPrice(String(item.price));
    setEditImgUrl(item.image_url || '');
    setEditImgPreview(item.image_url || '');
    setShowEditModal(true);
  }

  async function handleEditItem(e: React.FormEvent) {
    e.preventDefault();
    if (!editItem) return;
    setSubmittingEdit(true);
    const { error } = await supabase.from('menu_items').update({
      name: editName.trim(),
      description: editDesc.trim() || null,
      price: parseFloat(editPrice),
      image_url: editImgUrl || null,
    }).eq('id', editItem.id);
    if (!error) {
      setShowEditModal(false);
      await refetch();
    } else {
      alert('Failed to update: ' + error.message);
    }
    setSubmittingEdit(false);
  }

  async function toggleAvailability(item: MenuItem) {
    const newVal = !item.is_available;
    await supabase.from('menu_items').update({ is_available: newVal }).eq('id', item.id);
    setMenuItems(prev => prev.map(i => i.id === item.id ? { ...i, is_available: newVal } : i));
  }

  async function deleteItem(item: MenuItem) {
    if (!confirm(`Delete "${item.name}"?`)) return;
    await supabase.from('menu_items').delete().eq('id', item.id);
    await refetch();
  }

  async function handleAddCategory(e: React.FormEvent) {
    e.preventDefault();
    if (!resolvedSellerId || !newCatName.trim()) return;
    setSubmittingCat(true);
    const { data, error } = await supabase.from('categories').insert({ seller_id: resolvedSellerId, name: newCatName.trim() }).select().single();
    if (!error && data) {
      setCategories(prev => [...prev, data]);
      setNewCatName('');
      setShowAddCat(false);
    }
    setSubmittingCat(false);
  }

  // ── RENDER ──────────────────────────────
  if (loading) return (
    <div className="min-h-screen bg-black flex flex-col items-center justify-center gap-4 text-pink-500">
      <div className="w-12 h-12 border-4 border-pink-500 border-t-transparent rounded-full animate-spin" />
      <p className="font-bold uppercase tracking-widest text-xs">Loading Menu...</p>
    </div>
  );

  if (isCustomerMode && !table) return (
    <div className="min-h-screen bg-black flex flex-col items-center justify-center p-8 text-center gap-4">
      <div className="w-20 h-20 bg-neutral-900 rounded-3xl flex items-center justify-center text-4xl">🔎</div>
      <h1 className="text-2xl font-black text-white">Table Not Found</h1>
      <p className="text-neutral-500 text-sm">Please make sure you scanned the correct QR code.</p>
    </div>
  );

  if (!isCustomerMode && !resolvedSellerId) return (
    <div className="min-h-screen bg-black flex flex-col items-center justify-center p-8 text-center gap-4">
      <div className="text-5xl">🔎</div>
      <h1 className="text-2xl font-black text-white italic">Store Not Found</h1>
      <p className="text-neutral-500 text-sm">Please login or check your store link.</p>
    </div>
  );

  const showsAdminControls = isOwner && adminMode && !isCustomerMode;
  const primaryColor = (showsAdminControls ? editColor : null) || sellerProfile?.primary_color || '#ec4899';
  const storeName = sellerProfile?.restaurant_name || 'My Kitchen';

  return (
    <div className="min-h-screen bg-black text-white pb-36" style={{ '--primary': primaryColor } as any}>

      {/* Combined Seller Header & Admin Toggle - Only shown if it's the seller looking at their preview/storefront */}
      {isOwner && !isCustomerMode && (
        <div className="sticky top-0 z-[60] w-full flex flex-col bg-neutral-950/95 backdrop-blur-md border-b border-pink-500/20">
          <div className="flex items-center justify-between px-4 sm:px-6 h-16 border-b border-white/5">
            <Link href="/admin" className="text-xl font-bold bg-gradient-to-r from-pink-400 to-red-500 bg-clip-text text-transparent italic tracking-tight hover:opacity-80 transition-opacity">
              Seller Portal
            </Link>
            <UserNav />
          </div>
          <div className="flex items-center justify-between px-4 sm:px-6 py-2">
            <div className="flex items-center gap-2">
              <ShieldCheck size={14} className="text-pink-500" />
              <span className="text-[10px] font-black uppercase tracking-widest text-pink-400">Admin View</span>
            </div>
            <button
              onClick={() => setAdminMode(m => !m)}
              className={`flex items-center gap-2 px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest transition-all ${adminMode
                  ? 'bg-[var(--primary)] text-black shadow-lg shadow-pink-500/30'
                  : 'bg-neutral-800 text-neutral-400 hover:bg-neutral-700'
                }`}
            >
              {adminMode ? <ToggleRight size={14} /> : <ToggleLeft size={14} />}
              {adminMode ? 'Edit Mode ON' : 'Edit Mode OFF'}
            </button>
          </div>
        </div>
      )}

      {/* Hero Header */}
      <div
        className={`relative h-48 sm:h-64 md:h-80 lg:h-96 overflow-hidden ${showsAdminControls ? 'cursor-pointer group' : ''}`}
        onClick={() => showsAdminControls && coverInputRef.current?.click()}
      >
        <div className="absolute inset-0 bg-neutral-900 shadow-2xl shadow-black/50 overflow-hidden">
          {sellerProfile?.cover_url ? (
            <img src={sellerProfile.cover_url} alt="Cover" className="w-full h-full object-cover opacity-60 transition-transform group-hover:scale-105 duration-700" />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-neutral-800 via-neutral-900 to-black" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent" />

          {showsAdminControls && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity">
              <div className="flex flex-col items-center gap-2">
                {uploading === 'cover' ? <Loader2 className="animate-spin text-white" /> : <Camera className="text-white drop-shadow-xl" />}
                <span className="text-[10px] font-black uppercase tracking-[0.2em] text-white shadow-sm">Change Cover</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Profile Row */}
      <div className="px-6 pb-2 -mt-16 sm:-mt-20 relative z-10 flex flex-col sm:flex-row sm:items-end justify-between gap-6">
        <div className="flex items-end gap-6 w-full">
          <div
            className={`w-28 h-28 sm:w-36 sm:h-36 rounded-3xl bg-neutral-900 border-4 border-black overflow-hidden shadow-2xl shrink-0 relative z-20 ${showsAdminControls ? 'cursor-pointer group' : ''}`}
            onClick={() => showsAdminControls && logoInputRef.current?.click()}
          >
            {sellerProfile?.avatar_url ? (
              <img src={sellerProfile.avatar_url} alt="Logo" className="w-full h-full object-cover transition-transform group-hover:scale-110" />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-4xl font-black text-white bg-neutral-800 uppercase italic">
                {storeName?.[0] || 'O'}
              </div>
            )}
            {showsAdminControls && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity">
                <div className="flex flex-col items-center gap-1">
                  {uploading === 'avatar' ? <Loader2 size={16} className="animate-spin text-white" /> : <Camera size={16} className="text-white" />}
                  <span className="text-[8px] font-black uppercase tracking-widest text-white">Logo</span>
                </div>
              </div>
            )}
          </div>

          <div className="pb-1 sm:pb-3 flex-1 flex flex-col justify-end w-full">
            <div className="flex items-center justify-between gap-4 mb-1">
              <p className="text-[10px] font-black uppercase tracking-[0.4em] text-white/40">Welcome to</p>
              {showsAdminControls && (
                <Link
                  href="/admin/profile"
                  className="px-3 py-1 bg-white/10 hover:bg-white/20 border border-white/10 rounded-full text-[10px] font-black uppercase tracking-widest flex items-center gap-2 transition-all shrink-0"
                >
                  <Settings size={12} /> Edit Store
                </Link>
              )}
            </div>

            {isEditingName && showsAdminControls ? (
              <div className="flex items-center gap-2 mb-1 w-full max-w-sm">
                <input autoFocus value={editStoreName} onChange={e => setEditStoreName(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') saveStoreName(); if (e.key === 'Escape') setIsEditingName(false); }} className="bg-transparent border-b-2 text-2xl sm:text-3xl font-black italic tracking-tighter uppercase leading-none text-white focus:outline-none w-full" style={{ borderColor: primaryColor }} />
                <button onClick={saveStoreName} disabled={savingName} className="text-green-400">{savingName ? <Loader2 size={18} className="animate-spin" /> : <Check size={18} />}</button>
                <button onClick={() => setIsEditingName(false)} className="text-neutral-500"><X size={18} /></button>
              </div>
            ) : (
              <div className="flex items-center gap-2 mb-2 group/name flex-wrap">
                <h1 className="text-2xl sm:text-4xl font-black italic tracking-tighter uppercase leading-none" style={{ color: primaryColor }}>
                  {storeName}
                </h1>
                {showsAdminControls && (
                  <button onClick={() => { setEditStoreName(storeName); setIsEditingName(true); }} className="opacity-0 group-hover/name:opacity-100 transition-opacity p-1 rounded-lg hover:bg-white/10 text-neutral-400 hover:text-white">
                    <Pencil size={14} />
                  </button>
                )}
              </div>
            )}

            <div className="flex items-center flex-wrap gap-2">
              {table && (
                <div className="px-3 py-1 text-black text-[10px] sm:text-xs font-black rounded-lg uppercase tracking-wider shadow-sm" style={{ backgroundColor: primaryColor }}>
                  TABLE {table.table_number}
                </div>
              )}
              <p className="text-neutral-400 text-[10px] font-bold uppercase tracking-widest flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ backgroundColor: primaryColor }} />
                {showsAdminControls ? 'Admin Edit Mode' : (isCustomerMode ? 'Digital Menu' : 'Browse Only')}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Brand Color Config */}
      {showsAdminControls && (
        <div className="px-6 mt-4">
          <div className="flex items-center gap-3 p-3 rounded-2xl bg-neutral-900 border border-neutral-800 w-fit">
            <label className="text-[10px] font-black uppercase tracking-widest text-neutral-400 shrink-0">Brand Color</label>
            <input type="color" value={editColor} onChange={e => { setEditColor(e.target.value); setColorChanged(true); }} className="w-8 h-8 rounded-lg cursor-pointer border-none bg-transparent" />
            <span className="text-xs font-mono text-neutral-300">{editColor.toUpperCase()}</span>
            {colorChanged && (
              <button onClick={savePrimaryColor} disabled={savingColor} className="px-3 py-1 text-black text-[10px] font-black uppercase tracking-wider rounded-lg transition-all" style={{ backgroundColor: editColor }}>
                {savingColor ? '...' : 'Apply'}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Category Carousel Header */}
      <div className={`sticky ${showsAdminControls ? 'top-[42px]' : 'top-0'} z-40 bg-black/95 backdrop-blur-xl pt-4 pb-0 mt-8 mb-6 border-b border-white/10`}>
        <div className="flex overflow-x-auto no-scrollbar px-6 gap-6">
          <button
            onClick={() => setActiveCategoryId('all')}
            className={`pb-3 text-sm whitespace-nowrap transition-all border-b-2 ${activeCategoryId === 'all' ? 'border-[var(--primary)] text-white font-black' : 'border-transparent text-neutral-500 font-bold hover:text-neutral-300'}`}
          >
            All Items
          </button>
          {categories.map(cat => (
            <button
              key={cat.id}
              onClick={() => setActiveCategoryId(cat.id)}
              className={`pb-3 text-sm whitespace-nowrap transition-all border-b-2 ${activeCategoryId === cat.id ? 'border-[var(--primary)] text-white font-black' : 'border-transparent text-neutral-500 font-bold hover:text-neutral-300'}`}
            >
              {cat.name}
            </button>
          ))}
        </div>
      </div>

      {/* Menu Categories Grid View */}
      <div className="px-6 pb-6 space-y-12">
        {categories
          .filter(cat => activeCategoryId === 'all' || cat.id === activeCategoryId)
          .map(category => {
            const items = menuItems.filter(i => i.category_id === category.id && !i.is_add_on);

            return (
              <div key={category.id} className="space-y-6">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg sm:text-xl font-black text-neutral-400 pl-3 border-l-4 uppercase tracking-[0.2em]" style={{ borderColor: primaryColor }}>
                    {category.name}
                  </h2>
                  {showsAdminControls && (
                    <button onClick={() => { setAddCatId(category.id); setShowAddModal(true); }} className="flex items-center gap-1 px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider border border-dashed border-[var(--primary)] text-[var(--primary)] hover:bg-[var(--primary)]/10 transition-all">
                      <Plus size={12} /> Add Item
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-8 gap-4 sm:gap-6">
                  {items.map(item => {
                    const itemVariants = variants.filter(v => v.menu_item_id === item.id);
                    const hasVariants = itemVariants.length > 0;
                    const itemQtyInCart = cart.filter(i => i.id === item.id).reduce((sum, i) => sum + i.quantity, 0);

                    return (
                      <Card
                        key={item.id}
                        className={`bg-transparent border-none shadow-none overflow-visible transition-all group ${(!item.is_available && !showsAdminControls) ? 'opacity-40 grayscale pointer-events-none' : ''}`}
                      >
                        <CardContent className="p-0 flex flex-col relative w-full h-full">
                          <div className={`w-full relative overflow-visible transition-transform shrink-0 ${isCustomerMode ? 'active:scale-95 cursor-pointer' : ''}`} onClick={() => isCustomerMode && addToCart(item)} style={{ aspectRatio: '1/1' }}>
                            <div className="absolute inset-0 w-full h-full rounded-[1.2rem] overflow-hidden border border-white/5 bg-neutral-900 group-hover:border-[var(--primary)]/50 transition-colors">
                              {item.image_url ? (
                                <img src={item.image_url} alt={item.name} className="w-full h-full object-cover group-hover:scale-105 duration-500" />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center text-neutral-700">
                                  <Utensils size={32} />
                                </div>
                              )}

                              {!item.is_available && (
                                <div className="absolute top-2 left-2 bg-red-600 text-white text-[10px] font-black px-2 py-1 rounded-full uppercase z-10">
                                  Sold Out
                                </div>
                              )}

                              {showsAdminControls && (
                                <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-3 z-20">
                                  <div className="flex gap-2">
                                    <button onClick={() => openEdit(item)} className="w-10 h-10 flex items-center justify-center rounded-xl bg-[var(--primary)] text-black shadow-lg transition-all hover:scale-105 active:scale-90" title="Edit">
                                      <Edit3 size={18} />
                                    </button>
                                    <button onClick={() => deleteItem(item)} className="w-10 h-10 flex items-center justify-center rounded-xl bg-red-600 hover:bg-red-700 text-white shadow-lg transition-all hover:scale-105 active:scale-90" title="Delete">
                                      <Trash2 size={18} />
                                    </button>
                                  </div>
                                  <button
                                    onClick={() => toggleAvailability(item)}
                                    className={`px-3 py-1.5 rounded-full text-[10px] font-bold tracking-tight border ${item.is_available ? 'bg-green-500 text-white border-green-400' : 'bg-neutral-800 text-neutral-400 border-neutral-600 hover:text-white'}`}
                                  >
                                    {item.is_available ? 'MARK UNAVAILABLE' : 'MARK AVAILABLE'}
                                  </button>
                                </div>
                              )}
                            </div>

                            {/* Customer Add To Cart Buttons */}
                            {isCustomerMode && (
                              <div className="absolute -bottom-3 right-1 z-20" onClick={(e) => e.stopPropagation()}>
                                {itemQtyInCart > 0 ? (
                                  <div className="bg-white text-black shadow-[0_8px_30px_rgb(0,0,0,0.5)] rounded-full flex items-center p-0.5 h-9 border border-neutral-200/50 backdrop-blur-md transition-all">
                                    <button onClick={(e) => { e.stopPropagation(); removeFromCart(item.id); }} className="w-8 h-8 flex items-center justify-center text-neutral-500 hover:text-red-500 bg-white hover:bg-neutral-100 rounded-full transition-colors active:scale-90">
                                      {itemQtyInCart === 1 ? <Trash2 size={14} /> : <Minus size={14} />}
                                    </button>
                                    <span className="w-5 text-center font-bold text-sm tracking-tighter">{itemQtyInCart}</span>
                                    <button onClick={(e) => { e.stopPropagation(); addToCart(item); }} className="w-8 h-8 flex items-center justify-center text-black bg-white hover:bg-neutral-100 rounded-full transition-colors active:scale-90">
                                      <Plus size={14} />
                                    </button>
                                  </div>
                                ) : (
                                  <button onClick={(e) => { e.stopPropagation(); addToCart(item); }} className="w-10 h-10 rounded-full bg-white text-black shadow-[0_8px_30px_rgb(0,0,0,0.5)] border border-neutral-100/50 flex items-center justify-center hover:scale-105 active:scale-90 transition-all font-bold">
                                    {hasVariants && itemQtyInCart > 0 && (
                                      <div className="absolute -top-1 -right-1 bg-[var(--primary)] text-black text-[10px] font-black w-4 h-4 rounded-full flex items-center justify-center border-2 border-white">
                                        {itemQtyInCart}
                                      </div>
                                    )}
                                    <Plus size={20} strokeWidth={3} />
                                  </button>
                                )}
                              </div>
                            )}
                          </div>

                          <div className="pt-3 pb-2 px-1 flex flex-col gap-1 w-full flex-1" onClick={() => isCustomerMode && addToCart(item)}>
                            <div className="flex items-start justify-between gap-1">
                              <h3 className="font-bold text-sm leading-tight text-white line-clamp-2 pr-2">{item.name}</h3>
                            </div>
                            <div className="flex flex-col gap-1 mt-auto pt-1">
                              <p className="text-xs text-neutral-400 font-medium">
                                {hasVariants ? 'from ' : ''}<span className="font-bold" style={{ color: primaryColor }}>₱{item.price.toFixed(2)}</span>
                              </p>
                              <div className="flex items-center gap-2">
                                {item.is_add_on && <span className="text-[8px] font-black bg-orange-500/20 text-orange-400 px-1.5 py-0.5 rounded uppercase tracking-tighter">Add-on</span>}
                                {hasVariants && <span className="text-[8px] font-black bg-[var(--primary)]/20 text-[var(--primary)] px-1.5 py-0.5 rounded uppercase tracking-tighter">Variants</span>}
                              </div>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
                  {items.length === 0 && (
                    <div className="col-span-full py-12 text-center rounded-3xl border border-dashed border-neutral-800 bg-neutral-900/40">
                      <p className="text-xs text-neutral-500 font-bold uppercase tracking-widest">No items found</p>
                      {showsAdminControls && (
                        <button onClick={() => { setAddCatId(category.id); setShowAddModal(true); }} className="mt-4 text-[10px] font-black uppercase tracking-widest text-[var(--primary)] hover:underline">
                          + Add First Item
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}

        {/* Add Category — admin mode */}
        {showsAdminControls && (
          <div className="pt-4">
            {showAddCat ? (
              <form onSubmit={handleAddCategory} className="flex items-center gap-2 max-w-sm">
                <input autoFocus value={newCatName} onChange={e => setNewCatName(e.target.value)} placeholder="Category name..." className="flex-1 bg-neutral-900 border border-neutral-700 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[var(--primary)]" />
                <button type="submit" disabled={submittingCat} className="px-4 py-2.5 rounded-xl text-sm font-black text-black" style={{ backgroundColor: primaryColor }}>{submittingCat ? '...' : 'Add'}</button>
                <button type="button" onClick={() => setShowAddCat(false)} className="p-2.5 text-neutral-500 hover:text-white"><X size={16} /></button>
              </form>
            ) : (
              <button onClick={() => setShowAddCat(true)} className="w-full max-w-sm py-3 border border-dashed border-neutral-700 rounded-2xl text-[10px] font-black uppercase tracking-widest text-neutral-500 hover:text-neutral-300 hover:border-neutral-500 transition-all flex items-center justify-center gap-2">
                <Plus size={13} /> Add Category
              </button>
            )}
          </div>
        )}

        {/* Empty state for customers */}
        {categories.length === 0 && !showsAdminControls && (
          <div className="py-20 text-center">
            <Utensils size={40} className="mx-auto text-neutral-800 mb-4" />
            <p className="text-neutral-600 font-bold uppercase tracking-widest text-xs">Menu coming soon</p>
          </div>
        )}
      </div>

      {/* Cart Button */}
      {cart.length > 0 && (
        <div className="fixed bottom-6 left-4 right-4 md:left-auto md:right-8 md:w-[400px] z-50">
          <button
            onClick={() => setShowCart(true)}
            className="w-full h-14 md:h-16 md:rounded-3xl rounded-2xl shadow-[0_10px_40px_rgba(0,0,0,0.8)] flex items-center justify-between px-4 md:px-6 text-white font-bold transition-transform active:scale-95 hover:scale-105"
            style={{ backgroundColor: primaryColor }}
          >
            <div className="flex items-center gap-3 w-1/3">
              <div className="w-8 h-8 bg-white/20 border border-white/20 rounded-full flex items-center justify-center">
                <span className="text-sm font-black text-white">{cart.reduce((a, b) => a + b.quantity, 0)}</span>
              </div>
            </div>
            <div className="w-1/3 flex flex-col items-center justify-center text-center">
              <span className="text-sm">View your cart</span>
              <span className="text-[10px] text-white/70 font-medium tracking-tight truncate max-w-full">{storeName}</span>
            </div>
            <div className="w-1/3 text-right">
              <span className="text-sm whitespace-nowrap">₱ {totalAmount.toFixed(2)}</span>
            </div>
          </button>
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

      {/* Cart Modal */}
      {showCart && (
        <div className="fixed inset-0 bg-black/90 backdrop-blur-xl z-[100] p-0 md:p-6 animate-in fade-in zoom-in duration-300 flex justify-end">
          <div className="w-full bg-neutral-950 md:bg-neutral-900/50 md:border md:border-white/10 md:rounded-[3rem] p-6 max-w-md h-full flex flex-col shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between mb-8">
              <h2 className="text-3xl font-black italic">MY ORDER</h2>
              <button onClick={() => setShowCart(false)} className="w-10 h-10 bg-neutral-900 rounded-full flex items-center justify-center text-xl">✕</button>
            </div>

            {orderStatus === 'success' ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center gap-6">
                <div className="w-24 h-24 bg-green-500 text-black rounded-full flex items-center justify-center"><Check size={48} strokeWidth={4} /></div>
                <h3 className="text-2xl font-black">ORDER RECEIVED!</h3>
                <p className="text-neutral-500 text-sm">Please wait while we prepare your delicious meal.</p>
              </div>
            ) : (
              <>
                <div className="flex-1 space-y-4 overflow-y-auto pr-2 custom-scrollbar">
                  {cart.map(item => (
                    <div key={item.variant_id ? `${item.id}-${item.variant_id}` : item.id} className="flex items-center justify-between bg-neutral-900/40 p-4 rounded-3xl border border-neutral-800">
                      <div className="flex-1">
                        <h4 className="font-bold text-sm">{item.name}{item.variant_name && <span className="text-[var(--primary)]/60 text-[10px] ml-2 font-medium">({item.variant_name})</span>}</h4>
                        <p className="text-[var(--primary)] text-xs font-black">₱{(item.price * item.quantity).toFixed(2)}</p>
                      </div>
                      <div className="flex items-center gap-4 bg-black rounded-2xl p-2 border border-neutral-800">
                        <button onClick={() => removeFromCart(item.id, item.variant_id)} className="w-8 h-8 flex items-center justify-center rounded-xl hover:bg-neutral-900"><Minus size={14} /></button>
                        <span className="font-black text-sm w-4 text-center">{item.quantity}</span>
                        <button onClick={() => addToCart(item, variants.find(v => v.id === item.variant_id))} className="w-8 h-8 flex items-center justify-center rounded-xl hover:bg-neutral-900 text-[var(--primary)]"><Plus size={14} /></button>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="pt-8 border-t border-neutral-800 space-y-6">
                  
                  {/* Payment Info */}
                  <div className="space-y-3">
                    <label className="text-[10px] font-black uppercase tracking-widest text-neutral-500">Payment Method</label>
                    <div className="p-4 bg-[var(--primary)]/10 border border-[var(--primary)]/20 rounded-2xl">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-[var(--primary)] rounded-xl flex items-center justify-center text-black font-black text-xs shrink-0">
                          QR
                        </div>
                        <div>
                          <p className="text-sm font-black text-white uppercase tracking-tight">QR PH Payment</p>
                          <p className="text-[10px] text-neutral-400 font-medium">Secure online payment via PayMongo</p>
                        </div>
                      </div>
                    </div>
                    {totalAmount > 0 && totalAmount < 100 && (
                      <p className="text-[10px] text-red-500/80 font-bold italic pt-1">⚠️ Minimum ₱100 required for online payment. Please add more items!</p>
                    )}
                  </div>

                  <div className="flex items-center justify-between text-neutral-400">
                    <span className="text-xs font-bold uppercase tracking-widest">Grand Total</span>
                    <span className="text-2xl font-black text-[var(--primary)]">₱{totalAmount.toFixed(2)}</span>
                  </div>
                  <button onClick={handleCheckout} disabled={orderStatus === 'submitting'} className="w-full py-5 bg-gradient-to-r from-[var(--primary)] to-[var(--primary)] rounded-2xl text-black font-black shadow-xl disabled:opacity-50">
                    {orderStatus === 'submitting' ? 'PLACING...' : 'PLACE ORDER NOW'}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* QR Payment Modal */}
      {qrModal?.open && (
        <div className="fixed inset-0 bg-black/90 backdrop-blur-xl z-[200] flex items-center justify-center p-6 animate-in fade-in zoom-in duration-300">
          <div className="bg-neutral-950 border border-white/10 rounded-[2.5rem] w-full max-w-md shadow-2xl overflow-hidden">

            {qrModal.pollStatus === 'succeeded' ? (
              /* ── Success State ── */
              <div className="p-10 flex flex-col items-center text-center gap-4">
                <div className="w-20 h-20 rounded-full bg-green-500/10 border-2 border-green-500 flex items-center justify-center animate-in zoom-in duration-500">
                  <Check size={36} className="text-green-400" strokeWidth={3} />
                </div>
                <div>
                  <h2 className="text-2xl font-black text-white uppercase tracking-tight">Payment Received!</h2>
                  <p className="text-neutral-400 text-sm mt-1">Order #{qrModal.orderNumber} — ₱{qrModal.amount.toFixed(2)}</p>
                </div>
                <p className="text-[10px] text-neutral-500 uppercase tracking-widest">Your order is now being prepared</p>
              </div>
            ) : qrModal.pollStatus === 'error' ? (
              /* ── Error / Expired State ── */
              <div className="p-10 flex flex-col items-center text-center gap-4">
                <div className="w-20 h-20 rounded-full bg-red-500/10 border-2 border-red-500 flex items-center justify-center animate-in zoom-in duration-500">
                  <X size={36} className="text-red-400" strokeWidth={3} />
                </div>
                <div>
                  <h2 className="text-2xl font-black text-white uppercase tracking-tight">Payment Failed</h2>
                  <p className="text-neutral-400 text-sm mt-1">The QR code expired or the payment was not completed.</p>
                </div>
                <button
                  onClick={closeQrModal}
                  className="mt-2 px-8 py-3 bg-white/10 hover:bg-white/20 rounded-2xl text-white font-black text-sm uppercase tracking-widest transition-all"
                >
                  Try Again
                </button>
              </div>
            ) : (
              /* ── QR Code State ── */
              <>
                <div className="p-6 pb-4 border-b border-white/5 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-[var(--primary)] flex items-center justify-center shrink-0">
                      <QrCode size={18} className="text-black" />
                    </div>
                    <div>
                      <h2 className="text-sm font-black text-white uppercase tracking-tight">Scan to Pay</h2>
                      <p className="text-[10px] text-neutral-500">Order #{qrModal.orderNumber}</p>
                    </div>
                  </div>
                  <button onClick={closeQrModal} className="w-8 h-8 rounded-full bg-neutral-900 hover:bg-neutral-800 flex items-center justify-center text-neutral-400 hover:text-white transition-all">
                    <X size={15} />
                  </button>
                </div>

                <div className="p-6 flex flex-col items-center gap-5">
                  {/* Amount */}
                  <div className="text-center">
                    <p className="text-[10px] font-black uppercase tracking-widest text-neutral-500 mb-1">Total Due</p>
                    <p className="text-4xl font-black text-[var(--primary)] tracking-tight">₱{qrModal.amount.toFixed(2)}</p>
                  </div>

                  {/* QR Code Image */}
                  <div className="bg-white p-5 rounded-3xl shadow-2xl">
                    {qrModal.qrCodeUrl ? (
                      <img
                        src={qrModal.qrCodeUrl}
                        alt="QR PH Payment Code"
                        className="w-72 h-72 object-contain"
                      />
                    ) : qrModal.qrRawData ? (
                      <QRCodeSVG
                        value={qrModal.qrRawData}
                        size={288}
                        level="M"
                        includeMargin={false}
                      />
                    ) : null}
                  </div>

                  {/* Supported Apps */}
                  <p className="text-[10px] text-neutral-500 text-center font-medium leading-relaxed">
                    Use <strong className="text-white">GCash</strong>, <strong className="text-white">Maya</strong>, <strong className="text-white">BPI</strong>,{' '}
                    <strong className="text-white">GoTyme</strong> or any InstaPay-supported app
                  </p>

                  {/* Status Indicator */}
                  <div className="flex items-center gap-2 px-4 py-2 bg-neutral-900 rounded-full border border-white/5">
                    <RefreshCw size={12} className="text-[var(--primary)] animate-spin" />
                    <span className="text-[10px] font-black uppercase tracking-widest text-neutral-400">Waiting for payment...</span>
                  </div>

                  <button
                    onClick={closeQrModal}
                    className="text-[10px] font-bold text-neutral-600 hover:text-neutral-400 uppercase tracking-widest transition-colors"
                  >
                    Cancel Order
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Admin Modals */}
      {showsAdminControls && (
        <>
          <input type="file" ref={logoInputRef} className="hidden" accept="image/*" onChange={e => handleBrandingUpload(e, 'avatar')} />
          <input type="file" ref={coverInputRef} className="hidden" accept="image/*" onChange={e => handleBrandingUpload(e, 'cover')} />

          {/* ADD ITEM MODAL */}
          {showAddModal && (
            <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-[100] flex items-end sm:items-center justify-center p-0 sm:p-6">
              <div className="bg-neutral-950 w-full max-w-md border border-white/10 shadow-2xl overflow-hidden max-h-[90vh] overflow-y-auto rounded-t-[2.5rem] sm:rounded-[2.5rem]">
                <div className="p-6 pb-4 flex items-center justify-between sticky top-0 bg-neutral-950 z-10 border-b border-neutral-900">
                  <h2 className="text-lg font-black uppercase italic tracking-tight">Add Item</h2>
                  <button onClick={() => setShowAddModal(false)} className="w-8 h-8 rounded-full bg-neutral-900 flex items-center justify-center text-neutral-400 hover:text-white"><X size={15} /></button>
                </div>
                <form onSubmit={handleAddItem} className="p-6 space-y-4">
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-widest text-neutral-500 mb-1.5">Category</label>
                    <select value={addCatId} onChange={e => setAddCatId(e.target.value)} className="w-full bg-neutral-900 border border-neutral-800 rounded-xl px-4 py-3 text-white text-sm focus:outline-none focus:border-[var(--primary)]">
                      {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-widest text-neutral-500 mb-1.5">Item Name *</label>
                    <input value={addName} onChange={e => setAddName(e.target.value)} required className="w-full bg-neutral-900 border border-neutral-800 rounded-xl px-4 py-3 text-white text-sm focus:outline-none focus:border-[var(--primary)]" />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-widest text-neutral-500 mb-1.5">Description</label>
                    <input value={addDesc} onChange={e => setAddDesc(e.target.value)} className="w-full bg-neutral-900 border border-neutral-800 rounded-xl px-4 py-3 text-white text-sm focus:outline-none focus:border-[var(--primary)]" />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-widest text-neutral-500 mb-1.5">Price (₱) *</label>
                    <input value={addPrice} onChange={e => setAddPrice(e.target.value)} required type="number" min="0" step="0.01" className="w-full bg-neutral-900 border border-neutral-800 rounded-xl px-4 py-3 text-white text-sm focus:outline-none focus:border-[var(--primary)]" />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-widest text-neutral-500 mb-1.5">Photo</label>
                    <div onClick={() => document.getElementById('add-img-input')?.click()} className="relative h-32 rounded-2xl border-2 border-dashed border-neutral-800 bg-neutral-900 flex items-center justify-center cursor-pointer hover:border-[var(--primary)]/40 overflow-hidden group">
                      {addImgPreview ? <img src={addImgPreview} className="w-full h-full object-cover" /> : <div className="text-center text-neutral-600"><Camera size={24} className="mx-auto mb-1" /><p className="text-[10px] font-black uppercase tracking-wider">Upload Photo</p></div>}
                      {addImgUploading && <div className="absolute inset-0 bg-black/70 flex items-center justify-center"><Loader2 className="animate-spin text-[var(--primary)]" /></div>}
                    </div>
                    <input id="add-img-input" type="file" accept="image/*" className="hidden" onChange={e => { const f = e.target.files?.[0]; if (f) uploadMenuImage(f, setAddImgUrl, setAddImgPreview, setAddImgUploading); }} />
                  </div>
                  <button type="submit" disabled={submittingAdd || addImgUploading} className="w-full py-4 rounded-2xl text-black font-black uppercase tracking-widest shadow-xl disabled:opacity-50" style={{ backgroundColor: primaryColor }}>{submittingAdd ? 'Adding...' : 'Add Item'}</button>
                </form>
              </div>
            </div>
          )}

          {/* EDIT ITEM MODAL */}
          {showEditModal && editItem && (
            <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-[100] flex items-end sm:items-center justify-center p-0 sm:p-6">
              <div className="bg-neutral-950 w-full max-w-md border border-white/10 shadow-2xl overflow-hidden max-h-[90vh] overflow-y-auto rounded-t-[2.5rem] sm:rounded-[2.5rem]">
                <div className="p-6 pb-4 flex items-center justify-between sticky top-0 bg-neutral-950 z-10 border-b border-neutral-900">
                  <h2 className="text-lg font-black uppercase italic tracking-tight">Edit Item</h2>
                  <button onClick={() => setShowEditModal(false)} className="w-8 h-8 rounded-full bg-neutral-900 flex items-center justify-center text-neutral-400 hover:text-white"><X size={15} /></button>
                </div>
                <form onSubmit={handleEditItem} className="p-6 space-y-4">
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-widest text-neutral-500 mb-1.5">Item Name *</label>
                    <input value={editName} onChange={e => setEditName(e.target.value)} required className="w-full bg-neutral-900 border border-neutral-800 rounded-xl px-4 py-3 text-white text-sm" />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-widest text-neutral-500 mb-1.5">Description</label>
                    <input value={editDesc} onChange={e => setEditDesc(e.target.value)} className="w-full bg-neutral-900 border border-neutral-800 rounded-xl px-4 py-3 text-white text-sm" />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-widest text-neutral-500 mb-1.5">Price (₱) *</label>
                    <input value={editPrice} onChange={e => setEditPrice(e.target.value)} required type="number" min="0" step="0.01" className="w-full bg-neutral-900 border border-neutral-800 rounded-xl px-4 py-3 text-white text-sm" />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-widest text-neutral-500 mb-1.5">Photo</label>
                    <div onClick={() => document.getElementById('edit-img-input')?.click()} className="relative h-32 rounded-2xl border-2 border-dashed border-neutral-800 bg-neutral-900 flex items-center justify-center cursor-pointer hover:border-[var(--primary)]/40 overflow-hidden group">
                      {editImgPreview ? <img src={editImgPreview} className="w-full h-full object-cover" /> : <div className="text-center text-neutral-600"><Camera size={24} className="mx-auto mb-1" /><p className="text-[10px] font-black uppercase tracking-wider">Upload Photo</p></div>}
                      {editImgUploading && <div className="absolute inset-0 bg-black/70 flex items-center justify-center"><Loader2 className="animate-spin text-[var(--primary)]" /></div>}
                    </div>
                    <input id="edit-img-input" type="file" accept="image/*" className="hidden" onChange={e => { const f = e.target.files?.[0]; if (f) uploadMenuImage(f, setEditImgUrl, setEditImgPreview, setEditImgUploading); }} />
                  </div>
                  <button type="submit" disabled={submittingEdit || editImgUploading} className="w-full py-4 rounded-2xl text-black font-black uppercase tracking-widest shadow-xl disabled:opacity-50" style={{ backgroundColor: primaryColor }}>{submittingEdit ? 'Saving...' : 'Save Changes'}</button>
                </form>
              </div>
            </div>
          )}
        </>
      )}

    </div>
  );
}
