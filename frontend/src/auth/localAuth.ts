
import type { UserRole } from '../config/permissions'

/*  1. TIPOS DE AUTENTICACIÓN */

export interface LocalUser {
  id: string
  fullName: string
  username: string
  email: string
  passwordHash: string
  role: UserRole
  active: boolean
  createdAt: string
}

export interface AuthSession {
  userId: string
  fullName: string
  username: string
  email: string
  role: UserRole
}

const USERS_KEY = 'valery-pos-local-users'
const SESSION_KEY = 'valery-pos-local-session'

/*  2. UTILIDADES */

function readUsers(): LocalUser[] {
  try {
    const data = localStorage.getItem(USERS_KEY)

    return data ? JSON.parse(data) as LocalUser[] : []
  } catch {
    return []
  }
}

function saveUsers(users: LocalUser[]): void {
  localStorage.setItem(USERS_KEY, JSON.stringify(users))
}

function normalizeUsername(username: string): string {
  return username.trim().toLowerCase()
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase()
}

/*  2.1. IDENTIFICADOR ÚNICO */

function createUserId(): string {
  if (globalThis.crypto?.randomUUID) {
    return globalThis.crypto.randomUUID()
  }

  return `user-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`
}

/*  2.2. HASH ALTERNATIVO PARA PRUEBAS LOCALES */

function localFallbackHash(password: string): string {
  const text = `valery-local-prototype-${password}`

  let hash1 = 0x811c9dc5
  let hash2 = 0x45d9f3b

  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i)

    hash1 ^= code
    hash1 = Math.imul(hash1, 0x01000193)

    hash2 ^= code
    hash2 = Math.imul(hash2, 0x45d9f3b)
  }

  return `local-${(hash1 >>> 0).toString(16)}-${(hash2 >>> 0).toString(16)}`
}

/*  2.3. PROTEGER CONTRASEÑA */

async function hashPassword(password: string): Promise<string> {
  try {
    if (globalThis.crypto?.subtle) {
      const encoder = new TextEncoder()
      const data = encoder.encode(password)

      const hash = await globalThis.crypto.subtle.digest(
        'SHA-256',
        data
      )

      return Array.from(new Uint8Array(hash))
        .map((byte) => byte.toString(16).padStart(2, '0'))
        .join('')
    }
  } catch {
    // Continúa con el hash alternativo de pruebas locales.
  }

  return localFallbackHash(password)
}

/*  3. REGISTRO DE USUARIOS */

export interface RegisterData {
  fullName: string
  username: string
  email: string
  password: string
}

export async function registerLocalUser(
  data: RegisterData
): Promise<AuthSession> {
  const fullName = data.fullName.trim()
  const username = normalizeUsername(data.username)
  const email = normalizeEmail(data.email)

  if (!fullName || !username || !email || !data.password) {
    throw new Error('Completa todos los campos obligatorios.')
  }

  if (data.password.length < 8) {
    throw new Error('La contraseña debe tener al menos 8 caracteres.')
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('Ingresa un correo electrónico válido.')
  }

  const users = readUsers()

  if (users.some(
    (user) => normalizeUsername(user.username) === username
  )) {
    throw new Error('Este nombre de usuario ya está registrado.')
  }

  if (users.some(
    (user) => normalizeEmail(user.email) === email
  )) {
    throw new Error('Este correo electrónico ya está registrado.')
  }

  const passwordHash = await hashPassword(data.password)

  const newUser: LocalUser = {
    id: createUserId(),
    fullName,
    username,
    email,
    passwordHash,
    role: 'Cajera',
    active: true,
    createdAt: new Date().toISOString(),
  }

  saveUsers([...users, newUser])

  return {
    userId: newUser.id,
    fullName: newUser.fullName,
    username: newUser.username,
    email: newUser.email,
    role: newUser.role,
  }
}

/*  4. INICIO DE SESIÓN */

export async function loginLocalUser(
  usernameOrEmail: string,
  password: string
): Promise<AuthSession> {
  const identifier = usernameOrEmail.trim().toLowerCase()

  const user = readUsers().find(
    (item) =>
      normalizeUsername(item.username) === identifier ||
      normalizeEmail(item.email) === identifier
  )

  if (!user || !user.active) {
    throw new Error('Usuario o contraseña incorrectos.')
  }

  const passwordHash = await hashPassword(password)

  if (passwordHash !== user.passwordHash) {
    throw new Error('Usuario o contraseña incorrectos.')
  }

  return {
    userId: user.id,
    fullName: user.fullName,
    username: user.username,
    email: user.email,
    role: user.role,
  }
}

/*  5. GESTIÓN DE SESIÓN */

export function saveLocalSession(session: AuthSession): void {
  localStorage.setItem(SESSION_KEY, JSON.stringify(session))
}

export function getLocalSession(): AuthSession | null {
  try {
    const data = localStorage.getItem(SESSION_KEY)

    if (!data) return null

    const session = JSON.parse(data) as AuthSession

    const user = readUsers().find(
      (item) => item.id === session.userId
    )

    if (!user || !user.active) {
      clearLocalSession()
      return null
    }

    return {
      userId: user.id,
      fullName: user.fullName,
      username: user.username,
      email: user.email,
      role: user.role,
    }
  } catch {
    clearLocalSession()
    return null
  }
}

export function clearLocalSession(): void {
  localStorage.removeItem(SESSION_KEY)
}

/*  6. RECUPERACIÓN LOCAL PROVISIONAL */

export function findLocalUserByEmail(email: string): boolean {
  const normalizedEmail = normalizeEmail(email)

  return readUsers().some(
    (user) =>
      normalizeEmail(user.email) === normalizedEmail &&
      user.active
  )
}

export async function resetLocalPassword(
  email: string,
  newPassword: string
): Promise<void> {
  if (newPassword.length < 8) {
    throw new Error('La contraseña debe tener al menos 8 caracteres.')
  }

  const normalizedEmail = normalizeEmail(email)
  const users = readUsers()

  const index = users.findIndex(
    (user) =>
      normalizeEmail(user.email) === normalizedEmail &&
      user.active
  )

  if (index === -1) {
    throw new Error('No se encontró una cuenta activa con ese correo.')
  }

  users[index] = {
    ...users[index],
    passwordHash: await hashPassword(newPassword),
  }

  saveUsers(users)
}

/*  7. CONSULTA DE USUARIOS */

export function getLocalUsers(): Omit<LocalUser, 'passwordHash'>[] {
  return readUsers().map(({ passwordHash: _hash, ...user }) => user)
}
