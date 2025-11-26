import { apiClient } from './api'

export interface Course {
  id: string
  name: string
  description?: string
  duration?: number
  type: 'MICROLEARNING' | 'EDUCATIVO'
  isActive: boolean
  isPublished: boolean
  passingScore?: number
  lessonsCount: number
  enrollmentsCount: number
  createdAt: string
  updatedAt: string
  videoUrl?: string
  tags?: string[]
  objectives?: string[]
  tenantIds?: string[]
  tenants?: Array<{ id: string; name: string }>
  _count?: {
    lessons: number
    enrollments: number
    quizQuestions: number
  }
}

export interface CreateCourseData {
  name: string
  description?: string
  duration?: number
  type: 'MICROLEARNING' | 'EDUCATIVO'
  passingScore?: number
  isPublished?: boolean
  videoUrl?: string
  tags?: string[]
  objectives?: string[]
  tenantIds?: string[]
}

export interface UpdateCourseData extends Partial<CreateCourseData> {
  isActive?: boolean
  videoUrl?: string
  tags?: string[]
  objectives?: string[]
  tenantIds?: string[]
}

export interface CourseListResponse {
  courses: Course[]
  pagination: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}

export interface CourseFilters {
  type?: 'MICROLEARNING' | 'EDUCATIVO'
  isPublished?: boolean
  isActive?: boolean
  search?: string
  page?: number
  limit?: number
}

class EducationApi {
  private readonly BASE_PATH = '/courses'

  /**
   * List all courses
   */
  async listCourses(filters?: CourseFilters): Promise<CourseListResponse> {
    const params = new URLSearchParams()

    if (filters?.type) params.append('type', filters.type)
    if (filters?.isPublished !== undefined) params.append('isPublished', String(filters.isPublished))
    if (filters?.isActive !== undefined) params.append('isActive', String(filters.isActive))
    if (filters?.search) params.append('search', filters.search)
    if (filters?.page) params.append('page', String(filters.page))
    if (filters?.limit) params.append('limit', String(filters.limit))

    const queryString = params.toString()
    const url = queryString ? `${this.BASE_PATH}?${queryString}` : this.BASE_PATH

    const response = await apiClient.get<CourseListResponse>(url)
    return response.data
  }

  /**
   * Get a single course by ID
   */
  async getCourse(courseId: string, includeDetails = false): Promise<Course> {
    const url = includeDetails
      ? `${this.BASE_PATH}/${courseId}?includeDetails=true`
      : `${this.BASE_PATH}/${courseId}`

    const response = await apiClient.get<Course>(url)
    return response.data
  }

  /**
   * Create a new course
   */
  async createCourse(data: CreateCourseData): Promise<Course> {
    const response = await apiClient.post<Course>(this.BASE_PATH, data)
    return response.data
  }

  /**
   * Update a course
   */
  async updateCourse(courseId: string, data: UpdateCourseData): Promise<Course> {
    const response = await apiClient.patch<Course>(`${this.BASE_PATH}/${courseId}`, data)
    return response.data
  }

  /**
   * Delete a course (soft delete - sets isActive to false)
   */
  async deleteCourse(courseId: string): Promise<void> {
    // The backend doesn't have a delete endpoint, so we'll use update to deactivate
    await this.updateCourse(courseId, { isActive: false })
  }
}

export const educationApi = new EducationApi()
