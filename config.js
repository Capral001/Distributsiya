// Filled in once the Supabase project exists. The publishable (anon) key is public by design:
// every table is protected on the server by row level security, so the key alone opens nothing.
export default {
  supabaseUrl: 'https://mqmsqcbxdqilgnbeazgy.supabase.co',
  supabaseKey: 'sb_publishable_c38XXLXLZER1wAzKGYwJ0w_zEzXpahM',
  // staff sign in with a short login; it is stored as login@loginDomain. The domain can never receive mail.
  loginDomain: 'xodim.local',
  tiles: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
  tilesAttr: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>',
};
