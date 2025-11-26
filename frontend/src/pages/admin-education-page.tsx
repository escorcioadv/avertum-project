import React, { useState, useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { CourseManager } from '../features/education/components/admin'
import { AdminLayout } from '../layouts'
import {
  BookOpenIcon,
  CheckCircleIcon,
  BoltIcon,
  UsersIcon,
  ExclamationTriangleIcon
} from '@heroicons/react/24/outline'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../components/ui/dialog'
import { educationApi, type Course } from '../services/education-api'

export const AdminEducationPage: React.FC = () => {
  const location = useLocation()
  const [courses, setCourses] = useState<Course[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [isInitialLoading, setIsInitialLoading] = useState(true)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [courseToDelete, setCourseToDelete] = useState<Course | null>(null)

  // Load courses on component mount and when navigated back with reload flag
  useEffect(() => {
    loadCourses()
  }, [location.state])

  const loadCourses = async () => {
    setIsInitialLoading(true)
    try {
      const response = await educationApi.listCourses({
        page: 1,
        limit: 100, // Get all courses for now
      })

      // Transform _count to direct properties and extract tenantIds/tenants from courseAccess
      const transformedCourses = response.courses.map((course) => {
        // Extract tenantIds and tenants from courseAccess array
        const courseAccess = (course as any).courseAccess || []
        const tenantIds = courseAccess.map((ca: any) => ca.tenantId)
        const tenants = courseAccess.map((ca: any) => ca.tenant)

        return {
          ...course,
          lessonsCount: course._count?.lessons || 0,
          enrollmentsCount: course._count?.enrollments || 0,
          tenantIds,
          tenants,
        }
      })

      setCourses(transformedCourses)
    } catch (error) {
      console.error('Error loading courses:', error)
      // You might want to show a toast/notification here
    } finally {
      setIsInitialLoading(false)
    }
  }

  const handleCreateCourse = async (
    courseData: Omit<Course, 'id' | 'createdAt' | 'updatedAt' | 'lessonsCount' | 'enrollmentsCount'>
  ) => {
    setIsLoading(true)
    try {
      const newCourse = await educationApi.createCourse({
        name: courseData.name,
        description: courseData.description,
        duration: courseData.duration,
        type: courseData.type,
        passingScore: courseData.passingScore,
        isPublished: courseData.isPublished,
      })

      // Transform _count to direct properties and extract tenantIds/tenants from courseAccess
      const courseAccess = (newCourse as any).courseAccess || []
      const tenantIds = courseAccess.map((ca: any) => ca.tenantId)
      const tenants = courseAccess.map((ca: any) => ca.tenant)

      const transformedCourse = {
        ...newCourse,
        lessonsCount: newCourse._count?.lessons || 0,
        enrollmentsCount: newCourse._count?.enrollments || 0,
        tenantIds,
        tenants,
      }

      setCourses((prev) => [transformedCourse, ...prev])
    } catch (error) {
      console.error('Error creating course:', error)
      // You might want to show a toast/notification here
    } finally {
      setIsLoading(false)
    }
  }

  const handleUpdateCourse = async (courseId: string, courseData: Partial<Course>) => {
    setIsLoading(true)
    try {
      const updatedCourse = await educationApi.updateCourse(courseId, {
        name: courseData.name,
        description: courseData.description,
        duration: courseData.duration,
        type: courseData.type,
        passingScore: courseData.passingScore,
        isActive: courseData.isActive,
        isPublished: courseData.isPublished,
      })

      // Transform _count to direct properties and extract tenantIds/tenants from courseAccess
      const courseAccess = (updatedCourse as any).courseAccess || []
      const tenantIds = courseAccess.map((ca: any) => ca.tenantId)
      const tenants = courseAccess.map((ca: any) => ca.tenant)

      const transformedCourse = {
        ...updatedCourse,
        lessonsCount: updatedCourse._count?.lessons || 0,
        enrollmentsCount: updatedCourse._count?.enrollments || 0,
        tenantIds,
        tenants,
      }

      setCourses((prev) =>
        prev.map((course) =>
          course.id === courseId ? transformedCourse : course
        )
      )
    } catch (error) {
      console.error('Error updating course:', error)
      // You might want to show a toast/notification here
    } finally {
      setIsLoading(false)
    }
  }

  const handleDeleteCourse = async (courseId: string) => {
    const course = courses.find((c) => c.id === courseId)
    if (course) {
      setCourseToDelete(course)
      setDeleteDialogOpen(true)
    }
  }

  const confirmDeleteCourse = async () => {
    if (!courseToDelete) return

    setIsLoading(true)
    try {
      await educationApi.deleteCourse(courseToDelete.id)

      setCourses((prev) => prev.filter((course) => course.id !== courseToDelete.id))
      setDeleteDialogOpen(false)
      setCourseToDelete(null)
    } catch (error) {
      console.error('Error deleting course:', error)
      // You might want to show a toast/notification here
    } finally {
      setIsLoading(false)
    }
  }

  const cancelDelete = () => {
    setDeleteDialogOpen(false)
    setCourseToDelete(null)
  }

  const handleViewCourse = (course: Course) => {
    // Navigate to course detail page or open in modal
    console.log('Viewing course:', course)
  }

  if (isInitialLoading) {
    return (
      <AdminLayout>
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="text-center">
            <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 dark:border-blue-400"></div>
            <p className="mt-4 text-gray-600 dark:text-gray-400">Carregando cursos...</p>
          </div>
        </div>
      </AdminLayout>
    )
  }

  return (
    <AdminLayout>
      <div className="space-y-6">
        {/* Stats Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="bg-white dark:bg-gray-800 overflow-hidden shadow rounded-lg">
            <div className="p-5">
              <div className="flex items-center">
                <div className="flex-shrink-0">
                  <div className="w-8 h-8 bg-blue-500 rounded-md flex items-center justify-center">
                    <BookOpenIcon className="w-5 h-5 text-white" />
                  </div>
                </div>
                <div className="ml-5 w-0 flex-1">
                  <dl>
                    <dt className="text-sm font-medium text-gray-500 dark:text-gray-400 truncate">
                      Total de Cursos
                    </dt>
                    <dd className="text-lg font-medium text-gray-900 dark:text-white">
                      {courses.length}
                    </dd>
                  </dl>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-gray-800 overflow-hidden shadow rounded-lg">
            <div className="p-5">
              <div className="flex items-center">
                <div className="flex-shrink-0">
                  <div className="w-8 h-8 bg-green-500 rounded-md flex items-center justify-center">
                    <CheckCircleIcon className="w-5 h-5 text-white" />
                  </div>
                </div>
                <div className="ml-5 w-0 flex-1">
                  <dl>
                    <dt className="text-sm font-medium text-gray-500 dark:text-gray-400 truncate">
                      Cursos Publicados
                    </dt>
                    <dd className="text-lg font-medium text-gray-900 dark:text-white">
                      {courses.filter((c) => c.isPublished).length}
                    </dd>
                  </dl>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-gray-800 overflow-hidden shadow rounded-lg">
            <div className="p-5">
              <div className="flex items-center">
                <div className="flex-shrink-0">
                  <div className="w-8 h-8 bg-purple-500 rounded-md flex items-center justify-center">
                    <BoltIcon className="w-5 h-5 text-white" />
                  </div>
                </div>
                <div className="ml-5 w-0 flex-1">
                  <dl>
                    <dt className="text-sm font-medium text-gray-500 dark:text-gray-400 truncate">
                      Microlearnings
                    </dt>
                    <dd className="text-lg font-medium text-gray-900 dark:text-white">
                      {courses.filter((c) => c.type === 'MICROLEARNING').length}
                    </dd>
                  </dl>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-gray-800 overflow-hidden shadow rounded-lg">
            <div className="p-5">
              <div className="flex items-center">
                <div className="flex-shrink-0">
                  <div className="w-8 h-8 bg-orange-500 rounded-md flex items-center justify-center">
                    <UsersIcon className="w-5 h-5 text-white" />
                  </div>
                </div>
                <div className="ml-5 w-0 flex-1">
                  <dl>
                    <dt className="text-sm font-medium text-gray-500 dark:text-gray-400 truncate">
                      Total Matrículas
                    </dt>
                    <dd className="text-lg font-medium text-gray-900 dark:text-white">
                      {courses.reduce((sum, c) => sum + c.enrollmentsCount, 0)}
                    </dd>
                  </dl>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Course Manager */}
        <CourseManager
          courses={courses}
          isLoading={isLoading}
          onCreateCourse={handleCreateCourse}
          onUpdateCourse={handleUpdateCourse}
          onDeleteCourse={handleDeleteCourse}
          onViewCourse={handleViewCourse}
        />
      </div>

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <div className="flex items-center gap-3 mb-2">
              <div className="flex-shrink-0 w-10 h-10 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center">
                <ExclamationTriangleIcon className="w-6 h-6 text-red-600 dark:text-red-400" />
              </div>
              <DialogTitle>Excluir Curso</DialogTitle>
            </div>
            <DialogDescription>
              Tem certeza que deseja excluir o curso <strong className="font-semibold text-gray-900 dark:text-white">{courseToDelete?.name}</strong>?
              <br />
              <br />
              Esta ação não pode ser desfeita e todos os dados do curso, incluindo lições e matrículas, serão permanentemente removidos.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <button
              type="button"
              onClick={cancelDelete}
              className="px-4 py-2 text-sm font-medium rounded-lg text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 ring-1 ring-gray-300 dark:ring-gray-600 hover:bg-gray-50 dark:hover:bg-gray-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 transition-all"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={confirmDeleteCourse}
              disabled={isLoading}
              className="px-4 py-2 text-sm font-medium rounded-lg text-white bg-red-600 hover:bg-red-700 dark:bg-red-700 dark:hover:bg-red-800 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isLoading ? 'Excluindo...' : 'Excluir Curso'}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminLayout>
  )
}
