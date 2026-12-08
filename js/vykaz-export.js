// =====================================================================
//  Výkaz práce – export do Excelu (.xlsx)
//  Šablona: hlavička s údaji dodavatelky a klienta, souhrn podle projektů,
//  rozpis práce po projektech, celková částka. Jazyk podle nastavení klienta.
// =====================================================================

const EXCELJS_URL = "https://cdn.jsdelivr.net/npm/exceljs@4.4.0/dist/exceljs.min.js";
let loading = null;
export function loadExcelJS() {
  if (globalThis.ExcelJS) return Promise.resolve(globalThis.ExcelJS);
  return (loading ||= new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = EXCELJS_URL;
    s.onload = () => resolve(globalThis.ExcelJS);
    s.onerror = () => { loading = null; reject(new Error("Nepodařilo se načíst knihovnu pro Excel. Zkontrolujte připojení k internetu.")); };
    document.head.append(s);
  }));
}

const LABELS = {
  cs: {
    title: "VÝKAZ PRÁCE", period: "Období", provider: "Dodavatel", client: "Odběratel",
    ico: "IČO", dic: "DIČ", email: "E-mail", phone: "Tel.", web: "Web", bank: "Bankovní účet", contact: "Kontaktní osoba",
    summary: "Souhrn podle projektů", project: "Projekt", date: "Datum", desc: "Popis práce", hours: "Hodiny", rate: "Sazba / h", amount: "Částka",
    projTotal: "Celkem za projekt", total: "CELKEM K FAKTURACI", issued: "Vystaveno", by: "Vystavila", noRate: "bez sazby",
    sheet: "Výkaz práce", currency: "Kč",
  },
  de: {
    title: "TÄTIGKEITSNACHWEIS", period: "Zeitraum", provider: "Auftragnehmerin", client: "Auftraggeber",
    ico: "IČO (Reg.-Nr.)", dic: "USt-IdNr.", email: "E-Mail", phone: "Tel.", web: "Web", bank: "Bankverbindung", contact: "Ansprechpartner",
    summary: "Übersicht nach Projekten", project: "Projekt", date: "Datum", desc: "Tätigkeit", hours: "Stunden", rate: "Satz / Std.", amount: "Betrag",
    projTotal: "Summe Projekt", total: "GESAMTBETRAG", issued: "Ausgestellt am", by: "Ausgestellt von", noRate: "ohne Satz",
    sheet: "Tätigkeitsnachweis", currency: "Kč",
  },
};

const lines = (s) => String(s || "").split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
const parseDay = (s) => { const [y, m, d] = String(s).slice(0, 10).split("-").map(Number); return new Date(Date.UTC(y, m - 1, d)); };
const fmtDay = (s) => { const [y, m, d] = String(s).slice(0, 10).split("-").map(Number); return `${d}. ${m}. ${y}`; };
const argb = (hex, fallback = "FF5146E5") => (/^#[0-9a-f]{6}$/i.test(hex || "") ? "FF" + hex.slice(1).toUpperCase() : fallback);

/**
 * Sestaví sešit Excelu.
 * @param ExcelJS  knihovna ExcelJS
 * @param data { client, provider, from, to, groups: [{ project, entries: [{work_date, description, hours, rate}] }] }
 */
export function buildWorkbook(ExcelJS, { client, provider, from, to, groups }) {
  const L = LABELS[client.report_lang] || LABELS.cs;
  const money = `#,##0.00 "${L.currency}"`;
  const accent = argb(client.color);
  const wb = new ExcelJS.Workbook();
  wb.creator = provider.provider_name || "";
  wb.created = new Date();
  const ws = wb.addWorksheet(L.sheet, {
    pageSetup: { paperSize: 9, orientation: "portrait", fitToPage: true, fitToWidth: 1, fitToHeight: 0, margins: { left: 0.5, right: 0.5, top: 0.6, bottom: 0.6, header: 0.3, footer: 0.3 } },
    headerFooter: { oddFooter: "&R&8&P / &N" },
    views: [{ showGridLines: false }],
  });
  ws.columns = [{ width: 13 }, { width: 52 }, { width: 11 }, { width: 13 }, { width: 16 }];
  const thin = { style: "thin", color: { argb: "FFD4D4D8" } };
  const font = (o = {}) => ({ name: "Calibri", size: 10, ...o });
  let r = 1;

  // Titulek
  ws.mergeCells(r, 1, r, 3);
  Object.assign(ws.getCell(r, 1), { value: L.title, font: font({ size: 18, bold: true, color: { argb: accent } }) });
  ws.mergeCells(r, 4, r, 5);
  Object.assign(ws.getCell(r, 4), { value: client.name || "", font: font({ size: 11, bold: true }), alignment: { horizontal: "right", vertical: "middle" } });
  ws.getRow(r).height = 28;
  r++;
  ws.mergeCells(r, 1, r, 5);
  Object.assign(ws.getCell(r, 1), { value: `${L.period}: ${fmtDay(from)} – ${fmtDay(to)}`, font: font({ size: 11, color: { argb: "FF52525B" } }) });
  r += 2;

  // Hlavička: dodavatelka (A–B) a odběratel (C–E)
  const prov = [
    [provider.provider_name, true],
    ...lines(provider.provider_address).map((x) => [x]),
    provider.provider_ico && [`${L.ico}: ${provider.provider_ico}`],
    provider.provider_dic && [`${L.dic}: ${provider.provider_dic}`],
    provider.provider_email && [`${L.email}: ${provider.provider_email}`],
    provider.provider_phone && [`${L.phone}: ${provider.provider_phone}`],
    provider.provider_web && [`${L.web}: ${provider.provider_web}`],
    provider.provider_bank && [`${L.bank}: ${provider.provider_bank}`],
  ].filter((x) => x && x[0]);
  const cli = [
    [client.company || client.name, true],
    ...lines(client.billing_address).map((x) => [x]),
    client.ico && [`${L.ico}: ${client.ico}`],
    client.dic && [`${L.dic}: ${client.dic}`],
    client.contact_person && [`${L.contact}: ${client.contact_person}`],
    (client.billing_email || client.notification_emails?.[0]) && [`${L.email}: ${client.billing_email || client.notification_emails[0]}`],
  ].filter((x) => x && x[0]);
  ws.mergeCells(r, 1, r, 2);
  ws.mergeCells(r, 3, r, 5);
  for (const [c, txt] of [[1, L.provider], [3, L.client]]) {
    Object.assign(ws.getCell(r, c), { value: txt.toUpperCase(), font: font({ size: 9, bold: true, color: { argb: accent } }), border: { bottom: { style: "medium", color: { argb: accent } } } });
  }
  ws.getCell(r, 2).border = ws.getCell(r, 1).border;
  r++;
  for (let i = 0; i < Math.max(prov.length, cli.length); i++, r++) {
    ws.mergeCells(r, 1, r, 2);
    ws.mergeCells(r, 3, r, 5);
    if (prov[i]) Object.assign(ws.getCell(r, 1), { value: prov[i][0], font: font({ bold: !!prov[i][1], size: prov[i][1] ? 11 : 10 }) });
    if (cli[i]) Object.assign(ws.getCell(r, 3), { value: cli[i][0], font: font({ bold: !!cli[i][1], size: cli[i][1] ? 11 : 10 }) });
  }
  r++;

  // Rozpis po projektech
  const headStyle = (row) => {
    row.eachCell((c) => {
      c.font = font({ bold: true, size: 9, color: { argb: "FF52525B" } });
      c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF4F4F5" } };
      c.border = { bottom: thin };
    });
    row.getCell(3).alignment = row.getCell(4).alignment = row.getCell(5).alignment = { horizontal: "right" };
  };
  const totals = []; // [{name, hoursRef, amountRef, hours, amount}]
  for (const g of groups) {
    const titleRow = ws.getRow(r);
    ws.mergeCells(r, 1, r, 5);
    Object.assign(titleRow.getCell(1), { value: `${L.project}: ${g.project.name}`, font: font({ bold: true, size: 11 }), border: { bottom: { style: "thin", color: { argb: accent } } } });
    titleRow.height = 20;
    r++;
    const h = ws.getRow(r);
    h.values = [L.date, L.desc, L.hours, L.rate, L.amount];
    headStyle(h);
    r++;
    const first = r;
    let sumH = 0, sumA = 0;
    for (const e of g.entries) {
      const row = ws.getRow(r);
      const hours = Number(e.hours) || 0;
      const rate = e.rate === null || e.rate === undefined || e.rate === "" ? null : Number(e.rate);
      const amount = rate === null ? null : Math.round(hours * rate * 100) / 100;
      sumH += hours; sumA += amount || 0;
      row.getCell(1).value = parseDay(e.work_date);
      row.getCell(1).numFmt = "d. m. yyyy";
      row.getCell(1).alignment = { horizontal: "left", vertical: "top" };
      row.getCell(2).value = e.description || "";
      row.getCell(2).alignment = { wrapText: true, vertical: "top" };
      row.getCell(3).value = hours;
      row.getCell(3).numFmt = "0.00";
      if (rate !== null) {
        row.getCell(4).value = rate; row.getCell(4).numFmt = money;
        row.getCell(5).value = { formula: `C${r}*D${r}`, result: amount }; row.getCell(5).numFmt = money;
      } else {
        row.getCell(4).value = L.noRate; row.getCell(4).font = font({ italic: true, color: { argb: "FFA1A1AA" } });
        row.getCell(4).alignment = { horizontal: "right" };
      }
      row.eachCell({ includeEmpty: true }, (c, n) => { if (n <= 5) { c.border = { bottom: thin }; if (!c.font) c.font = font(); if (n !== 2 && !c.alignment) c.alignment = { vertical: "top" }; } });
      r++;
    }
    const last = r - 1;
    const st = ws.getRow(r);
    ws.mergeCells(r, 1, r, 2);
    st.getCell(1).value = L.projTotal;
    st.getCell(1).alignment = { horizontal: "right" };
    st.getCell(3).value = { formula: `SUM(C${first}:C${last})`, result: sumH };
    st.getCell(3).numFmt = "0.00";
    st.getCell(5).value = { formula: `SUM(E${first}:E${last})`, result: Math.round(sumA * 100) / 100 };
    st.getCell(5).numFmt = money;
    [1, 3, 4, 5].forEach((n) => { st.getCell(n).font = font({ bold: true }); });
    totals.push({ name: g.project.name, hoursRef: `C${r}`, amountRef: `E${r}`, hours: sumH, amount: Math.round(sumA * 100) / 100 });
    r += 2;
  }

  // Souhrn podle projektů + celková částka
  const sh = ws.getRow(r);
  ws.mergeCells(r, 1, r, 5);
  Object.assign(sh.getCell(1), { value: L.summary, font: font({ bold: true, size: 11 }), border: { bottom: { style: "thin", color: { argb: accent } } } });
  r++;
  const hh = ws.getRow(r);
  ws.mergeCells(r, 1, r, 2);
  hh.getCell(1).value = L.project; hh.getCell(3).value = L.hours; hh.getCell(5).value = L.amount;
  hh.getCell(4).value = "";
  headStyle(hh);
  r++;
  for (const tt of totals) {
    const row = ws.getRow(r);
    ws.mergeCells(r, 1, r, 2);
    row.getCell(1).value = tt.name;
    row.getCell(3).value = { formula: tt.hoursRef, result: tt.hours }; row.getCell(3).numFmt = "0.00";
    row.getCell(5).value = { formula: tt.amountRef, result: tt.amount }; row.getCell(5).numFmt = money;
    for (let n = 1; n <= 5; n++) { const c = row.getCell(n); c.border = { bottom: thin }; c.font = font(); }
    r++;
  }
  const gt = ws.getRow(r);
  ws.mergeCells(r, 1, r, 2);
  const totH = totals.reduce((a, x) => a + x.hours, 0), totA = Math.round(totals.reduce((a, x) => a + x.amount, 0) * 100) / 100;
  gt.getCell(1).value = L.total;
  gt.getCell(3).value = { formula: totals.length ? totals.map((x) => x.hoursRef).join("+") : "0", result: totH }; gt.getCell(3).numFmt = "0.00";
  gt.getCell(5).value = { formula: totals.length ? totals.map((x) => x.amountRef).join("+") : "0", result: totA }; gt.getCell(5).numFmt = money;
  for (let n = 1; n <= 5; n++) {
    const c = gt.getCell(n);
    c.font = font({ bold: true, size: 12, color: { argb: "FFFFFFFF" } });
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: accent } };
  }
  gt.height = 22;
  gt.eachCell((c) => { c.alignment = { ...(c.alignment || {}), vertical: "middle" }; });
  r += 2;

  // Patička: poznámky, kdo a kdy vystavil
  for (const note of [...lines(provider.provider_vat_note), ...lines(client.report_note)]) {
    ws.mergeCells(r, 1, r, 5);
    Object.assign(ws.getCell(r, 1), { value: note, font: font({ size: 9, color: { argb: "FF52525B" } }) });
    r++;
  }
  const today = new Date();
  ws.mergeCells(r, 1, r, 5);
  Object.assign(ws.getCell(r, 1), {
    value: `${L.issued}: ${today.getDate()}. ${today.getMonth() + 1}. ${today.getFullYear()}${provider.provider_name ? ` · ${L.by}: ${provider.provider_name}` : ""}`,
    font: font({ size: 9, color: { argb: "FF71717A" } }),
  });
  return wb;
}

const slug = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "").toLowerCase();
export const reportFileName = (client, from, to) => `vykaz-prace_${slug(client.name) || "klient"}_${from}_${to}.xlsx`;

/** Vytvoří a stáhne soubor .xlsx v prohlížeči. */
export async function downloadWorkReport(data) {
  const ExcelJS = await loadExcelJS();
  const wb = buildWorkbook(ExcelJS, data);
  const buf = await wb.xlsx.writeBuffer();
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
  a.download = reportFileName(data.client, data.from, data.to);
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
