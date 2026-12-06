import { getSupabase } from '@/lib/supabase'

export async function getBusinessSetting(key: string): Promise<string | null> {
  const supabase = getSupabase()
  const { data, error } = await supabase
    .from('business_settings')
    .select('value')
    .eq('key', key)
    .maybeSingle()
  if (error) return null
  return data?.value ?? null
}

export async function setBusinessSetting(key: string, value: string): Promise<void> {
  const supabase = getSupabase()
  const { error } = await supabase
    .from('business_settings')
    .upsert({ key, value }, { onConflict: 'key' })
  if (error) throw error
}
