import { UserNav } from "@/components/admin/user-nav"
import Link from "next/link"

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="min-h-screen bg-black text-white">
      <header className="fixed top-0 left-0 right-0 z-50 border-b border-pink-500/10 bg-black/60 backdrop-blur-md">
        <div className="container mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-8">
            <Link href="/admin" className="text-xl font-bold bg-gradient-to-r from-pink-400 to-red-500 bg-clip-text text-transparent italic">
              Seller Portal
            </Link>

          </div>
          <UserNav />
        </div>
      </header>
      <main className="pt-20 px-4">
        <div className="container mx-auto">
          {children}
        </div>
      </main>
    </div>
  )
}
