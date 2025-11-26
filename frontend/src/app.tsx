import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { lazy, Suspense } from 'react'
import { Route, BrowserRouter as Router, Routes } from 'react-router-dom'
import { PrivateRoute } from './components'
import { LoadingSpinner } from './components/ui/loading-spinner'
import { EnhancedToastContainer } from './components/ui/enhanced-toast-container'
import { AuthProvider } from './contexts/auth-context'
import { ThemeProvider } from './contexts/theme-context'
import { ForgotPasswordEnhancedPage } from './pages/forgot-password-enhanced'
// Eager load auth pages for better UX
import { LoginPage } from './pages/login-page'
import { RegisterPage } from './pages/register-page'
import { ResetPasswordOTPPage } from './pages/reset-password-otp'
import { ResetPasswordPage } from './pages/reset-password-page'
import { VerifyEmailPage } from './pages/verify-email-page'

// Lazy load landing page para reduzir bundle inicial
const LandingPage = lazy(() => import('./pages/landing-page').then((m) => ({ default: m.LandingPage })))

// Lazy load main application pages
const DashboardPage = lazy(() =>
  import('./pages/dashboard-page').then((m) => ({ default: m.DashboardPage }))
)
const AdminPage = lazy(() => import('./pages/admin-page').then((m) => ({ default: m.AdminPage })))
const AdminTenantsPage = lazy(() => import('./pages/admin-tenants-page'))
const AdminTenantCreatePage = lazy(() =>
  import('./pages/admin-tenant-create-page').then((m) => ({ default: m.AdminTenantCreatePage }))
)
const AdminPlansPage = lazy(() =>
  import('./pages/admin-plans-page').then((m) => ({ default: m.AdminPlansPage }))
)
const AdminNewPlanPage = lazy(() =>
  import('./pages/admin-new-plan-page').then((m) => ({ default: m.AdminNewPlanPage }))
)
const AdminEditPlanPage = lazy(() =>
  import('./pages/admin-edit-plan-page').then((m) => ({ default: m.AdminEditPlanPage }))
)
const AdminTemplatesPage = lazy(() =>
  import('./pages/admin-templates-page').then((m) => ({ default: m.AdminTemplatesPage }))
)
const AdminEducationPage = lazy(() =>
  import('./pages/admin-education-page').then((m) => ({ default: m.AdminEducationPage }))
)
const AdminNewCoursePage = lazy(() =>
  import('./pages/admin-new-course-page').then((m) => ({ default: m.AdminNewCoursePage }))
)
const AdminAuditPage = lazy(() =>
  import('./pages/admin-audit-page').then((m) => ({ default: m.AdminAuditPage }))
)
const AdminUsagePage = lazy(() =>
  import('./pages/admin-usage-page').then((m) => ({ default: m.AdminUsagePage }))
)
const AdminSettingsPage = lazy(() =>
  import('./pages/admin-settings-page').then((m) => ({ default: m.AdminSettingsPage }))
)
const AdminPaymentsPage = lazy(() =>
  import('./pages/admin-payments-page').then((m) => ({ default: m.AdminPaymentsPage }))
)
const ClientsPage = lazy(() =>
  import('./pages/clients-page').then((m) => ({ default: m.ClientsPage }))
)
const ClientNewPage = lazy(() =>
  import('./pages/client-new-page').then((m) => ({ default: m.ClientNewPage }))
)
const ClientEditPage = lazy(() =>
  import('./pages/client-edit-page').then((m) => ({ default: m.ClientEditPage }))
)
const ClientQRCodePage = lazy(() =>
  import('./pages/client-qrcode-page').then((m) => ({ default: m.ClientQRCodePage }))
)
const ComplaintsPage = lazy(() =>
  import('./pages/complaints-page').then((m) => ({ default: m.ComplaintsPage }))
)
const DocumentsPage = lazy(() =>
  import('./pages/documents-page').then((m) => ({ default: m.DocumentsPage }))
)
const TemplateCreatePage = lazy(() =>
  import('./pages/template-create-page').then((m) => ({ default: m.TemplateCreatePage }))
)
const TemplateEditPage = lazy(() =>
  import('./pages/template-edit-page').then((m) => ({ default: m.TemplateEditPage }))
)
const TemplatePreviewPage = lazy(() =>
  import('./pages/template-preview-page').then((m) => ({ default: m.TemplatePreviewPage }))
)
const TemplateFillPage = lazy(() =>
  import('./pages/template-fill-page').then((m) => ({ default: m.TemplateFillPage }))
)
const EducationPage = lazy(() =>
  import('./pages/education-page').then((m) => ({ default: m.EducationPage }))
)
const NotificationsPage = lazy(() =>
  import('./pages/notifications-page').then((m) => ({ default: m.NotificationsPage }))
)
const NPSPage = lazy(() => import('./pages/nps-page').then((m) => ({ default: m.NPSPage })))
const NPSSurveyCreatePage = lazy(() => import('./pages/nps-survey-create-page').then((m) => ({ default: m.NPSSurveyCreatePage })))
const ReportsPage = lazy(() =>
  import('./pages/reports-page').then((m) => ({ default: m.ReportsPage }))
)
const ExportReportPage = lazy(() =>
  import('./pages/export-report-page').then((m) => ({ default: m.ExportReportPage }))
)
const ProfilePage = lazy(() =>
  import('./pages/profile-page').then((m) => ({ default: m.ProfilePage }))
)
const TenantPage = lazy(() =>
  import('./pages/tenant-page').then((m) => ({ default: m.TenantPage }))
)
const ClinicSettingsPage = lazy(() =>
  import('./pages/clinic-settings-page').then((m) => ({ default: m.ClinicSettingsPage }))
)
const ClinicBillingPage = lazy(() =>
  import('./pages/clinic-billing-page').then((m) => ({ default: m.ClinicBillingPage }))
)

// Public pages
const PublicNPSPage = lazy(() =>
  import('./pages/public-nps-page').then((m) => ({ default: m.PublicNPSPage }))
)
const PublicClientRegisterPage = lazy(() =>
  import('./pages/public-client-register-page').then((m) => ({ default: m.PublicClientRegisterPage }))
)
const CheckoutPage = lazy(() =>
  import('./pages/checkout-page').then((m) => ({ default: m.CheckoutPage }))
)
const PaymentPendingPage = lazy(() =>
  import('./pages/payment-pending-page').then((m) => ({ default: m.PaymentPendingPage }))
)

// Patient portal pages
const PatientDashboardPage = lazy(() =>
  import('./pages/patient-dashboard-page').then((m) => ({ default: m.PatientDashboardPage }))
)
const PatientComplaintsPage = lazy(() =>
  import('./pages/patient-complaints-page').then((m) => ({ default: m.PatientComplaintsPage }))
)
const PatientNewComplaintPage = lazy(() =>
  import('./pages/patient-new-complaint-page').then((m) => ({
    default: m.PatientNewComplaintPage,
  }))
)
const PatientComplaintDetailPage = lazy(() =>
  import('./pages/patient-complaint-detail-page').then((m) => ({
    default: m.PatientComplaintDetailPage,
  }))
)
const PatientFeedbackPage = lazy(() =>
  import('./pages/patient-feedback-page').then((m) => ({ default: m.PatientFeedbackPage }))
)
const PatientFeedbackDetailPage = lazy(() =>
  import('./pages/patient-feedback-detail-page').then((m) => ({ default: m.PatientFeedbackDetailPage }))
)
const PatientNewFeedbackPage = lazy(() =>
  import('./pages/patient-new-feedback-page').then((m) => ({ default: m.PatientNewFeedbackPage }))
)
const PatientProfilePage = lazy(() =>
  import('./pages/patient-profile-page').then((m) => ({ default: m.PatientProfilePage }))
)

// Create a client for React Query
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000, // 5 minutes
      gcTime: 10 * 60 * 1000, // 10 minutes (garbage collection time)
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
})

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <Router>
          <AuthProvider>
            <div className="App">
              <Routes>
                {/* Landing page - always public */}
                <Route
                  path="/"
                  element={
                    <Suspense fallback={<LoadingSpinner />}>
                      <LandingPage />
                    </Suspense>
                  }
                />

                {/* Public routes - no lazy loading for auth pages */}
                <Route path="/login" element={<LoginPage />} />
                {/* Registration disabled - only via checkout */}
                {/* <Route path="/register" element={<RegisterPage />} /> */}
                <Route path="/forgot-password" element={<ForgotPasswordEnhancedPage />} />
                <Route path="/reset-password-otp" element={<ResetPasswordOTPPage />} />
                <Route path="/reset-password" element={<ResetPasswordPage />} />
                <Route path="/verify-email" element={<VerifyEmailPage />} />

                {/* Public NPS Survey */}
                <Route
                  path="/survey/nps/:token"
                  element={
                    <Suspense fallback={<LoadingSpinner />}>
                      <PublicNPSPage />
                    </Suspense>
                  }
                />
                <Route
                  path="/public/nps/:token"
                  element={
                    <Suspense fallback={<LoadingSpinner />}>
                      <PublicNPSPage />
                    </Suspense>
                  }
                />
                <Route
                  path="/public/register/:tenantId"
                  element={
                    <Suspense fallback={<LoadingSpinner />}>
                      <PublicClientRegisterPage />
                    </Suspense>
                  }
                />

                {/* Checkout Page */}
                <Route
                  path="/checkout"
                  element={
                    <Suspense fallback={<LoadingSpinner />}>
                      <CheckoutPage />
                    </Suspense>
                  }
                />

                {/* Payment Pending Page */}
                <Route
                  path="/payment-pending"
                  element={
                    <Suspense fallback={<LoadingSpinner />}>
                      <PaymentPendingPage />
                    </Suspense>
                  }
                />

                {/* Protected routes with lazy loading and Suspense */}
                <Route
                  path="/dashboard"
                  element={
                    <PrivateRoute>
                      <Suspense fallback={<LoadingSpinner />}>
                        <DashboardPage />
                      </Suspense>
                    </PrivateRoute>
                  }
                />

                {/* Clients routes */}
                <Route
                  path="/clients"
                  element={
                    <PrivateRoute>
                      <Suspense fallback={<LoadingSpinner />}>
                        <ClientsPage />
                      </Suspense>
                    </PrivateRoute>
                  }
                />
                <Route
                  path="/clients/new"
                  element={
                    <PrivateRoute>
                      <Suspense fallback={<LoadingSpinner />}>
                        <ClientNewPage />
                      </Suspense>
                    </PrivateRoute>
                  }
                />
                <Route
                  path="/clients/:id/edit"
                  element={
                    <PrivateRoute>
                      <Suspense fallback={<LoadingSpinner />}>
                        <ClientEditPage />
                      </Suspense>
                    </PrivateRoute>
                  }
                />
                <Route
                  path="/clients/qrcode"
                  element={
                    <PrivateRoute>
                      <Suspense fallback={<LoadingSpinner />}>
                        <ClientQRCodePage />
                      </Suspense>
                    </PrivateRoute>
                  }
                />

                {/* Complaints routes */}
                <Route
                  path="/complaints"
                  element={
                    <PrivateRoute>
                      <Suspense fallback={<LoadingSpinner />}>
                        <ComplaintsPage />
                      </Suspense>
                    </PrivateRoute>
                  }
                />

                {/* Documents routes */}
                <Route
                  path="/documents"
                  element={
                    <PrivateRoute>
                      <Suspense fallback={<LoadingSpinner />}>
                        <DocumentsPage />
                      </Suspense>
                    </PrivateRoute>
                  }
                />
                <Route
                  path="/documents/templates/new"
                  element={
                    <PrivateRoute allowedRoles={['SUPER_ADMIN', 'super_admin']}>
                      <Suspense fallback={<LoadingSpinner />}>
                        <TemplateCreatePage />
                      </Suspense>
                    </PrivateRoute>
                  }
                />
                <Route
                  path="/documents/templates/:templateId/edit"
                  element={
                    <PrivateRoute allowedRoles={['SUPER_ADMIN', 'super_admin']}>
                      <Suspense fallback={<LoadingSpinner />}>
                        <TemplateEditPage />
                      </Suspense>
                    </PrivateRoute>
                  }
                />
                <Route
                  path="/documents/templates/:templateId/preview"
                  element={
                    <PrivateRoute>
                      <Suspense fallback={<LoadingSpinner />}>
                        <TemplatePreviewPage />
                      </Suspense>
                    </PrivateRoute>
                  }
                />
                <Route
                  path="/documents/templates/:templateId/fill"
                  element={
                    <PrivateRoute>
                      <Suspense fallback={<LoadingSpinner />}>
                        <TemplateFillPage />
                      </Suspense>
                    </PrivateRoute>
                  }
                />

                {/* Education routes */}
                <Route
                  path="/education/*"
                  element={
                    <PrivateRoute>
                      <Suspense fallback={<LoadingSpinner />}>
                        <EducationPage />
                      </Suspense>
                    </PrivateRoute>
                  }
                />

                {/* Training routes (alias for education) */}
                <Route
                  path="/training/*"
                  element={
                    <PrivateRoute>
                      <Suspense fallback={<LoadingSpinner />}>
                        <EducationPage />
                      </Suspense>
                    </PrivateRoute>
                  }
                />

                {/* NPS routes */}
                <Route
                  path="/nps"
                  element={
                    <PrivateRoute>
                      <Suspense fallback={<LoadingSpinner />}>
                        <NPSPage />
                      </Suspense>
                    </PrivateRoute>
                  }
                />
                <Route
                  path="/nps/surveys/new"
                  element={
                    <PrivateRoute>
                      <Suspense fallback={<LoadingSpinner />}>
                        <NPSSurveyCreatePage />
                      </Suspense>
                    </PrivateRoute>
                  }
                />
                <Route
                  path="/nps/surveys/edit/:id"
                  element={
                    <PrivateRoute>
                      <Suspense fallback={<LoadingSpinner />}>
                        <NPSSurveyCreatePage />
                      </Suspense>
                    </PrivateRoute>
                  }
                />

                {/* Reports routes */}
                <Route
                  path="/reports"
                  element={
                    <PrivateRoute>
                      <Suspense fallback={<LoadingSpinner />}>
                        <ReportsPage />
                      </Suspense>
                    </PrivateRoute>
                  }
                />
                <Route
                  path="/reports/export"
                  element={
                    <PrivateRoute>
                      <Suspense fallback={<LoadingSpinner />}>
                        <ExportReportPage />
                      </Suspense>
                    </PrivateRoute>
                  }
                />

                {/* Profile */}
                <Route
                  path="/profile"
                  element={
                    <PrivateRoute>
                      <Suspense fallback={<LoadingSpinner />}>
                        <ProfilePage />
                      </Suspense>
                    </PrivateRoute>
                  }
                />

                {/* Clinic Settings (for ADMIN users) */}
                <Route
                  path="/clinic/settings"
                  element={
                    <PrivateRoute>
                      <Suspense fallback={<LoadingSpinner />}>
                        <ClinicSettingsPage />
                      </Suspense>
                    </PrivateRoute>
                  }
                />

                {/* Clinic Billing (for ADMIN users) */}
                <Route
                  path="/clinic/billing"
                  element={
                    <PrivateRoute allowedRoles={['ADMIN', 'SUPER_ADMIN']}>
                      <Suspense fallback={<LoadingSpinner />}>
                        <ClinicBillingPage />
                      </Suspense>
                    </PrivateRoute>
                  }
                />

                {/* Settings (redirect to admin settings) */}
                <Route
                  path="/settings"
                  element={
                    <PrivateRoute allowedRoles={['SUPER_ADMIN', 'super_admin']}>
                      <Suspense fallback={<LoadingSpinner />}>
                        <AdminSettingsPage />
                      </Suspense>
                    </PrivateRoute>
                  }
                />

                {/* Tenant Info */}
                <Route
                  path="/tenant"
                  element={
                    <PrivateRoute>
                      <Suspense fallback={<LoadingSpinner />}>
                        <TenantPage />
                      </Suspense>
                    </PrivateRoute>
                  }
                />

                {/* Admin routes - apenas SUPER_ADMIN */}
                <Route
                  path="/admin"
                  element={
                    <PrivateRoute allowedRoles={['SUPER_ADMIN', 'super_admin']}>
                      <Suspense fallback={<LoadingSpinner />}>
                        <AdminPage />
                      </Suspense>
                    </PrivateRoute>
                  }
                />
                <Route
                  path="/admin/tenants"
                  element={
                    <PrivateRoute allowedRoles={['SUPER_ADMIN', 'super_admin']}>
                      <Suspense fallback={<LoadingSpinner />}>
                        <AdminTenantsPage />
                      </Suspense>
                    </PrivateRoute>
                  }
                />
                <Route
                  path="/admin/tenants/new"
                  element={
                    <PrivateRoute allowedRoles={['SUPER_ADMIN', 'super_admin']}>
                      <Suspense fallback={<LoadingSpinner />}>
                        <AdminTenantCreatePage />
                      </Suspense>
                    </PrivateRoute>
                  }
                />
                <Route
                  path="/admin/tenants/edit/:id"
                  element={
                    <PrivateRoute allowedRoles={['SUPER_ADMIN', 'super_admin']}>
                      <Suspense fallback={<LoadingSpinner />}>
                        <AdminTenantCreatePage />
                      </Suspense>
                    </PrivateRoute>
                  }
                />
                <Route
                  path="/admin/plans"
                  element={
                    <PrivateRoute allowedRoles={['SUPER_ADMIN', 'super_admin']}>
                      <Suspense fallback={<LoadingSpinner />}>
                        <AdminPlansPage />
                      </Suspense>
                    </PrivateRoute>
                  }
                />
                <Route
                  path="/admin/plans/new"
                  element={
                    <PrivateRoute allowedRoles={['SUPER_ADMIN', 'super_admin']}>
                      <Suspense fallback={<LoadingSpinner />}>
                        <AdminNewPlanPage />
                      </Suspense>
                    </PrivateRoute>
                  }
                />
                <Route
                  path="/admin/plans/edit/:id"
                  element={
                    <PrivateRoute allowedRoles={['SUPER_ADMIN', 'super_admin']}>
                      <Suspense fallback={<LoadingSpinner />}>
                        <AdminEditPlanPage />
                      </Suspense>
                    </PrivateRoute>
                  }
                />
                {/* Templates management for SUPER_ADMIN */}
                <Route
                  path="/documents/templates"
                  element={
                    <PrivateRoute allowedRoles={['SUPER_ADMIN', 'super_admin']}>
                      <Suspense fallback={<LoadingSpinner />}>
                        <AdminTemplatesPage />
                      </Suspense>
                    </PrivateRoute>
                  }
                />
                {/* Templates management/view - SUPER_ADMIN manages, ADMIN/EQUIPE fill */}
                <Route
                  path="/admin/templates"
                  element={
                    <PrivateRoute allowedRoles={['SUPER_ADMIN', 'super_admin', 'ADMIN', 'admin', 'EQUIPE', 'equipe']}>
                      <Suspense fallback={<LoadingSpinner />}>
                        <AdminTemplatesPage />
                      </Suspense>
                    </PrivateRoute>
                  }
                />
                <Route
                  path="/admin/education"
                  element={
                    <PrivateRoute allowedRoles={['SUPER_ADMIN', 'super_admin']}>
                      <Suspense fallback={<LoadingSpinner />}>
                        <AdminEducationPage />
                      </Suspense>
                    </PrivateRoute>
                  }
                />
                <Route
                  path="/admin/education/new"
                  element={
                    <PrivateRoute allowedRoles={['SUPER_ADMIN', 'super_admin']}>
                      <Suspense fallback={<LoadingSpinner />}>
                        <AdminNewCoursePage />
                      </Suspense>
                    </PrivateRoute>
                  }
                />
                <Route
                  path="/admin/education/edit/:id"
                  element={
                    <PrivateRoute allowedRoles={['SUPER_ADMIN', 'super_admin']}>
                      <Suspense fallback={<LoadingSpinner />}>
                        <AdminNewCoursePage />
                      </Suspense>
                    </PrivateRoute>
                  }
                />
                <Route
                  path="/admin/audit"
                  element={
                    <PrivateRoute allowedRoles={['SUPER_ADMIN', 'super_admin']}>
                      <Suspense fallback={<LoadingSpinner />}>
                        <AdminAuditPage />
                      </Suspense>
                    </PrivateRoute>
                  }
                />
                <Route
                  path="/admin/usage"
                  element={
                    <PrivateRoute allowedRoles={['SUPER_ADMIN', 'super_admin']}>
                      <Suspense fallback={<LoadingSpinner />}>
                        <AdminUsagePage />
                      </Suspense>
                    </PrivateRoute>
                  }
                />
                <Route
                  path="/admin/settings"
                  element={
                    <PrivateRoute allowedRoles={['SUPER_ADMIN', 'super_admin']}>
                      <Suspense fallback={<LoadingSpinner />}>
                        <AdminSettingsPage />
                      </Suspense>
                    </PrivateRoute>
                  }
                />
                <Route
                  path="/admin/payments"
                  element={
                    <PrivateRoute allowedRoles={['SUPER_ADMIN', 'super_admin']}>
                      <Suspense fallback={<LoadingSpinner />}>
                        <AdminPaymentsPage />
                      </Suspense>
                    </PrivateRoute>
                  }
                />

                {/* Notifications routes */}
                <Route
                  path="/notifications"
                  element={
                    <PrivateRoute>
                      <Suspense fallback={<LoadingSpinner />}>
                        <NotificationsPage />
                      </Suspense>
                    </PrivateRoute>
                  }
                />

                {/* Patient Portal */}
                <Route
                  path="/patient"
                  element={
                    <PrivateRoute>
                      <Suspense fallback={<LoadingSpinner />}>
                        <PatientDashboardPage />
                      </Suspense>
                    </PrivateRoute>
                  }
                />

                {/* Patient Complaints */}
                <Route
                  path="/patient/complaints"
                  element={
                    <PrivateRoute>
                      <Suspense fallback={<LoadingSpinner />}>
                        <PatientComplaintsPage />
                      </Suspense>
                    </PrivateRoute>
                  }
                />

                {/* Patient New Complaint - DEVE VIR ANTES DO :id */}
                <Route
                  path="/patient/complaints/new"
                  element={
                    <PrivateRoute>
                      <Suspense fallback={<LoadingSpinner />}>
                        <PatientNewComplaintPage />
                      </Suspense>
                    </PrivateRoute>
                  }
                />

                {/* Patient Complaint Detail */}
                <Route
                  path="/patient/complaints/:id"
                  element={
                    <PrivateRoute>
                      <Suspense fallback={<LoadingSpinner />}>
                        <PatientComplaintDetailPage />
                      </Suspense>
                    </PrivateRoute>
                  }
                />

                {/* Patient Feedback */}
                <Route
                  path="/patient/feedback"
                  element={
                    <PrivateRoute>
                      <Suspense fallback={<LoadingSpinner />}>
                        <PatientFeedbackPage />
                      </Suspense>
                    </PrivateRoute>
                  }
                />

                {/* Patient New Feedback - DEVE VIR ANTES DO :id */}
                <Route
                  path="/patient/feedback/new"
                  element={
                    <PrivateRoute>
                      <Suspense fallback={<LoadingSpinner />}>
                        <PatientNewFeedbackPage />
                      </Suspense>
                    </PrivateRoute>
                  }
                />

                {/* Patient Feedback Detail */}
                <Route
                  path="/patient/feedback/:id"
                  element={
                    <PrivateRoute>
                      <Suspense fallback={<LoadingSpinner />}>
                        <PatientFeedbackDetailPage />
                      </Suspense>
                    </PrivateRoute>
                  }
                />

                {/* Patient Profile */}
                <Route
                  path="/patient/profile"
                  element={
                    <PrivateRoute>
                      <Suspense fallback={<LoadingSpinner />}>
                        <PatientProfilePage />
                      </Suspense>
                    </PrivateRoute>
                  }
                />

                {/* 404 fallback */}
                <Route
                  path="*"
                  element={
                    <div className="min-h-screen bg-gray-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
                      <div className="sm:mx-auto sm:w-full sm:max-w-md">
                        <div className="bg-white py-8 px-4 shadow sm:rounded-lg sm:px-10">
                          <div className="text-center">
                            <h2 className="text-xl font-extrabold text-gray-900">
                              Página não encontrada
                            </h2>
                            <p className="mt-2 text-sm text-gray-600">
                              A página que você está procurando não existe.
                            </p>
                            <div className="mt-6">
                              <button
                                type="button"
                                onClick={() => window.history.back()}
                                className="btn-primary py-2 px-4"
                              >
                                Voltar
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  }
                />
              </Routes>

              {/* Enhanced Toast notifications */}
              <EnhancedToastContainer />
            </div>
          </AuthProvider>
        </Router>
      </ThemeProvider>
    </QueryClientProvider>
  )
}

export default App
