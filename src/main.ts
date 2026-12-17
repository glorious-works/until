import {
  FORMAT_LABELS,
  configToDraft,
  defaultBuilderDraft,
  draftToConfig,
  readCountdown,
  type BuilderDraft,
  type CountdownConfig,
  type CountdownReading,
  type UnitFormat,
} from "./lib/countdown";
import { MAX_NAME_LENGTH, decodeHash, encodeHash } from "./lib/hash";
import {
  canonicalZone,
  detectBrowserZone,
  formatUtcOffset,
  formatZoneChoice,
  isAbbreviation,
  offsetMin,
  searchZones,
  type ZoneOption,
} from "./lib/zones";

type AppView =
  | { kind: "poster"; config: CountdownConfig }
  | { kind: "builder"; draft: BuilderDraft; returnTo: CountdownConfig | null; notice: string | null };

const BASE_TITLE = "Until | Glorious Works";
const SUNBURST_URL = `${import.meta.env.BASE_URL}sunburst.svg`;

const root = document.getElementById("app") as HTMLElement;
const browserZone = detectBrowserZone();

let view: AppView;
let tickTimer: number | null = null;
let toastTimer: number | null = null;
let copyResetTimer: number | null = null;
let pseudoFullscreen = false;

// Live DOM references updated on ticks without rebuilding the whole page.
let posterRefs: {
  posterEl: HTMLElement;
  clockBandEl: HTMLElement;
  targetPrimaryEl: HTMLElement;
  targetSecondaryEl: HTMLElement;
  stampEl: HTMLElement;
  unitKey: string;
  renderedMode: "cells" | "today" | null;
  valueEls: Map<string, HTMLElement>;
  labelEls: Map<string, HTMLElement>;
} | null = null;

let previewRefs: {
  nameEl: HTMLElement;
  clockEl: HTMLElement;
  targetEl: HTMLElement;
  secondaryEl: HTMLElement;
  errorEl: HTMLElement;
  openBtn: HTMLButtonElement;
  copyBtn: HTMLButtonElement;
} | null = null;

let announcerEl: HTMLElement | null = null;
let toastEl: HTMLElement | null = null;

function clearTimers(): void {
  if (tickTimer !== null) {
    window.clearTimeout(tickTimer);
    tickTimer = null;
  }
}

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function renderDigits(container: HTMLElement, text: string): void {
  if (container.dataset.value === text) return;
  container.dataset.value = text;
  container.replaceChildren();
  for (const ch of text) {
    const span = el("span", "digit", ch);
    container.appendChild(span);
  }
}

function announce(message: string): void {
  if (announcerEl) {
    announcerEl.textContent = "";
    window.requestAnimationFrame(() => {
      if (announcerEl) announcerEl.textContent = message;
    });
  }
  if (!toastEl) return;
  toastEl.textContent = message;
  toastEl.classList.remove("is-hidden");
  if (toastTimer !== null) window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    toastEl?.classList.add("is-hidden");
    toastTimer = null;
  }, 2200);
}

function buildShareUrl(config: CountdownConfig): string {
  const hash = encodeHash(config);
  return `${window.location.origin}${window.location.pathname}${hash}`;
}

async function copyShareUrl(config: CountdownConfig, button?: HTMLButtonElement): Promise<void> {
  const url = buildShareUrl(config);
  let copied = false;
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(url);
      copied = true;
    }
  } catch {
    copied = false;
  }

  if (!copied) {
    const fallback = document.createElement("textarea");
    fallback.value = url;
    fallback.setAttribute("readonly", "");
    fallback.className = "sr-only";
    document.body.appendChild(fallback);
    fallback.select();
    try {
      copied = document.execCommand("copy");
    } catch {
      copied = false;
    }
    fallback.remove();
  }

  if (copied) {
    announce("Link copied");
    if (button) {
      const original = button.dataset.label ?? button.textContent ?? "Copy link";
      button.dataset.label = original;
      button.textContent = "Copied";
      if (copyResetTimer !== null) window.clearTimeout(copyResetTimer);
      copyResetTimer = window.setTimeout(() => {
        button.textContent = original;
        copyResetTimer = null;
      }, 2000);
    }
  } else {
    announce("Could not copy link automatically");
  }
}

function isFullscreenActive(): boolean {
  return Boolean(document.fullscreenElement) || pseudoFullscreen;
}

function syncFullscreenClass(btn?: HTMLButtonElement | null): void {
  const active = isFullscreenActive();
  root.classList.toggle("is-fullscreen", active);
  if (btn) {
    btn.textContent = active ? "Exit fullscreen" : "Fullscreen";
    btn.setAttribute("aria-pressed", String(active));
  }
}

async function toggleFullscreen(btn: HTMLButtonElement): Promise<void> {
  if (document.fullscreenElement) {
    try {
      await document.exitFullscreen();
    } catch {
      pseudoFullscreen = false;
    }
    syncFullscreenClass(btn);
    return;
  }

  if (pseudoFullscreen) {
    pseudoFullscreen = false;
    syncFullscreenClass(btn);
    return;
  }

  if (typeof document.documentElement.requestFullscreen === "function") {
    try {
      await document.documentElement.requestFullscreen();
      syncFullscreenClass(btn);
      return;
    } catch {
      // Fall through to CSS fullscreen fallback (e.g. iOS Safari or headless browser restrictions).
    }
  }
  pseudoFullscreen = true;
  syncFullscreenClass(btn);
}

function buildMasthead(actions: HTMLElement[]): HTMLElement {
  const header = el("header", "masthead");

  const brand = el("a", "brand");
  brand.href = "https://glorious.works/";
  const img = el("img", "sunburst");
  img.src = SUNBURST_URL;
  img.alt = "";
  img.width = 40;
  img.height = 40;
  img.setAttribute("aria-hidden", "true");
  const wordmark = el("span", "wordmark", "Glorious Works");
  brand.append(img, wordmark);
  header.appendChild(brand);

  if (actions.length > 0) {
    const nav = el("nav", "masthead-actions");
    nav.setAttribute("aria-label", "Countdown actions");
    nav.append(...actions);
    header.appendChild(nav);
  }

  return header;
}

function buildFooter(): HTMLElement {
  const footer = el("footer", "site-footer");

  const links = el("div", "footer-links");
  const items: [string, string][] = [
    ["Glorious Works", "https://glorious.works/"],
    ["About Until", "https://glorious.works/try/until/"],
    ["How this site is made", "https://glorious.works/colophon/"],
  ];
  items.forEach(([label, href], idx) => {
    if (idx > 0) {
      const dot = el("span", undefined, "·");
      dot.setAttribute("aria-hidden", "true");
      links.appendChild(dot);
    }
    const a = el("a", undefined, label);
    a.href = href;
    links.appendChild(a);
  });

  const privacy = el("p", "footer-privacy", "Everything lives in the link. No cookies, nothing stored.");
  footer.append(links, privacy);
  return footer;
}

function appendFeedbackElements(): void {
  announcerEl = el("div", "sr-only");
  announcerEl.setAttribute("aria-live", "polite");
  announcerEl.setAttribute("aria-atomic", "true");
  announcerEl.dataset.testid = "announce";

  toastEl = el("div", "toast is-hidden");
  toastEl.setAttribute("aria-hidden", "true");
  toastEl.dataset.testid = "toast";

  root.append(announcerEl, toastEl);
}

function renderPosterClock(reading: CountdownReading, config: CountdownConfig): void {
  if (!posterRefs) return;
  const { posterEl, clockBandEl, targetPrimaryEl, targetSecondaryEl, stampEl } = posterRefs;

  posterEl.classList.toggle("is-concluded", reading.status === "concluded");
  posterEl.dataset.status = reading.status;
  posterEl.dataset.unit = config.unit;

  if (reading.status === "today") {
    if (posterRefs.renderedMode !== "today") {
      posterRefs.renderedMode = "today";
      posterRefs.valueEls.clear();
      posterRefs.labelEls.clear();
      const wrap = el("div", "today-stage");
      const word = el("p", "today-word");
      word.dataset.testid = "today-word";
      word.append(document.createTextNode("Today"), el("span", "stop", "."));
      wrap.appendChild(word);
      clockBandEl.replaceChildren(wrap);
    }
    stampEl.classList.add("is-hidden");
    stampEl.textContent = "";
  } else {
    const colClass = config.unit === "wdhms" ? "cols-5" : config.unit === "dhms" ? "cols-4" : "cols-1";
    if (posterRefs.renderedMode !== "cells" || posterRefs.unitKey !== config.unit) {
      posterRefs.renderedMode = "cells";
      posterRefs.unitKey = config.unit;
      posterRefs.valueEls.clear();
      posterRefs.labelEls.clear();

      const grid = el("div", `clock-grid ${colClass}`);
      grid.dataset.testid = "clock-grid";
      for (const cell of reading.cells) {
        const cellEl = el("div", "cell");
        cellEl.dataset.testid = `cell-${cell.key}`;
        const valEl = el("span", "cell-value");
        valEl.dataset.testid = `value-${cell.key}`;
        const lblEl = el("span", "cell-label");
        lblEl.dataset.testid = `label-${cell.key}`;
        cellEl.append(valEl, lblEl);
        grid.appendChild(cellEl);
        posterRefs.valueEls.set(cell.key, valEl);
        posterRefs.labelEls.set(cell.key, lblEl);
      }
      clockBandEl.replaceChildren(grid);
    }

    for (const cell of reading.cells) {
      const valEl = posterRefs.valueEls.get(cell.key);
      const lblEl = posterRefs.labelEls.get(cell.key);
      if (valEl) renderDigits(valEl, cell.formatted);
      if (lblEl && lblEl.textContent !== cell.label) lblEl.textContent = cell.label;
    }

    if (reading.stamp) {
      stampEl.textContent = reading.stamp;
      stampEl.classList.remove("is-hidden");
    } else {
      stampEl.textContent = "";
      stampEl.classList.add("is-hidden");
    }
  }

  targetPrimaryEl.textContent = reading.targetSummary;
  if (reading.secondaryTargetSummary) {
    targetSecondaryEl.textContent = reading.secondaryTargetSummary;
    targetSecondaryEl.classList.remove("is-hidden");
  } else {
    targetSecondaryEl.textContent = "";
    targetSecondaryEl.classList.add("is-hidden");
  }

  document.title = reading.tabTitle;
}

function tickPoster(): void {
  clearTimers();
  if (view.kind !== "poster") return;
  const reading = readCountdown(view.config, Date.now(), browserZone);
  renderPosterClock(reading, view.config);
  if (reading.nextTickMs !== null) {
    tickTimer = window.setTimeout(tickPoster, reading.nextTickMs);
  }
}

function renderPosterView(config: CountdownConfig): void {
  clearTimers();
  previewRefs = null;
  root.classList.add("is-poster");
  root.replaceChildren();

  const copyBtn = el("button", "nav-action", "Copy link");
  copyBtn.type = "button";
  copyBtn.addEventListener("click", () => {
    void copyShareUrl(config, copyBtn);
  });

  const fullBtn = el("button", "nav-action nav-fullscreen", "Fullscreen");
  fullBtn.type = "button";
  fullBtn.setAttribute("aria-pressed", "false");
  fullBtn.addEventListener("click", () => {
    void toggleFullscreen(fullBtn);
  });

  const editBtn = el("button", "nav-action", "Edit");
  editBtn.type = "button";
  editBtn.addEventListener("click", () => {
    if (isFullscreenActive()) {
      pseudoFullscreen = false;
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
      syncFullscreenClass();
    }
    view = { kind: "builder", draft: configToDraft(config, browserZone), returnTo: config, notice: null };
    render();
  });

  const newBtn = el("button", "nav-action", "New");
  newBtn.type = "button";
  newBtn.addEventListener("click", () => {
    if (isFullscreenActive()) {
      pseudoFullscreen = false;
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
      syncFullscreenClass();
    }
    history.pushState(null, "", window.location.pathname);
    view = { kind: "builder", draft: defaultBuilderDraft(Date.now(), browserZone), returnTo: null, notice: null };
    render();
  });

  const masthead = buildMasthead([copyBtn, fullBtn, editBtn, newBtn]);

  const main = el("main", "stage");
  main.id = "main";

  const poster = el("section", "poster");
  poster.setAttribute("aria-label", config.name ? `Countdown to ${config.name}` : "Countdown");
  poster.dataset.testid = "poster";

  if (config.name) {
    const title = el("h1", "poster-event", config.name);
    title.dataset.testid = "event-name";
    poster.appendChild(title);
  } else {
    const srTitle = el("h1", "sr-only", "Until countdown");
    poster.appendChild(srTitle);
  }

  const clockBand = el("div", "clock-band");
  clockBand.dataset.testid = "clock-band";

  const meta = el("div", "poster-meta");
  const targetLines = el("div", "target-lines");
  const targetPrimary = el("p", "target-primary");
  targetPrimary.dataset.testid = "target-primary";
  const targetSecondary = el("p", "target-secondary is-hidden");
  targetSecondary.dataset.testid = "target-secondary";
  targetLines.append(targetPrimary, targetSecondary);

  const stamp = el("span", "arrival-stamp is-hidden");
  stamp.dataset.testid = "arrival-stamp";

  meta.append(targetLines, stamp);
  poster.append(clockBand, meta);
  main.appendChild(poster);

  root.append(masthead, main, buildFooter());
  appendFeedbackElements();

  posterRefs = {
    posterEl: poster,
    clockBandEl: clockBand,
    targetPrimaryEl: targetPrimary,
    targetSecondaryEl: targetSecondary,
    stampEl: stamp,
    unitKey: config.unit,
    renderedMode: null,
    valueEls: new Map(),
    labelEls: new Map(),
  };

  syncFullscreenClass(fullBtn);
  tickPoster();
}

function updatePreview(): void {
  clearTimers();
  if (view.kind !== "builder" || !previewRefs) return;

  const { nameEl, clockEl, targetEl, secondaryEl, errorEl, openBtn, copyBtn } = previewRefs;
  const cfg = draftToConfig(view.draft);

  if (!cfg) {
    nameEl.classList.add("is-hidden");
    clockEl.replaceChildren();
    targetEl.textContent = "";
    secondaryEl.textContent = "";
    secondaryEl.classList.add("is-hidden");
    errorEl.textContent = "Choose a valid date and time to preview your countdown.";
    errorEl.classList.remove("is-hidden");
    openBtn.disabled = true;
    copyBtn.disabled = true;
    return;
  }

  errorEl.classList.add("is-hidden");
  openBtn.disabled = false;
  copyBtn.disabled = false;

  const reading = readCountdown(cfg, Date.now(), browserZone);

  if (cfg.name) {
    nameEl.textContent = cfg.name;
    nameEl.classList.remove("is-hidden");
  } else {
    nameEl.textContent = "";
    nameEl.classList.add("is-hidden");
  }

  clockEl.replaceChildren();
  if (reading.status === "today") {
    const todaySpan = el("span", "preview-num");
    todaySpan.append(document.createTextNode("TODAY"), el("span", "stop", "."));
    clockEl.appendChild(todaySpan);
  } else {
    for (const cell of reading.cells) {
      const wrap = el("span", "preview-cell");
      const num = el("span", "preview-num");
      renderDigits(num, cell.formatted);
      const unit = el("span", "preview-unit", cell.label);
      wrap.append(num, unit);
      clockEl.appendChild(wrap);
    }
    if (reading.stamp) {
      clockEl.appendChild(el("span", "arrival-stamp", reading.stamp));
    }
  }

  targetEl.textContent = reading.targetSummary;
  if (reading.secondaryTargetSummary) {
    secondaryEl.textContent = reading.secondaryTargetSummary;
    secondaryEl.classList.remove("is-hidden");
  } else {
    secondaryEl.textContent = "";
    secondaryEl.classList.add("is-hidden");
  }

  if (reading.nextTickMs !== null) {
    tickTimer = window.setTimeout(updatePreview, reading.nextTickMs);
  }
}

function renderBuilderView(draft: BuilderDraft, returnTo: CountdownConfig | null, notice: string | null): void {
  clearTimers();
  posterRefs = null;
  pseudoFullscreen = false;
  root.classList.remove("is-poster", "is-fullscreen");
  root.replaceChildren();
  document.title = BASE_TITLE;

  const actions: HTMLElement[] = [];
  if (returnTo) {
    const backBtn = el("button", "nav-action", "Back to countdown");
    backBtn.type = "button";
    backBtn.addEventListener("click", () => {
      view = { kind: "poster", config: returnTo };
      render();
    });
    actions.push(backBtn);
  }

  const masthead = buildMasthead(actions);
  const main = el("main", "builder-main");
  main.id = "main";

  const h1 = el("h1", "page-title");
  h1.append(document.createTextNode("Until"), el("span", "stop", "."));

  const lede = el(
    "p",
    "lede",
    "Set a date, pick the units, share the link. Everything stays in the URL, with no cookies and nothing stored.",
  );

  main.append(h1, lede);

  if (notice) {
    const noticeBox = el("div", "notice");
    noticeBox.setAttribute("role", "status");
    noticeBox.dataset.testid = "notice";
    const textWrap = el("span");
    textWrap.append(el("span", "notice-tag", "Note"), document.createTextNode(`${notice} Start a fresh countdown below.`));
    noticeBox.appendChild(textWrap);
    main.appendChild(noticeBox);
  }

  const form = el("form", "builder-form");
  form.noValidate = true;

  // 1. Event name
  const nameGroup = el("div", "field-group");
  const nameLabel = el("label", "field-label");
  nameLabel.htmlFor = "event-name";
  nameLabel.append(document.createTextNode("Event name"), el("span", "field-optional", "Optional"));
  const nameInput = el("input", "input");
  nameInput.id = "event-name";
  nameInput.name = "name";
  nameInput.type = "text";
  nameInput.maxLength = MAX_NAME_LENGTH;
  nameInput.placeholder = "e.g. Summer holiday, New Year";
  nameInput.autocomplete = "off";
  nameInput.value = draft.name;
  nameInput.addEventListener("input", () => {
    draft.name = nameInput.value;
    updatePreview();
  });
  nameGroup.append(nameLabel, nameInput);

  // 2. Display format
  const formatSet = el("fieldset", "fieldset");
  const formatLegend = el("legend", "field-label", "Display format");
  const pillsWrap = el("div", "format-pills");

  const formats: UnitFormat[] = ["wdhms", "dhms", "d"];
  const formatInputs: HTMLInputElement[] = [];

  for (const unit of formats) {
    const label = el("label", "pill-option");
    const radio = el("input");
    radio.type = "radio";
    radio.name = "unit";
    radio.value = unit;
    radio.checked = draft.unit === unit;
    const span = el("span", undefined, FORMAT_LABELS[unit].full);
    label.append(radio, span);
    pillsWrap.appendChild(label);
    formatInputs.push(radio);
  }
  formatSet.append(formatLegend, pillsWrap);

  // 3. When it concludes
  const whenWrap = el("div", "field-group");
  const whenLabel = el("span", "field-label", "When the countdown concludes");
  const whenGrid = el("div", draft.unit === "d" ? "when-grid days-only" : "when-grid");

  // Date input
  const dateGroup = el("div", "field-group");
  const dateLabel = el("label", "field-sublabel", "Date");
  dateLabel.htmlFor = "target-date";
  const dateInput = el("input", "input");
  dateInput.id = "target-date";
  dateInput.name = "date";
  dateInput.type = "date";
  dateInput.required = true;
  dateInput.value = draft.date;
  dateInput.addEventListener("input", () => {
    draft.date = dateInput.value;
    updatePreview();
  });
  dateGroup.append(dateLabel, dateInput);

  // Time input
  const timeGroup = el("div", "field-group");
  const timeLabel = el("label", "field-sublabel", "Time");
  timeLabel.htmlFor = "target-time";
  const timeInput = el("input", "input");
  timeInput.id = "target-time";
  timeInput.name = "time";
  timeInput.type = "time";
  timeInput.step = "60";
  timeInput.value = draft.time;
  timeInput.addEventListener("input", () => {
    draft.time = timeInput.value;
    draft.seconds = 0;
    updatePreview();
  });
  timeGroup.append(timeLabel, timeInput);

  // Searchable IANA time zone combobox
  const zoneGroup = el("div", "field-group zone-group");
  const zoneLabel = el("label", "field-sublabel", "Time zone");
  zoneLabel.htmlFor = "target-zone";
  const zoneBox = el("div", "zone-box");
  const zoneInput = el("input", "input");
  zoneInput.id = "target-zone";
  zoneInput.type = "text";
  zoneInput.autocomplete = "off";
  zoneInput.spellcheck = false;
  zoneInput.setAttribute("role", "combobox");
  zoneInput.setAttribute("aria-autocomplete", "list");
  zoneInput.setAttribute("aria-expanded", "false");
  zoneInput.setAttribute("aria-controls", "zone-listbox");
  zoneInput.value = formatZoneChoice(draft.zone);

  const zoneList = el("ul", "zone-list is-hidden");
  zoneList.id = "zone-listbox";
  zoneList.setAttribute("role", "listbox");

  const zoneMeta = el("p", "zone-meta");
  zoneMeta.dataset.testid = "zone-meta";

  let zoneMatches: ZoneOption[] = [];
  let activeZoneIndex = 0;

  function refreshZoneMeta(): void {
    const canon = canonicalZone(draft.zone);
    const cfg = draftToConfig(draft);
    const sampleMs = cfg && cfg.kind === "instant" ? cfg.targetMs : Date.now();
    const off = formatUtcOffset(offsetMin(canon, sampleMs));
    zoneMeta.textContent = `${canon} · ${off}`;
  }

  function closeZoneList(restoreText: boolean): void {
    zoneList.classList.add("is-hidden");
    zoneInput.setAttribute("aria-expanded", "false");
    zoneInput.removeAttribute("aria-activedescendant");
    if (restoreText) {
      zoneInput.value = formatZoneChoice(draft.zone);
    }
  }

  function selectZone(option: ZoneOption): void {
    draft.zone = canonicalZone(option.zone);
    zoneInput.value = formatZoneChoice(draft.zone);
    closeZoneList(false);
    refreshZoneMeta();
    updatePreview();
  }

  function renderZoneResults(query: string): void {
    zoneList.replaceChildren();
    const trimmed = query.trim();

    if (!trimmed) {
      closeZoneList(false);
      return;
    }

    if (isAbbreviation(trimmed)) {
      const li = el(
        "li",
        "zone-empty",
        `Search by city or time zone name; abbreviations like ${trimmed} are ambiguous.`,
      );
      li.setAttribute("role", "option");
      li.setAttribute("aria-disabled", "true");
      zoneList.appendChild(li);
      zoneList.classList.remove("is-hidden");
      zoneInput.setAttribute("aria-expanded", "true");
      zoneMatches = [];
      return;
    }

    zoneMatches = searchZones(trimmed, 8);
    activeZoneIndex = 0;

    if (zoneMatches.length === 0) {
      const li = el("li", "zone-empty", "No matching city or IANA time zone. Try a nearby city.");
      li.setAttribute("role", "option");
      li.setAttribute("aria-disabled", "true");
      zoneList.appendChild(li);
      zoneList.classList.remove("is-hidden");
      zoneInput.setAttribute("aria-expanded", "true");
      return;
    }

    zoneMatches.forEach((opt, idx) => {
      const li = el("li", "zone-option");
      li.id = `zone-opt-${idx}`;
      li.setAttribute("role", "option");
      li.setAttribute("aria-selected", String(idx === activeZoneIndex));
      li.append(el("span", undefined, opt.label), el("span", "zone-option-detail", opt.detail));
      li.addEventListener("mousedown", (ev) => {
        ev.preventDefault();
        selectZone(opt);
      });
      zoneList.appendChild(li);
    });

    zoneList.classList.remove("is-hidden");
    zoneInput.setAttribute("aria-expanded", "true");
    zoneInput.setAttribute("aria-activedescendant", "zone-opt-0");
  }

  function highlightZoneOption(nextIdx: number): void {
    if (zoneMatches.length === 0) return;
    activeZoneIndex = (nextIdx + zoneMatches.length) % zoneMatches.length;
    Array.from(zoneList.children).forEach((child, idx) => {
      child.setAttribute("aria-selected", String(idx === activeZoneIndex));
    });
    const active = document.getElementById(`zone-opt-${activeZoneIndex}`);
    if (active) {
      zoneInput.setAttribute("aria-activedescendant", active.id);
      active.scrollIntoView({ block: "nearest" });
    }
  }

  zoneInput.addEventListener("focus", () => {
    zoneInput.select();
  });

  zoneInput.addEventListener("input", () => {
    renderZoneResults(zoneInput.value);
  });

  zoneInput.addEventListener("keydown", (ev) => {
    if (zoneList.classList.contains("is-hidden")) return;
    if (ev.key === "ArrowDown") {
      ev.preventDefault();
      highlightZoneOption(activeZoneIndex + 1);
    } else if (ev.key === "ArrowUp") {
      ev.preventDefault();
      highlightZoneOption(activeZoneIndex - 1);
    } else if (ev.key === "Enter") {
      if (zoneMatches[activeZoneIndex]) {
        ev.preventDefault();
        selectZone(zoneMatches[activeZoneIndex]);
      }
    } else if (ev.key === "Escape") {
      ev.preventDefault();
      closeZoneList(true);
    }
  });

  zoneInput.addEventListener("blur", () => {
    window.setTimeout(() => closeZoneList(true), 120);
  });

  zoneBox.append(zoneInput, zoneList);
  zoneGroup.append(zoneLabel, zoneBox, zoneMeta);

  function syncUnitVisibility(): void {
    const daysOnly = draft.unit === "d";
    whenGrid.classList.toggle("days-only", daysOnly);
    timeGroup.classList.toggle("is-hidden", daysOnly);
    zoneGroup.classList.toggle("is-hidden", daysOnly);
    if (!daysOnly) refreshZoneMeta();
  }

  for (const radio of formatInputs) {
    radio.addEventListener("change", () => {
      if (!radio.checked) return;
      draft.unit = radio.value as UnitFormat;
      syncUnitVisibility();
      updatePreview();
    });
  }

  whenGrid.append(dateGroup, timeGroup, zoneGroup);
  whenWrap.append(whenLabel, whenGrid);

  // 4. Live preview strip
  const previewPanel = el("section", "preview-panel");
  previewPanel.setAttribute("aria-label", "Live countdown preview");
  previewPanel.dataset.testid = "preview-panel";

  const previewHeader = el("div", "preview-header");
  previewHeader.appendChild(el("span", "preview-kicker", "Preview"));
  const previewName = el("p", "preview-name is-hidden");
  previewName.dataset.testid = "preview-name";
  const previewClock = el("div", "preview-clock");
  previewClock.dataset.testid = "preview-clock";
  const previewTarget = el("p", "preview-target");
  previewTarget.dataset.testid = "preview-target";
  const previewSecondary = el("p", "preview-secondary is-hidden");
  const previewError = el("p", "preview-error is-hidden");

  previewPanel.append(previewHeader, previewName, previewClock, previewTarget, previewSecondary, previewError);

  // 5. Actions
  const actionsRow = el("div", "actions-row");
  const openBtn = el("button", "btn-primary", "Open countdown");
  openBtn.type = "submit";
  const copyBtn = el("button", "btn-secondary", "Copy link");
  copyBtn.type = "button";
  copyBtn.addEventListener("click", () => {
    const cfg = draftToConfig(draft);
    if (cfg) void copyShareUrl(cfg, copyBtn);
  });
  actionsRow.append(openBtn, copyBtn);

  form.addEventListener("submit", (ev) => {
    ev.preventDefault();
    const cfg = draftToConfig(draft);
    if (!cfg) return;
    const hash = encodeHash(cfg);
    history.pushState(null, "", `${window.location.pathname}${hash}`);
    view = { kind: "poster", config: cfg };
    render();
  });

  form.append(nameGroup, formatSet, whenWrap, previewPanel, actionsRow);
  main.appendChild(form);

  root.append(masthead, main, buildFooter());
  appendFeedbackElements();

  previewRefs = {
    nameEl: previewName,
    clockEl: previewClock,
    targetEl: previewTarget,
    secondaryEl: previewSecondary,
    errorEl: previewError,
    openBtn,
    copyBtn,
  };

  syncUnitVisibility();
  updatePreview();
}

function render(): void {
  if (view.kind === "poster") {
    renderPosterView(view.config);
  } else {
    renderBuilderView(view.draft, view.returnTo, view.notice);
  }
}

function syncFromLocation(): void {
  const parsed = decodeHash(window.location.hash);
  if (parsed.kind === "valid") {
    view = { kind: "poster", config: parsed.config };
  } else if (parsed.kind === "invalid") {
    view = {
      kind: "builder",
      draft: defaultBuilderDraft(Date.now(), browserZone),
      returnTo: null,
      notice: parsed.reason,
    };
  } else {
    view = {
      kind: "builder",
      draft: defaultBuilderDraft(Date.now(), browserZone),
      returnTo: null,
      notice: null,
    };
  }
  render();
}

window.addEventListener("hashchange", syncFromLocation);
window.addEventListener("popstate", syncFromLocation);

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState !== "visible") return;
  if (view.kind === "poster") tickPoster();
  else updatePreview();
});

document.addEventListener("fullscreenchange", () => {
  const fullBtn = root.querySelector<HTMLButtonElement>(".nav-fullscreen");
  syncFullscreenClass(fullBtn);
});

document.addEventListener("keydown", (ev) => {
  if (ev.key === "Escape" && pseudoFullscreen) {
    pseudoFullscreen = false;
    const fullBtn = root.querySelector<HTMLButtonElement>(".nav-fullscreen");
    syncFullscreenClass(fullBtn);
  }
});

syncFromLocation();
