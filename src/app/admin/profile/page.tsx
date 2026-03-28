"use client"

export const dynamic = 'force-dynamic';

import { useEffect, useState } from "react"
import { supabase } from "@/lib/supabase"
import Link from "next/link"
import { ExternalLink } from "lucide-react"

interface Profile {
  id: string
  first_name: string | null
  last_name: string | null
  restaurant_name: string | null
  role: string
  avatar_url: string | null
  cover_url: string | null
  primary_color: string | null
}

export default function AdminProfile() {
  const [profile, setProfile] = useState<Profile | null>(null)
  const [email, setEmail] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveMsg, setSaveMsg] = useState<string | null>(null)

  // Editable fields
  const [firstName, setFirstName] = useState("")
  const [lastName, setLastName] = useState("")
  const [restaurantName, setRestaurantName] = useState("")

  useEffect(() => {
    async function getProfile() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { setLoading(false); return }

      setEmail(user.email ?? null)
      const meta = user.user_metadata

      const { data } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .maybeSingle()

      const resolved: Profile = data
        ? {
            ...data,
            first_name: data.first_name || meta?.first_name || null,
            last_name: data.last_name || meta?.last_name || null,
            restaurant_name: data.restaurant_name || meta?.restaurant_name || null,
            avatar_url: data.avatar_url || meta?.avatar_url || null,
            cover_url: data.cover_url || meta?.cover_url || null,
            primary_color: data.primary_color || meta?.primary_color || "#ec4899",
          }
        : {
            id: user.id,
            first_name: meta?.first_name || null,
            last_name: meta?.last_name || null,
            restaurant_name: meta?.restaurant_name || null,
            role: meta?.role || "seller",
            avatar_url: meta?.avatar_url || null,
            cover_url: meta?.cover_url || null,
            primary_color: meta?.primary_color || "#ec4899",
          }

      setProfile(resolved)
      setFirstName(resolved.first_name ?? "")
      setLastName(resolved.last_name ?? "")
      const defaultStoreName = resolved.first_name ? `${resolved.first_name}'s Kitchen` : "My Restaurant"
      setRestaurantName(resolved.restaurant_name ?? defaultStoreName)
      setLoading(false)
    }
    getProfile()
  }, [])

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!profile) return
    setSaving(true)
    setSaveMsg(null)

    const { error } = await supabase
      .from("profiles")
      .update({
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        restaurant_name: restaurantName.trim(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", profile.id)

    if (error) {
      setSaveMsg("❌ Failed to save: " + error.message)
    } else {
      setProfile(prev => prev ? {
        ...prev,
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        restaurant_name: restaurantName.trim(),
      } : prev)
      setSaveMsg("✅ Profile updated successfully!")
      setEditing(false)
      setTimeout(() => setSaveMsg(null), 3000)
    }
    setSaving(false)
  }

  if (loading) return (
    <div className="flex justify-center items-center py-32">
      <div className="w-8 h-8 border-4 border-pink-500 border-t-transparent rounded-full animate-spin" />
    </div>
  )

  const displayName = [profile?.first_name, profile?.last_name].filter(Boolean).join(" ") || email?.split("@")[0] || "Seller"
  const initials = [profile?.first_name?.[0], profile?.last_name?.[0]].filter(Boolean).join("").toUpperCase() || email?.[0]?.toUpperCase() || "S"

  return (
    <div className="max-w-2xl mx-auto pb-20">
      {/* Header Card */}
      <div className="relative border border-neutral-800 rounded-[3rem] mb-8 overflow-hidden bg-neutral-900/50 p-8">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-6">
            <div className="flex-shrink-0 w-24 h-24 rounded-[2rem] bg-gradient-to-br from-pink-500 to-red-600 border-4 border-neutral-950 flex items-center justify-center text-3xl font-black text-white shadow-2xl">
              {profile?.avatar_url ? (
                <img src={profile.avatar_url} alt="avatar" className="w-full h-full object-cover rounded-[2rem]" />
              ) : initials}
            </div>
            <div>
              {restaurantName && (
                <p className="text-xs font-bold text-pink-500 uppercase tracking-widest mb-1">{restaurantName}</p>
              )}
              <h1 className="text-2xl font-black text-white">{displayName}</h1>
              <p className="text-neutral-400 text-sm mt-1">{email}</p>
            </div>
          </div>
          <button
            onClick={() => { setEditing(!editing); setSaveMsg(null) }}
            className={`px-6 py-3 rounded-2xl text-sm font-bold transition-all ${
              editing
                ? 'bg-neutral-800 text-neutral-400 hover:bg-neutral-700'
                : 'bg-white text-black hover:bg-neutral-200 shadow-xl shadow-white/5'
            }`}
          >
            {editing ? '✕ Cancel' : '✏️ Edit Profile'}
          </button>
        </div>
      </div>

      {/* Store Branding Shortcut Banner */}
      {profile?.id && (
        <Link
          href={`/menu?seller=${profile.id}`}
          className="flex items-center justify-between gap-4 mb-6 px-6 py-4 bg-pink-500/10 border border-pink-500/20 rounded-2xl hover:bg-pink-500/20 transition-all group"
        >
          <div>
            <p className="text-xs font-black uppercase tracking-widest text-pink-400">Store Branding</p>
            <p className="text-sm text-neutral-400 mt-0.5">Edit your logo, cover photo & brand color on your store page</p>
          </div>
          <ExternalLink size={20} className="text-pink-400 shrink-0 group-hover:translate-x-1 transition-transform" />
        </Link>
      )}

      {/* Save message */}
      {saveMsg && (
        <div className={`mb-4 px-4 py-3 rounded-xl text-sm font-medium ${saveMsg.startsWith('✅') ? 'bg-green-500/10 border border-green-500/20 text-green-400' : 'bg-red-500/10 border border-red-500/20 text-red-400'}`}>
          {saveMsg}
        </div>
      )}

      {/* Edit Form or View Mode */}
      {editing ? (
        <form onSubmit={handleSave} className="bg-neutral-900 border border-pink-500/20 rounded-3xl p-8 space-y-5">
          <h2 className="text-sm font-bold text-pink-400 uppercase tracking-widest mb-6">Edit Profile</h2>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-neutral-400 mb-2 uppercase tracking-wider">First Name</label>
              <input
                type="text"
                value={firstName}
                onChange={e => setFirstName(e.target.value)}
                className="w-full bg-neutral-800 border border-neutral-700 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-pink-500 transition-colors"
                placeholder="First name"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-neutral-400 mb-2 uppercase tracking-wider">Last Name</label>
              <input
                type="text"
                value={lastName}
                onChange={e => setLastName(e.target.value)}
                className="w-full bg-neutral-800 border border-neutral-700 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-pink-500 transition-colors"
                placeholder="Last name"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-400 mb-2 uppercase tracking-wider">Restaurant Name</label>
            <input
              type="text"
              value={restaurantName}
              onChange={e => setRestaurantName(e.target.value)}
              className="w-full bg-neutral-800 border border-neutral-700 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-pink-500 transition-colors"
              placeholder="e.g., The Golden Grill"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-400 mb-2 uppercase tracking-wider">Email</label>
            <input
              type="text"
              value={email ?? ""}
              disabled
              className="w-full bg-neutral-800/50 border border-neutral-700/50 rounded-xl px-4 py-3 text-neutral-500 cursor-not-allowed"
            />
            <p className="text-xs text-neutral-600 mt-1">Email cannot be changed here.</p>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full py-4 bg-gradient-to-r from-pink-500 to-red-500 hover:from-pink-600 hover:to-red-600 disabled:opacity-50 text-white font-bold rounded-xl shadow-lg shadow-pink-500/20 transition-all active:scale-95"
          >
            {saving ? "Saving..." : "Save Changes"}
          </button>
        </form>
      ) : (
        <div className="bg-neutral-900 border border-neutral-800 rounded-3xl p-8 space-y-6">
          <h2 className="text-sm font-bold text-pink-400 uppercase tracking-widest">Profile Details</h2>

          <div className="grid grid-cols-2 gap-6">
            <div>
              <label className="block text-xs font-medium text-neutral-500 mb-1 uppercase tracking-wider">First Name</label>
              <p className="text-xl font-semibold text-white">{profile?.first_name || <span className="text-neutral-600 italic text-base">Not set</span>}</p>
            </div>
            <div>
              <label className="block text-xs font-medium text-neutral-500 mb-1 uppercase tracking-wider">Last Name</label>
              <p className="text-xl font-semibold text-white">{profile?.last_name || <span className="text-neutral-600 italic text-base">Not set</span>}</p>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-500 mb-1 uppercase tracking-wider">Restaurant Name</label>
            <p className="text-xl font-semibold text-white">{profile?.restaurant_name || <span className="text-neutral-600 italic text-base">Not set</span>}</p>
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-500 mb-1 uppercase tracking-wider">Email</label>
            <p className="text-base text-neutral-300">{email}</p>
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-500 mb-1 uppercase tracking-wider">Role</label>
            <span className="inline-block px-4 py-1 bg-pink-500/10 border border-pink-500/20 text-pink-400 text-sm font-bold rounded-full capitalize">
              {profile?.role || "Seller"}
            </span>
          </div>
        </div>
      )}
    </div>
  )
}
