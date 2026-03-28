'use client';

export const dynamic = 'force-dynamic';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import Link from 'next/link';
import { 
  Utensils, 
  ListFilter, 
  Table, 
  CheckCircle2, 
  Sparkles,
  ChefHat,
  UserCircle,
  CreditCard,
  ExternalLink,
  Copy,
  Check,
  Package,
  Plus,
  TrendingUp,
  Users,
  ShoppingBag,
  Clock,
  LayoutDashboard,
  Menu as MenuIcon,
  ChevronRight,
  Store,
  Info
} from 'lucide-react';

// Fallback copy for non-secure contexts
function copyToClipboard(text: string) {
  if (navigator.clipboard && window.isSecureContext) {
    return navigator.clipboard.writeText(text);
  } else {
    // Fallback using textarea
    const textArea = document.createElement("textarea");
    textArea.value = text;
    textArea.style.position = "fixed";
    textArea.style.left = "-9999px";
    textArea.style.top = "0";
    document.body.appendChild(textArea);
    textArea.focus();
    textArea.select();
    try {
      document.execCommand('copy');
    } catch (err) {
      console.error('Fallback copy failed', err);
    }
    document.body.removeChild(textArea);
    return Promise.resolve();
  }
}


export default function AdminDashboard() {
  const [stats, setStats] = useState({
    items: 0,
    types: 0,
    tables: 0,
    orders: 0,
  });


  const [cashiers, setCashiers] = useState<any[]>([]);
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    async function loadData() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: prof } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .maybeSingle();
      setProfile(prof || { ...user.user_metadata, id: user.id });

      const [items, types, tables, activeOrders, staff] = await Promise.all([
        supabase.from('menu_items').select('*', { count: 'exact', head: true }).eq('seller_id', user.id),
        supabase.from('categories').select('*', { count: 'exact', head: true }).eq('seller_id', user.id),
        supabase.from('restaurant_tables').select('*', { count: 'exact', head: true }).eq('seller_id', user.id),
        supabase.from('orders').select('*', { count: 'exact', head: true }).eq('seller_id', user.id).in('status', ['pending', 'preparing']),
        supabase.from('cashiers').select('*').eq('seller_id', user.id),
      ]);



      setStats({
        items: items.count || 0,
        types: types.count || 0,
        tables: tables.count || 0,
        orders: activeOrders.count || 0,
      });

      if (staff.data) setCashiers(staff.data);
      setLoading(false);
    }
    loadData();
  }, []);

  const cards = [
    {
      title: 'Menu Items',
      count: stats.items,
      icon: <Utensils className="text-pink-500" />,
      link: '/admin/menu',
      desc: 'Manage individual food and drinks',
      color: 'from-pink-500 to-red-500',
    },
    {
      title: 'Item Types',
      count: stats.types,
      icon: <ListFilter className="text-pink-500" />,
      link: '/admin/item-type',
      desc: 'Organize items by type',
      color: 'from-orange-500 to-pink-500',
    },

    {
      title: 'Tables',
      count: stats.tables,
      icon: <Table className="text-pink-500" />,
      link: '/admin/tables',
      desc: 'View QR codes',
      color: 'from-red-500 to-orange-500',
    },
    {
      title: 'Kitchen Queue',
      count: stats.orders,
      icon: <ChefHat className="text-pink-500" />,
      link: '/admin/kitchen',
      desc: 'Track and serve live orders',
      color: 'from-pink-500 to-orange-500',
    },
    {
      title: 'Manage Staff',
      count: cashiers.length,
      icon: <UserCircle className="text-pink-500" />,
      link: '/admin/cashiers',
      desc: 'Cashier accounts & sales tracking',
      color: 'from-pink-400 to-red-500',
    },
    {
      title: 'Online Payments',
      count: 'Active',
      icon: <CreditCard className="text-pink-500" />,
      link: '/admin/payments',
      desc: 'Connect your payment gateway for automated transactions',
      color: 'from-pink-500 to-orange-500',
    },
  ];




  if (loading) {
    return (
      <div className="flex justify-center items-center py-32">
        <div className="w-10 h-10 border-4 border-pink-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="pb-12">
      {/* Welcome Section */}
      <div className="mb-12">
        <h1 className="text-4xl font-black text-white mb-2">
          Welcome back, <span className="bg-gradient-to-r from-pink-400 to-red-500 bg-clip-text text-transparent">
            {profile?.first_name || 'Seller'}
          </span>
        </h1>
        <p className="text-neutral-400 text-lg">
          {profile?.restaurant_name ? profile.restaurant_name : 'Your restaurant dashboard'} is ready.
        </p>
      </div>

      {/* Store Front Card */}
      <div className="mb-12">
        <div className="bg-neutral-900 border border-neutral-800 rounded-[3rem] overflow-hidden relative shadow-2xl shadow-black">
          {/* Cover Photo Banner */}
          <div className="h-48 relative overflow-hidden">
            {profile?.cover_url ? (
              <img src={profile.cover_url} alt="Cover" className="w-full h-full object-cover opacity-60" />
            ) : (
              <div className="w-full h-full bg-gradient-to-r from-pink-500/20 to-orange-500/20" />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-neutral-900 via-neutral-900/40 to-transparent" />
          </div>

          <div className="px-8 pb-8 -mt-16 relative z-10">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
              <div className="flex items-end gap-6">
                {/* Profile Photo / Logo */}
                <div className="w-32 h-32 rounded-3xl bg-neutral-800 border-4 border-neutral-900 overflow-hidden shadow-2xl flex-shrink-0">
                  {profile?.avatar_url ? (
                    <img src={profile.avatar_url} alt="Logo" className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-4xl font-black text-neutral-700 bg-neutral-800 uppercase italic">
                      {profile?.restaurant_name?.[0] || 'O'}
                    </div>
                  )}
                </div>
                <div className="pb-2">
                  <h2 className="text-2xl font-black text-white italic tracking-tight uppercase">
                    {profile?.restaurant_name || 'My Store'}
                  </h2>
                  <p className="text-neutral-500 text-sm font-bold uppercase tracking-widest flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                    Digital Storefront Live
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-3">
                {profile && (
                  <>
                    <button 
                      onClick={() => {
                        const link = `${window.location.origin}/menu?seller=${profile.id || profile.sub}`;
                        copyToClipboard(link).then(() => {
                           setCopied(true);
                           setTimeout(() => setCopied(false), 2000);
                        });
                      }}
                      className="px-6 py-3 bg-neutral-800 hover:bg-neutral-700 text-white rounded-2xl font-bold text-sm transition-all flex items-center gap-2 border border-white/5 shadow-xl"
                    >
                      {copied ? <Check size={16} className="text-green-500" /> : <Copy size={16} />}
                      {copied ? 'Copied!' : 'Copy Store Link'}
                    </button>
                    <Link 
                      href={`/menu?seller=${profile.id || profile.sub}`}
                      target="_blank"
                      className="px-6 py-3 bg-gradient-to-r from-pink-500 to-red-600 hover:scale-105 text-white rounded-2xl font-black text-sm transition-all flex items-center gap-2 shadow-xl shadow-pink-500/20"
                    >
                      <ExternalLink size={16} />
                      View Public Menu
                    </Link>
                  </>
                )}
              </div>
            </div>

            <div className="mt-8 pt-8 border-t border-white/5 flex flex-col sm:flex-row items-center justify-between gap-4">
               <div className="flex items-center gap-4">
                  <div className="flex -space-x-3">
                    {[1,2,3].map(i => (
                      <div key={i} className="w-8 h-8 rounded-full bg-neutral-800 border-2 border-neutral-900 flex items-center justify-center text-[10px] font-bold">👤</div>
                    ))}
                    <div className="w-8 h-8 rounded-full bg-pink-500 border-2 border-neutral-900 flex items-center justify-center text-[10px] font-black text-white">+12</div>
                  </div>
                  <p className="text-xs text-neutral-500 font-bold uppercase tracking-wider">Active Visitors this hour</p>
               </div>
               <div className="text-right">
                  <p className="text-[10px] text-neutral-500 font-black uppercase tracking-[0.2em] mb-1">Store Performance</p>
                  <div className="flex items-center gap-1">
                    <div className="w-20 h-1.5 bg-neutral-800 rounded-full overflow-hidden">
                       <div className="w-3/4 h-full bg-gradient-to-r from-pink-500 to-red-500" />
                    </div>
                    <span className="text-xs font-black text-pink-500">75%</span>
                  </div>
               </div>
            </div>
          </div>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {cards.map((card) => (
          <Link key={card.title} href={card.link} className="group">
            <div className="bg-neutral-900 border border-neutral-800 rounded-[2.5rem] p-8 hover:border-pink-500/30 transition-all relative overflow-hidden h-full shadow-2xl shadow-black">
              {/* Background Accent */}
              <div className={`absolute top-0 right-0 w-32 h-32 bg-gradient-to-br ${card.color} opacity-5 blur-3xl`} />
              
              <div className="flex flex-col h-full">
                <div className="flex items-center justify-between mb-8">
                  <div className="w-14 h-14 bg-neutral-800 rounded-2xl flex items-center justify-center text-3xl group-hover:scale-110 transition-transform">
                    {card.icon}
                  </div>
                  <div className="text-4xl font-black text-white group-hover:text-pink-500 transition-colors">
                    {card.count}
                  </div>
                </div>

                <h3 className="text-xl font-bold text-white mb-2">{card.title}</h3>
                <p className="text-neutral-500 text-sm leading-relaxed mb-8 flex-1">
                  {card.desc}
                </p>

                <div className="flex items-center text-pink-500 text-xs font-black uppercase tracking-widest gap-2">
                  Navigate 
                  <span className="w-6 h-6 flex items-center justify-center rounded-full bg-pink-500/10 group-hover:bg-pink-500 group-hover:text-white transition-all">
                    →
                  </span>
                </div>
              </div>
            </div>
          </Link>
        ))}
      </div>

      {/* Quick Setup Guide */}
      <div className="mt-12 p-8 bg-neutral-900/50 border border-neutral-800 rounded-[2.5rem] relative overflow-hidden">
         <div className="absolute top-0 right-0 p-8 text-neutral-800 opacity-20">
           <Sparkles size={120} />
         </div>
         <div className="relative z-10">
           <h2 className="text-2xl font-bold text-white mb-4 flex items-center gap-3">
             <div className="w-10 h-10 flex items-center justify-center rounded-xl bg-pink-500/10 text-pink-500">
               <CheckCircle2 size={20} />
             </div>
             Getting Started
           </h2>
           <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mt-8">
             <div className="space-y-2">
               <p className="text-white font-bold text-sm">1. Set Up Item Types</p>
               <p className="text-neutral-500 text-xs leading-relaxed">Create item types like "Appetizers" or "Drinks" to organize your menu items efficiently.</p>
             </div>
             <div className="space-y-2">
               <p className="text-white font-bold text-sm">2. Add Menu Items</p>
               <p className="text-neutral-500 text-xs leading-relaxed">Add your food & drinks with high-quality photos to make them irresistible to customers.</p>
             </div>
             <div className="space-y-2">
               <p className="text-white font-bold text-sm">3. Manage Tables</p>
               <p className="text-neutral-500 text-xs leading-relaxed">View QR codes for each table. Your customers scan them to view the menu and order.</p>
             </div>
           </div>
         </div>
      </div>
    </div>
  );
}
