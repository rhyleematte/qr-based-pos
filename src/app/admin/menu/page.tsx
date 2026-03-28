'use client';

export const dynamic = 'force-dynamic';

import { useEffect, useRef, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { Separator } from '@/components/ui/separator';
import { Card, CardContent } from '@/components/ui/card';
import { Pencil, Trash2, Utensils, Search, Filter } from 'lucide-react';

interface MenuItem {
  id: string;
  category_id: string;
  name: string;
  description?: string;
  price: number;
  is_available: boolean;
  image_url?: string | null;
  is_add_on?: boolean;
  has_variants?: boolean;
}

interface Variant {
  id?: string;
  name: string;
  price: number;
}

interface Category {
  id: string;
  name: string;
}

// Defined OUTSIDE AdminMenu so React never remounts it unexpectedly
function ImageField({
  preview, setPreview, urlValue, setUrlValue, uploading, setUploading,
}: {
  preview: string; setPreview: (v: string) => void;
  urlValue: string; setUrlValue: (v: string) => void;
  uploading: boolean; setUploading: (v: boolean) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    const blobUrl = URL.createObjectURL(file);
    setPreview(blobUrl);
    setUploading(true);

    const ext = file.name.split('.').pop();
    const path = `menu/${Date.now()}-${Math.floor(Math.random() * 1000)}.${ext}`;

    const { data: uploadData, error } = await supabase.storage
      .from('images')
      .upload(path, file, { 
        contentType: file.type,
        upsert: true 
      });

    if (error) {
      setUploadError('Upload failed: ' + error.message);
      setUrlValue('');
    } else {
      const { data } = supabase.storage.from('images').getPublicUrl(path);
      let finalUrl = data.publicUrl;
      // Manually ensure /public/ is in the path
      if (finalUrl && !finalUrl.includes('/public/')) {
        finalUrl = finalUrl.replace('/storage/v1/object/', '/storage/v1/object/public/');
      }
      setUrlValue(finalUrl);
      setPreview(finalUrl);
    }
    setUploading(false);
  }

  return (
    <div className="space-y-3">
      <label className="block text-xs font-black text-neutral-500 uppercase tracking-[0.2em] mb-1">Menu Item Image</label>
      <div
        onClick={() => fileRef.current?.click()}
        className="relative w-full h-48 rounded-[2rem] border-2 border-dashed border-neutral-800 hover:border-pink-500/50 transition-all cursor-pointer overflow-hidden group flex flex-col items-center justify-center gap-3 bg-neutral-900/50"
      >
        {preview ? (
          <>
            <img src={preview} alt="Preview" className="absolute inset-0 w-full h-full object-cover transition-transform group-hover:scale-110" />
            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center backdrop-blur-sm">
                <p className="text-white text-[10px] font-black uppercase tracking-widest">📷 Change Photo</p>
            </div>
          </>
        ) : (
          <div className="flex flex-col items-center gap-2 text-neutral-600 group-hover:text-neutral-400 transition-colors">
            <span className="text-4xl opacity-50">🖼️</span>
            <p className="text-[10px] font-black uppercase tracking-[0.3em]">Click to Upload Photo</p>
          </div>
        )}
        
        {uploading && (
          <div className="absolute inset-0 bg-black/80 flex flex-col items-center justify-center gap-4 z-10 backdrop-blur-md">
            <div className="w-10 h-10 border-4 border-pink-500 border-t-transparent rounded-full animate-spin" />
            <p className="text-pink-500 text-[10px] font-black uppercase tracking-[0.3em]">Uploading...</p>
          </div>
        )}
      </div>
      <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleFile} />
      
      {uploadError && (
        <p className="text-[10px] font-bold text-red-400 bg-red-500/10 border border-red-500/20 rounded-xl px-4 py-2 mt-2">
          ⚠️ {uploadError}
        </p>
      )}
      
      {urlValue && !uploading && !uploadError && (
        <div className="flex items-center gap-2 text-[10px] font-black text-green-500 uppercase tracking-widest bg-green-500/10 border border-green-500/20 rounded-xl px-4 py-2 mt-2">
          <span>✅ Ready to Save</span>
        </div>
      )}
    </div>
  );
}

export default function AdminMenu() {
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Add modal
  const [showAdd, setShowAdd] = useState(false);
  const [addName, setAddName] = useState('');
  const [addDesc, setAddDesc] = useState('');
  const [addPrice, setAddPrice] = useState('');
  const [addCatId, setAddCatId] = useState('');
  const [addImgUrl, setAddImgUrl] = useState('');
  const [addImgPreview, setAddImgPreview] = useState('');
  const [addUploading, setAddUploading] = useState(false);
  const [addIsAddOn, setAddIsAddOn] = useState(false);
  const [addHasVariants, setAddHasVariants] = useState(false);
  const [addVariants, setAddVariants] = useState<Variant[]>([]);

  // Edit modal
  const [showEdit, setShowEdit] = useState(false);
  const [editItem, setEditItem] = useState<MenuItem | null>(null);
  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editPrice, setEditPrice] = useState('');
  const [editCatId, setEditCatId] = useState('');
  const [editImgUrl, setEditImgUrl] = useState('');
  const [editImgPreview, setEditImgPreview] = useState('');
  const [editUploading, setEditUploading] = useState(false);
  const [editIsAddOn, setEditIsAddOn] = useState(false);
  const [editHasVariants, setEditHasVariants] = useState(false);
  const [editVariants, setEditVariants] = useState<Variant[]>([]);
  
  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [activeCatId, setActiveCatId] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all'); // all, regular, addon, variant

  useEffect(() => { fetchData(); }, []);

  async function fetchData() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const [menuRes, catRes, varRes] = await Promise.all([
      supabase.from('menu_items').select('*').eq('seller_id', user.id).order('created_at', { ascending: false }),
      supabase.from('categories').select('*').eq('seller_id', user.id),
      supabase.from('menu_item_variants').select('menu_item_id'),
    ]);
    
    if (menuRes.data) {
      const items = menuRes.data as MenuItem[];
      if (varRes.data) {
        const variantItemIds = new Set(varRes.data.map((v: any) => v.menu_item_id));
        items.forEach(item => {
          item.has_variants = variantItemIds.has(item.id);
        });
      }
      setMenuItems(items);
    }
    
    if (catRes.data) {
      setCategories(catRes.data);
      if (catRes.data.length > 0 && !addCatId) setAddCatId(catRes.data[0].id);
    }
    setLoading(false);
  }

  function openAdd() {
    setAddName(''); setAddDesc(''); setAddPrice('');
    setAddImgUrl(''); setAddImgPreview('');
    setAddIsAddOn(false); setAddHasVariants(false); setAddVariants([]);
    if (categories.length > 0) setAddCatId(categories[0].id);
    setShowAdd(true);
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (addUploading) return;

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    setSaveError(null);
    setSubmitting(true);
    
    const { data: newItem, error } = await supabase.from('menu_items').insert([{
      name: addName,
      description: addDesc,
      price: parseFloat(addPrice) || 0,
      category_id: addCatId,
      image_url: addImgUrl || null,
      is_add_on: addIsAddOn,
      seller_id: user.id
    }]).select().single();

    if (error) {
      setSaveError('Save failed: ' + error.message);
    } else if (addHasVariants && addVariants.length > 0) {
      const variantsToInsert = addVariants.map(v => ({
        menu_item_id: newItem.id,
        name: v.name,
        price: v.price
      }));
      await supabase.from('menu_item_variants').insert(variantsToInsert);
      setShowAdd(false); 
      fetchData();
    } else {
      setShowAdd(false); 
      fetchData();
    }
    setSubmitting(false);
  }

  async function openEdit(item: MenuItem) {
    setEditItem(item);
    setEditName(item.name);
    setEditDesc(item.description || '');
    setEditPrice(String(item.price));
    setEditCatId(item.category_id);
    setEditImgUrl(item.image_url || '');
    setEditImgPreview(item.image_url || '');
    setEditIsAddOn(item.is_add_on || false);
    
    const { data: vData } = await supabase
      .from('menu_item_variants')
      .select('*')
      .eq('menu_item_id', item.id);
    
    if (vData && vData.length > 0) {
      setEditVariants(vData);
      setEditHasVariants(true);
    } else {
      setEditVariants([]);
      setEditHasVariants(false);
    }
    
    setShowEdit(true);
  }

  async function handleEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editItem || editUploading) return;
    setSaveError(null);
    setSubmitting(true);

    const { error } = await supabase.from('menu_items').update({
      name: editName,
      description: editDesc,
      price: parseFloat(editPrice) || 0,
      category_id: editCatId,
      image_url: editImgUrl || null,
      is_add_on: editIsAddOn,
    }).eq('id', editItem.id);

    if (error) {
      setSaveError('Save failed: ' + error.message);
    } else {
      await supabase.from('menu_item_variants').delete().eq('menu_item_id', editItem.id);
      if (editHasVariants && editVariants.length > 0) {
        const variantsToInsert = editVariants.map(v => ({
          menu_item_id: editItem.id,
          name: v.name,
          price: v.price
        }));
        await supabase.from('menu_item_variants').insert(variantsToInsert);
      }
      setShowEdit(false); 
      fetchData();
    }
    setSubmitting(false);
  }

  async function toggleAvailability(id: string, current: boolean) {
    await supabase.from('menu_items').update({ is_available: !current }).eq('id', id);
    fetchData();
  }

  async function deleteItem(id: string) {
    await supabase.from('menu_items').delete().eq('id', id);
    fetchData();
  }

  const filteredItems = menuItems.filter(item => {
    const matchesSearch = item.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
                          (item.description?.toLowerCase().includes(searchTerm.toLowerCase()));
    const matchesCat = activeCatId === 'all' || item.category_id === activeCatId;
    const matchesType = typeFilter === 'all' || 
                        (typeFilter === 'addon' && item.is_add_on) ||
                        (typeFilter === 'variant' && item.has_variants) ||
                        (typeFilter === 'regular' && !item.is_add_on && !item.has_variants);
    return matchesSearch && matchesCat && matchesType;
  });

  const modalWrap = "fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4";
  const modalBox = "bg-neutral-950 border border-white/5 rounded-[3rem] w-full max-w-xl shadow-2xl flex flex-col max-h-[95vh] overflow-hidden";
  const inputCls = "w-full bg-neutral-900 border border-neutral-700 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-pink-500 transition-colors";
  const labelCls = "block text-xs font-medium text-neutral-400 mb-2 uppercase tracking-wider";

  return (
    <div className="pb-8">
      {/* Header */}
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-pink-500">Menu Items</h1>
          <p className="text-neutral-400 mt-1">Manage your menu items and availability</p>
        </div>
        <button onClick={openAdd}
          className="flex items-center gap-2 px-5 py-3 bg-gradient-to-r from-pink-500 to-red-500 hover:from-pink-600 hover:to-red-600 text-white font-bold rounded-xl shadow-lg shadow-pink-500/20 transition-all active:scale-95">
          <Utensils size={18} /> Add Item
        </button>
      </div>

      {/* Filter Bar */}
      <div className="mb-6 flex flex-col md:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-neutral-500" size={18} />
          <input 
            type="text" 
            placeholder="Search items..." 
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            className="w-full bg-neutral-900 border border-neutral-800 rounded-2xl pl-11 pr-4 py-3.5 text-white focus:outline-none focus:border-pink-500/50 transition-all text-sm"
          />
        </div>
        <div className="relative min-w-[160px]">
          <Filter className="absolute left-4 top-1/2 -translate-y-1/2 text-neutral-500" size={16} />
          <select 
            value={typeFilter}
            onChange={e => setTypeFilter(e.target.value)}
            className="w-full bg-neutral-900 border border-neutral-800 rounded-2xl pl-11 pr-10 py-3.5 text-white focus:outline-none focus:border-pink-500/50 appearance-none transition-all text-sm cursor-pointer"
          >
            <option value="all">All Types</option>
            <option value="regular">Main Items</option>
            <option value="addon">Add-ons Only</option>
            <option value="variant">With Variants</option>
          </select>
          <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-neutral-600 text-[10px]">▼</div>
        </div>

        <div className="relative min-w-[180px]">
          <Filter className="absolute left-4 top-1/2 -translate-y-1/2 text-neutral-500" size={16} />
          <select 
            value={activeCatId}
            onChange={e => setActiveCatId(e.target.value)}
            className="w-full bg-neutral-900 border border-neutral-800 rounded-2xl pl-11 pr-10 py-3.5 text-white focus:outline-none focus:border-pink-500/50 appearance-none transition-all text-sm cursor-pointer"
          >
            <option value="all">All Categories</option>
            {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-neutral-600 text-[10px]">▼</div>
        </div>
      </div>

      <h2 className="text-sm font-bold text-neutral-500 uppercase tracking-widest mb-4">Items</h2>

      {/* List */}
      {loading ? (
        <div className="flex justify-center py-24">
          <div className="w-8 h-8 border-4 border-pink-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="text-center py-24 rounded-[2.5rem] border border-dashed border-neutral-800 bg-neutral-900/20">
          <div className="w-16 h-16 bg-neutral-800 rounded-2xl flex items-center justify-center mx-auto mb-4 text-neutral-600">
            {searchTerm ? <Search size={32} /> : <Utensils size={32} />}
          </div>
          <p className="text-neutral-500 font-medium">
            {searchTerm ? `No results for "${searchTerm}"` : 'No items found'}
          </p>
          <button 
            onClick={() => { setSearchTerm(''); setActiveCatId('all'); }}
            className="text-pink-500 text-xs mt-2 hover:underline"
          >
            Clear all filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
          {filteredItems.map((item) => (
            <Card key={item.id} className="group relative overflow-hidden border-neutral-800 bg-neutral-900/40 hover:border-pink-500/30 transition-all duration-300 shadow-lg">
              <CardContent className="p-0">
                <div className="aspect-square relative flex items-center justify-center overflow-hidden bg-neutral-800">
                  {item.image_url ? (
                    <img src={item.image_url} alt={item.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                  ) : (
                    <Utensils size={40} className="text-neutral-700" />
                  )}
                  
                  {/* Overlay Actions */}
                  <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-3">
                    <div className="flex gap-2">
                      <button onClick={() => openEdit(item)} className="w-10 h-10 flex items-center justify-center rounded-xl bg-green-500 hover:bg-green-600 text-white shadow-lg transition-all active:scale-90" title="Edit">
                        <Pencil size={18} />
                      </button>
                      <button onClick={() => deleteItem(item.id)} className="w-10 h-10 flex items-center justify-center rounded-xl bg-red-500 hover:bg-red-600 text-white shadow-lg transition-all active:scale-90" title="Delete">
                        <Trash2 size={18} />
                      </button>
                    </div>
                    <button
                      onClick={() => toggleAvailability(item.id, item.is_available)}
                      className={`px-3 py-1.5 rounded-full text-[10px] font-bold tracking-tight border ${
                        item.is_available 
                          ? 'bg-green-500/20 text-green-400 border-green-500/20' 
                          : 'bg-neutral-800 text-neutral-500 border-neutral-700'
                      }`}
                    >
                      {item.is_available ? 'AVAILABLE' : 'OFF'}
                    </button>
                  </div>

                  {/* Price Tag */}
                  <div className="absolute top-3 right-3 px-2 py-1 bg-black/80 backdrop-blur-md rounded-lg border border-white/10 shadow-xl">
                    <p className="text-[11px] font-black text-white">₱{item.price.toFixed(2)}</p>
                  </div>
                </div>
                
                <div className="p-4 text-center space-y-2">
                  <div className="flex flex-wrap items-center justify-center gap-1 min-h-[16px]">
                    {item.is_add_on && (
                      <span className="text-[7px] font-black bg-orange-500/10 text-orange-500 border border-orange-500/20 px-1.5 py-0.5 rounded uppercase tracking-tighter">Add-on</span>
                    )}
                    {item.has_variants && (
                      <span className="text-[7px] font-black bg-pink-500/10 text-pink-500 border border-pink-500/20 px-1.5 py-0.5 rounded uppercase tracking-tighter">Variants</span>
                    )}
                  </div>
                  <h3 className="font-bold text-white text-sm truncate uppercase tracking-tight leading-tight">{item.name}</h3>
                  <p className="text-[10px] text-pink-500/60 font-black uppercase tracking-[0.2em] mt-1">
                    {categories.find(c => c.id === item.category_id)?.name || 'GENERAL'}
                  </p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* ── ADD MODAL ─────────────────────── */}
      {showAdd && (
        <div className={modalWrap} onClick={e => { if (e.target === e.currentTarget) setShowAdd(false); }}>
          <div className={modalBox}>
            <div className="flex items-center justify-between p-8 border-b border-neutral-900 bg-neutral-950 rounded-t-[3rem] shrink-0">
              <h2 className="text-2xl font-black text-white uppercase italic tracking-tighter">Add New Item</h2>
              <button onClick={() => setShowAdd(false)} className="w-10 h-10 flex items-center justify-center rounded-full bg-neutral-900 hover:bg-neutral-800 text-neutral-400 hover:text-white transition-all">✕</button>
            </div>
            
            <form onSubmit={handleAdd} className="flex flex-col flex-1 overflow-hidden">
              <div className="p-8 space-y-6 overflow-y-auto flex-1 custom-scrollbar">
                {saveError && <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-2xl flex items-center gap-3 mb-2">
                  <span className="text-red-500">⚠️</span>
                  <p className="text-xs text-red-500 font-bold uppercase tracking-wide">{saveError}</p>
                </div>}

                <div><label className={labelCls}>Item Name *</label>
                  <input type="text" value={addName} onChange={e => setAddName(e.target.value)} className={inputCls} placeholder="e.g., Wagyu Burger" required /></div>
                
                <div><label className={labelCls}>Description</label>
                  <textarea value={addDesc} onChange={e => setAddDesc(e.target.value)} className={inputCls + " h-24 resize-none"} placeholder="Describe your delicious item..." /></div>
                
                <ImageField preview={addImgPreview} setPreview={setAddImgPreview} urlValue={addImgUrl} setUrlValue={setAddImgUrl} uploading={addUploading} setUploading={setAddUploading} />
                
                <div className="grid grid-cols-2 gap-6">
                  <div className="flex items-center gap-2 pt-2">
                    <input type="checkbox" checked={addIsAddOn} onChange={e => setAddIsAddOn(e.target.checked)} className="w-4 h-4 accent-pink-500" />
                    <label className="text-xs font-bold text-neutral-400 uppercase tracking-widest">Mark as Add-on</label>
                  </div>
                  <div className="flex items-center gap-2 pt-2">
                    <input type="checkbox" checked={addHasVariants} onChange={e => setAddHasVariants(e.target.checked)} className="w-4 h-4 accent-pink-500" />
                    <label className="text-xs font-bold text-neutral-400 uppercase tracking-widest">Has Variants</label>
                  </div>
                </div>

                {addHasVariants && (
                  <div className="space-y-4 p-4 bg-neutral-900/50 rounded-2xl border border-neutral-800">
                    <div className="flex items-center justify-between">
                      <h3 className="text-[10px] font-black text-pink-500 uppercase tracking-widest">Item Variants</h3>
                      <button type="button" onClick={() => setAddVariants([...addVariants, { name: '', price: 0 }])} className="text-[10px] font-bold text-white bg-pink-500 px-2 py-1 rounded-lg">+ Add Variant</button>
                    </div>
                    {addVariants.map((v, idx) => (
                      <div key={idx} className="flex gap-2">
                        <input type="text" placeholder="Name (e.g. 12 inch)" value={v.name} onChange={e => {
                          const newV = [...addVariants];
                          newV[idx].name = e.target.value;
                          setAddVariants(newV);
                        }} className={inputCls + " text-xs"} />
                        <input type="number" placeholder="Price" value={v.price || ''} onChange={e => {
                          const newV = [...addVariants];
                          newV[idx].price = parseFloat(e.target.value) || 0;
                          setAddVariants(newV);
                        }} className={inputCls + " text-xs w-24"} />
                        <button type="button" onClick={() => setAddVariants(addVariants.filter((_, i) => i !== idx))} className="text-neutral-500 hover:text-red-500">✕</button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="p-8 border-t border-neutral-900 shrink-0">
                <button type="submit" disabled={submitting || addUploading}
                  className="w-full py-5 bg-gradient-to-r from-pink-500 to-red-600 hover:from-pink-600 hover:to-red-700 disabled:opacity-50 text-white font-black rounded-2xl shadow-xl shadow-pink-500/20 transition-all active:scale-95 text-xs uppercase tracking-widest">
                  {addUploading ? 'Uploading image...' : submitting ? 'Adding Item...' : 'Add Item'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── EDIT MODAL ─────────────────────── */}
      {showEdit && editItem && (
        <div className={modalWrap} onClick={e => { if (e.target === e.currentTarget) setShowEdit(false); }}>
          <div className={modalBox}>
            <div className="flex items-center justify-between p-8 border-b border-neutral-900 bg-neutral-950 rounded-t-[3rem] shrink-0">
              <h2 className="text-2xl font-black text-white uppercase italic tracking-tighter">Edit Item</h2>
              <button onClick={() => setShowEdit(false)} className="w-10 h-10 flex items-center justify-center rounded-full bg-neutral-900 hover:bg-neutral-800 text-neutral-400 hover:text-white transition-all">✕</button>
            </div>
            
            <form onSubmit={handleEdit} className="flex flex-col flex-1 overflow-hidden">
              <div className="p-8 space-y-6 overflow-y-auto flex-1 custom-scrollbar">
                {saveError && <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-2xl flex items-center gap-3 mb-2">
                  <span className="text-red-500">⚠️</span>
                  <p className="text-xs text-red-500 font-bold uppercase tracking-wide">{saveError}</p>
                </div>}

                <div><label className={labelCls}>Item Name *</label>
                  <input type="text" value={editName} onChange={e => setEditName(e.target.value)} className={inputCls} placeholder="e.g., Wagyu Burger" required /></div>
                
                <div><label className={labelCls}>Description</label>
                  <textarea value={editDesc} onChange={e => setEditDesc(e.target.value)} className={inputCls + " h-24 resize-none"} placeholder="Describe your delicious item..." /></div>
                
                <ImageField preview={editImgPreview} setPreview={setEditImgPreview} urlValue={editImgUrl} setUrlValue={setEditImgUrl} uploading={editUploading} setUploading={setEditUploading} />
                
                <div className="grid grid-cols-2 gap-6">
                  <div><label className={labelCls}>Item Type</label>
                    <select value={editCatId} onChange={e => setEditCatId(e.target.value)} className={inputCls}>
                      {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select></div>
                  <div><label className={labelCls}>Price (₱)</label>
                    <input type="number" step="0.01" value={editPrice} onChange={e => setEditPrice(e.target.value)} className={inputCls} placeholder="0.00" required /></div>
                </div>

                <div className="grid grid-cols-2 gap-6">
                  <div className="flex items-center gap-2 pt-2">
                    <input type="checkbox" checked={editIsAddOn} onChange={e => setEditIsAddOn(e.target.checked)} className="w-4 h-4 accent-pink-500" />
                    <label className="text-xs font-bold text-neutral-400 uppercase tracking-widest">Mark as Add-on</label>
                  </div>
                  <div className="flex items-center gap-2 pt-2">
                    <input type="checkbox" checked={editHasVariants} onChange={e => setEditHasVariants(e.target.checked)} className="w-4 h-4 accent-pink-500" />
                    <label className="text-xs font-bold text-neutral-400 uppercase tracking-widest">Has Variants</label>
                  </div>
                </div>

                {editHasVariants && (
                  <div className="space-y-4 p-4 bg-neutral-900/50 rounded-2xl border border-neutral-800">
                    <div className="flex items-center justify-between">
                      <h3 className="text-[10px] font-black text-pink-500 uppercase tracking-widest">Item Variants</h3>
                      <button type="button" onClick={() => setEditVariants([...editVariants, { name: '', price: 0 }])} className="text-[10px] font-bold text-white bg-pink-500 px-2 py-1 rounded-lg">+ Add Variant</button>
                    </div>
                    {editVariants.map((v, idx) => (
                      <div key={idx} className="flex gap-2">
                        <input type="text" placeholder="Name (e.g. 12 inch)" value={v.name} onChange={e => {
                          const newV = [...editVariants];
                          newV[idx].name = e.target.value;
                          setEditVariants(newV);
                        }} className={inputCls + " text-xs"} />
                        <input type="number" placeholder="Price" value={v.price || ''} onChange={e => {
                          const newV = [...editVariants];
                          newV[idx].price = parseFloat(e.target.value) || 0;
                          setEditVariants(newV);
                        }} className={inputCls + " text-xs w-24"} />
                        <button type="button" onClick={() => setEditVariants(editVariants.filter((_, i) => i !== idx))} className="text-neutral-500 hover:text-red-500">✕</button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="p-8 border-t border-neutral-900 shrink-0">
                <button type="submit" disabled={submitting || editUploading}
                  className="w-full py-5 bg-gradient-to-r from-pink-500 to-red-600 hover:from-pink-600 hover:to-red-700 disabled:opacity-50 text-white font-black rounded-2xl shadow-xl shadow-pink-500/20 transition-all active:scale-95 text-xs uppercase tracking-widest">
                  {editUploading ? 'Uploading image...' : submitting ? 'Saving Changes...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
