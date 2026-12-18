// Supabase project settings. The anon key is safe to ship to the browser:
// Row-Level Security (see supabase/schema.sql) is what protects the data.
export const environment = {
  supabaseUrl: 'https://YOUR-PROJECT.supabase.co',
  supabaseAnonKey: 'YOUR-ANON-KEY',
  screenshotBucket: 'screenshots',
};
