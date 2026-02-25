export const appRoles = ["BUYER", "SELLER", "ADMIN"] as const;

export type AppRole = (typeof appRoles)[number];

type PermissionSet = {
  canBuy: boolean;
  canSell: boolean;
  canViewOrders: boolean;
};

export const ROLE_PERMISSIONS: Record<AppRole, PermissionSet> = {
  BUYER: {
    canBuy: true,
    canSell: false,
    canViewOrders: true,
  },
  SELLER: {
    canBuy: false,
    canSell: true,
    canViewOrders: true,
  },
  ADMIN: {
    canBuy: true,
    canSell: true,
    canViewOrders: true,
  },
};

export function isAppRole(role: string): role is AppRole {
  return appRoles.includes(role as AppRole);
}

export function getPermissions(role: string): PermissionSet {
  if (!isAppRole(role)) {
    return {
      canBuy: false,
      canSell: false,
      canViewOrders: false,
    };
  }

  return ROLE_PERMISSIONS[role];
}

export function canRoleBuy(role: string) {
  return getPermissions(role).canBuy;
}

export function canRoleSell(role: string) {
  return getPermissions(role).canSell;
}

export function canRoleViewOrders(role: string) {
  return getPermissions(role).canViewOrders;
}
