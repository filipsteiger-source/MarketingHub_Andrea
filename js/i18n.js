// =====================================================================
//  Jazyk rozhraní (čeština / němčina) a vzhled (světlý / tmavý)
//  Volba se ukládá v prohlížeči (localStorage) – platí pro dané zařízení.
//  Překládá se jen rozhraní portálu, ne obsah příspěvků.
// =====================================================================
export const LANG = localStorage.getItem("mp-lang") === "de" ? "de" : "cs";
export const LOCALE = LANG === "de" ? "de-DE" : "cs-CZ";
export const setLang = (l) => localStorage.setItem("mp-lang", l);
document.documentElement.lang = LANG;

// ---------- Vzhled ----------
const darkMQ = matchMedia("(prefers-color-scheme: dark)");
export const getTheme = () => localStorage.getItem("mp-theme") || "light";
export function applyTheme() {
  const th = getTheme();
  const dark = th === "dark" || (th === "auto" && darkMQ.matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#131312" : "#f7f6f3");
}
export const setTheme = (th) => { localStorage.setItem("mp-theme", th); applyTheme(); };
darkMQ.addEventListener?.("change", applyTheme);
applyTheme();

// ---------- Překlady (klíčem je český text) ----------
const DE = {
  // obecné
  "Marketingový portál": "Marketing-Portal",
  "Přihlášení": "Anmeldung",
  "Správa kampaní, mediaplánů a příspěvků na sociálních sítích.": "Verwaltung von Kampagnen, Mediaplänen und Social-Media-Beiträgen.",
  "E-mail": "E-Mail",
  "Heslo": "Passwort",
  "Přihlásit se": "Anmelden",
  "Zapomenuté heslo?": "Passwort vergessen?",
  "DEMO režim": "DEMO-Modus",
  "– portál zatím není napojený na databázi, data se ukládají jen v tomto prohlížeči.": "– das Portal ist noch nicht mit der Datenbank verbunden, Daten werden nur in diesem Browser gespeichert.",
  "Vstoupit jako administrátorka": "Als Administratorin anmelden",
  "Vstoupit jako klient": "Als Kunde anmelden",
  "Účty: admin@demo.cz / klient@demo.cz, heslo demo1234": "Konten: admin@demo.cz / klient@demo.cz, Passwort demo1234",
  "Nejprve vyplňte e-mail.": "Bitte zuerst die E-Mail-Adresse eingeben.",
  "Odkaz pro nastavení nového hesla byl odeslán e-mailem.": "Ein Link zum Festlegen eines neuen Passworts wurde per E-Mail gesendet.",
  "Změna hesla": "Passwort ändern",
  "Nové heslo": "Neues Passwort",
  "Nové heslo znovu": "Neues Passwort wiederholen",
  "Zrušit": "Abbrechen",
  "Uložit heslo": "Passwort speichern",
  "Hesla se neshodují.": "Die Passwörter stimmen nicht überein.",
  "Heslo bylo změněno.": "Das Passwort wurde geändert.",
  "Nastavte si nové heslo": "Legen Sie ein neues Passwort fest",
  "Zavřít": "Schließen",
  "Potvrzení": "Bestätigung",
  "Smazat": "Löschen",
  "Uložit": "Speichern",
  "Upravit": "Bearbeiten",
  "Přidat": "Hinzufügen",
  "Odebrat": "Entfernen",
  "Hotovo": "Fertig",
  "Zpět": "Zurück",
  "Odeslat": "Senden",
  "Duplikovat": "Duplizieren",
  "kopie": "Kopie",
  "Otevřít": "Öffnen",
  "zapnuto": "an",
  "vypnuto": "aus",
  "Přístup odepřen": "Zugriff verweigert",
  "Nesprávný e-mail nebo heslo.": "Falsche E-Mail-Adresse oder falsches Passwort.",
  "V demo režimu nelze obnovit heslo e-mailem.": "Im Demo-Modus kann das Passwort nicht per E-Mail zurückgesetzt werden.",
  "Heslo musí mít alespoň 8 znaků": "Das Passwort muss mindestens 8 Zeichen haben",
  "Uživatel s tímto e-mailem už existuje": "Ein Benutzer mit dieser E-Mail-Adresse existiert bereits",
  "Nelze smazat vlastní účet": "Das eigene Konto kann nicht gelöscht werden",
  "Nepodařilo se připojit k databázi: ": "Verbindung zur Datenbank fehlgeschlagen: ",
  "Chyba při načítání dat: ": "Fehler beim Laden der Daten: ",
  "Účet nemá profil": "Konto ohne Profil",
  "Váš účet zatím není v portálu nastaven. Kontaktujte administrátora.": "Ihr Konto ist im Portal noch nicht eingerichtet. Bitte wenden Sie sich an die Administration.",

  // rozvržení
  "Přehled": "Übersicht",
  "Kalendář": "Kalender",
  "Příspěvky": "Beiträge",
  "Mediaplány": "Mediapläne",
  "Projekty": "Projekte",
  "Klienti": "Kunden",
  "Nastavení": "Einstellungen",
  "Administrátorka": "Administratorin",
  "Klient": "Kunde",
  "Změnit heslo": "Passwort ändern",
  "Odhlásit": "Abmelden",
  "DEMO režim – data jsou uložena jen v tomto prohlížeči a e-maily se neodesílají.": "DEMO-Modus – Daten werden nur in diesem Browser gespeichert, E-Mails werden nicht versendet.",
  "Obnovit ukázková data": "Beispieldaten zurücksetzen",
  "Nový příspěvek": "Neuer Beitrag",
  "Hlavní menu": "Hauptmenü",
  "Další volby": "Weitere Optionen",
  "Více": "Mehr",
  "Všichni klienti": "Alle Kunden",
  "Všechny projekty": "Alle Projekte",
  "Projekt": "Projekt",

  // konstanty
  "Jiná": "Andere",
  "Příspěvek": "Beitrag",
  "Karusel": "Karussell",
  "Událost": "Veranstaltung",
  "Reklama": "Werbung",
  "Jiné": "Sonstiges",
  "Nápad": "Idee",
  "Rozpracováno": "In Bearbeitung",
  "Ke schválení": "Zur Freigabe",
  "Schváleno": "Freigegeben",
  "Naplánováno": "Geplant",
  "Publikováno": "Veröffentlicht",
  "Vráceno k úpravě": "Zur Überarbeitung",
  "Plánovaný": "Geplant",
  "Aktivní": "Aktiv",
  "Pozastavený": "Pausiert",
  "Dokončený": "Abgeschlossen",
  "Po": "Mo", "Út": "Di", "St": "Mi", "Čt": "Do", "Pá": "Fr", "So": "Sa", "Ne": "So",
  "Nenaplánováno": "Nicht geplant",
  "nenaplánováno": "nicht geplant",

  // přehled
  "Dobré ráno": "Guten Morgen",
  "Dobré odpoledne": "Guten Tag",
  "Dobrý večer": "Guten Abend",
  "Přehled všech klientů": "Übersicht aller Kunden",
  "Čeká na vaše schválení ({n})": "Wartet auf Ihre Freigabe ({n})",
  "Příspěvků tento týden": "Beiträge diese Woche",
  "Publikováno tento měsíc": "Veröffentlicht diesen Monat",
  "Aktivních projektů": "Aktive Projekte",
  "Nadcházející příspěvky": "Anstehende Beiträge",
  "Kalendář →": "Kalender →",
  "Žádné naplánované příspěvky": "Keine geplanten Beiträge",
  "Žádné příspěvky": "Keine Beiträge",
  "Sítě – tento měsíc": "Netzwerke – diesen Monat",
  "Tento měsíc zatím nic": "Diesen Monat noch nichts",
  "Stav příspěvků": "Beitragsstatus",
  "Zatím žádné příspěvky": "Noch keine Beiträge",
  "{a} projekty · {b} příspěvků · {c} ke schválení": "{a} Projekte · {b} Beiträge · {c} zur Freigabe",
  "Další:": "Nächster:",
  "Nic naplánováno": "Nichts geplant",
  "Zatím žádní klienti.": "Noch keine Kunden.",
  "Přidat klienta": "Kunde hinzufügen",
  "bez data": "ohne Datum",

  // kalendář
  "Obsahový kalendář": "Content-Kalender",
  "Předchozí": "Zurück",
  "Další": "Weiter",
  "Dnes": "Heute",
  "Všechny sítě": "Alle Netzwerke",
  "Měsíc": "Monat",
  "Týden": "Woche",
  "Přidat příspěvek": "Beitrag hinzufügen",
  "Klikněte pro nový příspěvek": "Klicken für einen neuen Beitrag",
  "Na tento den není nic naplánováno": "Für diesen Tag ist nichts geplant",
  "· Příspěvky lze přetáhnout na jiný den.": "· Beiträge lassen sich auf einen anderen Tag ziehen.",
  "Nenaplánované ({n})": "Ungeplant ({n})",
  "Příspěvek přesunut na {d}": "Beitrag verschoben auf {d}",

  // příspěvky
  "Export CSV": "CSV-Export",
  "Hledat v textu…": "Im Text suchen…",
  "Nadcházející": "Anstehend",
  "Proběhlé": "Vergangen",
  "Vše": "Alle",
  "Všechny stavy": "Alle Status",
  "Síť": "Netzwerk",
  "Formát": "Format",
  "Publikace": "Veröffentlichung",
  "Stav": "Status",
  "{n} médií": "{n} Medien",
  "Žádné příspěvky neodpovídají filtru.": "Keine Beiträge entsprechen dem Filter.",
  "Název": "Name",
  "Datum publikace": "Veröffentlichungsdatum",
  "Text": "Text",
  "Hashtagy": "Hashtags",

  // editor
  "Náhled": "Vorschau",
  "Text příspěvku…": "Beitragstext…",
  "Komentáře": "Kommentare",
  "Zatím žádné komentáře.": "Noch keine Kommentare.",
  "Napište komentář…": "Kommentar schreiben…",
  "Komentář odeslán": "Kommentar gesendet",
  "Nejprve vytvořte klienta a projekt.": "Bitte zuerst einen Kunden und ein Projekt anlegen.",
  "— bez mediaplánu —": "— ohne Mediaplan —",
  "Upravit příspěvek": "Beitrag bearbeiten",
  "Název (interní)": "Titel (intern)",
  "např. Představení nového menu": "z. B. Vorstellung der neuen Speisekarte",
  "Mediaplán": "Mediaplan",
  "Sociální síť": "Soziales Netzwerk",
  "Datum a čas publikace": "Datum und Uhrzeit der Veröffentlichung",
  "Text příspěvku": "Beitragstext",
  "Co chcete sdělit?": "Was möchten Sie mitteilen?",
  "Fotografie a videa": "Fotos und Videos",
  "Přetáhněte sem fotky nebo videa, nebo klikněte pro výběr": "Fotos oder Videos hierher ziehen oder zum Auswählen klicken",
  "Klepněte a vyberte fotky nebo videa": "Tippen und Fotos oder Videos auswählen",
  "Interní poznámka": "Interne Notiz",
  "vidíte jen vy, klient ne": "nur für Sie sichtbar, nicht für den Kunden",
  "Po uložení poslat klientovi e-mail": "Nach dem Speichern E-Mail an den Kunden senden",
  "(klient nemá nastavený e-mail)": "(Kunde hat keine E-Mail-Adresse)",
  "znaků": "Zeichen",
  "podporovány jsou jen obrázky a videa.": "nur Bilder und Videos werden unterstützt.",
  "{f} je větší než {n} MB.": "{f} ist größer als {n} MB.",
  "Nahrávám…": "Wird hochgeladen…",
  "Nahrání {f} selhalo: {e}": "Hochladen von {f} fehlgeschlagen: {e}",
  "E-mail neodeslán (klient má notifikace vypnuté nebo nemá e-mail).": "E-Mail nicht gesendet (Kunde hat Benachrichtigungen deaktiviert oder keine E-Mail-Adresse).",
  "E-mail se nepodařilo odeslat: ": "E-Mail konnte nicht gesendet werden: ",
  "Klientovi byl odeslán e-mail.": "Dem Kunden wurde eine E-Mail gesendet.",
  "Příspěvek uložen": "Beitrag gespeichert",
  "Opravdu smazat příspěvek „{x}“?": "Beitrag „{x}“ wirklich löschen?",
  "Příspěvek smazán": "Beitrag gelöscht",
  "Síť / formát": "Netzwerk / Format",
  "Média": "Medien",
  "Schválení příspěvku": "Beitrag freigeben",
  "Volitelný komentář (např. co upravit)…": "Optionaler Kommentar (z. B. was geändert werden soll)…",
  "Schválit": "Freigeben",
  "Vrátit k úpravě": "Zur Überarbeitung zurückgeben",
  "Napište prosím, co je potřeba upravit.": "Bitte schreiben Sie, was geändert werden soll.",
  "Příspěvek schválen, děkujeme!": "Beitrag freigegeben, vielen Dank!",
  "Příspěvek vrácen k úpravě": "Beitrag zur Überarbeitung zurückgegeben",

  // mediaplány
  "rozpočet": "Budget",
  "publikováno": "veröffentlicht",
  "Nový mediaplán": "Neuer Mediaplan",
  "Zatím žádné mediaplány.": "Noch keine Mediapläne.",
  "Mediaplán nenalezen.": "Mediaplan nicht gefunden.",
  "Příspěvek do plánu": "Beitrag zum Plan",
  "Parametry": "Parameter",
  "Klient / projekt": "Kunde / Projekt",
  "Období": "Zeitraum",
  "Kanály": "Kanäle",
  "Rozpočet": "Budget",
  "Cílová skupina": "Zielgruppe",
  "Cíle": "Ziele",
  "KPI": "KPI",
  "Poznámky": "Notizen",
  "Rozložení obsahu": "Inhaltsverteilung",
  "Stavy": "Status",
  "Harmonogram příspěvků": "Beitragsplan",
  "Do plánu zatím nejsou přiřazeny žádné příspěvky.": "Dem Plan sind noch keine Beiträge zugeordnet.",
  "Nejprve vytvořte projekt.": "Bitte zuerst ein Projekt anlegen.",
  "Upravit mediaplán": "Mediaplan bearbeiten",
  "např. Mediaplán leden 2027": "z. B. Mediaplan Januar 2027",
  "Od": "Von",
  "Do": "Bis",
  "Rozpočet (Kč)": "Budget (CZK)",
  "KPI / měřitelné ukazatele": "KPI / messbare Kennzahlen",
  "Mediaplán uložen": "Mediaplan gespeichert",
  "Smazat mediaplán „{x}“? Příspěvky zůstanou zachovány.": "Mediaplan „{x}“ löschen? Die Beiträge bleiben erhalten.",
  "Mediaplán smazán": "Mediaplan gelöscht",

  // projekty
  "Projekty a zakázky": "Projekte und Aufträge",
  "Nový projekt": "Neues Projekt",
  "{a} mediaplánů · {b} příspěvků": "{a} Mediapläne · {b} Beiträge",
  "Zobrazit obsah": "Inhalte anzeigen",
  "Zatím žádné projekty.": "Noch keine Projekte.",
  "Nejprve přidejte klienta.": "Bitte zuerst einen Kunden hinzufügen.",
  "Upravit projekt": "Projekt bearbeiten",
  "Začátek": "Beginn",
  "Konec": "Ende",
  "Popis": "Beschreibung",
  "Projekt uložen": "Projekt gespeichert",
  "Smazat projekt „{x}“ včetně všech jeho mediaplánů a příspěvků?": "Projekt „{x}“ einschließlich aller Mediapläne und Beiträge löschen?",
  "Projekt smazán": "Projekt gelöscht",

  // klienti
  "Nový klient": "Neuer Kunde",
  "Kontakt": "Kontakt",
  "E-maily pro notifikace": "E-Mails für Benachrichtigungen",
  "Notifikace": "Benachrichtigungen",
  "Přístupy": "Zugänge",
  "Základní údaje": "Grunddaten",
  "Název klienta": "Name des Kunden",
  "Firma": "Firma",
  "Kontaktní osoba": "Ansprechpartner",
  "Telefon": "Telefon",
  "Barva v kalendáři": "Farbe im Kalender",
  "E-mailové notifikace klienta": "E-Mail-Benachrichtigungen des Kunden",
  "Na tyto adresy budou chodit upozornění pro klienta.": "An diese Adressen werden Benachrichtigungen für den Kunden gesendet.",
  "Nový příspěvek ke schválení": "Neuer Beitrag zur Freigabe",
  "Změna stavu příspěvku a nové komentáře": "Statusänderung und neue Kommentare",
  "Připomínka před publikací": "Erinnerung vor der Veröffentlichung",
  "Přístupy do portálu": "Zugänge zum Portal",
  "Přihlašovací účty můžete vytvořit po uložení klienta.": "Anmeldekonten können nach dem Speichern des Kunden erstellt werden.",
  "Klient zatím nemá žádný přístup.": "Der Kunde hat noch keinen Zugang.",
  "Vytvořit přístup": "Zugang erstellen",
  "Jméno a příjmení": "Vor- und Nachname",
  "Přihlašovací e-mail": "Anmelde-E-Mail",
  "Heslo (min. 8 znaků)": "Passwort (mind. 8 Zeichen)",
  "Přidat e-mail i do notifikací": "E-Mail auch zu den Benachrichtigungen hinzufügen",
  "Vytvořit účet": "Konto erstellen",
  "Přihlašovací údaje předejte klientovi. Heslo si může sám změnit po přihlášení.": "Geben Sie die Zugangsdaten an den Kunden weiter. Das Passwort kann nach der Anmeldung geändert werden.",
  "Smazat klienta": "Kunden löschen",
  "Žádný e-mail – klient nebude dostávat notifikace.": "Keine E-Mail – der Kunde erhält keine Benachrichtigungen.",
  "Neplatná e-mailová adresa (pozor na diakritiku).": "Ungültige E-Mail-Adresse (auf Sonderzeichen achten).",
  "Klient uložen": "Kunde gespeichert",
  "Smazat klienta „{x}“ včetně všech projektů, mediaplánů a příspěvků? Tuto akci nelze vrátit.": "Kunden „{x}“ einschließlich aller Projekte, Mediapläne und Beiträge löschen? Dies kann nicht rückgängig gemacht werden.",
  "Klient smazán": "Kunde gelöscht",
  "Účet vytvořen": "Konto erstellt",
  "Nové heslo pro uživatele bylo nastaveno. Předejte ho klientovi:": "Das neue Passwort wurde festgelegt. Geben Sie es an den Kunden weiter:",
  "Odebrat tomuto uživateli přístup do portálu?": "Diesem Benutzer den Zugang zum Portal entziehen?",
  "Přístup odebrán": "Zugang entfernt",

  // nastavení
  "Můj účet": "Mein Konto",
  "Upozornění chodí na tyto adresy. Pro změnu kontaktujte svou správkyni sociálních sítí.": "Benachrichtigungen gehen an diese Adressen. Für Änderungen wenden Sie sich an Ihre Social-Media-Betreuerin.",
  "Nový příspěvek ke schválení:": "Neuer Beitrag zur Freigabe:",
  "Změna stavu a komentáře:": "Statusänderung und Kommentare:",
  "Připomínka před publikací:": "Erinnerung vor der Veröffentlichung:",
  "Notifikace administrátora": "Benachrichtigungen der Administration",
  "Váš e-mail pro notifikace": "Ihre E-Mail für Benachrichtigungen",
  "Sem chodí schválení a komentáře od klientů a připomínky publikací.": "Hierhin gehen Freigaben und Kommentare von Kunden sowie Veröffentlichungserinnerungen.",
  "Jméno odesílatele": "Absendername",
  "Připomínka před publikací (hodin)": "Erinnerung vor der Veröffentlichung (Stunden)",
  "Uložit nastavení": "Einstellungen speichern",
  "Nastavení uloženo": "Einstellungen gespeichert",
  "Historie odeslaných e-mailů": "Verlauf gesendeter E-Mails",
  "Čas": "Zeit",
  "Typ": "Typ",
  "Příjemci": "Empfänger",
  "Výsledek": "Ergebnis",
  "Změna stavu": "Statusänderung",
  "Reakce klienta": "Reaktion des Kunden",
  "Komentář": "Kommentar",
  "Připomínka": "Erinnerung",
  "Odesláno": "Gesendet",
  "Chyba": "Fehler",
  "Zatím nebyly odeslány žádné e-maily.": "Es wurden noch keine E-Mails gesendet.",
  "Vzhled a jazyk": "Darstellung und Sprache",
  "Vzhled": "Darstellung",
  "Platí pro toto zařízení.": "Gilt für dieses Gerät.",
  "Světlý": "Hell",
  "Tmavý": "Dunkel",
  "Podle zařízení": "Wie Gerät",
  "Jazyk / Sprache": "Sprache / Jazyk",
};

// výkazy práce
Object.assign(DE, {
  "Výkazy": "Nachweise",
  "Výkazy práce": "Tätigkeitsnachweise",
  "Vykázat práci": "Arbeit erfassen",
  "Tento měsíc": "Dieser Monat",
  "Minulý měsíc": "Letzter Monat",
  "Letošní rok": "Dieses Jahr",
  "Loňský rok": "Letztes Jahr",
  "Vlastní období": "Eigener Zeitraum",
  "Odpracováno": "Gearbeitet",
  "K fakturaci": "Zu fakturieren",
  "Záznamů": "Einträge",
  "Export do Excelu": "Export nach Excel",
  "Datum": "Datum",
  "Popis práce": "Tätigkeit",
  "Hodiny": "Stunden",
  "Sazba": "Satz",
  "Částka": "Betrag",
  "V tomto období není vykázaná žádná práce.": "In diesem Zeitraum wurde keine Arbeit erfasst.",
  "Načítám…": "Wird geladen…",
  "Výkazy se nepodařilo načíst: ": "Nachweise konnten nicht geladen werden: ",
  "Výkaz byl stažen": "Nachweis wurde heruntergeladen",
  "Upravit záznam": "Eintrag bearbeiten",
  "Sazba (Kč/h)": "Satz (Kč/Std.)",
  "Prázdné = bez ocenění": "Leer = ohne Betrag",
  "Uložit a další": "Speichern und weiter",
  "Práce vykázána": "Arbeit erfasst",
  "Smazat tento záznam práce?": "Diesen Eintrag löschen?",
  "Záznam smazán": "Eintrag gelöscht",
  "Co jste dělala, např. příprava grafiky k příspěvkům": "Was wurde gemacht, z. B. Grafiken für Beiträge",
  "Hodinová sazba (Kč/h)": "Stundensatz (Kč/Std.)",
  "jako u klienta": "wie beim Kunden",
  "Fakturace a výkaz práce": "Abrechnung und Tätigkeitsnachweis",
  "Tyto údaje se objeví v hlavičce výkazu práce v Excelu.": "Diese Angaben erscheinen im Kopf des Tätigkeitsnachweises in Excel.",
  "IČO": "IČO (Reg.-Nr.)",
  "DIČ": "USt-IdNr.",
  "Fakturační adresa": "Rechnungsadresse",
  "Ulice a číslo, PSČ a město": "Straße und Nr., PLZ und Ort",
  "Fakturační e-mail": "Rechnungs-E-Mail",
  "Jazyk výkazu": "Sprache des Nachweises",
  "Poznámka pod výkazem": "Hinweis unter dem Nachweis",
  "Např. splatnost nebo číslo objednávky.": "Z. B. Zahlungsziel oder Bestellnummer.",
  "Klient vidí své výkazy práce v portálu": "Kunde sieht seine Tätigkeitsnachweise im Portal",
  "Moje fakturační údaje": "Meine Rechnungsdaten",
  "Objeví se v hlavičce každého výkazu práce jako dodavatel.": "Erscheinen im Kopf jedes Tätigkeitsnachweises als Auftragnehmerin.",
  "Jméno / firma": "Name / Firma",
  "Adresa": "Adresse",
  "Web": "Web",
  "Bankovní účet": "Bankverbindung",
  "Výchozí hodinová sazba (Kč/h)": "Standard-Stundensatz (Kč/Std.)",
  "Např. „Nejsem plátce DPH.“ – platí pro všechny klienty.": "Z. B. „Nicht umsatzsteuerpflichtig.“ – gilt für alle Kunden.",
  "Uložit fakturační údaje": "Rechnungsdaten speichern",
  "Fakturační údaje uloženy": "Rechnungsdaten gespeichert",
  "Nepodařilo se načíst knihovnu pro Excel. Zkontrolujte připojení k internetu.": "Die Excel-Bibliothek konnte nicht geladen werden. Bitte Internetverbindung prüfen.",
});

// výkazy u příspěvků a v přehledu
Object.assign(DE, {
  "Vykázaná práce": "Erfasste Arbeit",
  "Výkazy →": "Nachweise →",
  "Celkem": "Gesamt",
  "Tento týden": "Diese Woche",
  "Po měsících": "Nach Monaten",
  "Po týdnech": "Nach Wochen",
  "Odsouhlaseno klientem": "Vom Kunden bestätigt",
  "Čeká na odsouhlasení": "Wartet auf Bestätigung",
  "K příspěvku zatím není vykázaná práce.": "Zu diesem Beitrag wurde noch keine Arbeit erfasst.",
  "Odsouhlaseno": "Bestätigt",
  "Neodsouhlaseno": "Nicht bestätigt",
  "bez příspěvku": "ohne Beitrag",
  "Výkaz navázaný na příspěvek může klient odsouhlasit spolu s příspěvkem.": "Ein mit dem Beitrag verknüpfter Nachweis kann vom Kunden zusammen mit dem Beitrag bestätigt werden.",
  "Změnou hodin, sazby nebo popisu se odsouhlasení zruší.": "Bei Änderung von Stunden, Satz oder Beschreibung wird die Bestätigung aufgehoben.",
  "Výkaz práce": "Tätigkeitsnachweis",
  "Zároveň odsouhlasit výkaz práce ({h} · {a})": "Gleichzeitig den Tätigkeitsnachweis bestätigen ({h} · {a})",
  "Odsouhlasit výkaz": "Nachweis bestätigen",
  "Příspěvek i výkaz práce schváleny, děkujeme!": "Beitrag und Tätigkeitsnachweis freigegeben, danke!",
  "Výkaz práce odsouhlasen, děkujeme!": "Tätigkeitsnachweis bestätigt, danke!",
});

const EXTRA_KEYS = {};
export function t(s, vars) {
  let r = LANG === "de" ? (DE[s] ?? EXTRA_KEYS[s] ?? s) : s;
  if (vars) r = r.replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? ""));
  return r;
}

// ---------- Automatický překlad textů vložených do stránky ----------
const ATTRS = ["placeholder", "title", "aria-label"];
function translateNode(node) {
  if (node.nodeType === 3) {
    const raw = node.nodeValue, key = raw.trim();
    if (key && DE[key] !== undefined) node.nodeValue = raw.replace(key, DE[key]);
    return;
  }
  if (node.nodeType !== 1 || node.closest?.("[translate=no]")) return;
  const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  for (let n = node; n; n = walker.nextNode()) {
    if (n.nodeType === 3) {
      if (n.parentElement?.closest("[translate=no], textarea, script, style")) continue;
      const raw = n.nodeValue, key = raw.trim();
      if (key && DE[key] !== undefined) n.nodeValue = raw.replace(key, DE[key]);
    } else {
      for (const a of ATTRS) { const v = n.getAttribute(a); if (v && DE[v.trim()] !== undefined) n.setAttribute(a, DE[v.trim()]); }
    }
  }
}
export function startAutoTranslate() {
  if (LANG !== "de") return;
  document.title = DE[document.title] || document.title;
  translateNode(document.body);
  new MutationObserver((muts) => {
    for (const m of muts) for (const n of m.addedNodes) translateNode(n.nodeType === 3 ? n : n);
  }).observe(document.body, { childList: true, subtree: true });
}
