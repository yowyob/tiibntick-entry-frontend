import {
  Boxes,
  Activity,
  BadgeCheck,
  Banknote,
  Bell,
  ClipboardCheck,
  FileText,
  Percent,
  Bike,
  CircleDollarSign,
  MapPinned,
  PackageCheck,
  Building2,
  Briefcase,
  Gauge,
  HandCoins,
  Network as NetworkIcon,
  Route,
  Tag,
  Truck,
  FileSignature,
  BarChart3,
  Warehouse,
  PackageSearch,
  KeyRound,
  Languages,
  LayoutDashboard,
  Lock,
  Megaphone,
  MessagesSquare,
  MessageSquareWarning,
  Scale,
  ShoppingBag,
  Package,
  Receipt,
  ScrollText,
  ShieldCheck,
  SlidersHorizontal,
  Store,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react'

export type NavItem = { key: string; href: string; icon: LucideIcon; exact?: boolean }
export type NavGroup = { id: string; items: NavItem[] }

/** Navigation de la plateforme d'administration. Les libellés viennent de admin.nav.<key> (fr/en). */
export const NAV: NavGroup[] = [
  {
    id: 'overview',
    items: [
      { key: 'overview', href: '/admin', icon: LayoutDashboard, exact: true },
      { key: 'audit', href: '/admin/audit', icon: ScrollText },
    ],
  },
  {
    id: 'operations',
    items: [
      { key: 'deliveries', href: '/admin/deliveries', icon: Package },
      { key: 'parcels', href: '/admin/parcels', icon: Boxes },
      { key: 'parcelRules', href: '/admin/parcel-rules', icon: PackageCheck },
      { key: 'destinationRules', href: '/admin/destination-rules', icon: MapPinned },
      { key: 'deliveryOpsRules', href: '/admin/delivery-ops-rules', icon: ClipboardCheck },
      { key: 'announcements', href: '/admin/announcements', icon: Megaphone },
      { key: 'couriers', href: '/admin/couriers', icon: Bike },
      { key: 'customers', href: '/admin/customers', icon: Users },
      { key: 'compliance', href: '/admin/compliance', icon: BadgeCheck },
    ],
  },
  {
    id: 'agency',
    items: [
      { key: 'agencies', href: '/admin/agencies', icon: Building2 },
      { key: 'agencyMissions', href: '/admin/agency/missions', icon: Route },
      { key: 'agencyNetwork', href: '/admin/agency/network', icon: NetworkIcon },
      { key: 'agencyWorkforce', href: '/admin/agency/workforce', icon: Briefcase },
      { key: 'agencyFleet', href: '/admin/agency/fleet', icon: Truck },
      { key: 'agencyFinance', href: '/admin/agency/finance', icon: HandCoins },
      { key: 'agencyOversight', href: '/admin/agency/oversight', icon: Gauge },
    ],
  },
  {
    id: 'relay',
    items: [
      { key: 'relayPoints', href: '/admin/relay-points', icon: Store },
      { key: 'relayHubs', href: '/admin/relay-hubs', icon: Warehouse },
      { key: 'relayOverrides', href: '/admin/relay-overrides', icon: ClipboardCheck },
      { key: 'handoverSupervision', href: '/admin/handover-supervision', icon: KeyRound },
    ],
  },
  {
    id: 'market',
    items: [
      { key: 'marketplace', href: '/admin/marketplace', icon: ShoppingBag },
      { key: 'marketOrders', href: '/admin/market/orders', icon: PackageSearch },
      { key: 'marketCampaigns', href: '/admin/market/campaigns', icon: Tag },
      { key: 'marketContracts', href: '/admin/market/contracts', icon: FileSignature },
      { key: 'marketStats', href: '/admin/market/stats', icon: BarChart3 },
      { key: 'marketRules', href: '/admin/market-rules', icon: Percent },
    ],
  },
  {
    id: 'finance',
    items: [
      { key: 'money', href: '/admin/money', icon: Wallet },
      { key: 'moneyRules', href: '/admin/money-rules', icon: Banknote },
      { key: 'supplements', href: '/admin/supplements', icon: CircleDollarSign },
      { key: 'billingTemplates', href: '/admin/billing-templates', icon: Receipt },
    ],
  },
  {
    id: 'moderation',
    items: [
      { key: 'disputes', href: '/admin/disputes', icon: Scale },
      { key: 'chat', href: '/admin/chat', icon: MessagesSquare },
      { key: 'moderation', href: '/admin/moderation', icon: MessageSquareWarning },
      { key: 'compliance', href: '/admin/compliance', icon: ShieldCheck },
    ],
  },
  {
    id: 'platform',
    items: [
      { key: 'administrators', href: '/admin/administrators', icon: ShieldCheck },
      { key: 'platformClients', href: '/admin/platform-clients', icon: KeyRound },
      { key: 'terms', href: '/admin/terms', icon: FileText },
      { key: 'access', href: '/admin/access', icon: Lock },
      { key: 'settings', href: '/admin/settings', icon: SlidersHorizontal },
      { key: 'notifications', href: '/admin/notifications', icon: Bell },
      { key: 'messages', href: '/admin/messages', icon: Languages },
      { key: 'operations', href: '/admin/operations', icon: Activity },
    ],
  },
]

export const BRAND_ICON = BadgeCheck

export function isActive(pathname: string, item: NavItem): boolean {
  if (item.exact) return pathname === item.href
  return pathname === item.href || pathname.startsWith(`${item.href}/`)
}
