import type { TeamMember } from '../types/user'
import { apiClient } from './api'

export class UserService {
  /**
   * Get team members from current tenant
   */
  async getTeamMembers(): Promise<TeamMember[]> {
    const response = await apiClient.get<{ users: TeamMember[] }>('/users')
    return response.data.users
  }
}

export const userService = new UserService()
