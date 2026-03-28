import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function HomePage() {
  return (
    <div className="min-h-screen bg-neutral-900 flex flex-col items-center justify-center text-white px-4 font-sans text-center">
      <div className="max-w-3xl">
        <h1 className="text-6xl font-black mb-6 bg-gradient-to-r from-orange-400 via-pink-500 to-red-500 bg-clip-text text-transparent">
          QR-Powered Dining
        </h1>
        <p className="text-xl text-neutral-400 mb-12 leading-relaxed max-w-xl mx-auto">
          Scan, Browse, and Order. A seamless experience for modern restaurants.
        </p>
        
        <div className="flex justify-center">
          <div className="max-w-md w-full p-8 bg-neutral-800/50 backdrop-blur-lg rounded-3xl border border-neutral-700/50 hover:bg-neutral-800/80 transition-all group flex flex-col items-center text-center shadow-2xl">
            <Link href="/login" className="w-full">
              <div className="w-16 h-16 bg-gradient-to-br from-orange-400 to-red-600 text-white rounded-2xl flex items-center justify-center text-3xl mb-8 mx-auto group-hover:scale-110 transition-transform shadow-lg">
                📊
              </div>
              <h3 className="text-2xl font-black uppercase italic tracking-tighter mb-4">Seller Control Center</h3>
              <p className="text-neutral-400 text-sm mb-8 leading-relaxed">
                Manage your menu, track real-time orders, and grow your restaurant with our powerful multi-tenant portal.
              </p>
            </Link>
            <div className="w-full space-y-3">
              <Link href="/login" className="block w-full">
                <Button className="w-full h-14 bg-orange-500 hover:bg-orange-600 text-white font-bold rounded-xl shadow-lg transition-all active:scale-95 text-lg">
                  Sign In to Portal
                </Button>
              </Link>
              <Link href="/signup" className="block w-full">
                <Button variant="outline" className="w-full h-14 border-neutral-700 text-neutral-400 hover:bg-neutral-800 hover:text-white rounded-xl transition-all font-bold">
                  Sign Up as Seller
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
