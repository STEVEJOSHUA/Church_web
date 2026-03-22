import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import { AdminLayout } from "@/components/layout/AdminLayout";
import { UserLayout } from "@/components/layout/UserLayout";
import AdminLogin from "./pages/AdminLogin";
import UserLogin from "./pages/UserLogin";
import Dashboard from "./pages/Dashboard";
import People from "./pages/People";
import Households from "./pages/Households";
import FamilyTree from "./pages/FamilyTree";
import Groups from "./pages/Groups";
import Events from "./pages/Events";
import Attendance from "./pages/Attendance";
import Tasks from "./pages/Tasks";
import Announcements from "./pages/Announcements";
import Blessings from "./pages/Blessings";
import Settings from "./pages/Settings";
import UserDashboard from "./pages/user/UserDashboard";
import UserHousehold from "./pages/user/UserHousehold";
import UserFamilyTree from "./pages/user/UserFamilyTree";
import UserAnnouncements from "./pages/user/UserAnnouncements";
import UserEvents from "./pages/user/UserEvents";
import UserTasks from "./pages/user/UserTasks";
import UserBlessings from "./pages/user/UserBlessings";
import UserProfile from "./pages/user/UserProfile";
import UserAttendance from "./pages/user/UserAttendance";
import UserGroups from "./pages/user/UserGroups";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const ProtectedRoute = ({ children, role }: { children: React.ReactNode; role: "admin" | "user" }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return <div className="flex items-center justify-center min-h-screen">Loading...</div>;
  }

  if (!user) {
    return <Navigate to={role === "admin" ? "/admin/login" : "/user/login"} replace />;
  }

  if (role === "admin") {
    if (!user.admin) {
      return <Navigate to="/admin/login" replace />;
    }
  } else {
    if (user.admin || !user.personId) {
      return <Navigate to="/user/login" replace />;
    }
  }

  return <>{children}</>;
};

const App = () => (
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
          <Routes>
            <Route path="/admin/login" element={<AdminLogin />} />
            <Route path="/user/login" element={<UserLogin />} />
            <Route
              path="/admin/*"
              element={
                <ProtectedRoute role="admin">
                  <AdminLayout>
                    <Routes>
                      <Route path="/" element={<Navigate to="/admin/dashboard" replace />} />
                      <Route path="/dashboard" element={<Dashboard />} />
                      <Route path="/people" element={<People />} />
                      <Route path="/households" element={<Households />} />
                      <Route path="/family-tree" element={<FamilyTree />} />
                      <Route path="/groups" element={<Groups />} />
                      <Route path="/events" element={<Events />} />
                      <Route path="/attendance" element={<Attendance />} />
                      <Route path="/tasks" element={<Tasks />} />
                      <Route path="/announcements" element={<Announcements />} />
                      <Route path="/blessings" element={<Blessings />} />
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
            <Route path="/" element={<Navigate to="/admin/login" replace />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
    </AuthProvider>
  </QueryClientProvider>
);

export default App;
