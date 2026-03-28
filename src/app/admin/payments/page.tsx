'use client';

export const dynamic = 'force-dynamic';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { CreditCard, Info, ShieldCheck, ArrowLeft, Plus, Trash2, CheckCircle2, Circle, Eye, EyeOff, X } from 'lucide-react';
import Link from 'next/link';

interface PaymentConfig {
  id: string;
  name: string;
  provider: string;
  public_key: string;
  secret_key: string;
  is_live: boolean;
  gcash_enabled: boolean;
  maya_enabled: boolean;
  grabpay_enabled: boolean;
  visa_enabled: boolean;
  instapay_enabled: boolean;
  bank_transfer_enabled: boolean;
  created_at: string;
}

export default function PaymentSettings() {
  const [configs, setConfigs] = useState<PaymentConfig[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showKeys, setShowKeys] = useState<Record<string, boolean>>({});

  // Form fields
  const [name, setName] = useState('');
  const [provider, setProvider] = useState('paymongo');
  const [publicKey, setPublicKey] = useState('');
  const [secretKey, setSecretKey] = useState('');
  
  // Method Toggles
  const [gcashEnabled, setGcashEnabled] = useState(true);
  const [mayaEnabled, setMayaEnabled] = useState(true);
  const [grabpayEnabled, setGrabpayEnabled] = useState(true);
  const [visaEnabled, setVisaEnabled] = useState(false);
  const [instapayEnabled, setInstapayEnabled] = useState(false);
  const [bankTransferEnabled, setBankTransferEnabled] = useState(false);

  useEffect(() => {
    fetchConfigs();
  }, []);

  async function fetchConfigs() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { data } = await supabase
      .from('payment_configs')
      .select('*')
      .eq('seller_id', user.id)
      .order('is_live', { ascending: false })
      .order('created_at', { ascending: false });


    if (data) setConfigs(data);
    setLoading(false);
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { error } = await supabase
      .from('payment_configs')
      .insert([{
        seller_id: user.id,
        name: name.trim(),
        provider: provider,
        public_key: publicKey.trim(),
        secret_key: secretKey.trim(),
        is_live: configs.length === 0, // Make first one live by default
        gcash_enabled: gcashEnabled,
        maya_enabled: mayaEnabled,
        grabpay_enabled: grabpayEnabled,
        visa_enabled: visaEnabled,
        instapay_enabled: instapayEnabled,
        bank_transfer_enabled: bankTransferEnabled
      }]);

    if (!error) {
      setName('');
      setProvider('paymongo');
      setPublicKey('');
      setSecretKey('');
      setShowModal(false);
      fetchConfigs();
    }
    setSaving(false);
  }

  async function toggleLive(id: string) {
    // First, set all to false
    await supabase.from('payment_configs').update({ is_live: false }).eq('is_live', true);
    // Then set this one to true
    const { error } = await supabase.from('payment_configs').update({ is_live: true }).eq('id', id);
    if (!error) fetchConfigs();
  }

  async function toggleMethod(id: string, method: string, currentValue: boolean) {
    const { error } = await supabase
      .from('payment_configs')
      .update({ [method]: !currentValue })
      .eq('id', id);
    
    if (!error) {
      setConfigs(prev => prev.map(c => c.id === id ? { ...c, [method]: !currentValue } : c));
    }
  }

  async function deleteConfig(id: string) {
    if (!confirm('Are you sure you want to delete this payment entry?')) return;
    const { error } = await supabase.from('payment_configs').delete().eq('id', id);
    if (!error) fetchConfigs();
  }

  const toggleKeyVisibility = (id: string) => {
    setShowKeys(prev => ({ ...prev, [id]: !prev[id] }));
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center py-32">
        <div className="w-10 h-10 border-4 border-pink-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto pb-12 px-4">
      {/* Header */}
      <div className="mb-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <Link href="/admin" className="text-pink-500 flex items-center gap-2 text-sm font-bold hover:underline mb-2">
            <ArrowLeft size={16} /> Dashboard
          </Link>
          <h1 className="text-3xl font-black text-white">Online Payments</h1>
          <p className="text-neutral-400 mt-1">Manage multiple payment gateways and keys</p>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-pink-500 to-red-500 hover:from-pink-600 hover:to-red-600 text-white font-bold rounded-xl shadow-lg shadow-pink-500/20 transition-all active:scale-95"
        >
          <Plus size={18} /> Add Payment Entry
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Entries List */}
        <div className="lg:col-span-2 space-y-4">
          {configs.length === 0 ? (
            <div className="bg-neutral-900 border border-dashed border-neutral-800 rounded-[2.5rem] p-12 text-center">
              <div className="w-16 h-16 bg-neutral-800 rounded-2xl flex items-center justify-center mx-auto mb-4 text-neutral-600">
                <CreditCard size={32} />
              </div>
              <h3 className="text-white font-bold text-lg mb-1">No payment entries yet</h3>
              <p className="text-neutral-500 text-sm mb-6">Add your first payment gateway to start accepting online orders.</p>
              <button
                onClick={() => setShowModal(true)}
                className="text-pink-500 font-bold hover:underline py-2"
              >
                + Create Entry
              </button>
            </div>
          ) : (
            configs.map((config) => (
              <div 
                key={config.id}
                className={`group bg-neutral-900 border transition-all relative overflow-hidden rounded-[2rem] p-6 ${
                  config.is_live 
                    ? 'border-pink-500 bg-pink-500/5 shadow-2xl shadow-pink-500/10' 
                    : 'border-neutral-800 hover:border-neutral-700'
                }`}
              >
                <div className="flex items-start justify-between mb-6">
                  <div className="flex items-center gap-4">
                    <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${
                      config.is_live ? 'bg-pink-500 text-white shadow-lg' : 'bg-neutral-800 text-neutral-500'
                    }`}>
                      <CreditCard size={20} />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-xl font-bold text-white uppercase tracking-tight">{config.name}</h3>
                        {config.provider && <span className="px-2 py-0.5 rounded border border-pink-500/20 bg-pink-500/10 text-[10px] uppercase text-pink-400 font-black tracking-widest leading-none">{config.provider}</span>}
                      </div>
                      <div className="flex items-center gap-2 mt-1">
                        {config.is_live ? (
                          <span className="flex items-center gap-1.5 px-2 py-0.5 bg-green-500/10 text-green-400 text-[10px] font-black uppercase rounded-full border border-green-500/20">
                            <CheckCircle2 size={10} /> Live / Active
                          </span>
                        ) : (
                          <button 
                            onClick={(e) => { e.stopPropagation(); toggleLive(config.id); }}
                            className="flex items-center gap-1.5 px-2 py-0.5 bg-neutral-800 text-neutral-500 hover:text-white transition-colors text-[10px] font-black uppercase rounded-full border border-neutral-700 hover:border-pink-500/40"
                          >
                            <Circle size={10} /> Set as Live
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                  <button 
                    onClick={() => deleteConfig(config.id)}
                    className="w-8 h-8 flex items-center justify-center rounded-xl bg-neutral-800/50 text-neutral-600 hover:bg-red-500/10 hover:text-red-500 transition-all opacity-0 group-hover:opacity-100"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>

                <div className="space-y-3 bg-black/20 p-4 rounded-2xl border border-white/5">
                  <div className="flex items-center justify-between group/key">
                    <label className="text-[10px] font-black text-neutral-600 uppercase tracking-widest">Public Key</label>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs text-neutral-400">
                        {showKeys[config.id] ? config.public_key : '••••••••••••••••••••'}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between group/key">
                    <label className="text-[10px] font-black text-neutral-600 uppercase tracking-widest">Secret Key</label>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs text-neutral-400">
                        {showKeys[config.id] ? config.secret_key : '••••••••••••••••••••'}
                      </span>
                    </div>
                  </div>
                  <div className="mt-2 text-right">
                    <button 
                      onClick={() => toggleKeyVisibility(config.id)}
                      className="text-[10px] text-neutral-600 hover:text-white flex items-center gap-1.5 ml-auto font-bold uppercase"
                    >
                      {showKeys[config.id] ? <><EyeOff size={11} /> Hide Keys</> : <><Eye size={11} /> View Keys</>}
                    </button>
                  </div>
                </div>

                {/* Method Toggles */}
                <div className="mt-6 pt-6 border-t border-white/5">
                  <label className="text-[10px] font-black text-neutral-500 uppercase tracking-[0.2em] mb-4 block">Enabled Methods</label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {[
                      { id: 'gcash_enabled', label: 'GCash', color: 'blue' },
                      { id: 'maya_enabled', label: 'Maya', color: 'green' },
                      { id: 'grabpay_enabled', label: 'GrabPay', color: 'purple' },
                      { id: 'visa_enabled', label: 'Visa / Card', color: 'pink' },
                      { id: 'instapay_enabled', label: 'InstaPay', color: 'orange' },
                      { id: 'bank_transfer_enabled', label: 'Bank Transfer', color: 'neutral' },
                    ].map((method) => {
                      const isEnabled = (config as any)[method.id];
                      return (
                        <button
                          key={method.id}
                          onClick={() => toggleMethod(config.id, method.id, isEnabled)}
                          className={`flex items-center justify-between px-3 py-2.5 rounded-xl border transition-all text-[10px] font-black uppercase tracking-tight ${
                            isEnabled 
                              ? 'bg-white/5 border-white/20 text-white shadow-lg' 
                              : 'bg-transparent border-white/5 text-neutral-600 grayscale opacity-50'
                          }`}
                        >
                          {method.label}
                          <div className={`w-1.5 h-1.5 rounded-full ${isEnabled ? 'bg-green-500 animate-pulse' : 'bg-neutral-800'}`} />
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Info Area */}
        <div className="space-y-6">
          <div className="bg-neutral-900 border border-neutral-800 rounded-3xl p-6">
            <h3 className="text-white font-bold flex items-center gap-2 mb-4">
              <Info size={18} className="text-pink-500" />
              Gateway Management
            </h3>
            <p className="text-neutral-400 text-sm leading-relaxed mb-4">
              Toggle between different providers or testing/live environments by choosing which one is <strong>Live</strong>.
            </p>
            <div className="p-3 bg-pink-500/5 border border-pink-500/10 rounded-xl">
              <p className="text-[10px] text-pink-400 leading-relaxed font-medium italic">
                💡 Only one gateway can be "Live" at a time.
              </p>
            </div>
          </div>

          <div className="bg-neutral-900 border border-neutral-800 rounded-3xl p-6 relative overflow-hidden">
             <ShieldCheck size={100} className="absolute -bottom-8 -right-8 text-neutral-800/20" />
            <h3 className="text-white font-bold flex items-center gap-2 mb-4">
              <ShieldCheck size={18} className="text-green-500" />
              Privacy Shield
            </h3>
            <p className="text-neutral-500 text-xs leading-relaxed">
              All keys are entered via secure password fields. On this overview, they are masked by default to prevent unauthorized viewing or copy-pasting.
            </p>
          </div>
        </div>
      </div>

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-neutral-950 border border-pink-500/20 rounded-[2.5rem] w-full max-w-md shadow-2xl relative animate-in zoom-in duration-300">
            <button 
              onClick={() => setShowModal(false)}
              className="absolute top-6 right-6 text-neutral-500 hover:text-white transition-colors"
            >
              <X size={20} />
            </button>

            <div className="p-10">
              <h2 className="text-2xl font-black text-white mb-6">New Payment Entry</h2>
              <form onSubmit={handleAdd} className="space-y-5">
                <div>
                  <label className="block text-[10px] font-black text-neutral-500 uppercase tracking-widest mb-2">GateWay Name</label>
                  <input
                    type="text"
                    value={name}
                    onChange={e => setName(e.target.value)}
                    className="w-full bg-neutral-900 border border-neutral-800 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-pink-500 transition-all"
                    placeholder="e.g. My Primary Gateway"
                    required
                    autoFocus
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-black text-neutral-500 uppercase tracking-widest mb-2">Platform / Provider</label>
                  <select
                    value={provider}
                    onChange={e => setProvider(e.target.value)}
                    className="w-full bg-neutral-900 border border-neutral-800 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-pink-500 transition-all font-bold"
                  >
                    <option value="paymongo">PayMongo</option>
                    <option value="xendit">Xendit</option>
                    <option value="other">Other / Custom</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-black text-neutral-500 uppercase tracking-widest mb-2">Public Key</label>
                  <input
                    type="password"
                    value={publicKey}
                    onChange={e => setPublicKey(e.target.value)}
                    className="w-full bg-neutral-900 border border-neutral-800 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-pink-500 transition-all font-mono"
                    placeholder="••••••••••••"
                    required
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-black text-neutral-500 uppercase tracking-widest mb-2">Secret Key</label>
                  <input
                    type="password"
                    value={secretKey}
                    onChange={e => setSecretKey(e.target.value)}
                    className="w-full bg-neutral-900 border border-neutral-800 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-pink-500 transition-all font-mono"
                    placeholder="••••••••••••"
                    required
                  />
                </div>

                {/* Initial Method Toggles */}
                <div className="pt-4 border-t border-white/5">
                   <label className="block text-[10px] font-black text-neutral-500 uppercase tracking-widest mb-4">Initially Enabled Methods</label>
                   <div className="grid grid-cols-2 gap-2">
                      {[
                        { id: 'gcash', label: 'GCash', state: gcashEnabled, setter: setGcashEnabled },
                        { id: 'maya', label: 'Maya', state: mayaEnabled, setter: setMayaEnabled },
                        { id: 'grabpay', label: 'GrabPay', state: grabpayEnabled, setter: setGrabpayEnabled },
                        { id: 'visa', label: 'Visa / Card', state: visaEnabled, setter: setVisaEnabled },
                        { id: 'instapay', label: 'InstaPay', state: instapayEnabled, setter: setInstapayEnabled },
                        { id: 'bank', label: 'Bank Transfer', state: bankTransferEnabled, setter: setBankTransferEnabled },
                      ].map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => m.setter(!m.state)}
                          className={`px-3 py-2 rounded-xl border text-[10px] font-black uppercase transition-all flex items-center justify-between ${
                            m.state ? 'bg-white/10 border-white/20 text-white' : 'bg-transparent border-white/5 text-neutral-600'
                          }`}
                        >
                          {m.label}
                          <div className={`w-1 h-1 rounded-full ${m.state ? 'bg-green-500' : 'bg-neutral-800'}`} />
                        </button>
                      ))}
                   </div>
                </div>

                <div className="pt-4">
                  <button
                    type="submit"
                    disabled={saving}
                    className="w-full py-4 bg-gradient-to-r from-pink-500 to-red-500 hover:from-pink-600 hover:to-red-600 text-white font-bold rounded-xl shadow-lg transition-all active:scale-95 disabled:opacity-50"
                  >
                    {saving ? 'Creating...' : 'Register Payment Entry'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
