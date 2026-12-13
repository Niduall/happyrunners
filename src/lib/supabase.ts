// Client PostgREST seul, volontairement.
//
// `@supabase/supabase-js` embarque Auth, Storage et Realtime avec chaque page,
// alors que l'application ne se sert que de `from()` et `rpc()` : l'identité
// est gérée par le nom + PIN, il n'y a ni fichier ni websocket. L'éditeur
// documente justement l'import direct de `@supabase/postgrest-js` pour les
// environnements sensibles au poids du bundle.
import { PostgrestClient } from '@supabase/postgrest-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn('Supabase credentials not configured. Check .env file.')
}

export const supabase = new PostgrestClient(
  `${(supabaseUrl || '').replace(/\/+$/, '')}/rest/v1`,
  {
    schema: 'public',
    // Les deux en-têtes sont nécessaires : `apikey` identifie le projet,
    // `Authorization` porte la même clé anon pour les politiques RLS.
    headers: {
      apikey: supabaseAnonKey || '',
      Authorization: `Bearer ${supabaseAnonKey || ''}`,
    },
  }
)
