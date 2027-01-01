// Allowed order status transitions, shared by the admin API and admin pages.
// An order can only move forward, never backward.
export const STATUS_TRANSITIONS: Record<string, string[]> = {
  pending:   ["paid", "cancelled"],
  paid:      ["shipped", "cancelled"],
  shipped:   [], // final state
  cancelled: [], // final state
}
