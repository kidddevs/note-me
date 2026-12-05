import { pageNumberText, pageRuleFor, type BookLayout, type BookPageNumberRule, type BookPageStartSection } from "./bookLayout";

export interface NumberedSectionInput {
  id: string;
  band: BookPageStartSection;
  chapterId?: number;
  startPage: number;
  endPage: number;
  numberingLayout?: BookLayout;
}

export interface ResolvedPageNumbers {
  rule: BookPageNumberRule;
  start: number | null;
  counterStart: number;
  restart: boolean;
  first: string | null;
  last: string | null;
}

/** Resolve displayed folios from physical ranges, independently of the pagination engine. */
export function resolveBookPageNumbers(layout: BookLayout, sections: NumberedSectionInput[]): Map<string, ResolvedPageNumbers> {
  const numbering = layout.pageNumbering;
  const exactStart = sections.some((section) => section.id === numbering.startAt) ? numbering.startAt : "";
  const order = { opening: 0, contents: 1, story: 2, closing: 3 };
  const counters = { front: numbering.sequences.front.start, story: numbering.sequences.story.start, back: numbering.sequences.back.start };
  const started = new Set<string>();
  const result = new Map<string, ResolvedPageNumbers>();
  let singleStarted = false, defaultStarted = false, singleCounter = numbering.start, previousEnd = 0;
  let previousGroup: keyof typeof counters | null = null;
  for (const section of sections) {
    const group = section.band === "closing" ? "back" : section.band === "story" ? "story" : "front";
    const key = section.id === "contents" ? "contents" : section.chapterId !== undefined ? `${section.band}:${section.chapterId}` : section.band;
    const effective = section.numberingLayout ?? layout;
    const defaultsChanged = effective !== layout && (["enabled", "style", "start", "customFormat"] as const).some((property) => effective.pageNumbering[property] !== numbering[property]);
    const override = effective.pageNumbering.rules[key] ?? (defaultsChanged ? { enabled: effective.pageNumbering.enabled, style: effective.pageNumbering.style, start: effective.pageNumbering.start, customFormat: effective.pageNumbering.customFormat } : undefined);
    const rule = override ?? pageRuleFor(effective, key);
    const gap = Math.max(0, section.startPage - previousEnd - 1);
    if (singleStarted) singleCounter += gap;
    if (previousGroup && started.has(previousGroup)) counters[previousGroup] += gap;
    const begins = exactStart ? section.id === exactStart : order[section.band] >= order[numbering.startSection];
    const startsDefault = !defaultStarted && begins;
    const restart = numbering.mode === "multiple" ? !started.has(group) || Boolean(override?.enabled) : startsDefault || Boolean(override?.enabled);
    if (startsDefault) { singleStarted = true; defaultStarted = true; singleCounter = numbering.start; }
    let value: number;
    if (numbering.mode === "multiple") {
      if (override?.enabled) counters[group] = override.start;
      value = counters[group];
      started.add(group);
    } else {
      if (override?.enabled) { singleCounter = override.start; singleStarted = true; }
      value = singleCounter;
    }
    const shown = rule.enabled && (numbering.mode === "multiple" || singleStarted || Boolean(override));
    const pages = Math.max(1, section.endPage - section.startPage + 1);
    result.set(section.id, { rule, start: shown ? value : null, counterStart: value, restart, first: shown ? pageNumberText(value, rule.style, rule.customFormat) : null, last: shown ? pageNumberText(value + pages - 1, rule.style, rule.customFormat) : null });
    if (singleStarted) singleCounter += pages;
    if (numbering.mode === "multiple") counters[group] += pages;
    previousEnd = section.endPage;
    previousGroup = group;
  }
  return result;
}
