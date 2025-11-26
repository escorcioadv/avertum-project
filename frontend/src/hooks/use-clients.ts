import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'react-hot-toast'
import { clientService, type Client, type ClientFilters } from '../services/client'

// Query keys
export const clientKeys = {
  all: ['clients'] as const,
  lists: () => [...clientKeys.all, 'list'] as const,
  list: (page: number, limit: number, filters?: ClientFilters) =>
    [...clientKeys.lists(), { page, limit, filters }] as const,
  details: () => [...clientKeys.all, 'detail'] as const,
  detail: (id: string) => [...clientKeys.details(), id] as const,
}

// List clients hook
export const useClients = (
  page: number = 1,
  limit: number = 20,
  filters?: ClientFilters
) => {
  return useQuery({
    queryKey: clientKeys.list(page, limit, filters),
    queryFn: () => clientService.listClients(page, limit, filters),
    staleTime: 5 * 60 * 1000, // 5 minutes
  })
}

// Get single client hook
export const useClient = (clientId: string) => {
  return useQuery({
    queryKey: clientKeys.detail(clientId),
    queryFn: () => clientService.getClient(clientId),
    enabled: !!clientId,
  })
}

// Export clients hook
export const useExportClients = () => {
  return useMutation({
    mutationFn: ({ filters, format }: { filters?: ClientFilters; format?: 'csv' | 'json' }) =>
      clientService.exportClients(filters, format),
    onSuccess: (blob: Blob, { format = 'csv' }) => {
      // Create download link
      const url = window.URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url

      const timestamp = new Date().toISOString().split('T')[0]
      link.download = `clinicas-${timestamp}.${format}`

      // Trigger download
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      window.URL.revokeObjectURL(url)

      toast.success('Lista de clínicas exportada com sucesso!')
    },
    onError: (error: any) => {
      console.error('Export failed:', error)
      toast.error(
        error.response?.data?.message || 'Erro ao exportar lista de clínicas'
      )
    },
  })
}

// Create client hook
export const useCreateClient = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: Partial<Client>) => clientService.createClient(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: clientKeys.lists() })
      toast.success('Clínica criada com sucesso!')
    },
    onError: (error: any) => {
      toast.error(
        error.response?.data?.message || 'Erro ao criar clínica'
      )
    },
  })
}

// Update client hook
export const useUpdateClient = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<Client> }) =>
      clientService.updateClient(id, data),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: clientKeys.lists() })
      queryClient.invalidateQueries({ queryKey: clientKeys.detail(id) })
      toast.success('Clínica atualizada com sucesso!')
    },
    onError: (error: any) => {
      toast.error(
        error.response?.data?.message || 'Erro ao atualizar clínica'
      )
    },
  })
}

// Delete client hook
export const useDeleteClient = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (clientId: string) => clientService.deleteClient(clientId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: clientKeys.lists() })
      toast.success('Clínica excluída com sucesso!')
    },
    onError: (error: any) => {
      toast.error(
        error.response?.data?.message || 'Erro ao excluir clínica'
      )
    },
  })
}

// Suspend client hook
export const useSuspendClient = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason?: string }) =>
      clientService.suspendClient(id, reason),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: clientKeys.lists() })
      queryClient.invalidateQueries({ queryKey: clientKeys.detail(id) })
      toast.success('Clínica suspensa com sucesso!')
    },
    onError: (error: any) => {
      toast.error(
        error.response?.data?.message || 'Erro ao suspender clínica'
      )
    },
  })
}

// Activate client hook
export const useActivateClient = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (clientId: string) => clientService.activateClient(clientId),
    onSuccess: (_, clientId) => {
      queryClient.invalidateQueries({ queryKey: clientKeys.lists() })
      queryClient.invalidateQueries({ queryKey: clientKeys.detail(clientId) })
      toast.success('Clínica ativada com sucesso!')
    },
    onError: (error: any) => {
      toast.error(
        error.response?.data?.message || 'Erro ao ativar clínica'
      )
    },
  })
}

// Change plan hook
export const useChangePlan = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      id,
      plan,
      customLimits
    }: {
      id: string;
      plan: string;
      customLimits?: Record<string, number>
    }) =>
      clientService.changePlan(id, plan, customLimits),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: clientKeys.lists() })
      queryClient.invalidateQueries({ queryKey: clientKeys.detail(id) })
      toast.success('Plano alterado com sucesso!')
    },
    onError: (error: any) => {
      toast.error(
        error.response?.data?.message || 'Erro ao alterar plano'
      )
    },
  })
}