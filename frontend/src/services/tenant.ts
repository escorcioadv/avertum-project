import { apiClient } from './api'

export interface ClinicInfo {
  id: string
  name: string
  email: string
  phone?: string | null
  address?: any
  cnpj?: string | null
  logo?: string | null
  cro?: string | null
  website?: string | null
  responsavel?: string | null
}

export interface UpdateClinicInfoRequest {
  name?: string
  email?: string
  phone?: string
  address?: any
  cnpj?: string
  logo?: string
  cro?: string
  website?: string
  responsavel?: string
}

export const tenantApi = {
  async getClinicInfo() {
    return await apiClient.get<{ clinic: ClinicInfo }>('/tenants/clinic-info')
  },

  async updateClinicInfo(data: UpdateClinicInfoRequest) {
    return await apiClient.patch<{ message: string; clinic: ClinicInfo }>('/tenants/clinic-info', data)
  },
}
