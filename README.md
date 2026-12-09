# Marketingový portál

Webový portál pro správu marketingových kampaní na sociálních sítích.
Administrátorka (správkyně sociálních sítí) v něm vede klienty, projekty, mediaplány a obsahový kalendář.
Klienti se přihlásí vlastním e-mailem a heslem a vidí **jen své** projekty a příspěvky, které mohou schvalovat a komentovat.

## Co portál umí

| Oblast | Funkce |
|---|---|
| **Přihlášení** | E-mail + heslo, role *administrátor* / *klient*, změna a obnova hesla |
| **Přepínání** | Horní lišta: přepínání mezi klienty a jejich projekty (zakázkami) |
| **Přehled** | Příspěvky tento týden, ke schválení, publikováno, rozložení podle sítí, karty klientů |
| **Kalendář** | Měsíční a týdenní pohled, barvy podle sítě, přetažení příspěvku na jiný den, klik na den = nový příspěvek |
| **Příspěvky** | Text, hashtagy, síť, formát (post, reel, story, karusel…), datum a čas, stav, fotky a krátká videa, počítadlo znaků podle sítě, živý náhled, interní poznámka, komentáře, duplikace, export do CSV |
| **Mediaplány** | Období, kanály, rozpočet, cílová skupina, cíle, KPI, harmonogram navázaných příspěvků a plnění |
| **Projekty** | Stav, termíny, rozpočet, popis |
| **Výkazy práce** | Záznamy odvedené práce ke každému projektu (datum, popis, hodiny, sazba), přehled za klienta a období rozdělený po projektech, export do Excelu se šablonou: hlavička s údaji dodavatelky a klienta, rozpis po projektech, celková částka (čeština nebo němčina podle klienta) |
| **Klienti** | Kontakty, barva, e-maily pro notifikace, volba typů notifikací, vytváření přihlašovacích účtů klientů |
| **Notifikace e-mailem** | Nový příspěvek ke schválení → klient · schválení / vrácení / komentář klienta → administrátorka · změna stavu → klient · automatická připomínka X hodin před publikací → obojí · historie odeslaných e-mailů |

Stavy příspěvku: *Nápad* (klient nevidí) → *Rozpracováno* → *Ke schválení* → *Schváleno* / *Vráceno k úpravě* → *Naplánováno* → *Publikováno*.

> Portál příspěvky sám **nepublikuje** na sociální sítě – slouží k plánování, schvalování a evidenci. Publikaci provádíte jako dosud (např. Meta Business Suite), v portálu pak stav přepnete na *Publikováno*.

## Jak je portál postaven

```
GitHub Pages (statický web: HTML + CSS + JavaScript)
        │
        ▼
Supabase (zdarma)  ── databáze PostgreSQL s pravidly přístupu (klient vidí jen svá data)
                   ── přihlašování uživatelů
                   ── úložiště fotek a videí (soukromé)
                   ── edge funkce: odesílání e-mailů, správa účtů klientů
        │
        ▼
Brevo (zdarma, 300 e-mailů denně) – doručení e-mailů
```

GitHub Pages umí jen statické stránky, proto databáze, přihlašování, soubory a e-maily běží v Supabase. Hesla a oprávnění hlídá server, ne prohlížeč – klient se k cizím datům nedostane ani úpravou kódu.

**Ukázka bez nastavování:** dokud v `js/config.js` nevyplníte údaje Supabase, portál běží v **DEMO režimu** s ukázkovými daty uloženými jen v prohlížeči (účty `admin@demo.cz` a `klient@demo.cz`, heslo `demo1234`). E-maily se v demu neodesílají.

## Struktura souborů

```
index.html                         vstupní stránka
css/styles.css                     vzhled
js/config.js                       ← SEM vložíte adresu a klíč Supabase
js/api.js                          datová vrstva (Supabase / demo)
js/app.js                          aplikace
js/vykaz-export.js                 export výkazu práce do Excelu
supabase/schema.sql                databáze, oprávnění, úložiště
supabase/cron.sql                  automatické připomínky
supabase/vykazy.sql                doplnění databáze o výkazy práce (pro starší instalace)
supabase/vykazy-schvalovani.sql    výkazy u příspěvků a odsouhlasení klientem (pro starší instalace)
supabase/klienti-logo-odhad.sql    logo klienta a odhad pracnosti u příspěvku (pro starší instalace)
supabase/vice-siti.sql             více sociálních sítí u jednoho příspěvku (pro starší instalace)
supabase/functions/notify/         edge funkce – e-mailové notifikace
supabase/functions/admin-users/    edge funkce – účty klientů
.nojekyll                          pro GitHub Pages
```

---

## Instalace krok za krokem (cca 30–45 minut)

### 1. Supabase – databáze a přihlašování

1. Založte si účet na <https://supabase.com> (stačí přihlášení přes GitHub) a klikněte na **New project**.
   Region zvolte **Central EU (Frankfurt)**, vymyslete heslo k databázi a uložte si ho.
2. V levém menu otevřete **SQL Editor → New query**, vložte celý obsah souboru `supabase/schema.sql` a klikněte na **Run**. Mělo by se objevit „Success“.
3. **Authentication → Sign In / Providers**: vypněte **Allow new users to sign up** (účty bude zakládat jen administrátorka). U poskytovatele **Email** vypněte **Confirm email**.
4. **Authentication → Users → Add user → Create new user**: zadejte e-mail manželky `an.steigerova@gmail.com` a heslo, zaškrtněte *Auto Confirm User*.
   **První vytvořený uživatel se automaticky stane administrátorem.**
5. **Project Settings → API** (nebo *Data API* / *API Keys*): zkopírujte **Project URL** a **anon / publishable** klíč.

> ⚠️ Klíč **service_role / secret** nikdy nevkládejte do souborů na GitHubu.

### 2. Napojení webu na Supabase

Otevřete `js/config.js` a vyplňte:

```js
export const SUPABASE_URL = "https://VASE-ID.supabase.co";
export const SUPABASE_ANON_KEY = "eyJ...nebo sb_publishable_...";
```

Anon klíč je veřejný a na GitHubu být smí – data chrání pravidla v databázi.

### 3. Odesílání e-mailů – Brevo

1. Založte účet na <https://www.brevo.com> (tarif Free).
2. **Senders, Domains & Dedicated IPs → Senders → Add a sender**: zadejte e-mail, ze kterého budou notifikace chodit (např. gmail manželky) a potvrďte ho kliknutím na odkaz v e-mailu.
3. **SMTP & API → API Keys → Generate a new API key** a klíč si zkopírujte.

> Alternativa: Resend (<https://resend.com>). Ten ale umí posílat cizím adresám až po ověření vlastní domény, proto pro začátek doporučujeme Brevo.

### 4. Edge funkce (e-maily a účty klientů)

V Supabase otevřete **Edge Functions**.

1. **Deploy a new function → Via Editor**, název `notify`, smažte ukázkový kód a vložte obsah `supabase/functions/notify/index.ts`. Klikněte **Deploy**.
   Poté v detailu funkce (**Details / Settings**) **vypněte „Verify JWT“** – funkce si oprávnění ověřuje sama (a plánovač připomínek se přihlašuje tajným klíčem).
2. Stejně vytvořte funkci `admin-users` s obsahem `supabase/functions/admin-users/index.ts` a **Verify JWT vypněte i u ní** (s novými klíči `sb_publishable_…` by jinak volání selhalo; funkce ověřuje přihlášení i roli administrátora sama).
3. **Edge Functions → Secrets** – přidejte:

| Název | Hodnota |
|---|---|
| `EMAIL_PROVIDER` | `brevo` |
| `BREVO_API_KEY` | klíč z Brevo |
| `SENDER_EMAIL` | ověřený odesílatel z Brevo |
| `PORTAL_URL` | adresa portálu z kroku 5, např. `https://uzivatel.github.io/marketing-portal/` |
| `CRON_SECRET` | libovolný dlouhý náhodný řetězec (např. 40 znaků) |

(Pro Resend místo toho `EMAIL_PROVIDER=resend` a `RESEND_API_KEY`.)

*Pokročilí:* funkce lze nasadit i přes Supabase CLI: `supabase functions deploy notify --no-verify-jwt` a `supabase functions deploy admin-users --no-verify-jwt`.

### 5. Zveřejnění přes GitHub Pages

1. Na <https://github.com> vytvořte nový repozitář, např. `marketing-portal` (**Public** – GitHub Pages zdarma vyžaduje veřejný repozitář; veřejný je jen kód, data jsou v Supabase).
2. **Add file → Upload files** a přetáhněte do něj **celý obsah** této složky (včetně složek `css`, `js`, `supabase` a souboru `.nojekyll`). Potvrďte **Commit changes**.
3. **Settings → Pages → Build and deployment**: *Source* = **Deploy from a branch**, *Branch* = **main**, složka **/ (root)** → **Save**.
4. Za 1–2 minuty bude portál na adrese `https://VASE-JMENO.github.io/marketing-portal/`.
5. Zpět v Supabase: **Authentication → URL Configuration** – do **Site URL** i **Redirect URLs** zadejte tuto adresu (kvůli odkazu „Zapomenuté heslo“). Stejnou adresu uložte do secretu `PORTAL_URL`.

### 6. Automatické připomínky před publikací

Otevřete `supabase/cron.sql`, nahraďte `<PROJECT_REF>`, `<ANON_KEY>` a `<CRON_SECRET>` a spusťte ho v **SQL Editoru**. Každých 30 minut se pak odešlou připomínky k příspěvkům ve stavu *Schváleno* / *Naplánováno*, jejichž publikace nastane do zvoleného počtu hodin (výchozí 24, nastavitelné v portálu).

### 7. První spuštění

1. Přihlaste se e-mailem a heslem administrátorky.
2. **Nastavení** → zkontrolujte **Váš e-mail pro notifikace** (předvyplněno `an.steigerova@gmail.com`, lze kdykoli změnit).
3. **Klienti → Nový klient** → vyplňte údaje a e-maily pro notifikace → Uložit.
4. V okně klienta vpravo **Vytvořit přístup** – jméno, e-mail a heslo klienta. Údaje mu předejte; heslo si může změnit sám.
5. **Projekty → Nový projekt**, pak **Mediaplány** a **Nový příspěvek** (nebo klik na den v kalendáři).
6. Když příspěvek přepnete do stavu **Ke schválení** a necháte zaškrtnuté *Poslat klientovi e-mail*, klient dostane upozornění, příspěvek v portálu schválí nebo vrátí s komentářem a vám přijde e-mail.

> 💡 E-mailové adresy nesmí obsahovat diakritiku (např. `steigerova`, ne `steigerová`).

---

## Limity bezplatných tarifů

- **Supabase Free:** 500 MB databáze, 1 GB úložiště souborů, max. 50 MB na soubor. Projekt se **uspí po 7 dnech bez aktivity** (stačí ho v Supabase znovu probudit; při běžném používání se to nestane). Pro větší množství videí zvažte tarif Pro.
- **Brevo Free:** 300 e-mailů denně.
- **GitHub Pages:** zdarma pro veřejné repozitáře.

## Úpravy a údržba

- **Aktualizace webu:** upravte soubory v repozitáři na GitHubu (ikona tužky nebo nové nahrání), Pages se obnoví samy.
- **Další administrátor:** v SQL Editoru
  `update profiles set role = 'admin', client_id = null where email = 'email@adresa.cz';`
- **Záloha dat:** Supabase → Database → Backups (u Free tarifu doporučujeme občas export z Table Editoru do CSV), seznam příspěvků lze exportovat i přímo v portálu tlačítkem *Export CSV*.
- **Výkazy práce:** u starší instalace jednou spusťte `supabase/vykazy.sql` v SQL Editoru (nová instalace ho má v `schema.sql`). Své fakturační údaje vyplňte v *Nastavení*, údaje klienta (IČO, adresa, sazba, jazyk výkazu) v kartě klienta. Klient výkazy vidí jen tehdy, když mu to v jeho kartě povolíte. Výkaz lze navázat i na konkrétní příspěvek (v editoru příspěvku *Vykázat práci*); takový výkaz klient vidí vždy a může ho odsouhlasit spolu se schválením příspěvku nebo samostatně. Pro starší instalaci k tomu jednou spusťte `supabase/vykazy-schvalovani.sql`.
- **Příspěvek ke klientovi:** v editoru příspěvku se nejdřív vybírá *Klient*, potom jeho projekt. Když klient žádný projekt nemá, zvolte *Bez projektu* – portál mu sám založí projekt „Obecné příspěvky“. Příspěvek lze založit i přímo od klienta (tlačítko *Nový příspěvek* v seznamu klientů, v kartě klienta a na přehledu).
- **Více sítí u jednoho příspěvku:** v editoru příspěvku lze zaškrtnout více sociálních sítí (např. Facebook + Instagram). Zůstává to jeden příspěvek – v kalendáři, seznamu i u klienta se zobrazí se všemi sítěmi, filtr podle sítě ho najde u každé z nich a grafy sítí ho započítají u každé sítě. U starší instalace jednou spusťte `supabase/vice-siti.sql`.
- **Logo klienta a odhad pracnosti:** v kartě klienta lze nahrát logo / profilovou fotku nebo ji vytvořit z iniciál; v příspěvku lze zadat odhad pracnosti a rovnou zapsat odpracovaný čas (uloží se do výkazu práce). U starší instalace k tomu jednou spusťte `supabase/klienti-logo-odhad.sql`.
- **Kontrola e-mailů:** Nastavení → *Historie odeslaných e-mailů* (při chybě je zde uveden důvod).

## Řešení potíží

| Problém | Řešení |
|---|---|
| Po přihlášení „Účet nemá profil“ | Schéma bylo spuštěno až po vytvoření uživatele. V SQL Editoru: `insert into profiles(id,email,role) select id,email,'admin' from auth.users where email='…';` |
| E-maily nechodí | Zkontrolujte Secrets, ověřeného odesílatele v Brevo a *Historii odeslaných e-mailů* v Nastavení. Podívejte se i do spamu. |
| Nelze vytvořit účet klienta | Funkce `admin-users` není nasazená nebo chybí Secrets; detail chyby je v Supabase → Edge Functions → Logs. |
| „permission denied for table …“ | Spusťte znovu konec souboru `schema.sql` (blok `grant …`) – nové projekty Supabase tabulky nezpřístupňují automaticky. |
| Web ukazuje DEMO režim | V `js/config.js` nejsou vyplněné údaje Supabase. |
| Nahrání videa selže | Soubor je větší než 50 MB – zmenšete ho (např. HandBrake) nebo přejděte na vyšší tarif Supabase. |
