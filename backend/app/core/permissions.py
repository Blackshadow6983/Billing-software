"""Role and permission definitions for QT ERP RBAC foundation."""

DEFAULT_ROLES: dict[str, dict[str, object]] = {
    "admin": {
        "description": "System administrator with full access",
        "permissions": [
            "dashboard:read",
            "users:read",
            "users:write",
            "roles:read",
            "audit:read",
            "settings:read",
            "settings:write",
        ],
    },
    "manager": {
        "description": "Shop manager",
        "permissions": [
            "dashboard:read",
            "users:read",
            "audit:read",
            "settings:read",
        ],
    },
    "billing_clerk": {
        "description": "Billing counter operator",
        "permissions": [
            "dashboard:read",
        ],
    },
    "inventory_clerk": {
        "description": "Inventory and stock operator",
        "permissions": [
            "dashboard:read",
        ],
    },
    "viewer": {
        "description": "Read-only observer",
        "permissions": [
            "dashboard:read",
        ],
    },
}
