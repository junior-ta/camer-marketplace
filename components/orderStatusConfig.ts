import { Truck, CheckCircle, XCircle, Clock } from "lucide-react"

// Colors, icons and labels for each order status on the admin pages
export const STATUS_CONFIG: Record<string, {
  bg: string; color: string; label: string;
  icon: React.ComponentType<{ size: number; color: string }>
}> = {
  pending:   { bg: "#fff8e1", color: "#92600a", label: "Pending",   icon: Clock },
  paid:      { bg: "#e8f5ee", color: "#006b35", label: "Paid",      icon: CheckCircle },
  shipped:   { bg: "#e8f0fe", color: "#1a56db", label: "Shipped",   icon: Truck },
  cancelled: { bg: "#fde8e8", color: "#ba1a1a", label: "Cancelled", icon: XCircle },
}
