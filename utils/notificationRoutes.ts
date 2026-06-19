// utils/notificationRoutes.ts
const MODULE_ROUTE_MAP: Record<string, string> = {
  "/cash-advance/requests": "/(protected)/(cashAdvance)/request",
  "/cash-advance/approvals": "/(protected)/(cashAdvance)/approver",
  // add more modules here as needed
};

export const getRouteFromModule = (module: string): string | null => {
  return MODULE_ROUTE_MAP[module] ?? null;
};
