import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { complaintService } from '../services/complaint'
import type {
  BulkActionRequest,
  Complaint,
  ComplaintAction,
  ComplaintActionRequest,
  ComplaintFilters,
  ComplaintListResponse,
  ComplaintStats,
  CreateComplaintRequest,
  PublicComplaintDetails,
  UpdateComplaintRequest,
} from '../types/complaint'

// Query keys
export const complaintKeys = {
  all: ['complaints'] as const,
  lists: () => [...complaintKeys.all, 'list'] as const,
  list: (filters: ComplaintFilters, page: number, limit: number) =>
    [...complaintKeys.lists(), filters, page, limit] as const,
  details: () => [...complaintKeys.all, 'detail'] as const,
  detail: (id: string) => [...complaintKeys.details(), id] as const,
  timeline: (id: string) => [...complaintKeys.all, 'timeline', id] as const,
  stats: () => [...complaintKeys.all, 'stats'] as const,
  public: (protocol: string) => ['complaints', 'public', protocol] as const,
}

// Authenticated hooks

const transformComplaint = (complaint: any): Complaint => {
  const attachments = Array.isArray(complaint.attachments)
    ? complaint.attachments
    : Array.isArray(complaint.attachments?.items)
      ? complaint.attachments.items
      : []

  const actions = Array.isArray(complaint.actions)
    ? complaint.actions
    : Array.isArray(complaint.actions?.items)
      ? complaint.actions.items
      : []

  // FASE 1 VALIDATION: Log SLA data from API
  console.log('[transformComplaint] Raw API data:', {
    protocol: complaint.protocol,
    slaDeadline: complaint.slaDeadline,
    slaViolated: complaint.slaViolated,
    priority: complaint.priority,
    status: complaint.status,
  })

  return {
    id: complaint.id,
    protocol: complaint.protocol,
    patientName: complaint.patientName,
    patientEmail: complaint.patientEmail,
    patientPhone: complaint.patientPhone,
    type: complaint.type,
    priority: complaint.priority,
    status: complaint.status,
    title: complaint.title,
    description: complaint.description ?? '',
    assigneeId: complaint.assigneeId ?? complaint.assignee?.id,
    assigneeName: complaint.assigneeName ?? complaint.assignee?.name,
    slaViolated: complaint.slaViolated ?? false,
    slaDeadline: complaint.slaDeadline ?? undefined,
    tenantId: complaint.tenantId ?? '',
    createdAt: complaint.createdAt,
    updatedAt: complaint.updatedAt,
    actions,
    attachments,
  }
}

const buildListResponse = (response: any, page: number, limit: number): ComplaintListResponse => {
  if (!response) {
    return {
      complaints: [],
      total: 0,
      totalPages: 0,
      currentPage: page,
      hasNext: false,
      hasPrev: false,
    }
  }

  const complaints = Array.isArray(response.complaints)
    ? response.complaints.map(transformComplaint)
    : []

  const pagination = response.pagination ?? {}
  const total = pagination.total ?? response.total ?? complaints.length
  const totalPages =
    pagination.totalPages ?? response.totalPages ?? Math.ceil(total / (pagination.limit ?? limit))
  const currentPage = pagination.page ?? response.currentPage ?? page
  const hasNext = pagination.hasNext ?? response.hasNext ?? currentPage < totalPages
  const hasPrev = pagination.hasPrev ?? response.hasPrev ?? currentPage > 1

  return {
    complaints,
    total,
    totalPages,
    currentPage,
    hasNext,
    hasPrev,
  }
}

export const useComplaints = (filters: ComplaintFilters = {}, page = 1, limit = 20) => {
  return useQuery<ComplaintListResponse, Error>({
    queryKey: complaintKeys.list(filters, page, limit),
    queryFn: async () => {
      const response = await complaintService.listComplaints(filters, page, limit)
      return buildListResponse(response, page, limit)
    },
    placeholderData: (prev) => prev, // v5 replacement for keepPreviousData
  })
}

export const useComplaint = (complaintId: string) => {
  return useQuery<Complaint>({
    queryKey: complaintKeys.detail(complaintId),
    queryFn: async () => {
      const complaint = await complaintService.getComplaint(complaintId)
      return transformComplaint(complaint)
    },
    enabled: !!complaintId,
  })
}

export const useComplaintTimeline = (complaintId: string) => {
  return useQuery<ComplaintAction[]>({
    queryKey: complaintKeys.timeline(complaintId),
    queryFn: async () => {
      const result = await complaintService.getComplaintTimeline(complaintId)
      return result.timeline as unknown as ComplaintAction[]
    },
    enabled: !!complaintId,
  })
}

export const useComplaintStats = () => {
  return useQuery<ComplaintStats>({
    queryKey: complaintKeys.stats(),
    queryFn: () => complaintService.getComplaintStats(),
  })
}

// Public hooks (no auth required)

export const usePublicComplaint = (protocol: string) => {
  return useQuery<PublicComplaintDetails>({
    queryKey: complaintKeys.public(protocol),
    queryFn: () => complaintService.getPublicComplaint(protocol),
    enabled: !!protocol,
    retry: false, // Don't retry if protocol not found
  })
}

// Mutations

export const useCreatePublicComplaint = () => {
  return useMutation({
    mutationFn: ({ data, tenantId }: { data: CreateComplaintRequest; tenantId: string }) =>
      complaintService.createPublicComplaint(data, tenantId),
  })
}

export const useUpdateComplaint = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ complaintId, data }: { complaintId: string; data: UpdateComplaintRequest }) =>
      complaintService.updateComplaint(complaintId, data),
    onSuccess: (_data, variables) => {
      // Invalidate and refetch complaint details
      queryClient.invalidateQueries({
        queryKey: complaintKeys.detail(variables.complaintId),
      })
      // Invalidate lists to refetch with updated data
      queryClient.invalidateQueries({
        queryKey: complaintKeys.lists(),
      })
      // Update stats
      queryClient.invalidateQueries({
        queryKey: complaintKeys.stats(),
      })
    },
  })
}

export const useAddComplaintAction = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      complaintId,
      action,
    }: {
      complaintId: string
      action: ComplaintActionRequest
    }) => complaintService.addComplaintAction(complaintId, action),
    onSuccess: (_, variables) => {
      // Invalidate complaint details to refetch with new action
      queryClient.invalidateQueries({
        queryKey: complaintKeys.detail(variables.complaintId),
      })
      // Invalidate timeline
      queryClient.invalidateQueries({
        queryKey: complaintKeys.timeline(variables.complaintId),
      })
      // Invalidate lists if status changed
      queryClient.invalidateQueries({
        queryKey: complaintKeys.lists(),
      })
    },
  })
}

export const useBulkComplaintAction = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: BulkActionRequest) => complaintService.bulkAction(data),
    onSuccess: () => {
      // Invalidate all complaint lists and stats
      queryClient.invalidateQueries({
        queryKey: complaintKeys.lists(),
      })
      queryClient.invalidateQueries({
        queryKey: complaintKeys.stats(),
      })
    },
  })
}

export const useExportComplaintDossier = () => {
  return useMutation({
    mutationFn: (complaintId: string) => complaintService.exportComplaintDossier(complaintId),
  })
}

export const useExportComplaintsData = () => {
  return useMutation({
    mutationFn: complaintService.exportComplaintsData,
  })
}

// ================================
// PATIENT PORTAL HOOKS
// ================================

/**
 * Hook to list complaints for logged-in patient
 */
export const useMyComplaints = (page = 1, limit = 20, status?: string) => {
  return useQuery({
    queryKey: ['my-complaints', page, limit, status],
    queryFn: async () => {
      const response = await complaintService.listMyComplaints(page, limit, status)
      return response
    },
    placeholderData: (prev) => prev,
  })
}

/**
 * Hook to get single complaint details for logged-in patient
 */
export const useMyComplaint = (complaintId: string) => {
  return useQuery<{ complaint: Complaint }>({
    queryKey: ['my-complaints', complaintId],
    queryFn: () => complaintService.getMyComplaint(complaintId),
    enabled: !!complaintId,
  })
}
