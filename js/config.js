// Konfiguracja Supabase: adres projektu i klucz publiczny (anon / publishable).
const SB_URL='https://ssgarqbxrtzqtydadutu.supabase.co';
const SB_KEY='sb_publishable_P9nCHuQfrH1Hq-rT6JfZMw_SojxxfDP';
const sb=SB_URL&&SB_KEY&&window.supabase?window.supabase.createClient(SB_URL,SB_KEY):null;
