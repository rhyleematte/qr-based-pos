"use client"

import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { supabase } from "@/lib/supabase"
import { 
  LayoutDashboard, 
  ListPlus, 
  UtensilsCrossed, 
  Table2, 
  ChefHat,
  User, 
  UserCircle,
  LogOut
} from "lucide-react"


export function UserNav() {
  const router = useRouter()
  const [fullName, setFullName] = useState<string | null>(null)
  const [restaurantName, setRestaurantName] = useState<string | null>(null)
  const [email, setEmail] = useState<string | null>(null)
  const [initials, setInitials] = useState("S")

  useEffect(() => {
    async function loadSession() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      setEmail(user.email ?? null)

      // First try auth metadata (set during signup) as immediate fallback
      const meta = user.user_metadata
      const metaFirst = meta?.first_name ?? ""
      const metaLast = meta?.last_name ?? ""
      const metaFull = [metaFirst, metaLast].filter(Boolean).join(" ")
      const emailPrefix = (user.email ?? "").split("@")[0]

      // Set immediately from metadata so it never shows "Seller"
      if (metaFull) {
        setFullName(metaFull)
        setRestaurantName(meta?.restaurant_name ?? null)
        setInitials((metaFirst[0] ?? "").toUpperCase() + (metaLast[0] ?? "").toUpperCase() || emailPrefix[0]?.toUpperCase() || "S")
      } else {
        setFullName(emailPrefix)
        setInitials(emailPrefix[0]?.toUpperCase() || "S")
      }

      // Then try to get richer data from profiles table
      const { data: profile } = await supabase
        .from("profiles")
        .select("first_name, last_name, restaurant_name")
        .eq("id", user.id)
        .maybeSingle()

      if (profile) {
        const first = profile.first_name ?? metaFirst
        const last = profile.last_name ?? metaLast
        const name = [first, last].filter(Boolean).join(" ")
        setFullName(name || emailPrefix)
        setRestaurantName(profile.restaurant_name ?? meta?.restaurant_name ?? null)
        setInitials((first[0] ?? "").toUpperCase() + (last[0] ?? "").toUpperCase() || emailPrefix[0]?.toUpperCase() || "S")
      }
    }
    loadSession()
  }, [])

  const handleSignOut = async () => {
    await supabase.auth.signOut()
    router.push("/")
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="relative h-10 w-10 rounded-full p-0">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-pink-500 to-red-600 text-white font-bold text-sm shadow-lg shadow-pink-500/30 ring-2 ring-pink-500/20">
            {initials}
          </div>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        className="w-72 bg-neutral-950 border border-pink-500/20 shadow-2xl shadow-pink-500/10 rounded-2xl p-1"
        align="end"
        forceMount
      >
        {/* User Info Header */}
        <div className="px-3 py-3 bg-gradient-to-br from-pink-600/20 to-red-600/10 rounded-xl mb-1 border border-pink-500/10">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-pink-500 to-red-600 text-white font-black text-base shadow-md">
              {initials}
            </div>
            <div className="min-w-0">
              {restaurantName && (
                <p className="text-[10px] font-bold text-pink-400 uppercase tracking-widest truncate">{restaurantName}</p>
              )}
              <p className="text-sm font-semibold text-white truncate">{fullName ?? "Seller"}</p>
              <p className="text-xs text-neutral-500 truncate">{email ?? "—"}</p>
            </div>
          </div>
        </div>

        <DropdownMenuSeparator className="bg-pink-500/10 my-1" />

        <DropdownMenuGroup className="space-y-0.5">
          <Link href="/admin">
            <DropdownMenuItem className="cursor-pointer rounded-lg text-neutral-300 hover:text-white hover:bg-pink-500/10 focus:bg-pink-500/10 px-3 py-2 text-sm gap-2">
              <LayoutDashboard size={14} className="text-pink-400" /> Dashboard
            </DropdownMenuItem>
          </Link>
          <Link href="/admin/item-type">
            <DropdownMenuItem className="cursor-pointer rounded-lg text-neutral-300 hover:text-white hover:bg-pink-500/10 focus:bg-pink-500/10 px-3 py-2 text-sm gap-2">
              <ListPlus size={14} className="text-pink-400" /> Item Type
            </DropdownMenuItem>
          </Link>
          <Link href="/admin/menu">
            <DropdownMenuItem className="cursor-pointer rounded-lg text-neutral-300 hover:text-white hover:bg-pink-500/10 focus:bg-pink-500/10 px-3 py-2 text-sm gap-2">
              <UtensilsCrossed size={14} className="text-pink-400" /> Menu Items
            </DropdownMenuItem>
          </Link>

          <Link href="/admin/kitchen">
            <DropdownMenuItem className="cursor-pointer rounded-lg text-neutral-300 hover:text-white hover:bg-pink-500/10 focus:bg-pink-500/10 px-3 py-2 text-sm gap-2">
              <ChefHat size={14} className="text-pink-400" /> Kitchen Queue
            </DropdownMenuItem>
          </Link>
          <Link href="/admin/tables">
            <DropdownMenuItem className="cursor-pointer rounded-lg text-neutral-300 hover:text-white hover:bg-pink-500/10 focus:bg-pink-500/10 px-3 py-2 text-sm gap-2">
              <Table2 size={14} className="text-pink-400" /> Tables
            </DropdownMenuItem>
          </Link>
          <Link href="/admin/cashiers">
            <DropdownMenuItem className="cursor-pointer rounded-lg text-neutral-300 hover:text-white hover:bg-pink-500/10 focus:bg-pink-500/10 px-3 py-2 text-sm gap-2">
              <UserCircle size={14} className="text-pink-400" /> Manage Staff
            </DropdownMenuItem>
          </Link>
        </DropdownMenuGroup>

        <DropdownMenuSeparator className="bg-pink-500/10 my-1" />

        <Link href="/admin/profile">
          <DropdownMenuItem className="cursor-pointer rounded-lg text-neutral-300 hover:text-white hover:bg-pink-500/10 focus:bg-pink-500/10 px-3 py-2 text-sm gap-2">
            <User size={14} className="text-pink-400" /> Profile
          </DropdownMenuItem>
        </Link>

        <DropdownMenuSeparator className="bg-pink-500/10 my-1" />

        <DropdownMenuItem
          className="cursor-pointer rounded-lg text-red-400 hover:text-red-300 hover:bg-red-500/10 focus:bg-red-500/10 px-3 py-2 text-sm font-semibold gap-2"
          onClick={handleSignOut}
        >
          <LogOut size={14} /> Log out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
