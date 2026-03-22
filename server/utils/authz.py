from typing import Any, Dict


def user_doc_is_admin(doc: Dict[str, Any]) -> bool:
    if doc.get("admin") is True:
        return True
    return doc.get("role") == "admin"


def is_admin_user(user: Dict[str, Any]) -> bool:
    if user.get("admin") is True:
        return True
    return user.get("role") == "admin"
