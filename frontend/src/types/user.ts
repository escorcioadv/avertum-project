// Types for User module

export const UserRole = {
  SUPER_ADMIN: 'SUPER_ADMIN',
  ADMIN: 'ADMIN',
  EQUIPE: 'EQUIPE',
  PACIENTE: 'PACIENTE',
} as const

export type UserRole = typeof UserRole[keyof typeof UserRole]

export interface TeamMember {
  id: string
  name: string
  email: string
  role: string
}
