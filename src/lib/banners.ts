// Home screen cards shown in the customer app.
import { supabase } from '@/lib/supabase';

export interface Banner {
  id: string;
  tag: string;
  title: string;
  subtitle: string;
  icon: string;
  theme: string;
  image_url: string | null;
  is_active: boolean;
  sort_order: number;
}

export type BannerFields = Omit<Banner, 'id'>;

export async function listBanners(): Promise<Banner[]> {
  const { data, error } = await supabase.from('home_banners').select('*').order('sort_order').order('created_at');
  if (error) throw new Error(error.message);
  return (data ?? []) as Banner[];
}

/** Adds a card (no id) or saves changes to one. */
export async function saveBanner(fields: Partial<BannerFields>, id?: string): Promise<void> {
  const query = id
    ? supabase.from('home_banners').update(fields).eq('id', id)
    : supabase.from('home_banners').insert(fields);
  const { data, error } = await query.select('id');
  if (error) throw new Error(error.message);
  if (!data || data.length === 0) throw new Error('The card could not be saved.');
}

export async function deleteBanner(id: string): Promise<void> {
  const { data, error } = await supabase.from('home_banners').delete().eq('id', id).select('id');
  if (error) throw new Error(error.message);
  if (!data || data.length === 0) throw new Error('The card could not be deleted.');
}

const IMAGE_TYPES: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

/** Uploads a picture and returns its public link. */
export async function uploadBannerImage(file: File): Promise<string> {
  const extension = IMAGE_TYPES[file.type];
  if (!extension) throw new Error('Choose a JPG, PNG or WEBP picture.');
  if (file.size > 2 * 1024 * 1024) throw new Error('The picture must be smaller than 2 MB.');
  // Works on plain http too (crypto.randomUUID needs https or localhost).
  const path = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}.${extension}`;
  const bucket = supabase.storage.from('banners');
  const { error } = await bucket.upload(path, file, { contentType: file.type });
  if (error) throw new Error(error.message);
  return bucket.getPublicUrl(path).data.publicUrl;
}
