
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react'

import { supabase } from '../config/supabase'

import {
  signIn,
  signOut,
  getCurrentSession,
  getCurrentProfile,
  type AppUser,
} from '../services/authService'

interface AuthContextType {
  user: AppUser | null
  loading: boolean
  isAuthenticated: boolean
  login: (email: string, password: string) => Promise<void>
  logout: () => Promise<void>
  refreshProfile: () => Promise<void>
}

const AuthContext = createContext<AuthContextType | undefined>(
  undefined
)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AppUser | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let mounted = true

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT' || !session) {
        if (mounted) {
          setUser(null)
          setLoading(false)
        }
        return
      }

      if (
        event === 'SIGNED_IN' ||
        event === 'TOKEN_REFRESHED' ||
        event === 'USER_UPDATED'
      ) {
        queueMicrotask(async () => {
          try {
            const profile = await getCurrentProfile()

            if (mounted) setUser(profile)
          } catch {
            if (mounted) setUser(null)
          } finally {
            if (mounted) setLoading(false)
          }
        })
      }
    })

    async function initializeAuth() {
      try {
        const session = await getCurrentSession()

        if (session) {
          const profile = await getCurrentProfile()

          if (mounted) setUser(profile)
        }
      } catch (error) {
        console.error('Error al recuperar la sesión:', error)

        if (mounted) setUser(null)
      } finally {
        if (mounted) setLoading(false)
      }
    }

    void initializeAuth()

    return () => {
      mounted = false
      subscription.unsubscribe()
    }
  }, [])

  async function login(email: string, password: string) {
    setLoading(true)

    try {
      const result = await signIn(email, password)
      setUser(result.user)
    } finally {
      setLoading(false)
    }
  }

  async function logout() {
    await signOut()
    setUser(null)
  }

  async function refreshProfile() {
    const profile = await getCurrentProfile()
    setUser(profile)
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated: user !== null,
        login,
        logout,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)

  if (!context) {
    throw new Error(
      'useAuth debe utilizarse dentro de AuthProvider'
    )
  }

  return context
}
