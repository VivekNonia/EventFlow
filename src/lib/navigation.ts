import {
  Activity,
  BarChart3,
  CalendarDays,
  LayoutDashboard,
  Settings,
  Ticket,
  Users,
} from "lucide-react";

export const dashboardNavigation = [
  { label: "Overview", href: "/dashboard", icon: LayoutDashboard },
  { label: "Events", href: "/dashboard/events", icon: Ticket },
  { label: "Attendees", href: "/dashboard/attendees", icon: Users },
  { label: "Calendar", href: "/dashboard/calendar", icon: CalendarDays },
  { label: "Analytics", href: "/dashboard/analytics", icon: BarChart3 },
  { label: "Activity", href: "/dashboard/activity", icon: Activity },
  { label: "Settings", href: "/dashboard/settings", icon: Settings },
] as const;
