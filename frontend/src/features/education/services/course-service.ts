import { apiClient } from '../../../services/api'
import type {
  Certificate,
  Course,
  CourseFilters,
  Enrollment,
  LearningProgress,
  Lesson,
  Quiz,
} from '../types'

const API_URL = '/public/courses'

export const courseService = {
  // Course operations
  async getCourses(filters?: CourseFilters): Promise<Course[]> {
    const params = new URLSearchParams()

    if (filters) {
      if (filters.category) params.append('category', filters.category)
      if (filters.level) params.append('level', filters.level)
      if (filters.search) params.append('search', filters.search)
      if (filters.instructor) params.append('instructor', filters.instructor)
      if (filters.tags) {
        filters.tags.forEach((tag) => {
          params.append('tags[]', tag)
        })
      }
      if (typeof filters.duration === 'object' && filters.duration?.min) {
        params.append('durationMin', filters.duration.min.toString())
      }
      if (typeof filters.duration === 'object' && filters.duration?.max) {
        params.append('durationMax', filters.duration.max.toString())
      }
    }

    const response = await apiClient.get<{ courses: Course[]; pagination: any }>(`${API_URL}?${params.toString()}`)
    return response.data.courses
  },

  async getCourse(id: string): Promise<Course> {
    const response = await apiClient.get<Course>(`${API_URL}/${id}`)
    return response.data
  },

  async createCourse(course: Omit<Course, 'id' | 'createdAt' | 'updatedAt'>): Promise<Course> {
    const response = await apiClient.post<Course>(API_URL, course)
    return response.data
  },

  async updateCourse(id: string, course: Partial<Course>): Promise<Course> {
    const response = await apiClient.patch<Course>(`${API_URL}/${id}`, course)
    return response.data
  },

  async deleteCourse(id: string): Promise<void> {
    await apiClient.delete<void>(`${API_URL}/${id}`)
  },

  // Lesson operations
  async getLessons(courseId: string): Promise<Lesson[]> {
    const response = await apiClient.get<Lesson[]>(`${API_URL}/${courseId}/lessons`)
    return response.data
  },

  async getLesson(courseId: string, lessonId: string): Promise<Lesson> {
    const response = await apiClient.get<Lesson>(`${API_URL}/${courseId}/lessons/${lessonId}`)
    return response.data
  },

  async markLessonComplete(courseId: string, lessonId: string): Promise<void> {
    await apiClient.post<void>(`${API_URL}/${courseId}/lessons/${lessonId}/complete`)
  },

  async updateLessonProgress(courseId: string, lessonId: string, progress: number): Promise<void> {
    await apiClient.patch<void>(`${API_URL}/${courseId}/lessons/${lessonId}/progress`, {
      progress,
      lastAccessed: new Date().toISOString(),
    })
  },

  // Enrollment operations
  async enrollInCourse(courseId: string): Promise<Enrollment> {
    const response = await apiClient.post<Enrollment>(`${API_URL}/${courseId}/enroll`)
    return response.data
  },

  async getEnrollment(courseId: string): Promise<Enrollment | null> {
    try {
      const response = await apiClient.get<Enrollment>(`${API_URL}/${courseId}/enrollment`)
      return response.data
    } catch (error: any) {
      if (error.response?.status === 404) {
        return null
      }
      throw error
    }
  },

  async getMyEnrollments(): Promise<Enrollment[]> {
    const response = await apiClient.get<{ enrollments: Enrollment[]; pagination: any }>('/enrollments')
    return response.data.enrollments
  },

  // Progress tracking
  async getLearningProgress(courseId: string): Promise<LearningProgress> {
    const response = await apiClient.get<LearningProgress>(`${API_URL}/${courseId}/progress`)
    return response.data
  },

  async updateLearningProgress(
    courseId: string,
    progress: Partial<LearningProgress>
  ): Promise<LearningProgress> {
    const response = await apiClient.patch<LearningProgress>(`${API_URL}/${courseId}/progress`, progress)
    return response.data
  },

  async markCourseComplete(courseId: string): Promise<Enrollment> {
    const response = await apiClient.post<Enrollment>(`${API_URL}/${courseId}/complete`)
    return response.data
  },

  // Quiz operations
  async getCourseQuiz(courseId: string): Promise<Quiz> {
    const response = await apiClient.get<Quiz>(`${API_URL}/${courseId}/quiz`)
    return response.data
  },

  async submitQuiz(
    courseId: string,
    answers: { [questionId: string]: string | number }
  ): Promise<unknown> {
    const response = await apiClient.post<unknown>(`${API_URL}/${courseId}/quiz/submit`, { answers })
    return response.data
  },

  // Certificate operations
  async getCertificate(courseId: string): Promise<Certificate | null> {
    try {
      const response = await apiClient.get<Certificate>(`${API_URL}/${courseId}/certificate`)
      return response.data
    } catch (error: any) {
      if (error.response?.status === 404) {
        return null
      }
      throw error
    }
  },

  async generateCertificate(courseId: string): Promise<Certificate> {
    const response = await apiClient.post<Certificate>(`${API_URL}/${courseId}/certificate`)
    return response.data
  },

  // Categories and metadata
  async getCategories(): Promise<string[]> {
    const response = await apiClient.get<string[]>('/course-categories')
    return response.data
  },

  async getInstructors(): Promise<string[]> {
    const response = await apiClient.get<string[]>('/course-instructors')
    return response.data
  },
}
