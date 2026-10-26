import { Route, Routes } from "react-router-dom";
import { RequireAuth } from "./RequireAuth";
import { PublicFooter } from "../components/layout/public-footer";
import { PublicNav } from "../components/layout/public-nav";
import { DashboardLayout } from "../layouts/dashboard-layout";
import { AuthPage } from "../pages/public/AuthPage";
import { ResetPasswordPage } from "../pages/public/ResetPasswordPage";
import { EventDetailPage } from "../pages/public/EventDetailPage";
import { EventsPage } from "../pages/public/EventsPage";
import { LandingPage } from "../pages/public/LandingPage";
import { DashboardActivityPage } from "../pages/dashboard/DashboardActivityPage";
import { DashboardAnalyticsPage } from "../pages/dashboard/DashboardAnalyticsPage";
import { DashboardAttendeesPage } from "../pages/dashboard/DashboardAttendeesPage";
import { DashboardCalendarPage } from "../pages/dashboard/DashboardCalendarPage";
import { DashboardEventsPage } from "../pages/dashboard/DashboardEventsPage";
import { DashboardHomePage } from "../pages/dashboard/DashboardHomePage";
import { DashboardSettingsPage } from "../pages/dashboard/DashboardSettingsPage";
import { EventEditorPage } from "../pages/dashboard/EventEditorPage";
import { NotFoundPage } from "../pages/NotFoundPage";

function PublicEventDetailRoute() {
  return <div className="min-h-screen bg-[var(--canvas)]"><PublicNav /><main id="main-content" tabIndex={-1} className="container-shell py-8 outline-none sm:py-12"><EventDetailPage /></main><PublicFooter /></div>;
}

export function AppRoutes() {
  return <Routes>
    <Route path="/" element={<LandingPage />} />
    <Route path="/events" element={<EventsPage />} />
    <Route path="/events/:id" element={<PublicEventDetailRoute />} />
    <Route path="/login" element={<AuthPage mode="login" />} />
    <Route path="/signup" element={<AuthPage mode="signup" />} />
    <Route path="/forgot-password" element={<AuthPage mode="forgot" />} />
    <Route path="/reset-password" element={<ResetPasswordPage />} />
    <Route path="/dashboard" element={<RequireAuth><DashboardLayout /></RequireAuth>}>
      <Route index element={<DashboardHomePage />} />
      <Route path="events" element={<DashboardEventsPage />} />
      <Route path="events/new" element={<EventEditorPage />} />
      <Route path="events/:id" element={<EventDetailPage />} />
      <Route path="events/:id/edit" element={<EventEditorPage />} />
      <Route path="attendees" element={<DashboardAttendeesPage />} />
      <Route path="calendar" element={<DashboardCalendarPage />} />
      <Route path="analytics" element={<DashboardAnalyticsPage />} />
      <Route path="activity" element={<DashboardActivityPage />} />
      <Route path="settings" element={<DashboardSettingsPage />} />
    </Route>
    <Route path="*" element={<NotFoundPage />} />
  </Routes>;
}
