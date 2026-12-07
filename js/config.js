// =====================================================================
//  Konfigurace portálu
//  Hodnoty najdete v Supabase: Project Settings -> API (Data API).
//  "anon / publishable" klíč je veřejný a smí být v kódu na GitHubu –
//  data chrání pravidla Row Level Security v databázi.
//  NIKDY sem nevkládejte "service_role / secret" klíč!
//
//  Pokud necháte hodnoty prázdné, portál poběží v DEMO režimu
//  (ukázková data uložená jen ve vašem prohlížeči).
// =====================================================================
export const SUPABASE_URL = "";       // např. "https://abcdefgh.supabase.co"
export const SUPABASE_ANON_KEY = "";  // např. "eyJhbGciOi..." nebo "sb_publishable_..."

// Maximální velikost nahrávaného souboru v MB (free tarif Supabase: 50 MB)
export const MAX_UPLOAD_MB = 50;
