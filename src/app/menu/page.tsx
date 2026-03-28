'use client';

import { useEffect, useState, Suspense, useRef } from 'react';
import { useSearchParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import {
  Utensils, Edit3, Settings, Camera, Loader2, Pencil, Check, X,
  Plus, Trash2, ToggleLeft, ToggleRight, ShieldCheck
} from 'lucide-react';
import Link from 'next/link';
import { Card, CardContent } from '@/components/ui/card';

interface MenuItem {
  id: string;
  name: string;
  description?: string;
  price: number;
  image_url?: string | null;
  is_available: boolean;
  category_id: string;
  seller_id?: string;
  is_add_on?: boolean;
}

interface Category {
  id: string;
  seller_id: string;
  name: string;
}

// ────────────────────────────────────────────────────────────
function MenuContent() {
  const searchParams = useSearchParams();
  const sellerParam = searchParams.get('seller'); // optional — falls back to logged-in user

  /* ─── core state ─── */
  const [loading, setLoading] = useState(true);
  const [resolvedSellerId, setResolvedSellerId] = useState<string | null>(null);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [sellerProfile, setSellerProfile] = useState<any>(null);
  const [currentUser, setCurrentUser] = useState<any>(null);

  /* ─── upload state ─── */
  const [uploading, setUploading] = useState<'avatar' | 'cover' | null>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);

  /* ─── branding edit state ─── */
  const [isEditingName, setIsEditingName] = useState(false);
  const [editStoreName, setEditStoreName] = useState('');
  const [savingName, setSavingName] = useState(false);
  const [editColor, setEditColor] = useState('#ec4899');
  const [savingColor, setSavingColor] = useState(false);
  const [colorChanged, setColorChanged] = useState(false);

  /* ─── admin edit mode ─── */
  const [adminMode, setAdminMode] = useState(false);

  /* ─── add item modal ─── */
  const [showAddModal, setShowAddModal] = useState(false);
  const [addCatId, setAddCatId] = useState('');
  const [addName, setAddName] = useState('');
  const [addDesc, setAddDesc] = useState('');
  const [addPrice, setAddPrice] = useState('');
  const [addImgUrl, setAddImgUrl] = useState('');
  const [addImgPreview, setAddImgPreview] = useState('');
  const [addImgUploading, setAddImgUploading] = useState(false);
  const [submittingAdd, setSubmittingAdd] = useState(false);

  /* ─── edit item modal ─── */
  const [showEditModal, setShowEditModal] = useState(false);
  const [editItem, setEditItem] = useState<MenuItem | null>(null);
  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editPrice, setEditPrice] = useState('');
  const [editImgUrl, setEditImgUrl] = useState('');
  const [editImgPreview, setEditImgPreview] = useState('');
  const [editImgUploading, setEditImgUploading] = useState(false);
  const [submittingEdit, setSubmittingEdit] = useState(false);

  /* ─── add category ─── */
  const [showAddCat, setShowAddCat] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [submittingCat, setSubmittingCat] = useState(false);

  // Owner = logged-in user IS the seller
  const isOwner = !!(currentUser && currentUser.id === resolvedSellerId);

  // ── Init: resolve seller ID from param OR logged-in user ──
  useEffect(() => {
    async function init() {
      let user = null;
      try {
        const { data } = await supabase.auth.getUser();
        user = data.user;
      } catch (err) {
        // Ignore auth errors (e.g. invalid refresh token when switching localhost to LAN IP)
      }
      setCurrentUser(user);

      // Use ?seller= param if provided, else fall back to logged-in user's ID
      const sid = (sellerParam && sellerParam !== 'undefined')
        ? sellerParam
        : user?.id ?? null;

      setResolvedSellerId(sid);
    }
    init();
  }, [sellerParam]);

  // ── Fetch data once seller ID is resolved ──────────────────
  useEffect(() => {
    if (resolvedSellerId) fetchData();
    else if (resolvedSellerId === null && !loading) setLoading(false);
  }, [resolvedSellerId]);

  async function fetchData() {
    setLoading(true);
    await refetch();
    setLoading(false);
  }


  // Silent refresh — updates data without showing the full-page loader
  async function refetch() {
    if (!resolvedSellerId) return;
    
    let user = null;
    try {
      const { data } = await supabase.auth.getUser();
      user = data.user;
    } catch (err) {
      // Ignore auth errors, allow read-only rendering
    }
    setCurrentUser(user);

    const [menuRes, catRes, profRes] = await Promise.all([
      supabase.from('menu_items').select('*').eq('seller_id', resolvedSellerId).order('name'),
      supabase.from('categories').select('*').eq('seller_id', resolvedSellerId).order('name'),
      supabase.from('profiles').select('*').eq('id', resolvedSellerId).maybeSingle(),
    ]);

    if (menuRes.data) setMenuItems(menuRes.data);
    if (catRes.data) {
      setCategories(catRes.data);
      if (catRes.data.length > 0) setAddCatId(catRes.data[0].id);
    }

    if (profRes.data) {
      setSellerProfile(profRes.data);
      setEditStoreName(profRes.data.restaurant_name || '');
      setEditColor(profRes.data.primary_color || '#ec4899');
    } else if (user && user.id === resolvedSellerId) {
      // New seller — no profile row yet, use metadata as fallback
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

  // Save profile branding
  async function saveProfile(fields: Record<string, any>) {
    if (!resolvedSellerId) return;

    // Use upsert so that if the profile row doesn't exist yet, it's created.
    // Explicitly set role to 'seller' so it doesn't default to 'customer'.
    const { error } = await supabase
      .from('profiles')
      .upsert({ id: resolvedSellerId, role: 'seller', ...fields, updated_at: new Date().toISOString() });
      
    if (error) {
      console.error('Profile save failed:', error);
      alert('Failed to save profile changes: ' + error.message);
    }
  }


  // ── branding upload ────────────────────────────────────────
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
      // Force cache-bust so browser shows new image immediately
      const bustedUrl = `${url}?t=${Date.now()}`;
      setSellerProfile((p: any) => ({ ...p, [type === 'avatar' ? 'avatar_url' : 'cover_url']: bustedUrl }));
      await saveProfile({ [type === 'avatar' ? 'avatar_url' : 'cover_url']: url });
      await refetch();
    } catch (err: any) {
      alert('Upload failed: ' + err.message);
    } finally {
      setUploading(null);
    }
  }

  // ── menu image upload helper ───────────────────────────────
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

  // ── save store name ────────────────────────────────────────
  async function saveStoreName() {
    if (!resolvedSellerId || !editStoreName.trim()) return;
    setSavingName(true);
    await saveProfile({ restaurant_name: editStoreName.trim() });
    setSavingName(false);
    setIsEditingName(false);
    await refetch();
  }

  // ── save brand color ───────────────────────────────────────
  async function savePrimaryColor() {
    if (!resolvedSellerId) return;
    setSavingColor(true);
    await saveProfile({ primary_color: editColor });
    setSavingColor(false);
    setColorChanged(false);
    await refetch();
  }

  // ── add item ───────────────────────────────────────────────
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

  // ── open edit ─────────────────────────────────────────────
  function openEdit(item: MenuItem) {
    setEditItem(item);
    setEditName(item.name);
    setEditDesc(item.description || '');
    setEditPrice(String(item.price));
    setEditImgUrl(item.image_url || '');
    setEditImgPreview(item.image_url || '');
    setShowEditModal(true);
  }

  // ── save edit ─────────────────────────────────────────────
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

  // ── toggle availability ────────────────────────────────────
  async function toggleAvailability(item: MenuItem) {
    const newVal = !item.is_available;
    await supabase.from('menu_items').update({ is_available: newVal }).eq('id', item.id);
    setMenuItems(prev => prev.map(i => i.id === item.id ? { ...i, is_available: newVal } : i));
  }

  // ── delete item ────────────────────────────────────────────
  async function deleteItem(item: MenuItem) {
    if (!confirm(`Delete "${item.name}"?`)) return;
    await supabase.from('menu_items').delete().eq('id', item.id);
    await refetch();
  }

  // ── add category ───────────────────────────────────────────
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

  // ── loading / not found ────────────────────────────────────
  if (loading) return (
    <div className="min-h-screen bg-black flex flex-col items-center justify-center gap-4 text-pink-500">
      <div className="w-12 h-12 border-4 border-pink-500 border-t-transparent rounded-full animate-spin" />
      <p className="font-bold uppercase tracking-widest text-xs">Loading Store...</p>
    </div>
  );

  if (!resolvedSellerId || !sellerProfile) return (
    <div className="min-h-screen bg-black flex flex-col items-center justify-center p-8 text-center gap-4">
      <div className="text-5xl">🔎</div>
      <h1 className="text-2xl font-black text-white italic">Store Not Found</h1>
      <p className="text-neutral-500 text-sm">This store link is invalid or no longer exists.</p>
    </div>
  );

  const primaryColor = (adminMode && isOwner ? editColor : null) || sellerProfile?.primary_color || '#ec4899';
  const storeName = sellerProfile?.restaurant_name || 'My Kitchen';
  const firstLetter = storeName.charAt(0).toUpperCase();

  // ──────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-black text-white pb-36" style={{ '--primary': primaryColor } as any}>

      {/* ═══ ADMIN MODE BANNER ═══════════════════════════════ */}
      {isOwner && (
        <div className="sticky top-0 z-50 w-full flex items-center justify-between px-4 py-2 bg-neutral-950/95 backdrop-blur-md border-b border-pink-500/20">
          <div className="flex items-center gap-2">
            <ShieldCheck size={14} className="text-pink-500" />
            <span className="text-[10px] font-black uppercase tracking-widest text-pink-400">Admin View</span>
          </div>
          <button
            onClick={() => setAdminMode(m => !m)}
            className={`flex items-center gap-2 px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest transition-all ${
              adminMode
                ? 'bg-pink-500 text-black shadow-lg shadow-pink-500/30'
                : 'bg-neutral-800 text-neutral-400 hover:bg-neutral-700'
            }`}
          >
            {adminMode ? <ToggleRight size={14} /> : <ToggleLeft size={14} />}
            {adminMode ? 'Edit Mode ON' : 'Edit Mode OFF'}
          </button>
        </div>
      )}

      {/* ═══ COVER PHOTO ══════════════════════════════════════ */}
      <div
        className={`relative h-52 overflow-hidden ${isOwner && adminMode ? 'cursor-pointer group' : ''}`}
        onClick={() => isOwner && adminMode && coverInputRef.current?.click()}
      >
        {sellerProfile?.cover_url ? (
          <img src={sellerProfile.cover_url} alt="Cover" className="w-full h-full object-cover opacity-70 transition-transform duration-700 group-hover:scale-105" />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-neutral-800 via-neutral-900 to-black" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent" />

        {isOwner && adminMode && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/0 group-hover:bg-black/30 transition-all">
            <div className="opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center gap-2">
              {uploading === 'cover' ? <Loader2 className="animate-spin text-white" size={28} /> : <Camera className="text-white drop-shadow-xl" size={28} />}
              <span className="text-[10px] font-black uppercase tracking-[0.3em] text-white">Change Cover</span>
            </div>
          </div>
        )}
      </div>

      {/* ═══ PROFILE ROW ══════════════════════════════════════ */}
      <div className="px-6 -mt-16 relative z-10">
        <div className="flex items-end justify-between gap-4 mb-4">

          {/* Avatar */}
          <div
            className={`relative w-28 h-28 rounded-3xl border-4 border-black overflow-hidden shadow-2xl shrink-0 z-20 ${isOwner && adminMode ? 'cursor-pointer group' : ''} ${sellerProfile?.avatar_url ? '' : 'bg-gradient-to-br from-pink-500 to-red-600'}`}
            onClick={() => isOwner && adminMode && logoInputRef.current?.click()}
          >
            {sellerProfile?.avatar_url ? (
              <img src={sellerProfile.avatar_url} alt="Logo" className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110" />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-4xl font-black italic text-white">{firstLetter}</div>
            )}
            {isOwner && adminMode && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity">
                {uploading === 'avatar' ? <Loader2 size={20} className="animate-spin text-white" /> : <Camera size={20} className="text-white" />}
              </div>
            )}
          </div>

          {/* Admin quick links */}
          {isOwner && (
            <div className="flex items-center gap-2 pb-2">
              <Link href="/admin/profile" className="px-3 py-2 bg-neutral-900 border border-neutral-700 text-neutral-400 text-[10px] font-black uppercase tracking-widest rounded-xl hover:bg-neutral-800 transition-all flex items-center gap-1.5">
                <Settings size={12} />
                Profile
              </Link>
            </div>
          )}
        </div>

        {/* Store Name */}
        {isEditingName && isOwner && adminMode ? (
          <div className="flex items-center gap-2 mb-1">
            <input
              autoFocus
              value={editStoreName}
              onChange={e => setEditStoreName(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') saveStoreName(); if (e.key === 'Escape') setIsEditingName(false); }}
              className="bg-transparent border-b-2 text-3xl font-black italic tracking-tighter uppercase leading-none text-white focus:outline-none w-full"
              style={{ borderColor: primaryColor }}
            />
            <button onClick={saveStoreName} disabled={savingName} className="shrink-0 text-green-400">
              {savingName ? <Loader2 size={18} className="animate-spin" /> : <Check size={18} />}
            </button>
            <button onClick={() => setIsEditingName(false)} className="shrink-0 text-neutral-500"><X size={18} /></button>
          </div>
        ) : (
          <div className="flex items-center gap-2 mb-1 group/name">
            <h1 className="text-3xl font-black italic tracking-tighter uppercase leading-none" style={{ color: primaryColor }}>
              {storeName}
            </h1>
            {isOwner && adminMode && (
              <button onClick={() => { setEditStoreName(storeName); setIsEditingName(true); }} className="opacity-0 group-hover/name:opacity-100 transition-opacity p-1 rounded-lg hover:bg-white/10 text-neutral-400 hover:text-white">
                <Pencil size={14} />
              </button>
            )}
          </div>
        )}

        <p className="text-white/40 text-[10px] font-bold uppercase tracking-widest flex items-center gap-2 mb-4">
          <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ backgroundColor: primaryColor }} />
          {isOwner ? (adminMode ? 'Admin Edit Mode' : 'Your Store') : 'Browse Only'}
        </p>

        {/* Brand color — admin edit mode only */}
        {isOwner && adminMode && (
          <div className="flex items-center gap-3 mb-6 p-3 rounded-2xl bg-neutral-900/80 border border-neutral-800 w-fit">
            <label className="text-[10px] font-black uppercase tracking-widest text-neutral-400 shrink-0">Brand Color</label>
            <input
              type="color"
              value={editColor}
              onChange={e => { setEditColor(e.target.value); setColorChanged(true); }}
              className="w-8 h-8 rounded-lg cursor-pointer border-none bg-transparent"
            />
            <span className="text-xs font-mono text-neutral-300">{editColor.toUpperCase()}</span>
            {colorChanged && (
              <button onClick={savePrimaryColor} disabled={savingColor}
                className="px-3 py-1 text-black text-[10px] font-black uppercase tracking-wider rounded-lg transition-all"
                style={{ backgroundColor: editColor }}>
                {savingColor ? '...' : 'Apply'}
              </button>
            )}
          </div>
        )}
      </div>

      {/* ═══ MENU ITEMS ═══════════════════════════════════════ */}
      <div className="px-6 space-y-10">
        {categories.map(category => {
          const items = menuItems.filter(i => i.category_id === category.id && !i.is_add_on);
          return (
            <div key={category.id} className="space-y-3">
              {/* Category header */}
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-black text-neutral-500 uppercase tracking-[0.3em] border-l-4 pl-4" style={{ borderColor: primaryColor }}>
                  {category.name}
                </h2>
                {isOwner && adminMode && (
                  <button
                    onClick={() => { setAddCatId(category.id); setShowAddModal(true); }}
                    className="flex items-center gap-1 px-3 py-1 rounded-xl text-[10px] font-black uppercase tracking-wider border border-dashed border-pink-500/40 text-pink-400 hover:bg-pink-500/10 transition-all"
                  >
                    <Plus size={12} /> Add Item
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3">
                {items.map(item => (
                  <Card key={item.id} className={`bg-neutral-900/50 border-neutral-800 overflow-hidden transition-all ${!item.is_available && !adminMode ? 'opacity-40' : ''}`}>
                    <CardContent className="p-0 flex items-stretch h-28">
                      <div className="w-28 shrink-0 bg-neutral-800 flex items-center justify-center overflow-hidden relative">
                        {item.image_url ? (
                          <img src={item.image_url} alt={item.name} className="w-full h-full object-cover" />
                        ) : (
                          <Utensils size={22} className="text-neutral-700" />
                        )}
                        {/* Sold-out badge */}
                        {!item.is_available && (
                          <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                            <span className="text-[8px] font-black uppercase tracking-widest text-red-400 rotate-[-20deg]">Sold Out</span>
                          </div>
                        )}
                      </div>

                      <div className="flex-1 p-4 flex flex-col justify-between">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex-1">
                            <h3 className="font-bold text-sm leading-tight uppercase italic">{item.name}</h3>
                            {item.description && <p className="text-[10px] text-neutral-500 mt-0.5 line-clamp-2">{item.description}</p>}
                          </div>

                          {/* Admin action buttons */}
                          {isOwner && adminMode && (
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                onClick={() => toggleAvailability(item)}
                                title={item.is_available ? 'Mark Sold Out' : 'Mark Available'}
                                className={`p-1.5 rounded-lg transition-all ${item.is_available ? 'text-green-400 hover:bg-green-500/10' : 'text-red-400 hover:bg-red-500/10'}`}
                              >
                                {item.is_available ? <ToggleRight size={15} /> : <ToggleLeft size={15} />}
                              </button>
                              <button onClick={() => openEdit(item)} className="p-1.5 text-pink-400 hover:bg-pink-500/10 rounded-lg transition-all">
                                <Edit3 size={13} />
                              </button>
                              <button onClick={() => deleteItem(item)} className="p-1.5 text-neutral-600 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-all">
                                <Trash2 size={13} />
                              </button>
                            </div>
                          )}
                        </div>

                        <p className="font-black text-sm tracking-tighter" style={{ color: primaryColor }}>
                          ₱{item.price.toFixed(2)}
                        </p>
                      </div>
                    </CardContent>
                  </Card>
                ))}

                {items.length === 0 && (
                  <div className="py-8 text-center rounded-2xl border border-dashed border-neutral-800 bg-neutral-900/20">
                    <p className="text-[10px] text-neutral-600 font-bold uppercase tracking-widest">No items yet</p>
                    {isOwner && adminMode && (
                      <button onClick={() => { setAddCatId(category.id); setShowAddModal(true); }}
                        className="mt-2 text-[10px] font-black uppercase tracking-widest" style={{ color: primaryColor }}>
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
        {isOwner && adminMode && (
          <div className="pt-2">
            {showAddCat ? (
              <form onSubmit={handleAddCategory} className="flex items-center gap-2">
                <input
                  autoFocus
                  value={newCatName}
                  onChange={e => setNewCatName(e.target.value)}
                  placeholder="Category name..."
                  className="flex-1 bg-neutral-900 border border-neutral-700 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-pink-500"
                />
                <button type="submit" disabled={submittingCat} className="px-4 py-2.5 rounded-xl text-sm font-black text-black" style={{ backgroundColor: primaryColor }}>
                  {submittingCat ? '...' : 'Add'}
                </button>
                <button type="button" onClick={() => setShowAddCat(false)} className="p-2.5 text-neutral-500 hover:text-white">
                  <X size={16} />
                </button>
              </form>
            ) : (
              <button onClick={() => setShowAddCat(true)}
                className="w-full py-3 border border-dashed border-neutral-700 rounded-2xl text-[10px] font-black uppercase tracking-widest text-neutral-600 hover:text-neutral-400 hover:border-neutral-600 transition-all flex items-center justify-center gap-2">
                <Plus size={13} /> Add Category
              </button>
            )}
          </div>
        )}

        {/* Empty state for customers */}
        {categories.length === 0 && !isOwner && (
          <div className="py-20 text-center">
            <Utensils size={40} className="mx-auto text-neutral-800 mb-4" />
            <p className="text-neutral-600 font-bold uppercase tracking-widest text-xs">Menu coming soon</p>
          </div>
        )}
      </div>

      {/* ═══ BOTTOM BAR — customer view ════════════════════════ */}
      {!isOwner && (
        <div className="fixed bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-black via-black/90 to-transparent">
          <div className="max-w-lg mx-auto w-full p-3 bg-neutral-900/80 backdrop-blur-md rounded-2xl border border-white/5 text-center text-[10px] font-bold text-neutral-500 uppercase tracking-widest">
            Scan a table QR code to start ordering
          </div>
        </div>
      )}

      {/* ═══ ADD ITEM MODAL ═══════════════════════════════════ */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-[100] flex items-end sm:items-center justify-center p-0 sm:p-6">
          <div className="bg-neutral-950 w-full max-w-md rounded-t-[2.5rem] sm:rounded-[2.5rem] border border-white/10 shadow-2xl overflow-hidden max-h-[90vh] overflow-y-auto">
            <div className="p-6 pb-4 flex items-center justify-between sticky top-0 bg-neutral-950 z-10 border-b border-neutral-900">
              <h2 className="text-lg font-black uppercase italic tracking-tight">Add Item</h2>
              <button onClick={() => setShowAddModal(false)} className="w-8 h-8 rounded-full bg-neutral-900 flex items-center justify-center text-neutral-400 hover:text-white">
                <X size={15} />
              </button>
            </div>

            <form onSubmit={handleAddItem} className="p-6 space-y-4">
              {/* Category select */}
              <div>
                <label className="block text-[10px] font-black uppercase tracking-widest text-neutral-500 mb-1.5">Category</label>
                <select value={addCatId} onChange={e => setAddCatId(e.target.value)}
                  className="w-full bg-neutral-900 border border-neutral-800 rounded-xl px-4 py-3 text-white text-sm focus:outline-none focus:border-pink-500">
                  {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-black uppercase tracking-widest text-neutral-500 mb-1.5">Item Name *</label>
                <input value={addName} onChange={e => setAddName(e.target.value)} required
                  className="w-full bg-neutral-900 border border-neutral-800 rounded-xl px-4 py-3 text-white text-sm focus:outline-none focus:border-pink-500"
                  placeholder="e.g. Cheeseburger" />
              </div>

              <div>
                <label className="block text-[10px] font-black uppercase tracking-widest text-neutral-500 mb-1.5">Description</label>
                <input value={addDesc} onChange={e => setAddDesc(e.target.value)}
                  className="w-full bg-neutral-900 border border-neutral-800 rounded-xl px-4 py-3 text-white text-sm focus:outline-none focus:border-pink-500"
                  placeholder="Optional description" />
              </div>

              <div>
                <label className="block text-[10px] font-black uppercase tracking-widest text-neutral-500 mb-1.5">Price (₱) *</label>
                <input value={addPrice} onChange={e => setAddPrice(e.target.value)} required type="number" min="0" step="0.01"
                  className="w-full bg-neutral-900 border border-neutral-800 rounded-xl px-4 py-3 text-white text-sm focus:outline-none focus:border-pink-500"
                  placeholder="0.00" />
              </div>

              {/* Image upload */}
              <div>
                <label className="block text-[10px] font-black uppercase tracking-widest text-neutral-500 mb-1.5">Photo</label>
                <div
                  onClick={() => document.getElementById('add-img-input')?.click()}
                  className="relative h-32 rounded-2xl border-2 border-dashed border-neutral-800 bg-neutral-900 flex items-center justify-center cursor-pointer hover:border-pink-500/40 overflow-hidden group"
                >
                  {addImgPreview ? (
                    <img src={addImgPreview} className="w-full h-full object-cover" />
                  ) : (
                    <div className="text-center text-neutral-600 group-hover:text-neutral-400 transition-colors">
                      <Camera size={24} className="mx-auto mb-1" />
                      <p className="text-[10px] font-black uppercase tracking-wider">Upload Photo</p>
                    </div>
                  )}
                  {addImgUploading && <div className="absolute inset-0 bg-black/70 flex items-center justify-center"><Loader2 className="animate-spin text-pink-500" /></div>}
                </div>
                <input id="add-img-input" type="file" accept="image/*" className="hidden"
                  onChange={e => {
                    const f = e.target.files?.[0];
                    if (f) uploadMenuImage(f, setAddImgUrl, setAddImgPreview, setAddImgUploading);
                  }} />
              </div>

              <button type="submit" disabled={submittingAdd || addImgUploading}
                className="w-full py-4 rounded-2xl text-black font-black uppercase tracking-widest shadow-xl disabled:opacity-50 transition-all active:scale-95"
                style={{ backgroundColor: primaryColor }}>
                {submittingAdd ? 'Adding...' : 'Add Item'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ═══ EDIT ITEM MODAL ══════════════════════════════════ */}
      {showEditModal && editItem && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-[100] flex items-end sm:items-center justify-center p-0 sm:p-6">
          <div className="bg-neutral-950 w-full max-w-md rounded-t-[2.5rem] sm:rounded-[2.5rem] border border-white/10 shadow-2xl overflow-hidden max-h-[90vh] overflow-y-auto">
            <div className="p-6 pb-4 flex items-center justify-between sticky top-0 bg-neutral-950 z-10 border-b border-neutral-900">
              <h2 className="text-lg font-black uppercase italic tracking-tight">Edit Item</h2>
              <button onClick={() => setShowEditModal(false)} className="w-8 h-8 rounded-full bg-neutral-900 flex items-center justify-center text-neutral-400 hover:text-white">
                <X size={15} />
              </button>
            </div>

            <form onSubmit={handleEditItem} className="p-6 space-y-4">
              <div>
                <label className="block text-[10px] font-black uppercase tracking-widest text-neutral-500 mb-1.5">Item Name *</label>
                <input value={editName} onChange={e => setEditName(e.target.value)} required
                  className="w-full bg-neutral-900 border border-neutral-800 rounded-xl px-4 py-3 text-white text-sm focus:outline-none focus:border-pink-500" />
              </div>

              <div>
                <label className="block text-[10px] font-black uppercase tracking-widest text-neutral-500 mb-1.5">Description</label>
                <input value={editDesc} onChange={e => setEditDesc(e.target.value)}
                  className="w-full bg-neutral-900 border border-neutral-800 rounded-xl px-4 py-3 text-white text-sm focus:outline-none focus:border-pink-500" />
              </div>

              <div>
                <label className="block text-[10px] font-black uppercase tracking-widest text-neutral-500 mb-1.5">Price (₱) *</label>
                <input value={editPrice} onChange={e => setEditPrice(e.target.value)} required type="number" min="0" step="0.01"
                  className="w-full bg-neutral-900 border border-neutral-800 rounded-xl px-4 py-3 text-white text-sm focus:outline-none focus:border-pink-500" />
              </div>

              {/* Image upload */}
              <div>
                <label className="block text-[10px] font-black uppercase tracking-widest text-neutral-500 mb-1.5">Photo</label>
                <div
                  onClick={() => document.getElementById('edit-img-input')?.click()}
                  className="relative h-32 rounded-2xl border-2 border-dashed border-neutral-800 bg-neutral-900 flex items-center justify-center cursor-pointer hover:border-pink-500/40 overflow-hidden group"
                >
                  {editImgPreview ? (
                    <img src={editImgPreview} className="w-full h-full object-cover" />
                  ) : (
                    <div className="text-center text-neutral-600 group-hover:text-neutral-400 transition-colors">
                      <Camera size={24} className="mx-auto mb-1" />
                      <p className="text-[10px] font-black uppercase tracking-wider">Upload Photo</p>
                    </div>
                  )}
                  {editImgUploading && <div className="absolute inset-0 bg-black/70 flex items-center justify-center"><Loader2 className="animate-spin text-pink-500" /></div>}
                </div>
                <input id="edit-img-input" type="file" accept="image/*" className="hidden"
                  onChange={e => {
                    const f = e.target.files?.[0];
                    if (f) uploadMenuImage(f, setEditImgUrl, setEditImgPreview, setEditImgUploading);
                  }} />
              </div>

              <button type="submit" disabled={submittingEdit || editImgUploading}
                className="w-full py-4 rounded-2xl text-black font-black uppercase tracking-widest shadow-xl disabled:opacity-50 transition-all active:scale-95"
                style={{ backgroundColor: primaryColor }}>
                {submittingEdit ? 'Saving...' : 'Save Changes'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Hidden branding file inputs */}
      {isOwner && (
        <>
          <input type="file" ref={logoInputRef} className="hidden" accept="image/*" onChange={e => handleBrandingUpload(e, 'avatar')} />
          <input type="file" ref={coverInputRef} className="hidden" accept="image/*" onChange={e => handleBrandingUpload(e, 'cover')} />
        </>
      )}
    </div>
  );
}

// ────────────────────────────────────────────────────────────
export default function MenuPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="w-12 h-12 border-4 border-pink-500 border-t-transparent rounded-full animate-spin" />
      </div>
    }>
      <MenuContent />
    </Suspense>
  );
}
