import type React from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { AchievementsPage } from '../features/education/components/achievements-page'
import { CourseCatalog } from '../features/education/components/course-catalog'
import { DashboardLayout } from '../layouts/dashboard-layout'
import { CourseDetailPage } from './course-detail-page'
import { QuizPage } from './quiz-page'

export const EducationPage: React.FC = () => {
  return (
    <DashboardLayout showBreadcrumbs={false}>
      <Routes>
        <Route index element={<Navigate to="catalog" replace />} />
        <Route path="catalog" element={<CourseCatalog />} />
        <Route path="courses/:courseId/*" element={<CourseDetailPage />} />
        <Route path="quiz/:courseId" element={<QuizPage />} />
        <Route
          path="achievements"
          element={
            <AchievementsPage
              certificates={[]} // These would come from context or API
              badges={[]}
              earnedBadges={[]}
              courses={[]}
            />
          }
        />
      </Routes>
    </DashboardLayout>
  )
}
