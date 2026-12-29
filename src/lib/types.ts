export type PlatformStatus = 'pending' | 'active' | 'paused' | 'cancelled';
export type OperatingStatus = 'open' | 'busy' | 'closed';
export type OrderStatus = 'placed' | 'confirmed' | 'preparing' | 'on_the_way' | 'delivered' | 'cancelled';

/** One row of the restaurants list (from admin_restaurants_overview). */
export interface RestaurantSummary {
  id: string;
  name: string;
  slug: string;
  image: string;
  cuisines: string[];
  status: OperatingStatus;
  platform_status: PlatformStatus;
  status_reason: string | null;
  status_changed_at: string | null;
  verified: boolean;
  priority: number;
  featured: boolean;
  rating: number;
  owner_id: string | null;
  owner_email: string | null;
  created_at: string;
  orders_total: number;
  orders_30d: number;
  revenue_total: number;
  revenue_30d: number;
  last_order_at: string | null;
  menu_items: number;
}

/** Full restaurant record (every column). */
export interface Restaurant {
  id: string;
  name: string;
  slug: string;
  cuisines: string[];
  rating: number;
  review_count: number;
  eta_min: number;
  eta_max: number;
  delivery_fee: number;
  min_order: number;
  status: OperatingStatus;
  verified: boolean;
  image: string;
  alt: string;
  offer: string | null;
  price_tier: number;
  zones: string[];
  /** Missing until database/service_area.sql has been run. */
  lat?: number | null;
  lng?: number | null;
  closes_at: string;
  opens_at: string | null;
  owner_id: string | null;
  platform_status: PlatformStatus;
  status_reason: string | null;
  status_changed_at: string | null;
  priority: number;
  featured: boolean;
  created_at: string;
}

/** The one town DirectBite works in. The database refuses shops and orders outside it. */
export interface ServiceArea {
  name: string;
  lat: number;
  lng: number;
  radius_m: number;
}

export interface OrderItem {
  id: string;
  name: string;
  quantity: number;
  instructions: string;
  modifiers: unknown;
  line_total: number;
}

/** The choices a customer made for a dish, such as "Large" or "No onions". */
export function optionNames(modifiers: unknown): string[] {
  if (!Array.isArray(modifiers)) return [];
  return modifiers
    .map((m) => (m && typeof m === 'object' ? String((m as { label?: unknown; name?: unknown }).label ?? (m as { name?: unknown }).name ?? '') : String(m ?? '')))
    .filter(Boolean);
}

export interface Order {
  id: string;
  reference: string;
  restaurant_id: string;
  status: OrderStatus;
  subtotal: number;
  discount: number;
  delivery_fee: number;
  tax: number;
  service_fee: number;
  total: number;
  coupon_code: string | null;
  payment_method: string;
  delivery_address: string;
  delivery_lat?: number | null;
  delivery_lng?: number | null;
  customer_name: string | null;
  customer_phone: string | null;
  placed_at: string;
  restaurants: { name: string; slug: string } | null;
  order_items: OrderItem[];
}

export interface Offer {
  id: string;
  restaurant_id: string | null;
  title: string;
  description: string;
  code: string | null;
  min_spend: number | null;
  expires_in: string;
  priority: number;
  is_active: boolean;
  restaurants: { name: string; platform_status: PlatformStatus } | null;
}

export interface MenuCategory {
  id: string;
  label: string;
  sort_order: number;
}

export interface MenuItem {
  id: string;
  category_id: string;
  name: string;
  description: string;
  price: number;
  promo_price: number | null;
  stock: 'in' | 'low' | 'out';
  popular: boolean;
  image: string;
}

export interface AuditEntry {
  id: number;
  created_at: string;
  actor_email: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  entity_name: string | null;
  details: Record<string, unknown>;
}

export interface AdminUser {
  user_id: string;
  email: string;
  created_at: string;
}

export interface DashboardStats {
  restaurants: Partial<Record<PlatformStatus, number>>;
  orders: { total: number; today: number; week: number; month: number; waiting: number; stuck: number; cancelled_month: number };
  revenue: { total: number; today: number; week: number; month: number };
  series: { day: string; orders: number; revenue: number }[];
  top: { id: string; name: string; orders: number; revenue: number }[];
  order_status: Partial<Record<OrderStatus, number>>;
}
