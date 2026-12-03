
import { supabase } from '../config/supabase'

export interface AppUser {
  id: string
  full_name: string
  role: 'admin' | 'cashier'
  is_active: boolean
}

export async function signIn(
  email: string,
  password: string
) {
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  })

  if (error) throw error

  const { data: profile, error: profileError } = await supabase
    .from('app_users')
    .select('id, full_name, role, is_active')
    .eq('id', data.user.id)
    .single()

  if (profileError) {
    await supabase.auth.signOut()
    throw profileError
  }

  if (!profile.is_active) {
    await supabase.auth.signOut()
    throw new Error('El usuario está desactivado.')
  }

  return {
    session: data.session,
    user: profile as AppUser,
  }
}

export async function getCurrentSession() {
  const { data, error } = await supabase.auth.getSession()

  if (error) throw error

  return data.session
}

export async function getCurrentProfile(): Promise<AppUser | null> {
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) return null

  const { data, error } = await supabase
    .from('app_users')
    .select('id, full_name, role, is_active')
    .eq('id', user.id)
    .single()

  if (error) throw error

  if (!data.is_active) return null

  return data as AppUser
}

export async function signOut() {
  const { error } = await supabase.auth.signOut()

  if (error) throw error
}
