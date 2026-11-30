import { useLocation } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { hasPermission } from "@/utils/permissions";

export function useStaffAccess() {
  const { user } = useAuth();
  const location = useLocation();
  const isAdmin = !!user?.admin;
  const permissions = user?.permissions || [];
  const basePath = location.pathname.startsWith("/volunteer") ? "/volunteer" : "/admin";

  const can = (permission: string) => isAdmin || hasPermission(permissions, permission);
  const canRead = (module: string) => can(`${module}:read`) || can(`${module}:write`) || can(`${module}:*`);
  const canWrite = (module: string) => can(`${module}:write`) || can(`${module}:*`);

  return {
    user,
    isAdmin,
    permissions,
    basePath,
    can,
    canRead,
    canWrite,
  };
}
