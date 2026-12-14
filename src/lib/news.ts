// Builds the news list automatically from the data files.
// Which sources appear is set by "newsInclude" in site.json:
//   "scie"         SCIE journal papers (index: "SCIE")
//   "papers"       all journal papers & technical articles
//   "conferences"  conference presentations (grouped per conference)
//   "patents"      patents (grouped per month)
//   "awards"       awards.json
//   "manual"       news.json (items that are not papers/awards)
//   "data"         datasets.json releases
// Add a paper / award to its data file and it shows up here — no separate news entry needed.
import manual from "../data/news.json";
import pubs from "../data/publications.json";
import awards from "../data/awards.json";
import datasets from "../data/datasets.json";
import names from "../data/names.json";
import site from "../data/site.json";

export type NewsItem = { date: string; ko: string; en: string; kind: string };

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const since = String(site.newsSince ?? 2022);
const include = new Set<string>((site as any).newsInclude ?? ["scie", "papers", "conferences", "patents", "awards", "manual", "data"]);

function fromPublications(): NewsItem[] {
  const out: NewsItem[] = [];
  const dated = pubs.filter((p: any) => p.date && !p.status && p.news !== false && p.date >= since);

  // Journals & technical articles: one item each
  const isScie = (p: any) => p.type === "ij" && /SCIE/.test(p.index || "");
  const journals = dated.filter((p: any) => ["ij", "dj", "tech"].includes(p.type))
    .filter((p: any) => include.has("papers") || (include.has("scie") && isScie(p)));
  for (const p of journals) {
    const j = esc((p.venue || "").split(",")[0]);
    const t = esc(p.title);
    out.push({
      date: p.date, kind: isScie(p) ? "scie" : "paper",
      ko: `「${t}」 논문이 <i>${j}</i>에 게재`,
      en: `“${t}” published in <i>${j}</i>`,
    });
  }
  // Conferences: grouped per conference
  const conf = new Map<string, any[]>();
  for (const p of dated.filter((p: any) => include.has("conferences") && (p.type === "ic" || p.type === "dc"))) {
    const k = `${p.date}|${p.abbr}`;
    conf.set(k, [...(conf.get(k) || []), p]);
  }
  for (const [k, list] of conf) {
    const [date, abbr] = k.split("|");
    const titles = list.map((p) => `<i>${esc(p.title)}</i>`).join(", ");
    out.push({
      date, kind: "conference",
      ko: list.length > 1 ? `${esc(abbr)}에서 ${list.length}편 발표 — ${titles}` : `${esc(abbr)}에서 발표 — ${titles}`,
      en: list.length > 1 ? `${list.length} presentations at ${esc(abbr)} — ${titles}` : `Presented at ${esc(abbr)} — ${titles}`,
    });
  }
  // Patents: grouped per month
  const pat = new Map<string, any[]>();
  for (const p of dated.filter((p: any) => include.has("patents") && p.type === "pat")) pat.set(p.date, [...(pat.get(p.date) || []), p]);
  for (const [date, list] of pat) {
    const titles = list.map((p) => `<i>${esc(p.title)}</i> (${esc(p.venue)})`).join(", ");
    out.push({ date, kind: "patent", ko: `특허 등록 — ${titles}`, en: `Patent${list.length > 1 ? "s" : ""} granted — ${titles}` });
  }
  return out;
}

function fromAwards(): NewsItem[] {
  const groups = new Map<string, any[]>();
  for (const a of awards.filter((a: any) => include.has("awards") && a.date >= since)) {
    const k = `${a.date}|${a.org}`;
    groups.set(k, [...(groups.get(k) || []), a]);
  }
  const out: NewsItem[] = [];
  for (const [k, list] of groups) {
    const [date, org] = k.split("|");
    const o = (names.orgs as any)[org] || { ko: org, en: org };
    const counts = new Map<string, number>();
    list.forEach((a) => counts.set(a.award, (counts.get(a.award) || 0) + 1));
    const ko = [...counts].map(([t, n]) => `${(names.awards as any)[t].ko}${n > 1 ? ` ${n}편` : ""}`).join(", ");
    const en = [...counts].map(([t, n]) => `${(names.awards as any)[t].en}${n > 1 ? ` ×${n}` : ""}`).join(", ");
    out.push({ date, kind: "award", ko: `🏆 ${o.ko} ${ko} 수상`, en: `🏆 ${en} from ${o.en}` });
  }
  return out;
}

function fromDatasets(): NewsItem[] {
  return datasets.filter((d: any) => include.has("data") && d.date && d.date >= since && d.access !== "embargoed").map((d: any) => ({
    date: d.date, kind: "data",
    ko: `${d.kind === "code" ? "코드" : "연구 데이터"} 공개 — <i>${esc(d.title)}</i>${d.doi ? ` (DOI: ${esc(d.doi)})` : ""}`,
    en: `${d.kind === "code" ? "Code" : "Dataset"} released — <i>${esc(d.title)}</i>${d.doi ? ` (DOI: ${esc(d.doi)})` : ""}`,
  }));
}

export function allNews(): NewsItem[] {
  const m = manual.filter(() => include.has("manual")).map((n: any) => ({ date: n.date, ko: n.ko, en: n.en, kind: "manual" }));
  return [...m, ...fromPublications(), ...fromAwards(), ...fromDatasets()].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
}

const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const fmtKo = (d: string) => d.replace(/-/g, ".");
export const fmtEn = (d: string) => { const [y, m, day] = d.split("-"); return day ? `${+day} ${MON[+m - 1]} ${y}` : m ? `${MON[+m - 1]} ${y}` : y; };
