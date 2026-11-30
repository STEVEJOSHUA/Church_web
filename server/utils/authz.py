from typing import Any, Dict


def user_doc_is_admin(doc: Dict[str, Any]) -> bool:
    if doc.get("admin") is True:
        return True
    return doc.get("role") == "admin"


def user_doc_is_volunteer(doc: Dict[str, Any]) -> bool:
    if doc.get("volunteer") is True:
        return True
    return doc.get("role") == "volunteer"


def is_admin_user(user: Dict[str, Any]) -> bool:
    if user.get("admin") is True:
        return True
    return user.get("role") == "admin"


def is_volunteer_user(user: Dict[str, Any]) -> bool:
    if user.get("volunteer") is True:
        return True
    return user.get("role") == "volunteer"


def is_staff_for_attendance(user: Dict[str, Any]) -> bool:
    return is_admin_user(user) or is_volunteer_user(user)


def normalize_permissions(perms: Any) -> list[str]:
    if not isinstance(perms, list):
        return []
    out: list[str] = []
    for p in perms:
        if isinstance(p, str) and p.strip():
            out.append(p.strip())
    return sorted(set(out))


def has_any_permissions(user: Dict[str, Any]) -> bool:
    return len(normalize_permissions(user.get("permissions"))) > 0


def has_permission(user: Dict[str, Any], permission: str) -> bool:
    if is_admin_user(user):
        return True
    perms = normalize_permissions(user.get("permissions"))
    if "*" in perms or permission in perms:
        return True
    if ":" in permission:
        module, action = permission.split(":", 1)
        if f"{module}:*" in perms:
            return True
        if action == "read" and f"{module}:write" in perms:
            return True
    return False


def has_any_permission(user: Dict[str, Any], permissions: list[str]) -> bool:
    return any(has_permission(user, perm) for perm in permissions)
