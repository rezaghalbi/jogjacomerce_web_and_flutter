// Klien Supabase untuk Storage (service role — hanya dipakai di server).
const { createClient } = require('@supabase/supabase-js');

const url = process.env.SUPABASE_URL || '';
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const BUCKET = process.env.SUPABASE_STORAGE_BUCKET || 'product-images';

if (!url || !serviceRoleKey) {
  console.warn('[supabase] SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY belum diset.');
}

const supabase = createClient(url || 'http://localhost:54321', serviceRoleKey || 'missing-key', {
  auth: { persistSession: false, autoRefreshToken: false },
});

module.exports = { supabase, BUCKET };
