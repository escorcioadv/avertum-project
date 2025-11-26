import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { courseService } from '../services/course-service'
import type { CourseFilters, Enrollment, LearningProgress } from '../types'

export const useCourses = (filters?: CourseFilters) => {
  return useQuery({
    queryKey: ['courses', filters],
    queryFn: () => courseService.getCourses(filters),
    staleTime: 5 * 60 * 1000, // 5 minutes
  })
}

export const useCourse = (id: string) => {
  return useQuery({
    queryKey: ['course', id],
    queryFn: () => courseService.getCourse(id),
    enabled: !!id,
  })
}

export const useCourseLessons = (courseId: string) => {
  return useQuery({
    queryKey: ['course-lessons', courseId],
    queryFn: () => courseService.getLessons(courseId),
    enabled: !!courseId,
  })
}

export const useCourseEnrollment = (courseId: string) => {
  return useQuery({
    queryKey: ['course-enrollment', courseId],
    queryFn: () => courseService.getEnrollment(courseId),
    enabled: !!courseId,
  })
}

export const useMyEnrollments = () => {
  return useQuery({
    queryKey: ['my-enrollments'],
    queryFn: () => courseService.getMyEnrollments(),
  })
}

export const useLearningProgress = (courseId: string) => {
  return useQuery({
    queryKey: ['learning-progress', courseId],
    queryFn: () => courseService.getLearningProgress(courseId),
    enabled: !!courseId,
  })
}

export const useEnrollInCourse = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (courseId: string) => courseService.enrollInCourse(courseId),
    onSuccess: (enrollment: Enrollment) => {
      queryClient.invalidateQueries({ queryKey: ['course-enrollment', enrollment.courseId] })
      queryClient.invalidateQueries({ queryKey: ['my-enrollments'] })
      toast.success('Enrollment successful! Welcome to the course.')
    },
    onError: (error: { response?: { data?: { message?: string } } }) => {
      toast.error(error.response?.data?.message || 'Failed to enroll in course')
    },
  })
}

export const useMarkLessonComplete = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ courseId, lessonId }: { courseId: string; lessonId: string }) =>
      courseService.markLessonComplete(courseId, lessonId),
    onSuccess: (_, { courseId }) => {
      queryClient.invalidateQueries({ queryKey: ['learning-progress', courseId] })
      queryClient.invalidateQueries({ queryKey: ['course-lessons', courseId] })
      queryClient.invalidateQueries({ queryKey: ['my-enrollments'] })
      toast.success('Lesson completed!')
    },
    onError: (error: { response?: { data?: { message?: string } } }) => {
      toast.error(error.response?.data?.message || 'Failed to mark lesson as complete')
    },
  })
}

export const useUpdateLessonProgress = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      courseId,
      lessonId,
      progress,
    }: {
      courseId: string
      lessonId: string
      progress: number
    }) => courseService.updateLessonProgress(courseId, lessonId, progress),
    onSuccess: (_, { courseId }) => {
      queryClient.invalidateQueries({ queryKey: ['learning-progress', courseId] })
    },
    onError: (error: { response?: { data?: { message?: string } } }) => {
      console.error('Failed to update lesson progress:', error)
    },
  })
}

export const useUpdateLearningProgress = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      courseId,
      progress,
    }: {
      courseId: string
      progress: Partial<LearningProgress>
    }) => courseService.updateLearningProgress(courseId, progress),
    onSuccess: (_, { courseId }) => {
      queryClient.invalidateQueries({ queryKey: ['learning-progress', courseId] })
    },
    onError: (error: { response?: { data?: { message?: string } } }) => {
      console.error('Failed to update learning progress:', error)
    },
  })
}

export const useCourseCategories = () => {
  return useQuery({
    queryKey: ['course-categories'],
    queryFn: () => courseService.getCategories(),
    staleTime: 30 * 60 * 1000, // 30 minutes
  })
}

export const useCourseInstructors = () => {
  return useQuery({
    queryKey: ['course-instructors'],
    queryFn: () => courseService.getInstructors(),
    staleTime: 30 * 60 * 1000, // 30 minutes
  })
}
