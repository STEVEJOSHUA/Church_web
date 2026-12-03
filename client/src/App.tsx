import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import { hasPermission } from "@/utils/permissions";
import { AppThemeProvider } from "@/components/AppThemeProvider";
import { DocumentTitle } from "@/components/DocumentTitle";
import { LoadingScreen } from "@/components/QueryState";
import { AdminLayout } from "@/components/layout/AdminLayout";
import { UserLayout } from "@/components/layout/UserLayout";
const AdminLogin = lazy(() => import("./pages/AdminLogin"));
const UserLogin = lazy(() => import("./pages/UserLogin"));
const VolunteerLogin = lazy(() => import("./pages/VolunteerLogin"));
import { VolunteerLayout } from "@/components/layout/VolunteerLayout";
const Dashboard = lazy(() => import("./pages/Dashboard"));
const People = lazy(() => import("./pages/People"));
const MemberIds = lazy(() => import("./pages/MemberIds"));
const Households = lazy(() => import("./pages/Households"));
const FamilyTree = lazy(() => import("./pages/FamilyTree"));
const Groups = lazy(() => import("./pages/Groups"));
const Events = lazy(() => import("./pages/Events"));
const Attendance = lazy(() => import("./pages/Attendance"));
const Tasks = lazy(() => import("./pages/Tasks"));
const Announcements = lazy(() => import("./pages/Announcements"));
const Blessings = lazy(() => import("./pages/Blessings"));
const Settings = lazy(() => import("./pages/Settings"));
const Volunteers = lazy(() => import("./pages/Volunteers"));
const Passwords = lazy(() => import("./pages/Passwords"));
const Marriage = lazy(() => import("./pages/Marriage"));
const Areas = lazy(() => import("./pages/Areas"));
const UserDashboard = lazy(() => import("./pages/user/UserDashboard"));
const UserHousehold = lazy(() => import("./pages/user/UserHousehold"));
const UserFamilyTree = lazy(() => import("./pages/user/UserFamilyTree"));
const UserAnnouncements = lazy(() => import("./pages/user/UserAnnouncements"));
const UserEvents = lazy(() => import("./pages/user/UserEvents"));
const UserTasks = lazy(() => import("./pages/user/UserTasks"));
const UserBlessings = lazy(() => import("./pages/user/UserBlessings"));
const UserProfile = lazy(() => import("./pages/user/UserProfile"));
const UserAttendance = lazy(() => import("./pages/user/UserAttendance"));
const UserGroups = lazy(() => import("./pages/user/UserGroups"));
const NotFound = lazy(() => import("./pages/NotFound"));
const Landing = lazy(() => import("./pages/Landing"));
const PrivacyPolicy = lazy(() => import("./pages/legal/PrivacyPolicy"));
const Terms = lazy(() => import("./pages/legal/Terms"));
const DataProtection = lazy(() => import("./pages/legal/DataProtection"));
const CookiesPage = lazy(() => import("./pages/legal/Cookies"));
const AccessibilityPage = lazy(() => import("./pages/legal/Accessibility"));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

const ProtectedRoute = ({
  children,
  role,
}: {
  children: React.ReactNode;
  role: "admin" | "user" | "volunteer";
}) => {
  const { user, loading } = useAuth();

  if (loading) {
    return <LoadingScreen label="Signing you in" />;
  }

  if (!user) {
    const loginPath =
      role === "admin" ? "/admin/login" : role === "volunteer" ? "/volunteer/login" : "/user/login";
    return <Navigate to={loginPath} replace />;
  }

  if (role === "admin") {
    if (!user.admin) {
      return <Navigate to="/admin/login" replace />;
    }
  } else if (role === "volunteer") {
    if (!user.volunteer || user.admin) {
      return <Navigate to="/volunteer/login" replace />;
    }
  } else {
    if (user.admin || user.volunteer || !user.personId) {
      return <Navigate to="/user/login" replace />;
    }
  }

  return <>{children}</>;
};

const VolunteerRoutes = () => {
  const { user } = useAuth();
  const permissions = user?.permissions || [];
  const firstAllowed =
    ["dashboard", "attendance", "events", "people", "tasks", "groups", "households", "announcements", "blessings", "areas"]
      .filter((m) => hasPermission(permissions, `${m}:read`))
      .map((m) => `/volunteer/${m}`)[0] || "/volunteer/no-access";

  return (
    <Routes>
      <Route path="/" element={<Navigate to={firstAllowed} replace />} />
      {hasPermission(permissions, "dashboard:read") && <Route path="/dashboard" element={<Dashboard />} />}
      {hasPermission(permissions, "people:read") && <Route path="/people" element={<People />} />}
      {hasPermission(permissions, "households:read") && <Route path="/households" element={<Households />} />}
      {hasPermission(permissions, "groups:read") && <Route path="/groups" element={<Groups />} />}
      {hasPermission(permissions, "events:read") && <Route path="/events" element={<Events />} />}
      {hasPermission(permissions, "attendance:read") && <Route path="/attendance" element={<Attendance mode="volunteer" />} />}
      {hasPermission(permissions, "tasks:read") && <Route path="/tasks" element={<Tasks />} />}
      {hasPermission(permissions, "announcements:read") && <Route path="/announcements" element={<Announcements />} />}
      {hasPermission(permissions, "blessings:read") && <Route path="/blessings" element={<Blessings />} />}
      {hasPermission(permissions, "areas:read") && <Route path="/areas" element={<Areas />} />}
      <Route
        path="/no-access"
        element={
          <div className="mx-auto max-w-md py-16 text-center">
            <h1 className="font-display text-2xl">No areas assigned yet</h1>
            <p className="mt-2 text-muted-foreground">Please ask the church office to assign the areas you serve in.</p>
          </div>
        }
      />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
};

const App = () => (
  <AppThemeProvider>
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter
          future={{
            v7_startTransition: true,
            v7_relativeSplatPath: true,
          }}
        >
          <DocumentTitle />
          <Suspense fallback={<LoadingScreen label="Loading" />}>
          <Routes>
            <Route path="/admin/login" element={<AdminLogin />} />
            <Route path="/user/login" element={<UserLogin />} />
            <Route path="/volunteer/login" element={<VolunteerLogin />} />
            <Route
              path="/admin/*"
              element={
                <ProtectedRoute role="admin">
                  <AdminLayout>
                    <Routes>
                      <Route path="/" element={<Navigate to="/admin/dashboard" replace />} />
                      <Route path="/dashboard" element={<Dashboard />} />
                      <Route path="/people" element={<People />} />
                      <Route path="/member-ids" element={<MemberIds />} />
                      <Route path="/marriage" element={<Marriage />} />
                      <Route path="/areas" element={<Areas />} />
                      <Route path="/households" element={<Households />} />
                      <Route path="/family-tree" element={<FamilyTree />} />
                      <Route path="/groups" element={<Groups />} />
                      <Route path="/events" element={<Events />} />
                      <Route path="/attendance" element={<Attendance />} />
                      <Route path="/tasks" element={<Tasks />} />
                      <Route path="/announcements" element={<Announcements />} />
                      <Route path="/blessings" element={<Blessings />} />
                      <Route path="/volunteers" element={<Volunteers />} />
                      <Route path="/passwords" element={<Passwords />} />
                      <Route path="/settings" element={<Settings />} />
                      <Route path="*" element={<NotFound />} />
                    </Routes>
                  </AdminLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/user/*"
              element={
                <ProtectedRoute role="user">
                  <UserLayout>
                    <Routes>
                      <Route path="/" element={<Navigate to="/user/dashboard" replace />} />
                      <Route path="/dashboard" element={<UserDashboard />} />
                      <Route path="/household" element={<UserHousehold />} />
                      <Route path="/family-tree" element={<UserFamilyTree />} />
                      <Route path="/announcements" element={<UserAnnouncements />} />
                      <Route path="/events" element={<UserEvents />} />
                      <Route path="/tasks" element={<UserTasks />} />
                      <Route path="/blessings" element={<UserBlessings />} />
                      <Route path="/attendance" element={<UserAttendance />} />
                      <Route path="/groups" element={<UserGroups />} />
                      <Route path="/profile" element={<UserProfile />} />
                      <Route path="*" element={<NotFound />} />
                    </Routes>
                  </UserLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/volunteer/*"
              element={
                <ProtectedRoute role="volunteer">
                  <VolunteerLayout>
                    <VolunteerRoutes />
                  </VolunteerLayout>
                </ProtectedRoute>
              }
            />
            <Route path="/" element={<Landing />} />
            <Route path="/privacy" element={<PrivacyPolicy />} />
            <Route path="/terms" element={<Terms />} />
            <Route path="/data-protection" element={<DataProtection />} />
            <Route path="/cookies" element={<CookiesPage />} />
            <Route path="/accessibility" element={<AccessibilityPage />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
          </Suspense>
        </BrowserRouter>
      </TooltipProvider>
    </AuthProvider>
  </QueryClientProvider>
  </AppThemeProvider>
);

export default App;
