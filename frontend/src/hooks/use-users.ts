import { useQuery } from '@tanstack/react-query'
import { userService } from '../services/user'
import type { TeamMember } from '../types/user'

export const userKeys = {
  all: ['users'] as const,
  team: () => [...userKeys.all, 'team'] as const,
}

/**
 * Hook to fetch team members from current tenant
 */
export const useTeamMembers = () => {
  return useQuery<TeamMember[], Error>({
    queryKey: userKeys.team(),
    queryFn: () => userService.getTeamMembers(),
  })
}
