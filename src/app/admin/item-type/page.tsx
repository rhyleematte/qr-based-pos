'use client';

export const dynamic = 'force-dynamic';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { Separator } from '@/components/ui/separator';
import { Pencil, Trash2, ListFilter } from 'lucide-react';

interface ItemType {
  id: string;
  name: string;
}

export default function AdminCategories() {
  const [itemTypes, setItemTypes] = useState<ItemType[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Add modal
  const [showAdd, setShowAdd] = useState(false);
  const [addName, setAddName] = useState('');
  
  // Edit modal
  const [showEdit, setShowEdit] = useState(false);
  const [editItem, setEditItem] = useState<ItemType | null>(null);
  const [editName, setEditName] = useState('');
  
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => { fetchItemTypes(); }, []);

  async function fetchItemTypes() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { data } = await supabase
      .from('categories')
      .select('*')
      .eq('seller_id', user.id)
      .order('created_at', { ascending: true });
    
    if (data) setItemTypes(data);
    setLoading(false);
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    setSubmitting(true);
    const { error } = await supabase.from('categories').insert([{ 
      name: addName,
      seller_id: user.id 
    }]);
    if (!error) {
      setAddName('');
      setShowAdd(false);
      fetchItemTypes();
    }
    setSubmitting(false);
  }

  async function handleEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editItem) return;
    setSubmitting(true);
    const { error } = await supabase.from('categories').update({ name: editName }).eq('id', editItem.id);
    if (!error) {
      setShowEdit(false);
      fetchItemTypes();
    }
    setSubmitting(false);
  }

  async function deleteItemType(id: string) {
    await supabase.from('categories').delete().eq('id', id);
    fetchItemTypes();
  }

  function openEdit(cat: ItemType) {
    setEditItem(cat);
    setEditName(cat.name);
    setShowEdit(true);
  }

  return (
    <div className="pb-8">
      {/* Header */}
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-pink-500">Item Types</h1>
          <p className="text-neutral-400 mt-1">Manage your menu item types</p>
        </div>
        <button
          onClick={() => { setAddName(''); setShowAdd(true); }}
          className="flex items-center gap-2 px-5 py-3 bg-gradient-to-r from-pink-500 to-red-500 hover:from-pink-600 hover:to-red-600 text-white font-bold rounded-xl shadow-lg shadow-pink-500/20 transition-all active:scale-95"
        >
          <span className="text-lg">+</span> Add Item Type
        </button>
      </div>

      <h2 className="text-sm font-bold text-neutral-500 uppercase tracking-widest mb-4">Types</h2>

      {/* List */}
      {loading ? (
        <div className="flex justify-center py-24">
          <div className="w-8 h-8 border-4 border-pink-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : itemTypes.length === 0 ? (
        <div className="text-center py-24 rounded-[2.5rem] border border-dashed border-neutral-800 bg-neutral-900/20">
          <div className="w-16 h-16 bg-neutral-800 rounded-2xl flex items-center justify-center mx-auto mb-4 text-neutral-600">
            <ListFilter size={32} />
          </div>
          <p className="text-neutral-500 font-medium">No item types yet</p>
        </div>
      ) : (
        <div className="bg-neutral-900/50 border border-neutral-800 rounded-3xl p-6 shadow-xl backdrop-blur-sm">
          <div className="flex flex-col gap-3">
            {itemTypes.map((cat, i) => (
              <div key={cat.id}>
                <dl className="flex items-center justify-between py-1 group">
                  <dt>
                    <h3 className="font-bold text-white text-base">{cat.name}</h3>
                  </dt>
                  <dd className="flex items-center gap-2">
                    <button
                      onClick={() => openEdit(cat)}
                      className="w-9 h-9 flex items-center justify-center rounded-xl bg-neutral-800 hover:bg-green-500 hover:text-white text-neutral-400 transition-all border border-neutral-700 hover:border-green-400"
                      title="Edit"
                    >
                      <Pencil size={16} strokeWidth={2.5} />
                    </button>
                    <button
                      onClick={() => deleteItemType(cat.id)}
                      className="w-9 h-9 flex items-center justify-center rounded-xl bg-neutral-800 hover:bg-red-500 hover:text-white text-neutral-400 transition-all border border-neutral-700 hover:border-red-400"
                      title="Delete"
                    >
                      <Trash2 size={16} strokeWidth={2.5} />
                    </button>
                  </dd>
                </dl>
                {i < itemTypes.length - 1 && <Separator className="mt-3 bg-neutral-800/50" />}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Add Modal */}
      {showAdd && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={e => { if (e.target === e.currentTarget) setShowAdd(false); }}>
          <div className="bg-neutral-950 border border-pink-500/20 rounded-3xl w-full max-w-md shadow-2xl">
            <div className="flex items-center justify-between p-6 border-b border-neutral-800">
              <h2 className="text-lg font-bold text-white">Add Item Type</h2>
              <button onClick={() => setShowAdd(false)} className="w-8 h-8 flex items-center justify-center rounded-full bg-neutral-800 hover:bg-neutral-700 text-neutral-400 hover:text-white transition-all">✕</button>
            </div>
            <form onSubmit={handleAdd} className="p-6 space-y-4">
              <div><label className="block text-xs font-medium text-neutral-400 mb-2 uppercase tracking-wider">Type Name *</label>
                <input type="text" value={addName} onChange={e => setAddName(e.target.value)} className="w-full bg-neutral-900 border border-neutral-700 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-pink-500" placeholder="e.g., Appetizers" required autoFocus /></div>
              <button type="submit" disabled={submitting} className="w-full py-4 bg-gradient-to-r from-pink-500 to-red-500 text-white font-bold rounded-xl shadow-lg transition-all active:scale-95">{submitting ? 'Creating...' : 'Create Item Type'}</button>
            </form>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {showEdit && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={e => { if (e.target === e.currentTarget) setShowEdit(false); }}>
          <div className="bg-neutral-950 border border-pink-500/20 rounded-3xl w-full max-w-md shadow-2xl">
            <div className="flex items-center justify-between p-6 border-b border-neutral-800">
              <h2 className="text-lg font-bold text-white">Edit Item Type</h2>
              <button onClick={() => setShowEdit(false)} className="w-8 h-8 flex items-center justify-center rounded-full bg-neutral-800 hover:bg-neutral-700 text-neutral-400 hover:text-white transition-all">✕</button>
            </div>
            <form onSubmit={handleEdit} className="p-6 space-y-4">
              <div><label className="block text-xs font-medium text-neutral-400 mb-2 uppercase tracking-wider">Type Name *</label>
                <input type="text" value={editName} onChange={e => setEditName(e.target.value)} className="w-full bg-neutral-900 border border-neutral-700 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-pink-500" placeholder="e.g., Appetizers" required autoFocus /></div>
              <button type="submit" disabled={submitting} className="w-full py-4 bg-gradient-to-r from-pink-500 to-red-500 text-white font-bold rounded-xl shadow-lg transition-all active:scale-95">{submitting ? 'Saving...' : 'Save Changes'}</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
