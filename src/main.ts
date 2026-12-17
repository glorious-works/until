import {
  closeAnyPopover,
  createDatePicker,
  createTimePicker,
  createZonePicker,
  type ZonePickerController,
} from "@glorious-works/signal-ui/pickers";
import {
  canonicalZone,
  detectBrowserZone,
  formatUtcOffset,
  offsetMin,
  zonePlaceName,
} from "@glorious-works/signal-ui/zones";
import {
  FORMAT_LABELS,
  configToDraft,
  defaultBuilderDraft,
  draftToConfig,
  readCountdown,
  type BuilderDraft,
  type CountdownConfig,
  type CountdownReading,
  type CountdownStatus,
  type UnitFormat,
} from "./lib/countdown";
import { MAX_NAME_LENGTH, decodeHash, encodeHash } from "./lib/hash";
import { arrowLeftIcon, copyIcon, editIcon, fullscreenIcon, plusIcon } from "./ui/icons";
import { createSplitFlapBoard, type SplitFlapBoardController } from "./ui/splitFlap";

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
let lastPosterStatus: CountdownStatus | null = null;

let posterBoard: SplitFlapBoardController | null = null;
let previewBoard: SplitFlapBoardController | null = null;

let posterRefs: {
  posterEl: HTMLElement;
  targetBadgeEl: HTMLElement;
  targetPrimaryEl: HTMLElement;
  targetSecondaryEl: HTMLElement;
  stampEl: HTMLElement;
  fallbackWrapEl: HTMLElement;
  fallbackInputEl: HTMLInputElement;
  copyBtn: HTMLButtonElement;
  fullBtn: HTMLButtonElement | null;
  editBtn: HTMLButtonElement;
} | null = null;

let previewRefs: {
  nameEl: HTMLElement;
  targetEl: HTMLElement;
  secondaryEl: HTMLElement;
  stampEl: HTMLElement;
  pastNoteEl: HTMLElement;
  errorEl: HTMLElement;
  openBtn: HTMLButtonElement;
  copyBtn: HTMLButtonElement;
  fallbackWrapEl: HTMLElement;
  fallbackInputEl: HTMLInputElement;
} | null = null;

let announcerEl: HTMLElement | null = null;
let toastEl: HTMLElement | null = null;

function clearTimers(): void {
  if (tickTimer !== null) {
    window.clearTimeout(tickTimer);
    tickTimer = null;
  }
  if (toastTimer !== null) {
    window.clearTimeout(toastTimer);
    toastTimer = null;
  }
  if (copyResetTimer !== null) {
    window.clearTimeout(copyResetTimer);
    copyResetTimer = null;
  }
}

function cleanupBoards(): void {
  closeAnyPopover(false);
  if (posterBoard) {
    posterBoard.destroy();
    posterBoard = null;
  }
  if (previewBoard) {
    previewBoard.destroy();
    previewBoard = null;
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

function announce(message: string, showToast = true): void {
  if (announcerEl) {
    announcerEl.textContent = "";
    window.requestAnimationFrame(() => {
      if (announcerEl) announcerEl.textContent = message;
    });
  }
  if (!showToast || !toastEl) return;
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

function createCopyFallback(): { wrap: HTMLElement; input: HTMLInputElement } {
  const wrap = el("div", "copy-fallback is-hidden");
  const label = el("label", "copy-fallback-label", "Copy this link manually");
  const input = el("input", "copy-fallback-input");
  input.type = "text";
  input.readOnly = true;
  input.setAttribute("aria-label", "Shareable countdown link");
  input.addEventListener("focus", () => input.select());
  wrap.append(label, input);
  return { wrap, input };
}

async function copyShareUrl(
  config: CountdownConfig,
  button?: HTMLButtonElement,
  fallback?: { wrap: HTMLElement; input: HTMLInputElement },
): Promise<void> {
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
    const tmp = document.createElement("textarea");
    tmp.value = url;
    tmp.setAttribute("readonly", "");
    tmp.className = "sr-only";
    document.body.appendChild(tmp);
    tmp.select();
    try {
      copied = document.execCommand("copy");
    } catch {
      copied = false;
    }
    tmp.remove();
  }

  if (copied) {
    fallback?.wrap.classList.add("is-hidden");
    announce("Link copied");
    if (button) {
      const labelSpan = button.querySelector<HTMLElement>(".btn-text") ?? button;
      const original = button.dataset.label ?? labelSpan.textContent ?? "Copy link";
      button.dataset.label = original;
      labelSpan.textContent = "Copied";
      if (copyResetTimer !== null) window.clearTimeout(copyResetTimer);
      copyResetTimer = window.setTimeout(() => {
        labelSpan.textContent = original;
        copyResetTimer = null;
      }, 2000);
    }
  } else {
    if (fallback) {
      fallback.input.value = url;
      fallback.wrap.classList.remove("is-hidden");
      fallback.input.focus();
      fallback.input.select();
    }
    announce("Select and copy the link below");
  }
}

function isFullscreenSupported(): boolean {
  return typeof document.documentElement.requestFullscreen === "function" && document.fullscreenEnabled !== false;
}

function isFullscreenActive(): boolean {
  return Boolean(document.fullscreenElement) || pseudoFullscreen;
}

function syncFullscreenClass(btn?: HTMLButtonElement | null): void {
  const active = isFullscreenActive();
  root.classList.toggle("is-fullscreen", active);
  if (btn) {
    const labelSpan = btn.querySelector<HTMLElement>(".btn-text") ?? btn;
    labelSpan.textContent = active ? "Exit fullscreen" : "Fullscreen";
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

  if (isFullscreenSupported()) {
    try {
      await document.documentElement.requestFullscreen();
      syncFullscreenClass(btn);
      return;
    } catch {
      // Fall back to CSS fullscreen mode.
    }
  }
  pseudoFullscreen = true;
  syncFullscreenClass(btn);
}

function makeNavButton(label: string, iconSvg: SVGSVGElement, extraClass = "", shortcut?: string): HTMLButtonElement {
  const btn = el("button", `nav-action ${extraClass}`.trim());
  btn.type = "button";
  if (shortcut) {
    btn.setAttribute("aria-keyshortcuts", shortcut);
    btn.title = `${label} (${shortcut.toUpperCase()})`;
  }
  const text = el("span", "btn-text", label);
  btn.append(iconSvg, text);
  return btn;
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
      const dot = el("span", "footer-dot", "·");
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

function renderPosterState(reading: CountdownReading, config: CountdownConfig, animate: boolean): void {
  if (!posterRefs || !posterBoard) return;
  const { posterEl, targetBadgeEl, targetPrimaryEl, targetSecondaryEl, stampEl } = posterRefs;

  posterEl.classList.toggle("is-concluded", reading.status === "concluded");
  posterEl.dataset.status = reading.status;
  posterEl.dataset.unit = config.unit;

  posterBoard.update(reading, config, animate);

  if (config.kind === "instant") {
    targetBadgeEl.textContent = zonePlaceName(browserZone);
    targetBadgeEl.classList.remove("is-hidden");
  } else {
    targetBadgeEl.textContent = "";
    targetBadgeEl.classList.add("is-hidden");
  }

  targetPrimaryEl.textContent = reading.targetSummary;
  if (reading.secondaryTargetSummary) {
    targetSecondaryEl.textContent = reading.secondaryTargetSummary;
    targetSecondaryEl.classList.remove("is-hidden");
  } else {
    targetSecondaryEl.textContent = "";
    targetSecondaryEl.classList.add("is-hidden");
  }

  if (reading.stamp && reading.status !== "today") {
    stampEl.textContent = reading.stamp;
    stampEl.classList.remove("is-hidden");
  } else {
    stampEl.textContent = "";
    stampEl.classList.add("is-hidden");
  }

  // Announce live arrival transitions to assistive technology without showing a transient toast.
  if (lastPosterStatus === "counting" && reading.status !== "counting") {
    announce(reading.status === "today" ? "Today." : "Time's up.", false);
  }
  lastPosterStatus = reading.status;

  document.title = reading.tabTitle;
}

function tickPoster(animate: boolean): void {
  if (tickTimer !== null) {
    window.clearTimeout(tickTimer);
    tickTimer = null;
  }
  if (view.kind !== "poster") return;
  const reading = readCountdown(view.config, Date.now(), browserZone);
  renderPosterState(reading, view.config, animate);
  if (reading.nextTickMs !== null) {
    tickTimer = window.setTimeout(() => tickPoster(true), reading.nextTickMs);
  }
}

function renderPosterView(config: CountdownConfig): void {
  clearTimers();
  cleanupBoards();
  previewRefs = null;
  lastPosterStatus = null;
  root.classList.add("is-poster");
  root.replaceChildren();

  const fallback = createCopyFallback();

  const copyBtn = makeNavButton("Copy link", copyIcon(), "", "c");
  copyBtn.addEventListener("click", () => {
    void copyShareUrl(config, copyBtn, fallback);
  });

  let fullBtn: HTMLButtonElement | null = null;
  if (isFullscreenSupported()) {
    fullBtn = makeNavButton("Fullscreen", fullscreenIcon(), "nav-fullscreen", "f");
    fullBtn.setAttribute("aria-pressed", "false");
    fullBtn.addEventListener("click", () => {
      if (fullBtn) void toggleFullscreen(fullBtn);
    });
  }

  const editBtn = makeNavButton("Edit", editIcon(), "", "e");
  editBtn.addEventListener("click", () => {
    if (isFullscreenActive()) {
      pseudoFullscreen = false;
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
      syncFullscreenClass();
    }
    history.pushState({ mode: "edit" }, "", window.location.href);
    view = { kind: "builder", draft: configToDraft(config, browserZone), returnTo: config, notice: null };
    render();
  });

  const newBtn = makeNavButton("New", plusIcon());
  newBtn.addEventListener("click", () => {
    if (isFullscreenActive()) {
      pseudoFullscreen = false;
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
      syncFullscreenClass();
    }
    history.pushState({ mode: "new" }, "", window.location.pathname);
    view = { kind: "builder", draft: defaultBuilderDraft(Date.now(), browserZone), returnTo: null, notice: null };
    render();
  });

  const navItems: HTMLElement[] = [copyBtn];
  if (fullBtn) navItems.push(fullBtn);
  navItems.push(editBtn, newBtn);

  const masthead = buildMasthead(navItems);

  const main = el("main", "stage");
  main.id = "main";

  const poster = el("section", "poster");
  poster.setAttribute("aria-label", config.name ? `Countdown to ${config.name}` : "Countdown");
  poster.dataset.testid = "poster";

  if (config.name) {
    const header = el("div", "poster-header");
    const title = el("h1", config.name.length > 34 ? "poster-event is-long" : "poster-event", config.name);
    title.dataset.testid = "event-name";
    header.appendChild(title);
    poster.appendChild(header);
  } else {
    const srTitle = el("h1", "sr-only", "Until countdown");
    poster.appendChild(srTitle);
  }

  posterBoard = createSplitFlapBoard({ mini: false });

  const meta = el("div", "poster-meta");
  const targetLines = el("div", "target-lines");
  const targetRow = el("div", "target-row");
  const targetBadge = el("span", "zone-pill is-hidden");
  targetBadge.dataset.testid = "target-badge";
  const targetPrimary = el("p", "target-primary");
  targetPrimary.dataset.testid = "target-primary";
  targetRow.append(targetBadge, targetPrimary);

  const targetSecondary = el("p", "target-secondary is-hidden");
  targetSecondary.dataset.testid = "target-secondary";
  targetLines.append(targetRow, targetSecondary);

  const stamp = el("span", "arrival-stamp is-hidden");
  stamp.dataset.testid = "arrival-stamp";

  meta.append(targetLines, stamp);
  poster.append(posterBoard.element, meta, fallback.wrap);
  main.appendChild(poster);

  root.append(masthead, main, buildFooter());
  appendFeedbackElements();

  posterRefs = {
    posterEl: poster,
    targetBadgeEl: targetBadge,
    targetPrimaryEl: targetPrimary,
    targetSecondaryEl: targetSecondary,
    stampEl: stamp,
    fallbackWrapEl: fallback.wrap,
    fallbackInputEl: fallback.input,
    copyBtn,
    fullBtn,
    editBtn,
  };

  syncFullscreenClass(fullBtn);
  tickPoster(false);
}

function updatePreview(animate: boolean): void {
  if (tickTimer !== null) {
    window.clearTimeout(tickTimer);
    tickTimer = null;
  }
  if (view.kind !== "builder" || !previewRefs || !previewBoard) return;

  const { nameEl, targetEl, secondaryEl, stampEl, pastNoteEl, errorEl, openBtn, copyBtn } = previewRefs;
  const cfg = draftToConfig(view.draft);

  if (!cfg) {
    nameEl.textContent = "";
    nameEl.classList.add("is-placeholder");
    targetEl.textContent = "";
    secondaryEl.textContent = "";
    secondaryEl.classList.add("is-hidden");
    stampEl.classList.add("is-hidden");
    pastNoteEl.classList.add("is-hidden");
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
  previewBoard.update(reading, cfg, animate);

  if (cfg.name) {
    nameEl.textContent = cfg.name;
    nameEl.classList.remove("is-placeholder");
  } else {
    nameEl.textContent = "Live preview";
    nameEl.classList.add("is-placeholder");
  }

  targetEl.textContent = reading.targetSummary;
  if (reading.secondaryTargetSummary) {
    secondaryEl.textContent = reading.secondaryTargetSummary;
    secondaryEl.classList.remove("is-hidden");
  } else {
    secondaryEl.textContent = "";
    secondaryEl.classList.add("is-hidden");
  }

  if (reading.stamp && reading.status !== "today") {
    stampEl.textContent = reading.stamp;
    stampEl.classList.remove("is-hidden");
  } else {
    stampEl.textContent = "";
    stampEl.classList.add("is-hidden");
  }

  if (reading.status === "concluded") {
    pastNoteEl.textContent =
      cfg.kind === "days"
        ? "That date has passed; this link will open at zero."
        : "That time has passed; this link will open at zero.";
    pastNoteEl.classList.remove("is-hidden");
  } else {
    pastNoteEl.textContent = "";
    pastNoteEl.classList.add("is-hidden");
  }

  if (reading.nextTickMs !== null) {
    tickTimer = window.setTimeout(() => updatePreview(true), reading.nextTickMs);
  }
}

function renderBuilderView(draft: BuilderDraft, returnTo: CountdownConfig | null, notice: string | null): void {
  clearTimers();
  cleanupBoards();
  posterRefs = null;
  lastPosterStatus = null;
  pseudoFullscreen = false;
  root.classList.remove("is-poster", "is-fullscreen");
  root.replaceChildren();
  document.title = BASE_TITLE;

  const actions: HTMLElement[] = [];
  if (returnTo) {
    const backBtn = makeNavButton("Back to countdown", arrowLeftIcon());
    backBtn.addEventListener("click", () => {
      view = { kind: "poster", config: returnTo };
      render();
    });
    actions.push(backBtn);
  }

  const masthead = buildMasthead(actions);
  const main = el("main", "builder-main");
  main.id = "main";

  const intro = el("div", "builder-intro");
  const h1 = el("h1", "page-title");
  h1.append(document.createTextNode("Until"), el("span", "stop", "."));
  const lede = el("p", "lede", "Set a date, pick the units, share the link.");
  intro.append(h1, lede);

  if (notice) {
    const noticeBox = el("div", "notice");
    noticeBox.setAttribute("role", "status");
    noticeBox.dataset.testid = "notice";
    const textWrap = el("span");
    textWrap.append(el("span", "notice-tag", "Note"), document.createTextNode(`${notice} Start a fresh countdown below.`));
    noticeBox.appendChild(textWrap);
    intro.appendChild(noticeBox);
  }

  const bench = el("div", "builder-bench");

  // Left column: compact, aligned bench controls
  const form = el("form", "builder-form");
  form.id = "builder-form";
  form.noValidate = true;

  // 1. Event name (compact 24rem column width + subtle counter at >=75 chars)
  const nameGroup = el("div", "field-group");
  const nameLabelRow = el("div", "field-label-row");
  const nameLabel = el("label", "field-label");
  nameLabel.htmlFor = "event-name";
  nameLabel.append(document.createTextNode("Event name"), el("span", "field-optional", "Optional"));
  const charCounter = el("span", "char-counter is-hidden");
  charCounter.setAttribute("aria-live", "polite");
  nameLabelRow.append(nameLabel, charCounter);

  const nameInput = el("input", "input input-name");
  nameInput.id = "event-name";
  nameInput.name = "name";
  nameInput.type = "text";
  nameInput.maxLength = MAX_NAME_LENGTH;
  nameInput.placeholder = "e.g. Christmas drinks, Summer holiday";
  nameInput.autocomplete = "off";
  nameInput.value = draft.name;

  function syncCharCounter(): void {
    const len = nameInput.value.length;
    if (len >= 75) {
      charCounter.textContent = `${len} / ${MAX_NAME_LENGTH}`;
      charCounter.classList.remove("is-hidden");
    } else {
      charCounter.textContent = "";
      charCounter.classList.add("is-hidden");
    }
  }
  syncCharCounter();

  nameInput.addEventListener("input", () => {
    draft.name = nameInput.value;
    syncCharCounter();
    updatePreview(false);
  });
  nameGroup.append(nameLabelRow, nameInput);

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

  // 3. When it concludes: fieldset with aligned intrinsic-width bench pickers
  const whenSet = el("fieldset", "fieldset");
  const whenLegend = el("legend", "field-label", "When it concludes");

  const whenRow = el("div", "when-cluster");

  const getSampleMs = (): number => {
    const cfg = draftToConfig(draft);
    return cfg && cfg.kind === "instant" ? cfg.targetMs : Date.now();
  };

  let zonePicker: ZonePickerController | null = null;
  const zoneMeta = el("p", "zone-meta");
  zoneMeta.dataset.testid = "zone-meta";

  function refreshZoneMeta(): void {
    const canon = canonicalZone(draft.zone);
    const sampleMs = getSampleMs();
    const off = formatUtcOffset(offsetMin(canon, sampleMs));
    zoneMeta.textContent = `${canon} · ${off}`;
    zonePicker?.setValue(canon, sampleMs);
  }

  // Date + Time paired row
  const dateTimeRow = el("div", "date-time-row");

  const dateGroup = el("div", "picker-field");
  const dateLabel = el("span", "field-sublabel", "Date");
  dateLabel.id = "target-date-label";
  const datePicker = createDatePicker({
    id: "target-date",
    labelId: "target-date-label",
    initial: draft.date,
    browserZone,
    onChange(iso) {
      draft.date = iso;
      refreshZoneMeta();
      updatePreview(true);
    },
  });
  dateGroup.append(dateLabel, datePicker.element);

  const timeGroup = el("div", "picker-field");
  const timeLabel = el("span", "field-sublabel", "Time");
  timeLabel.id = "target-time-label";
  const timePicker = createTimePicker({
    id: "target-time",
    labelId: "target-time-label",
    initial: draft.time,
    onChange(hhmm) {
      draft.time = hhmm;
      draft.seconds = 0;
      refreshZoneMeta();
      updatePreview(true);
    },
  });
  timeGroup.append(timeLabel, timePicker.element);

  dateTimeRow.append(dateGroup, timeGroup);

  // Browsable & searchable IANA time zone picker
  const zoneGroup = el("div", "picker-field picker-field-zone");
  const zoneLabel = el("span", "field-sublabel", "Time zone");
  zoneLabel.id = "target-zone-label";
  zonePicker = createZonePicker({
    id: "target-zone",
    labelId: "target-zone-label",
    initialZone: draft.zone,
    browserZone,
    getSampleMs,
    onChange(nextZone) {
      draft.zone = nextZone;
      refreshZoneMeta();
      updatePreview(true);
    },
  });
  const zoneHint = el("p", "field-hint", "Recipients see this moment in their own time zone.");
  zoneGroup.append(zoneLabel, zonePicker.element, zoneMeta, zoneHint);

  const daysHint = el(
    "p",
    "field-hint is-hidden",
    "Counts calendar days to midnight in each viewer's local time zone.",
  );
  daysHint.dataset.testid = "days-hint";

  const pastNote = el("p", "past-note is-hidden");
  pastNote.setAttribute("role", "status");
  pastNote.dataset.testid = "past-note";

  function syncUnitVisibility(): void {
    const daysOnly = draft.unit === "d";
    dateTimeRow.classList.toggle("is-days-only", daysOnly);
    timeGroup.classList.toggle("is-hidden", daysOnly);
    zoneGroup.classList.toggle("is-hidden", daysOnly);
    daysHint.classList.toggle("is-hidden", !daysOnly);
    if (!daysOnly) refreshZoneMeta();
  }

  for (const radio of formatInputs) {
    radio.addEventListener("change", () => {
      if (!radio.checked) return;
      draft.unit = radio.value as UnitFormat;
      syncUnitVisibility();
      updatePreview(false);
    });
  }

  whenRow.append(dateTimeRow, zoneGroup, daysHint, pastNote);
  whenSet.append(whenLegend, whenRow);

  form.append(nameGroup, formatSet, whenSet);

  // Right column: live miniature split-flap clock stage + primary actions
  const previewStage = el("section", "preview-stage");
  previewStage.setAttribute("aria-label", "Live countdown preview");
  previewStage.dataset.testid = "preview-panel";

  const previewTop = el("div", "preview-top");
  const previewName = el("p", "preview-name is-placeholder", "Live preview");
  previewName.dataset.testid = "preview-name";
  const previewStamp = el("span", "arrival-stamp is-hidden");
  previewTop.append(previewName, previewStamp);

  previewBoard = createSplitFlapBoard({ mini: true });

  const previewTarget = el("p", "preview-target");
  previewTarget.dataset.testid = "preview-target";
  const previewSecondary = el("p", "preview-secondary is-hidden");
  const previewError = el("p", "preview-error is-hidden");
  previewError.setAttribute("role", "alert");

  const fallback = createCopyFallback();

  const actionsRow = el("div", "actions-row");
  const openBtn = el("button", "btn-primary", returnTo ? "Update countdown" : "Open countdown");
  openBtn.type = "submit";
  openBtn.setAttribute("form", "builder-form");

  const copyBtn = el("button", "btn-secondary");
  copyBtn.type = "button";
  copyBtn.append(copyIcon(), el("span", "btn-text", "Copy link"));
  copyBtn.addEventListener("click", () => {
    const cfg = draftToConfig(draft);
    if (cfg) void copyShareUrl(cfg, copyBtn, fallback);
  });
  actionsRow.append(openBtn, copyBtn);

  form.addEventListener("submit", (ev) => {
    ev.preventDefault();
    const cfg = draftToConfig(draft);
    if (!cfg) return;
    const hash = encodeHash(cfg);
    history.pushState({ mode: "poster" }, "", `${window.location.pathname}${hash}`);
    view = { kind: "poster", config: cfg };
    render();
  });

  previewStage.append(
    previewTop,
    previewBoard.element,
    previewTarget,
    previewSecondary,
    previewError,
    actionsRow,
    fallback.wrap,
  );

  bench.append(form, previewStage);
  main.append(intro, bench);

  root.append(masthead, main, buildFooter());
  appendFeedbackElements();

  previewRefs = {
    nameEl: previewName,
    targetEl: previewTarget,
    secondaryEl: previewSecondary,
    stampEl: previewStamp,
    pastNoteEl: pastNote,
    errorEl: previewError,
    openBtn,
    copyBtn,
    fallbackWrapEl: fallback.wrap,
    fallbackInputEl: fallback.input,
  };

  syncUnitVisibility();
  updatePreview(false);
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
window.addEventListener("popstate", (ev) => {
  const state = ev.state as { mode?: string } | null;
  if (state?.mode === "edit") {
    const parsed = decodeHash(window.location.hash);
    if (parsed.kind === "valid") {
      view = {
        kind: "builder",
        draft: configToDraft(parsed.config, browserZone),
        returnTo: parsed.config,
        notice: null,
      };
      render();
      return;
    }
  }
  syncFromLocation();
});

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState !== "visible") return;
  if (view.kind === "poster") tickPoster(false);
  else updatePreview(false);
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
    return;
  }

  // Single-key poster shortcuts when not typing in a field or holding modifiers.
  if (view.kind !== "poster" || !posterRefs) return;
  if (ev.metaKey || ev.ctrlKey || ev.altKey) return;
  const tag = (ev.target as HTMLElement | null)?.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

  const key = ev.key.toLowerCase();
  if (key === "c") {
    ev.preventDefault();
    posterRefs.copyBtn.click();
  } else if (key === "f" && posterRefs.fullBtn) {
    ev.preventDefault();
    posterRefs.fullBtn.click();
  } else if (key === "e") {
    ev.preventDefault();
    posterRefs.editBtn.click();
  }
});

syncFromLocation();
