// Everything the admin panel can ask the database to do lives here.
// Each function throws an Error with a readable message when something fails.

import { supabase } from '@/lib/supabase';
import { slugify } from '@/lib/format';
import type {
  AdminUser,
  AuditEntry,
  DashboardStats,
  MenuCategory,
  MenuItem,
  Offer,
  Order,
  OrderStatus,
  PlatformStatus,
  Restaurant,
  RestaurantSummary,
  ServiceArea,
} from '@/lib/types';

type DbError = { message: string; code?: string } | null;

function fail(error: DbError): never {
  const e = new Error(error?.message ?? 'Something went wrong.') as Error & { code?: string };
  e.code = error?.code;
  throw e;
}

// ---------- access ----------
export async function checkIsAdmin(): Promise<boolean> {
  const { data, error } = await supabase.rpc('is_admin');
  if (error) fail(error);
  return data === true;
}

// ---------- the town ----------
export async function getServiceArea(): Promise<ServiceArea> {
  const { data, error } = await supabase.from('service_area').select('name,lat,lng,radius_m').maybeSingle();
  if (error?.code === 'PGRST205' || (!error && !data)) {
    throw new Error('The delivery area is not set up in the database yet. Run service_area.sql in Supabase first.');
  }
  if (error) fail(error);
  return data as ServiceArea;
}

export async function saveServiceArea(area: ServiceArea): Promise<void> {
  const { data, error } = await supabase
    .from('service_area')
    .update({ ...area, updated_at: new Date().toISOString() })
    .eq('id', 1)
    .select('id');
  if (error) fail(error);
  if (!data || data.length === 0) throw new Error('The delivery area could not be saved.');
}

// ---------- dashboard ----------
export async function getDashboardStats(): Promise<DashboardStats> {
  const { data, error } = await supabase.rpc('admin_dashboard_stats');
  if (error) fail(error);
  return data as DashboardStats;
}

export async function countPending(): Promise<number> {
  const { count, error } = await supabase
    .from('restaurants')
    .select('id', { count: 'exact', head: true })
    .eq('platform_status', 'pending');
  if (error) fail(error);
  return count ?? 0;
}

// ---------- restaurants ----------
const toSummaries = (data: unknown): RestaurantSummary[] =>
  ((data ?? []) as RestaurantSummary[]).map((r) => ({
    ...r,
    rating: Number(r.rating ?? 0),
    orders_total: Number(r.orders_total),
    orders_30d: Number(r.orders_30d),
    revenue_total: Number(r.revenue_total),
    revenue_30d: Number(r.revenue_30d),
    menu_items: Number(r.menu_items),
  }));

/** Every restaurant with its order and sales figures. For a list of names, use listRestaurantNames. */
export async function listRestaurants(): Promise<RestaurantSummary[]> {
  const { data, error } = await supabase.rpc('admin_restaurants_overview');
  if (error) fail(error);
  return toSummaries(data);
}

export async function getRestaurantSummary(id: string): Promise<RestaurantSummary | null> {
  const { data, error } = await supabase.rpc('admin_restaurants_overview').eq('id', id);
  if (error) fail(error);
  return toSummaries(data)[0] ?? null;
}

/** The first [limit] restaurants waiting for approval. */
export async function listPendingRestaurants(limit: number): Promise<RestaurantSummary[]> {
  const { data, error } = await supabase
    .rpc('admin_restaurants_overview')
    .eq('platform_status', 'pending')
    .limit(limit);
  if (error) fail(error);
  return toSummaries(data);
}

export async function listRestaurantNames(): Promise<{ id: string; name: string }[]> {
  const { data, error } = await supabase.from('restaurants').select('id, name').order('name');
  if (error) fail(error);
  return data ?? [];
}

export async function getRestaurant(id: string): Promise<Restaurant> {
  const { data, error } = await supabase.from('restaurants').select('*').eq('id', id).single();
  if (error) fail(error);
  return { ...(data as Restaurant), rating: Number((data as Restaurant).rating) };
}

/** Approve / pause / continue / cancel. The database insists on a reason for pause and cancel. */
export async function setPlatformStatus(id: string, status: PlatformStatus, reason: string): Promise<void> {
  const { data, error } = await supabase
    .from('restaurants')
    .update({ platform_status: status, status_reason: reason.trim() || null })
    .eq('id', id)
    .select('id');
  if (error) fail(error);
  if (!data || data.length === 0) throw new Error('The restaurant could not be updated.');
}

export interface RestaurantFields {
  name: string;
  slug?: string;
  cuisines: string[];
  lat: number | null;
  lng: number | null;
  delivery_fee: number;
  min_order: number;
  eta_min: number;
  eta_max: number;
  price_tier: number;
  image: string;
  offer: string | null;
  closes_at: string;
  opens_at: string | null;
  status: 'open' | 'busy' | 'closed';
}

/** Only the settings that were changed. Anything left out keeps its current value in the database. */
export type RestaurantChanges = Partial<
  Omit<RestaurantFields, 'slug'> & { verified: boolean; priority: number; featured: boolean; ownerEmail: string }
>;

async function findUserId(email: string): Promise<string> {
  const { data, error } = await supabase.rpc('admin_find_user', { p_email: email });
  if (error) fail(error);
  if (!data) throw new Error('No account with that email. Ask the owner to sign up in the owner app first.');
  return data as string;
}

export async function updateRestaurant(id: string, changes: RestaurantChanges): Promise<void> {
  const { ownerEmail, ...fields } = changes;
  const payload: Record<string, unknown> = { ...fields };
  if (fields.name !== undefined) payload.alt = fields.name;
  if (ownerEmail !== undefined) {
    const wanted = ownerEmail.trim().toLowerCase();
    payload.owner_id = wanted ? await findUserId(wanted) : null;
  }
  const { data, error } = await supabase.from('restaurants').update(payload).eq('id', id).select('id');
  if (error) fail(error);
  if (!data || data.length === 0) throw new Error('The restaurant could not be updated.');
}

/** Registers a new restaurant. Admin-registered restaurants go live immediately. */
export async function createRestaurant(
  fields: RestaurantFields,
  extra: { verified: boolean; priority: number; featured: boolean; ownerEmail: string | null; goLive: boolean }
): Promise<string> {
  const ownerEmail = (extra.ownerEmail ?? '').trim();
  const ownerId = ownerEmail ? await findUserId(ownerEmail) : null;
  const base = slugify(fields.slug || fields.name);

  for (let attempt = 0; attempt < 3; attempt++) {
    const slug = attempt === 0 ? base : `${base}-${1000 + Math.floor(Math.random() * 9000)}`;
    const { data, error } = await supabase
      .from('restaurants')
      .insert({
        name: fields.name,
        alt: fields.name,
        slug,
        cuisines: fields.cuisines,
        // Every restaurant delivers in the whole town.
        zones: [(await getServiceArea()).name],
        lat: fields.lat,
        lng: fields.lng,
        delivery_fee: fields.delivery_fee,
        min_order: fields.min_order,
        eta_min: fields.eta_min,
        eta_max: fields.eta_max,
        price_tier: fields.price_tier,
        image: fields.image,
        offer: fields.offer,
        closes_at: fields.closes_at,
        opens_at: fields.opens_at,
        status: fields.status,
        owner_id: ownerId,
        verified: extra.verified,
        priority: extra.priority,
        featured: extra.featured,
        platform_status: extra.goLive ? 'active' : 'pending',
      })
      .select('id')
      .single();
    if (!error) return (data as { id: string }).id;
    if (error.code === '23505') continue; // slug already used: try another
    fail(error);
  }
  throw new Error('Could not create a unique web address for this restaurant. Please try a different name.');
}

export async function setPlacement(id: string, priority: number, featured: boolean): Promise<void> {
  const { data, error } = await supabase.from('restaurants').update({ priority, featured }).eq('id', id).select('id');
  if (error) fail(error);
  if (!data || data.length === 0) throw new Error('Could not save the change.');
}

export async function setRestaurantPlacements(updates: { id: string; priority: number; featured: boolean }[]): Promise<void> {
  const results = await Promise.all(
    updates.map((update) => supabase.from('restaurants').update({ priority: update.priority, featured: update.featured }).eq('id', update.id).select('id'))
  );
  const failed = results.find(({ error }) => error);
  if (failed?.error) fail(failed.error);
  if (results.some(({ data }) => !data || data.length === 0)) throw new Error('Could not save one or more placement changes.');
}

export async function getAdminNote(restaurantId: string): Promise<string> {
  const { data, error } = await supabase
    .from('restaurant_admin_notes')
    .select('note')
    .eq('restaurant_id', restaurantId)
    .maybeSingle();
  if (error) fail(error);
  return (data as { note: string } | null)?.note ?? '';
}

export async function saveAdminNote(restaurantId: string, note: string): Promise<void> {
  const { error } = await supabase
    .from('restaurant_admin_notes')
    .upsert({ restaurant_id: restaurantId, note, updated_at: new Date().toISOString() });
  if (error) fail(error);
}

// ---------- menu (read only) ----------
export async function getMenu(restaurantId: string): Promise<{ categories: MenuCategory[]; items: MenuItem[] }> {
  const [cats, items] = await Promise.all([
    supabase.from('menu_categories').select('id,label,sort_order').eq('restaurant_id', restaurantId).order('sort_order'),
    supabase
      .from('menu_items')
      .select('id,category_id,name,description,price,promo_price,stock,popular,image')
      .eq('restaurant_id', restaurantId)
      .order('sort_order'),
  ]);
  if (cats.error) fail(cats.error);
  if (items.error) fail(items.error);
  return { categories: (cats.data ?? []) as MenuCategory[], items: (items.data ?? []) as MenuItem[] };
}

// ---------- orders ----------
export interface OrderFilter {
  status?: OrderStatus | 'all';
  restaurantId?: string;
  search?: string;
  limit?: number;
  offset?: number;
}

export async function listOrders(filter: OrderFilter = {}): Promise<Order[]> {
  const limit = filter.limit ?? 100;
  const offset = Math.max(0, filter.offset ?? 0);
  let q = supabase
    .from('orders')
    .select('*, restaurants(name, slug), order_items(*)')
    .order('placed_at', { ascending: false })
    .order('id', { ascending: true })
    .range(offset, offset + limit - 1);
  if (filter.status && filter.status !== 'all') q = q.eq('status', filter.status);
  if (filter.restaurantId) q = q.eq('restaurant_id', filter.restaurantId);
  const term = (filter.search ?? '').trim().replace(/[,()%]/g, ' ');
  if (term) q = q.or(`reference.ilike.%${term}%,customer_name.ilike.%${term}%,customer_phone.ilike.%${term}%`);
  const { data, error } = await q;
  if (error) fail(error);
  return (data ?? []) as Order[];
}

export interface SalesReportOrder {
  id: string;
  restaurant_id: string;
  total: number;
  placed_at: string;
  restaurants: { name: string } | null;
}

export async function listSalesReportOrders(fromDate: string, toDate: string, restaurantId?: string): Promise<SalesReportOrder[]> {
  const from = new Date(`${fromDate}T00:00:00`);
  const toExclusive = new Date(`${toDate}T00:00:00`);
  toExclusive.setDate(toExclusive.getDate() + 1);
  const fromIso = from.toISOString();
  const toExclusiveIso = toExclusive.toISOString();
  const pageSize = 1000;
  const orders: SalesReportOrder[] = [];

  for (let offset = 0; ; offset += pageSize) {
    let q = supabase
      .from('orders')
      .select('id, restaurant_id, total, placed_at, restaurants(name)')
      .eq('status', 'delivered')
      .gte('placed_at', fromIso)
      .lt('placed_at', toExclusiveIso)
      .order('placed_at', { ascending: false })
      .range(offset, offset + pageSize - 1);
    if (restaurantId) q = q.eq('restaurant_id', restaurantId);

    const { data, error } = await q;
    if (error) fail(error);
    const page = (data ?? []) as unknown as SalesReportOrder[];
    orders.push(...page.map((order) => ({ ...order, total: Number(order.total) })));
    if (page.length < pageSize) return orders;
  }
}

export async function cancelOrder(id: string): Promise<void> {
  const { data, error } = await supabase.from('orders').update({ status: 'cancelled' }).eq('id', id).select('id');
  if (error) fail(error);
  if (!data || data.length === 0) throw new Error('The order could not be updated.');
}

// ---------- offers ----------
export async function listOffers(): Promise<Offer[]> {
  const { data, error } = await supabase
    .from('offers')
    .select('id, restaurant_id, title, description, code, min_spend, expires_in, priority, is_active, restaurants(name, platform_status)')
    .order('priority', { ascending: false })
    .order('sort_order');
  if (error) fail(error);
  return (data ?? []) as unknown as Offer[];
}

export async function updateOffer(id: string, fields: { priority?: number; is_active?: boolean }): Promise<void> {
  const { data, error } = await supabase.from('offers').update(fields).eq('id', id).select('id');
  if (error) fail(error);
  if (!data || data.length === 0) throw new Error('Could not save the change.');
}

// ---------- activity & team ----------
export async function listAudit(opts: { entityType?: string; entityId?: string; limit?: number } = {}): Promise<AuditEntry[]> {
  let q = supabase.from('admin_audit_log').select('*').order('created_at', { ascending: false }).limit(opts.limit ?? 200);
  if (opts.entityType && opts.entityType !== 'all') q = q.eq('entity_type', opts.entityType);
  if (opts.entityId) q = q.eq('entity_id', opts.entityId);
  const { data, error } = await q;
  if (error) fail(error);
  return (data ?? []) as AuditEntry[];
}

export async function listAdmins(): Promise<AdminUser[]> {
  const { data, error } = await supabase.rpc('admin_list_admins');
  if (error) fail(error);
  return (data ?? []) as AdminUser[];
}

export async function addAdmin(email: string): Promise<void> {
  const { error } = await supabase.rpc('admin_add_admin', { p_email: email });
  if (error) fail(error);
}

export async function removeAdmin(userId: string): Promise<void> {
  const { error } = await supabase.rpc('admin_remove_admin', { p_user_id: userId });
  if (error) fail(error);
}
