'use client';

export const dynamic = 'force-dynamic';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { QRCodeSVG } from 'qrcode.react';
import { Table, Plus, Smartphone, Globe, Info, Settings2, Printer, CheckSquare, Square, Zap, RefreshCw } from 'lucide-react';


interface RestaurantTable {
  id: string;
  table_number: string;
  qr_code_id: string;
  url_type: 'local' | 'online';
}

export default function AdminTables() {
  const [tables, setTables] = useState<RestaurantTable[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [tableNumber, setTableNumber] = useState('');
  const [qrCodeId, setQrCodeId] = useState('');
  const [urlType, setUrlType] = useState<'local' | 'online'>('online');
  const [selectedTables, setSelectedTables] = useState<Set<string>>(new Set());
  const [printing, setPrinting] = useState(false);
  const [filter, setFilter] = useState<'all' | 'local' | 'online'>('all');

  const [localBaseUrl, setLocalBaseUrl] = useState('http://192.168.1.6:3000');
  const [onlineBaseUrl, setOnlineBaseUrl] = useState('https://qr-based-pos.vercel.app');
  const [showSettings, setShowSettings] = useState(false);

  useEffect(() => {
    fetchTables();
    const local = localStorage.getItem('qr_local_url');
    const online = localStorage.getItem('qr_online_url');
    if (local) setLocalBaseUrl(local);
    if (online) setOnlineBaseUrl(online);
  }, []);

  function saveLocalUrl(url: string) {
    setLocalBaseUrl(url);
    localStorage.setItem('qr_local_url', url);
  }

  function saveOnlineUrl(url: string) {
    setOnlineBaseUrl(url);
    localStorage.setItem('qr_online_url', url);
  }

  async function autoDetectIp() {
    try {
      const res = await fetch('/api/get-local-ip');
      const data = await res.json();
      if (data.ip && data.ip !== '127.0.0.1') {
        const newUrl = `http://${data.ip}:3000`;
        saveLocalUrl(newUrl);
      }
    } catch (err) {
      console.error('Failed to detect local IP:', err);
    }
  }


  async function fetchTables() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { data } = await supabase
      .from('restaurant_tables')
      .select('*')
      .eq('seller_id', user.id)
      .order('table_number', { ascending: true });
    
    if (data) setTables(data);
    setLoading(false);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    const sanitizedTableNumber = tableNumber.trim().replace(/\s+/g, '_');
    const { error } = await supabase.from('restaurant_tables').insert([
      { 
        table_number: tableNumber, 
        qr_code_id: qrCodeId || `T${sanitizedTableNumber}-${Math.random().toString(36).substr(2, 6).toUpperCase()}`,
        url_type: urlType
      }
    ]);
    if (!error) {
      setTableNumber('');
      setQrCodeId('');
      setUrlType('online');
      setShowModal(false);
      fetchTables();
    }
    setSubmitting(false);
  }

  async function deleteTable(id: string) {
    const { error } = await supabase.from('restaurant_tables').delete().eq('id', id);
    if (!error) fetchTables();
  }

  const toggleTable = (id: string) => {
    const next = new Set(selectedTables);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedTables(next);
  };

  const selectAll = () => {
    if (selectedTables.size === tables.length) {
      setSelectedTables(new Set());
    } else {
      setSelectedTables(new Set(tables.map(t => t.id)));
    }
  };

  const handlePrint = () => {
    if (selectedTables.size === 0) return;
    setPrinting(true);
    setTimeout(() => {
      window.print();
      setPrinting(false);
    }, 100);
  };



  return (
    <div className="pb-8">
      {/* Print Overlay Styles */}
      <style jsx global>{`
        @media print {
          body * {
            visibility: hidden;
          }
          .print-container, .print-container * {
            visibility: visible;
          }
          .print-container {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
            display: grid !important;
            grid-template-cols: repeat(2, 1fr) !important;
            gap: 20px !important;
            background: white !important;
          }
          .qr-card-print {
            border: 1px solid #eee !important;
            break-inside: avoid;
            display: flex !important;
            flex-direction: column;
            align-items: center;
            padding: 20px !important;
            background: white !important;
            color: black !important;
          }
          .no-print {
            display: none !important;
          }
        }
      `}</style>

      {/* Header */}
      <div className="mb-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h1 className="text-3xl font-bold text-pink-500">Tables & QR Codes</h1>
          <p className="text-neutral-400 mt-1">Manage your restaurant tables and scannable links</p>
        </div>
        
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowSettings(!showSettings)}
            className={`flex items-center gap-2 px-4 py-3 rounded-xl font-bold transition-all border ${
              showSettings 
                ? 'bg-pink-500/20 text-pink-400 border-pink-500/30' 
                : 'bg-neutral-800 text-neutral-400 border-neutral-700 hover:bg-neutral-700'
            }`}
          >
            <Settings2 size={18} /> Settings
          </button>
          <button
            onClick={selectAll}
            className={`flex items-center gap-2 px-4 py-3 rounded-xl font-bold transition-all border ${
              selectedTables.size === tables.length && tables.length > 0
                ? 'bg-pink-500/20 text-pink-400 border-pink-500/30' 
                : 'bg-neutral-800 text-neutral-400 border-neutral-700 hover:bg-neutral-700'
            }`}
          >
            {selectedTables.size === tables.length ? <CheckSquare size={18} /> : <Square size={18} />} 
            {selectedTables.size === tables.length ? 'Deselect All' : 'Select All'}
          </button>

          {selectedTables.size > 0 && (
            <button
              onClick={handlePrint}
              className="flex items-center gap-2 px-6 py-3 bg-white text-black font-black rounded-xl hover:bg-neutral-200 transition-all shadow-xl animate-in zoom-in duration-200"
            >
              <Printer size={18} /> Print ({selectedTables.size})
            </button>
          )}

          <button
            onClick={() => { setTableNumber(''); setQrCodeId(''); setShowModal(true); }}
            className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-pink-500 to-red-500 hover:from-pink-600 hover:to-red-600 text-white font-bold rounded-xl shadow-lg shadow-pink-500/20 transition-all active:scale-95"
          >
            <Plus size={18} /> Add Table
          </button>
        </div>
      </div>

      {/* Settings Bar */}
      {showSettings && (
        <div className="mb-8 p-6 bg-neutral-900 border border-neutral-800 rounded-3xl shadow-xl animate-in slide-in-from-top duration-300">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="space-y-4">
              <h3 className="text-sm font-bold text-white uppercase tracking-widest flex items-center gap-2">
                <Globe size={16} className="text-pink-500" /> QR Base URLs
              </h3>
              
              <div className="space-y-4">
                <div className="relative group">
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[10px] text-white font-black uppercase tracking-widest flex items-center gap-1.5">
                      <Zap size={10} className="text-yellow-500" /> Local Network Link
                    </label>
                    <span className="text-[8px] bg-neutral-800 text-neutral-500 px-1.5 py-0.5 rounded font-bold">STAFF / TESTING</span>
                  </div>
                  <div className="flex gap-2">
                    <input 
                      type="text" 
                      value={localBaseUrl}
                      onChange={e => saveLocalUrl(e.target.value)}
                      className="flex-1 bg-neutral-950 border border-neutral-800 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-pink-500 transition-all text-sm"
                      placeholder="http://ipv4-address:3000"
                    />
                    <button
                      onClick={autoDetectIp}
                      className="px-4 bg-neutral-800 hover:bg-neutral-700 text-neutral-400 hover:text-white rounded-xl transition-all border border-neutral-700 group flex items-center gap-2"
                      title="Auto-detect Local IP"
                    >
                      <RefreshCw size={16} className="group-active:rotate-180 transition-transform duration-500" />
                      <span className="text-[10px] font-bold uppercase whitespace-nowrap">Auto Connect</span>
                    </button>
                  </div>

                  <p className="text-[9px] text-neutral-500 mt-1.5 flex items-center gap-1">
                    <Info size={10} /> Use your computer's local IP (e.g. 192.168.x.x) to test with phones on the same Wi-Fi.
                  </p>
                </div>

                <div className="relative group">
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[10px] text-white font-black uppercase tracking-widest flex items-center gap-1.5">
                      <Globe size={10} className="text-blue-500" /> Production / Online Link
                    </label>
                    <span className="text-[8px] bg-pink-500/20 text-pink-400 px-1.5 py-0.5 rounded font-bold">PUBLIC CUSTOMERS</span>
                  </div>
                  <input 
                    type="text" 
                    value={onlineBaseUrl}
                    onChange={e => saveOnlineUrl(e.target.value)}
                    className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-pink-500 transition-all text-sm"
                    placeholder="https://your-domain.vercel.app"
                  />
                  <p className="text-[9px] text-neutral-500 mt-1.5 flex items-center gap-1">
                    <Info size={10} /> Use your Vercel URL (https://qr-based-pos.vercel.app) for your actual customers.
                  </p>
                </div>
              </div>
            </div>
            
            <div className="p-4 bg-neutral-950 border border-neutral-800 rounded-2xl flex items-start gap-4 h-fit">
              <div className="w-10 h-10 rounded-full bg-pink-500/10 flex items-center justify-center shrink-0">
                <Info size={18} className="text-pink-500" />
              </div>
              <div>
                <h4 className="text-xs font-bold text-white uppercase mb-1">Dual Environment</h4>
                <p className="text-xs text-neutral-500 leading-normal">
                  You can now manage both local and online table links simultaneously. Use <strong>Local</strong> for internal testing and <strong>Online</strong> for customer-facing deployment.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="flex items-center justify-between mb-6">
        <h2 className="text-sm font-bold text-neutral-500 uppercase tracking-widest">Active Tables</h2>
        
        <div className="flex p-1 bg-neutral-900 border border-neutral-800 rounded-lg">
          {(['all', 'local', 'online'] as const).map((t) => (
            <button
              key={t}
              onClick={() => setFilter(t)}
              className={`px-4 py-1.5 rounded-md text-[10px] font-black uppercase tracking-wider transition-all ${
                filter === t 
                  ? 'bg-pink-500 text-white shadow-lg' 
                  : 'text-neutral-500 hover:text-neutral-300'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {/* Grid */}
      {loading ? (
        <div className="flex justify-center py-24">
          <div className="w-8 h-8 border-4 border-pink-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : tables.length === 0 ? (
        <div className="text-center py-24 rounded-[2.5rem] border border-dashed border-neutral-800 bg-neutral-900/20">
          <div className="w-16 h-16 bg-neutral-800 rounded-2xl flex items-center justify-center mx-auto mb-4 text-neutral-600">
            <Table size={32} />
          </div>
          <p className="text-neutral-500 font-medium">No tables configured yet</p>
          <p className="text-neutral-600 text-sm mt-1">Click "Add Table" to generate your first QR code</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {tables
            .filter(t => filter === 'all' || t.url_type === filter)
            .map((table) => {
              const tableBaseUrl = table.url_type === 'local' ? localBaseUrl : onlineBaseUrl;
              return (
              <div
                key={table.id}
                className={`bg-neutral-900 border transition-all group overflow-hidden relative rounded-3xl p-6 ${
                  selectedTables.has(table.id) 
                    ? 'border-pink-500 bg-pink-500/5 shadow-lg shadow-pink-500/10' 
                    : 'border-neutral-800 hover:border-neutral-700'
                }`}
              >
                {/* Type Badge */}
                <div className={`absolute top-0 right-12 px-3 py-1 rounded-bl-xl text-[8px] font-black uppercase tracking-widest ${
                  table.url_type === 'local' ? 'bg-blue-500/10 text-blue-400' : 'bg-pink-500/10 text-pink-400'
                }`}>
                  {table.url_type}
                </div>

                {/* Checkbox and Header */}
                <div className="flex items-start justify-between mb-6">
                  <div className="flex items-center gap-4">
                    <button 
                      onClick={() => toggleTable(table.id)}
                      className={`w-6 h-6 rounded-lg border-2 flex items-center justify-center transition-all ${
                        selectedTables.has(table.id) 
                          ? 'bg-pink-500 border-pink-500 text-white' 
                          : 'border-neutral-700 hover:border-pink-500/50'
                      }`}
                    >
                      {selectedTables.has(table.id) && <CheckSquare size={14} />}
                    </button>
                    <div>
                      <h3 className="text-2xl font-black text-white">Table {table.table_number}</h3>
                      <p className="text-[10px] text-neutral-600 font-mono mt-0.5">ID: {table.qr_code_id}</p>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => deleteTable(table.id)}
                      className="w-8 h-8 flex items-center justify-center rounded-full bg-neutral-800 text-neutral-500 hover:bg-red-500 hover:text-white transition-all text-xs"
                      title="Delete Table"
                    >
                      ✕
                    </button>
                  </div>
                </div>

              {/* QR Code Container */}
              <div className="flex flex-col items-center">
                  <div className="bg-white p-4 rounded-3xl shadow-2xl group-hover:scale-105 transition-transform duration-500">
                    <QRCodeSVG 
                      value={`${tableBaseUrl}/menu/${table.qr_code_id}`} 
                      size={140}
                      level="H"
                      includeMargin={false}
                    />
                  </div>
                  <div className="mt-4 flex flex-col gap-2">
                    <a 
                      href={`${tableBaseUrl}/menu/${table.qr_code_id}`} 
                      target="_blank"
                      className="text-[10px] font-bold text-neutral-500 hover:text-pink-500 hover:underline transition-all text-center break-all max-w-[180px]"
                    >
                      {tableBaseUrl}/menu/{table.qr_code_id} ↗
                    </a>
                  </div>
              </div>

              {/* Background Glow */}
              <div className="absolute -bottom-10 -right-10 w-32 h-32 bg-pink-500/5 blur-3xl rounded-full" />
              </div>
              );
            })}
        </div>
      )}

      {/* Hidden Print Container */}
      <div className="hidden print-container">
        {tables
          .filter(t => selectedTables.has(t.id))
          .map(table => {
            const tableBaseUrl = table.url_type === 'local' ? localBaseUrl : onlineBaseUrl;
            return (
            <div key={table.id} className="qr-card-print">
              <h2 style={{ fontSize: '24px', fontWeight: '900', marginBottom: '10px' }}>TABLE {table.table_number} ({table.url_type.toUpperCase()})</h2>
              <div style={{ background: 'white', padding: '10px' }}>
                <QRCodeSVG 
                  value={`${tableBaseUrl}/menu/${table.qr_code_id}`} 
                  size={200}
                  level="H"
                />
              </div>
              <p style={{ fontSize: '12px', marginTop: '15px', color: '#666', wordBreak: 'break-all', textAlign: 'center' }}>
                {tableBaseUrl}/menu/{table.qr_code_id}
              </p>
              <p style={{ fontSize: '10px', marginTop: '5px', fontWeight: 'bold', color: '#999', letterSpacing: '2px' }}>
                SCAN TO ORDER
              </p>
            </div>
            );
          })}
      </div>

      {/* Modal */}
      {showModal && (
        <div
          className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          onClick={e => { if (e.target === e.currentTarget) setShowModal(false); }}
        >
          <div className="bg-neutral-950 border border-pink-500/20 rounded-3xl w-full max-w-md shadow-2xl shadow-pink-500/10">
            <div className="flex items-center justify-between p-6 border-b border-neutral-800">
              <h2 className="text-lg font-bold text-white">Add New Table</h2>
              <button
                onClick={() => setShowModal(false)}
                className="w-8 h-8 flex items-center justify-center rounded-full bg-neutral-800 hover:bg-neutral-700 text-neutral-400 hover:text-white transition-all"
              >✕</button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-5">
              <div>
                <label className="block text-xs font-medium text-neutral-400 mb-2 uppercase tracking-wider">Table Number *</label>
                <input
                  type="text"
                  value={tableNumber}
                  onChange={e => setTableNumber(e.target.value)}
                  className="w-full bg-neutral-900 border border-neutral-700 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-pink-500 transition-colors"
                  placeholder="e.g., 1, 2, B1"
                  required
                  autoFocus
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-400 mb-2 uppercase tracking-wider">URL Type</label>
                <div className="grid grid-cols-2 gap-3">
                  {(['online', 'local'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setUrlType(t)}
                      className={`py-3 rounded-xl border-2 text-xs font-bold uppercase tracking-widest transition-all ${
                        urlType === t 
                          ? 'border-pink-500 bg-pink-500/10 text-pink-400' 
                          : 'border-neutral-800 bg-neutral-900 text-neutral-500 hover:border-neutral-700'
                      }`}
                    >
                      {t} Link
                    </button>
                  ))}
                </div>
                <p className="text-[10px] text-neutral-500 mt-2">
                  {urlType === 'local' 
                    ? 'Target: http://192.168.1.6:3000...' 
                    : 'Target: https://qr-based-pos.vercel.app...'}
                </p>
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-400 mb-2 uppercase tracking-wider">QR Code ID (Optional)</label>
                <input
                  type="text"
                  value={qrCodeId}
                  onChange={e => setQrCodeId(e.target.value)}
                  className="w-full bg-neutral-900 border border-neutral-700 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-pink-500 transition-colors"
                  placeholder="Auto-generated if left blank"
                />
              </div>
              
              <div className="p-3 bg-pink-500/5 border border-pink-500/10 rounded-xl">
                <p className="text-[10px] text-pink-400 leading-relaxed font-medium">
                  💡 After adding, you can scan the QR code to test the customer menu for this specific table.
                </p>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-4 bg-gradient-to-r from-pink-500 to-red-500 hover:from-pink-600 hover:to-red-600 disabled:opacity-50 text-white font-bold rounded-xl shadow-lg transition-all active:scale-95"
              >
                {submitting ? 'Creating...' : 'Generate Table QR'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
