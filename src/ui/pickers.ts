import { addCalendarMonths, civilDayDiff, formatCivilDate, parseCivilDate, type CivilDate } from "../lib/countdown";
import {
  canonicalZone,
  cityForZone,
  formatUtcOffset,
  isAbbreviation,
  offsetMin,
  searchZones,
  wallOf,
  zoneAbbr,
  zonePlaceName,
  type ZoneOption,
} from "../lib/zones";
import {
  calendarIcon,
  chevronDownIcon,
  chevronLeftIcon,
  chevronRightIcon,
  chevronsLeftIcon,
  chevronsRightIcon,
  clockIcon,
  globeIcon,
  searchIcon,
} from "./icons";

const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTHS_LONG = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
const WEEKDAYS_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const WEEKDAYS_MON = ["M", "T", "W", "T", "F", "S", "S"];

const pad2 = (n: number) => String(n).padStart(2, "0");

// Coordinates popovers so at most one picker dialog is open at once, with zero leaked listeners.
let activeCloser: ((restoreFocus?: boolean) => void) | null = null;
let mobileBackdrop: HTMLElement | null = null;

function ensureBackdrop(): HTMLElement {
  if (!mobileBackdrop || !mobileBackdrop.isConnected) {
    mobileBackdrop = document.createElement("div");
    mobileBackdrop.className = "popover-backdrop is-hidden";
    mobileBackdrop.addEventListener("pointerdown", () => closeAnyPopover(false));
    document.body.appendChild(mobileBackdrop);
  }
  return mobileBackdrop;
}

export function closeAnyPopover(restoreFocus = false): void {
  if (activeCloser) {
    const fn = activeCloser;
    activeCloser = null;
    fn(restoreFocus);
  }
  if (mobileBackdrop) {
    mobileBackdrop.classList.add("is-hidden");
  }
}

/**
 * Position a desktop popover via CSS classes (strict CSP, zero inline styles).
 * Mobile viewports (<640px) present popovers as fixed bottom sheets via CSS media query.
 */
function positionPopover(trigger: HTMLElement, popover: HTMLElement): void {
  popover.classList.remove("is-above", "is-align-right");
  if (window.innerWidth < 640) {
    ensureBackdrop().classList.remove("is-hidden");
    return;
  }
  const tRect = trigger.getBoundingClientRect();
  const pRect = popover.getBoundingClientRect();
  const spaceBelow = window.innerHeight - tRect.bottom - 12;
  const spaceAbove = tRect.top - 12;

  if (spaceBelow < pRect.height && spaceAbove > spaceBelow) {
    popover.classList.add("is-above");
  }
  if (tRect.left + pRect.width > window.innerWidth - 16 && tRect.right - pRect.width >= 16) {
    popover.classList.add("is-align-right");
  }
}

function registerPopover(wrap: HTMLElement, trigger: HTMLElement, popover: HTMLElement, onClose: () => void): void {
  closeAnyPopover(false);
  positionPopover(trigger, popover);

  const ac = new AbortController();
  const { signal } = ac;
  let closed = false;

  const finish = (restoreFocus = false) => {
    if (closed) return;
    closed = true;
    ac.abort();
    popover.classList.remove("is-above", "is-align-right");
    onClose();
    if (restoreFocus) trigger.focus();
  };

  activeCloser = finish;

  const onPointerDown = (ev: PointerEvent) => {
    if (!wrap.contains(ev.target as Node)) closeAnyPopover(false);
  };

  const onKeyDown = (ev: KeyboardEvent) => {
    if (ev.key === "Escape") {
      ev.preventDefault();
      closeAnyPopover(true);
    }
  };

  const onFocusIn = (ev: FocusEvent) => {
    if (ev.target instanceof Node && !wrap.contains(ev.target)) {
      closeAnyPopover(false);
    }
  };

  const onResize = () => {
    if (!closed) positionPopover(trigger, popover);
  };

  const timer = window.setTimeout(() => {
    if (closed) return;
    document.addEventListener("pointerdown", onPointerDown, { signal });
    document.addEventListener("keydown", onKeyDown, { signal });
    document.addEventListener("focusin", onFocusIn, { signal });
    window.addEventListener("resize", onResize, { signal });
  }, 0);

  signal.addEventListener("abort", () => window.clearTimeout(timer), { once: true });
}

function addDays(d: CivilDate, delta: number): CivilDate {
  const dt = new Date(Date.UTC(d.year, d.month - 1, d.day + delta));
  return { year: dt.getUTCFullYear(), month: dt.getUTCMonth() + 1, day: dt.getUTCDate() };
}

function formatTriggerDate(iso: string): string {
  const d = parseCivilDate(iso);
  if (!d) return "Pick a date";
  const wd = new Date(Date.UTC(d.year, d.month - 1, d.day)).getUTCDay();
  return `${WEEKDAYS_SHORT[wd]} ${d.day} ${MONTHS_SHORT[d.month - 1]} ${d.year}`;
}

export interface DatePickerController {
  element: HTMLElement;
  setValue(iso: string): void;
}

export function createDatePicker(opts: {
  id: string;
  labelId: string;
  initial: string;
  browserZone: string;
  onChange: (iso: string) => void;
}): DatePickerController {
  let value = opts.initial;
  let open = false;
  const parsedInit = parseCivilDate(value);
  let viewYear = parsedInit?.year ?? 2026;
  let viewMonth = parsedInit?.month ?? 12;
  let focusedIso = value;

  const wrap = document.createElement("div");
  wrap.className = "picker-wrap picker-date";

  const trigger = document.createElement("button");
  trigger.type = "button";
  trigger.id = opts.id;
  trigger.className = "picker-trigger";
  trigger.setAttribute("aria-haspopup", "dialog");
  trigger.setAttribute("aria-expanded", "false");
  trigger.setAttribute("aria-labelledby", `${opts.labelId} ${opts.id}-value`);
  trigger.dataset.date = value;

  const iconLead = document.createElement("span");
  iconLead.className = "picker-icon";
  iconLead.appendChild(calendarIcon());

  const valueText = document.createElement("span");
  valueText.id = `${opts.id}-value`;
  valueText.className = "picker-value";
  valueText.textContent = formatTriggerDate(value);

  trigger.append(iconLead, valueText, chevronDownIcon());

  const popover = document.createElement("div");
  popover.className = "popover popover-date is-hidden";
  popover.setAttribute("role", "dialog");
  popover.setAttribute("aria-label", "Choose date");

  // Header: year + month navigation
  const head = document.createElement("div");
  head.className = "cal-head";

  const prevYearBtn = document.createElement("button");
  prevYearBtn.type = "button";
  prevYearBtn.className = "cal-nav";
  prevYearBtn.setAttribute("aria-label", "Previous year");
  prevYearBtn.appendChild(chevronsLeftIcon());

  const prevBtn = document.createElement("button");
  prevBtn.type = "button";
  prevBtn.className = "cal-nav";
  prevBtn.setAttribute("aria-label", "Previous month");
  prevBtn.appendChild(chevronLeftIcon());

  const monthLabel = document.createElement("span");
  monthLabel.className = "cal-month";
  monthLabel.setAttribute("aria-live", "polite");

  const nextBtn = document.createElement("button");
  nextBtn.type = "button";
  nextBtn.className = "cal-nav";
  nextBtn.setAttribute("aria-label", "Next month");
  nextBtn.appendChild(chevronRightIcon());

  const nextYearBtn = document.createElement("button");
  nextYearBtn.type = "button";
  nextYearBtn.className = "cal-nav";
  nextYearBtn.setAttribute("aria-label", "Next year");
  nextYearBtn.appendChild(chevronsRightIcon());

  head.append(prevYearBtn, prevBtn, monthLabel, nextBtn, nextYearBtn);

  const wkRow = document.createElement("div");
  wkRow.className = "cal-weekdays";
  wkRow.setAttribute("aria-hidden", "true");
  for (const w of WEEKDAYS_MON) {
    const s = document.createElement("span");
    s.textContent = w;
    wkRow.appendChild(s);
  }

  const grid = document.createElement("div");
  grid.className = "cal-grid";
  grid.setAttribute("role", "grid");
  grid.setAttribute("aria-label", "Calendar days");

  const quickRow = document.createElement("div");
  quickRow.className = "cal-quick";

  const shortcuts: [string, () => CivilDate][] = [
    [
      "Tomorrow",
      () => {
        const w = wallOf(opts.browserZone, Date.now());
        return addDays({ year: w.year, month: w.month, day: w.day }, 1);
      },
    ],
    [
      "+1 week",
      () => {
        const w = wallOf(opts.browserZone, Date.now());
        return addDays({ year: w.year, month: w.month, day: w.day }, 7);
      },
    ],
    [
      "+1 month",
      () => {
        const w = wallOf(opts.browserZone, Date.now());
        return addCalendarMonths({ year: w.year, month: w.month, day: w.day }, 1);
      },
    ],
  ];

  for (const [label, compute] of shortcuts) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "quick-chip";
    b.textContent = label;
    b.addEventListener("click", () => {
      commit(formatCivilDate(compute()), true);
    });
    quickRow.appendChild(b);
  }

  const directWrap = document.createElement("div");
  directWrap.className = "cal-direct";
  const directLabel = document.createElement("label");
  directLabel.htmlFor = `${opts.id}-direct`;
  directLabel.textContent = "Jump to date";
  const directInput = document.createElement("input");
  directInput.id = `${opts.id}-direct`;
  directInput.type = "date";
  directInput.className = "cal-direct-input";
  directInput.value = value;
  directInput.addEventListener("change", () => {
    if (parseCivilDate(directInput.value)) {
      commit(directInput.value, false);
    }
  });
  directWrap.append(directLabel, directInput);

  popover.append(head, wkRow, grid, quickRow, directWrap);
  wrap.append(trigger, popover);

  function moveFocusToDate(next: CivilDate): void {
    viewYear = next.year;
    viewMonth = next.month;
    focusedIso = formatCivilDate(next);
    renderCalendar(true);
  }

  function renderCalendar(focusActiveDay = false): void {
    monthLabel.textContent = `${MONTHS_LONG[viewMonth - 1]} ${viewYear}`;
    grid.replaceChildren();

    const firstWeekdaySun = new Date(Date.UTC(viewYear, viewMonth - 1, 1)).getUTCDay();
    const leadingBlanks = (firstWeekdaySun + 6) % 7;
    const daysInMonth = new Date(Date.UTC(viewYear, viewMonth, 0)).getUTCDate();

    const nowW = wallOf(opts.browserZone, Date.now());
    const todayDate: CivilDate = { year: nowW.year, month: nowW.month, day: nowW.day };
    const todayIso = formatCivilDate(todayDate);

    // Ensure focusedIso belongs to this rendered month for roving tabindex.
    const focusedParsed = parseCivilDate(focusedIso);
    if (!focusedParsed || focusedParsed.year !== viewYear || focusedParsed.month !== viewMonth) {
      const valParsed = parseCivilDate(value);
      if (valParsed && valParsed.year === viewYear && valParsed.month === viewMonth) {
        focusedIso = value;
      } else {
        focusedIso = formatCivilDate({ year: viewYear, month: viewMonth, day: 1 });
      }
    }

    for (let i = 0; i < leadingBlanks; i++) {
      const blank = document.createElement("span");
      blank.className = "cal-blank";
      grid.appendChild(blank);
    }

    let focusTarget: HTMLButtonElement | null = null;

    for (let day = 1; day <= daysInMonth; day++) {
      const cellDate: CivilDate = { year: viewYear, month: viewMonth, day };
      const iso = formatCivilDate(cellDate);
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "cal-day";
      btn.textContent = String(day);
      btn.dataset.iso = iso;
      btn.tabIndex = iso === focusedIso ? 0 : -1;
      btn.setAttribute("aria-label", formatTriggerDate(iso));
      btn.setAttribute("aria-pressed", String(iso === value));

      if (iso === value) btn.classList.add("is-selected");
      if (iso === todayIso) {
        btn.classList.add("is-today");
        btn.setAttribute("aria-current", "date");
      } else if (civilDayDiff(todayDate, cellDate) < 0) {
        btn.classList.add("is-past");
      }

      btn.addEventListener("click", () => commit(iso, true));
      btn.addEventListener("keydown", (ev) => {
        if (ev.key === "ArrowLeft") {
          ev.preventDefault();
          moveFocusToDate(addDays(cellDate, -1));
        } else if (ev.key === "ArrowRight") {
          ev.preventDefault();
          moveFocusToDate(addDays(cellDate, 1));
        } else if (ev.key === "ArrowUp") {
          ev.preventDefault();
          moveFocusToDate(addDays(cellDate, -7));
        } else if (ev.key === "ArrowDown") {
          ev.preventDefault();
          moveFocusToDate(addDays(cellDate, 7));
        } else if (ev.key === "Home") {
          ev.preventDefault();
          const dowMon = (new Date(Date.UTC(cellDate.year, cellDate.month - 1, cellDate.day)).getUTCDay() + 6) % 7;
          moveFocusToDate(addDays(cellDate, -dowMon));
        } else if (ev.key === "End") {
          ev.preventDefault();
          const dowMon = (new Date(Date.UTC(cellDate.year, cellDate.month - 1, cellDate.day)).getUTCDay() + 6) % 7;
          moveFocusToDate(addDays(cellDate, 6 - dowMon));
        } else if (ev.key === "PageUp") {
          ev.preventDefault();
          moveFocusToDate(addCalendarMonths(cellDate, ev.shiftKey ? -12 : -1));
        } else if (ev.key === "PageDown") {
          ev.preventDefault();
          moveFocusToDate(addCalendarMonths(cellDate, ev.shiftKey ? 12 : 1));
        }
      });

      if (iso === focusedIso) focusTarget = btn;
      grid.appendChild(btn);
    }

    if (focusActiveDay && focusTarget) {
      focusTarget.focus();
    }
  }

  function close(): void {
    if (!open) return;
    open = false;
    popover.classList.add("is-hidden");
    trigger.setAttribute("aria-expanded", "false");
  }

  function openPopover(): void {
    const parsed = parseCivilDate(value);
    if (parsed) {
      viewYear = parsed.year;
      viewMonth = parsed.month;
      focusedIso = value;
    }
    directInput.value = value;
    open = true;
    popover.classList.remove("is-hidden");
    trigger.setAttribute("aria-expanded", "true");
    renderCalendar(false);
    registerPopover(wrap, trigger, popover, close);
    const target = grid.querySelector<HTMLButtonElement>(".cal-day[tabindex='0']");
    target?.focus();
  }

  function commit(iso: string, shouldClose: boolean): void {
    value = iso;
    focusedIso = iso;
    trigger.dataset.date = iso;
    valueText.textContent = formatTriggerDate(iso);
    directInput.value = iso;
    const parsed = parseCivilDate(iso);
    if (parsed) {
      viewYear = parsed.year;
      viewMonth = parsed.month;
    }
    opts.onChange(iso);
    if (shouldClose) {
      closeAnyPopover(true);
    } else if (open) {
      renderCalendar(false);
    }
  }

  prevYearBtn.addEventListener("click", () => {
    viewYear = Math.max(1970, viewYear - 1);
    renderCalendar(false);
  });

  nextYearBtn.addEventListener("click", () => {
    viewYear = Math.min(9999, viewYear + 1);
    renderCalendar(false);
  });

  prevBtn.addEventListener("click", () => {
    if (viewMonth === 1) {
      viewMonth = 12;
      viewYear = Math.max(1970, viewYear - 1);
    } else {
      viewMonth -= 1;
    }
    renderCalendar(false);
  });

  nextBtn.addEventListener("click", () => {
    if (viewMonth === 12) {
      viewMonth = 1;
      viewYear = Math.min(9999, viewYear + 1);
    } else {
      viewMonth += 1;
    }
    renderCalendar(false);
  });

  trigger.addEventListener("click", () => {
    if (open) closeAnyPopover(true);
    else openPopover();
  });

  return {
    element: wrap,
    setValue(iso: string) {
      value = iso;
      focusedIso = iso;
      trigger.dataset.date = iso;
      valueText.textContent = formatTriggerDate(iso);
      directInput.value = iso;
    },
  };
}

export interface TimePickerController {
  element: HTMLElement;
  setValue(hhmm: string): void;
}

function parseFlexibleTime(raw: string): [number, number] | null {
  const clean = raw.trim().replace(/[.\s]/g, ":");
  const colon = /^(\d{1,2}):(\d{2})$/.exec(clean);
  if (colon) {
    const h = Number(colon[1]);
    const m = Number(colon[2]);
    if (h >= 0 && h <= 23 && m >= 0 && m <= 59) return [h, m];
    return null;
  }
  const compact = /^(\d{2})(\d{2})$/.exec(clean);
  if (compact) {
    const h = Number(compact[1]);
    const m = Number(compact[2]);
    if (h >= 0 && h <= 23 && m >= 0 && m <= 59) return [h, m];
  }
  return null;
}

export function createTimePicker(opts: {
  id: string;
  labelId: string;
  initial: string;
  onChange: (hhmm: string) => void;
}): TimePickerController {
  const parseParts = (s: string): [number, number] => {
    const m = /^(\d{2}):(\d{2})/.exec(s);
    if (!m) return [9, 0];
    return [Math.min(23, Number(m[1])), Math.min(59, Number(m[2]))];
  };

  let [hour, minute] = parseParts(opts.initial);
  let open = false;

  const wrap = document.createElement("div");
  wrap.className = "picker-wrap picker-time";

  const trigger = document.createElement("button");
  trigger.type = "button";
  trigger.id = opts.id;
  trigger.className = "picker-trigger";
  trigger.setAttribute("aria-haspopup", "dialog");
  trigger.setAttribute("aria-expanded", "false");
  trigger.setAttribute("aria-labelledby", `${opts.labelId} ${opts.id}-value`);
  trigger.setAttribute("aria-keyshortcuts", "ArrowUp ArrowDown");

  const iconLead = document.createElement("span");
  iconLead.className = "picker-icon";
  iconLead.appendChild(clockIcon());

  const valueText = document.createElement("span");
  valueText.id = `${opts.id}-value`;
  valueText.className = "picker-value picker-value-time";

  trigger.append(iconLead, valueText, chevronDownIcon());

  const popover = document.createElement("div");
  popover.className = "popover popover-time is-hidden";
  popover.setAttribute("role", "dialog");
  popover.setAttribute("aria-label", "Choose time");

  // 1. Direct HH:MM entry + 4 single-row quick presets
  const topBand = document.createElement("div");
  topBand.className = "time-top-band";

  const directRow = document.createElement("div");
  directRow.className = "time-direct-row";
  const directLbl = document.createElement("label");
  directLbl.className = "time-direct-label";
  directLbl.htmlFor = `${opts.id}-direct`;
  directLbl.textContent = "24-hour time";
  const directInput = document.createElement("input");
  directInput.id = `${opts.id}-direct`;
  directInput.type = "text";
  directInput.inputMode = "numeric";
  directInput.maxLength = 5;
  directInput.placeholder = "HH:MM";
  directInput.className = "time-direct-input";
  directInput.setAttribute("aria-label", "Type 24-hour time as HH:MM");
  directInput.addEventListener("change", () => {
    const parsed = parseFlexibleTime(directInput.value);
    if (parsed) {
      [hour, minute] = parsed;
      emit();
    } else {
      syncUi();
    }
  });
  directInput.addEventListener("keydown", (ev) => {
    if (ev.key === "Enter") {
      ev.preventDefault();
      const parsed = parseFlexibleTime(directInput.value);
      if (parsed) {
        [hour, minute] = parsed;
        emit();
        closeAnyPopover(true);
      } else {
        syncUi();
      }
    }
  });
  directRow.append(directLbl, directInput);

  const presetStrip = document.createElement("div");
  presetStrip.className = "time-presets";
  const presets: [string, number, number][] = [
    ["09:00", 9, 0],
    ["12:00", 12, 0],
    ["18:00", 18, 0],
    ["20:00", 20, 0],
  ];
  const presetBtns: { btn: HTMLButtonElement; h: number; m: number }[] = [];
  for (const [label, ph, pm] of presets) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "quick-chip";
    btn.textContent = label;
    btn.setAttribute("aria-pressed", "false");
    btn.addEventListener("click", () => {
      hour = ph;
      minute = pm;
      emit();
      closeAnyPopover(true);
    });
    presetStrip.appendChild(btn);
    presetBtns.push({ btn, h: ph, m: pm });
  }
  topBand.append(directRow, presetStrip);

  // 2. Hour matrix (00-23 with roving tabindex & 6-column arrow-key nav)
  const hourHeading = document.createElement("span");
  hourHeading.className = "popover-subhead";
  hourHeading.textContent = "Hour";

  const hourGrid = document.createElement("div");
  hourGrid.className = "time-hour-grid";
  hourGrid.setAttribute("role", "group");
  hourGrid.setAttribute("aria-label", "Hours");
  const hourBtns: HTMLButtonElement[] = [];

  function focusHour(nextH: number): void {
    const wrapped = (nextH + 24) % 24;
    hourBtns.forEach((b, idx) => {
      b.tabIndex = idx === wrapped ? 0 : -1;
    });
    hourBtns[wrapped]?.focus();
  }

  for (let h = 0; h < 24; h++) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "time-cell";
    btn.textContent = pad2(h);
    btn.setAttribute("aria-label", `${pad2(h)} hours`);
    btn.tabIndex = h === hour ? 0 : -1;
    btn.addEventListener("click", () => {
      hour = h;
      emit();
    });
    btn.addEventListener("keydown", (ev) => {
      if (ev.key === "ArrowRight") {
        ev.preventDefault();
        focusHour(h + 1);
      } else if (ev.key === "ArrowLeft") {
        ev.preventDefault();
        focusHour(h - 1);
      } else if (ev.key === "ArrowDown") {
        ev.preventDefault();
        focusHour(h + 6);
      } else if (ev.key === "ArrowUp") {
        ev.preventDefault();
        focusHour(h - 6);
      } else if (ev.key === "Home") {
        ev.preventDefault();
        focusHour(0);
      } else if (ev.key === "End") {
        ev.preventDefault();
        focusHour(23);
      }
    });
    hourGrid.appendChild(btn);
    hourBtns.push(btn);
  }

  // 3. Minutes: quarter-hour shortcuts + exact minute stepper with aria-live
  const minHeading = document.createElement("span");
  minHeading.className = "popover-subhead";
  minHeading.textContent = "Minute";

  const minRow = document.createElement("div");
  minRow.className = "time-min-row";

  const quarters = [0, 15, 30, 45];
  const quarterBtns: { btn: HTMLButtonElement; m: number }[] = [];
  for (const qm of quarters) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "time-cell";
    btn.textContent = `:${pad2(qm)}`;
    btn.setAttribute("aria-label", `${pad2(qm)} minutes`);
    btn.addEventListener("click", () => {
      minute = qm;
      emit();
    });
    minRow.appendChild(btn);
    quarterBtns.push({ btn, m: qm });
  }

  const stepper = document.createElement("div");
  stepper.className = "minute-stepper";

  const minusBtn = document.createElement("button");
  minusBtn.type = "button";
  minusBtn.className = "step-btn";
  minusBtn.textContent = "−";
  minusBtn.setAttribute("aria-label", "Decrease minute");
  minusBtn.addEventListener("click", () => {
    minute = (minute + 59) % 60;
    emit();
  });

  const minReadout = document.createElement("span");
  minReadout.className = "step-readout";
  minReadout.setAttribute("aria-live", "polite");
  minReadout.dataset.testid = "minute-readout";

  const plusBtn = document.createElement("button");
  plusBtn.type = "button";
  plusBtn.className = "step-btn";
  plusBtn.textContent = "+";
  plusBtn.setAttribute("aria-label", "Increase minute");
  plusBtn.addEventListener("click", () => {
    minute = (minute + 1) % 60;
    emit();
  });

  stepper.append(minusBtn, minReadout, plusBtn);
  minRow.appendChild(stepper);

  const footerRow = document.createElement("div");
  footerRow.className = "popover-done-row";
  const doneBtn = document.createElement("button");
  doneBtn.type = "button";
  doneBtn.className = "popover-done";
  doneBtn.textContent = "Done";
  doneBtn.addEventListener("click", () => closeAnyPopover(true));
  footerRow.appendChild(doneBtn);

  popover.append(topBand, hourHeading, hourGrid, minHeading, minRow, footerRow);
  wrap.append(trigger, popover);

  function syncUi(): void {
    const formatted = `${pad2(hour)}:${pad2(minute)}`;
    trigger.dataset.time = formatted;
    valueText.textContent = formatted;
    directInput.value = formatted;
    minReadout.textContent = `:${pad2(minute)}`;

    hourBtns.forEach((btn, idx) => {
      const sel = idx === hour;
      btn.classList.toggle("is-selected", sel);
      btn.setAttribute("aria-pressed", String(sel));
      btn.tabIndex = sel ? 0 : -1;
    });
    quarterBtns.forEach(({ btn, m }) => {
      const sel = m === minute;
      btn.classList.toggle("is-selected", sel);
      btn.setAttribute("aria-pressed", String(sel));
    });
    presetBtns.forEach(({ btn, h, m }) => {
      const sel = h === hour && m === minute;
      btn.classList.toggle("is-selected", sel);
      btn.setAttribute("aria-pressed", String(sel));
    });
  }

  function emit(): void {
    syncUi();
    opts.onChange(`${pad2(hour)}:${pad2(minute)}`);
  }

  function close(): void {
    if (!open) return;
    open = false;
    popover.classList.add("is-hidden");
    trigger.setAttribute("aria-expanded", "false");
  }

  function openPopover(): void {
    syncUi();
    open = true;
    popover.classList.remove("is-hidden");
    trigger.setAttribute("aria-expanded", "true");
    registerPopover(wrap, trigger, popover, close);
    directInput.focus();
    directInput.select();
  }

  trigger.addEventListener("click", () => {
    if (open) closeAnyPopover(true);
    else openPopover();
  });

  trigger.addEventListener("keydown", (ev) => {
    if (open) return;
    if (ev.key === "ArrowUp") {
      ev.preventDefault();
      const total = (hour * 60 + minute + 15) % 1440;
      hour = Math.floor(total / 60);
      minute = total % 60;
      emit();
    } else if (ev.key === "ArrowDown") {
      ev.preventDefault();
      const total = (hour * 60 + minute + 1440 - 15) % 1440;
      hour = Math.floor(total / 60);
      minute = total % 60;
      emit();
    }
  });

  syncUi();

  return {
    element: wrap,
    setValue(hhmm: string) {
      [hour, minute] = parseParts(hhmm);
      syncUi();
    },
  };
}

const FEATURED_ZONES = [
  "Europe/London",
  "America/New_York",
  "America/Chicago",
  "America/Los_Angeles",
  "Europe/Paris",
  "Asia/Dubai",
  "Asia/Kolkata",
  "Asia/Singapore",
  "Asia/Tokyo",
  "Australia/Sydney",
  "Pacific/Auckland",
  "UTC",
];

export interface ZonePickerController {
  element: HTMLElement;
  setValue(zone: string, sampleMs: number): void;
}

export function createZonePicker(opts: {
  id: string;
  labelId: string;
  initialZone: string;
  browserZone: string;
  getSampleMs: () => number;
  onChange: (zone: string) => void;
}): ZonePickerController {
  let zone = canonicalZone(opts.initialZone);
  const localZone = canonicalZone(opts.browserZone);
  let open = false;
  let visibleOptions: ZoneOption[] = [];
  let activeIdx = 0;

  const wrap = document.createElement("div");
  wrap.className = "picker-wrap picker-zone";

  const trigger = document.createElement("button");
  trigger.type = "button";
  trigger.id = opts.id;
  trigger.className = "picker-trigger";
  trigger.setAttribute("aria-haspopup", "dialog");
  trigger.setAttribute("aria-expanded", "false");
  trigger.setAttribute("aria-labelledby", `${opts.labelId} ${opts.id}-value`);

  const iconLead = document.createElement("span");
  iconLead.className = "picker-icon";
  iconLead.appendChild(globeIcon());

  const valueText = document.createElement("span");
  valueText.id = `${opts.id}-value`;
  valueText.className = "picker-value";

  trigger.append(iconLead, valueText, chevronDownIcon());

  const popover = document.createElement("div");
  popover.className = "popover popover-zone is-hidden";
  popover.setAttribute("role", "dialog");
  popover.setAttribute("aria-label", "Choose time zone");

  const searchBar = document.createElement("div");
  searchBar.className = "zone-search-bar";
  const searchLead = document.createElement("span");
  searchLead.className = "zone-search-icon";
  searchLead.appendChild(searchIcon());

  const searchInput = document.createElement("input");
  searchInput.type = "text";
  searchInput.className = "zone-search-input";
  searchInput.placeholder = "Search city, country, or zone";
  searchInput.autocomplete = "off";
  searchInput.spellcheck = false;
  searchInput.setAttribute("aria-label", "Search time zone");
  searchInput.setAttribute("role", "combobox");
  searchInput.setAttribute("aria-autocomplete", "list");
  searchInput.setAttribute("aria-expanded", "false");
  searchInput.setAttribute("aria-controls", `${opts.id}-listbox`);
  searchBar.append(searchLead, searchInput);

  const statusNote = document.createElement("p");
  statusNote.className = "zone-empty is-hidden";
  statusNote.setAttribute("role", "status");
  statusNote.setAttribute("aria-live", "polite");

  const list = document.createElement("ul");
  list.id = `${opts.id}-listbox`;
  list.className = "zone-picker-list";
  list.setAttribute("role", "listbox");

  popover.append(searchBar, statusNote, list);
  wrap.append(trigger, popover);

  function formatTriggerZone(z: string, sampleMs: number): string {
    const city = cityForZone(z);
    const place = zonePlaceName(z);
    const abbr = zoneAbbr(z, sampleMs, city?.cc);
    return place === abbr ? place : `${place} · ${abbr}`;
  }

  function defaultZoneList(): ZoneOption[] {
    const ordered = [localZone, ...FEATURED_ZONES.filter((z) => z !== localZone)];
    return ordered.map((z) => {
      const city = cityForZone(z);
      if (z === "UTC") {
        return { zone: "UTC", label: "UTC", detail: "Coordinated Universal Time" };
      }
      const label = city ? `${city.name}, ${city.country}` : zonePlaceName(z);
      return { zone: z, label, detail: z, country: city?.cc };
    });
  }

  function showStatus(message: string): void {
    visibleOptions = [];
    list.replaceChildren();
    list.classList.add("is-hidden");
    statusNote.textContent = message;
    statusNote.classList.remove("is-hidden");
    searchInput.removeAttribute("aria-activedescendant");
  }

  function renderList(query: string): void {
    const trimmed = query.trim();
    const sampleMs = opts.getSampleMs();

    if (trimmed && isAbbreviation(trimmed)) {
      showStatus(`Search by city or time zone name; abbreviations like ${trimmed.toUpperCase()} are ambiguous.`);
      return;
    }

    visibleOptions = trimmed ? searchZones(trimmed, 12) : defaultZoneList();
    activeIdx = trimmed
      ? 0
      : Math.max(
          0,
          visibleOptions.findIndex((o) => o.zone === zone),
        );

    if (visibleOptions.length === 0) {
      showStatus("No matching city or IANA time zone. Try a nearby city.");
      return;
    }

    statusNote.textContent = "";
    statusNote.classList.add("is-hidden");
    list.classList.remove("is-hidden");
    list.replaceChildren();

    visibleOptions.forEach((opt, idx) => {
      const li = document.createElement("li");
      li.id = `${opts.id}-opt-${idx}`;
      li.className = "zone-option";
      if (opt.zone === zone) li.classList.add("is-current");
      li.setAttribute("role", "option");
      li.setAttribute("aria-selected", String(idx === activeIdx));

      const left = document.createElement("span");
      left.className = "zone-option-text";

      const mainLine = document.createElement("span");
      mainLine.className = "zone-option-main";
      mainLine.appendChild(document.createTextNode(opt.label));
      if (!trimmed && opt.zone === localZone) {
        const badge = document.createElement("span");
        badge.className = "zone-local-badge";
        badge.textContent = "Local";
        mainLine.appendChild(badge);
      }

      const ianaLine = document.createElement("span");
      ianaLine.className = "zone-option-iana";
      ianaLine.textContent = opt.detail;

      left.append(mainLine, ianaLine);

      const right = document.createElement("span");
      right.className = "zone-option-detail";
      right.textContent = formatUtcOffset(offsetMin(opt.zone, sampleMs));

      li.append(left, right);
      li.addEventListener("mousedown", (ev) => {
        ev.preventDefault();
      });
      li.addEventListener("click", () => {
        select(opt.zone);
      });
      list.appendChild(li);
    });

    searchInput.setAttribute("aria-activedescendant", `${opts.id}-opt-${activeIdx}`);
  }

  function highlight(nextIdx: number): void {
    if (visibleOptions.length === 0) return;
    activeIdx = (nextIdx + visibleOptions.length) % visibleOptions.length;
    Array.from(list.children).forEach((el, idx) => {
      el.setAttribute("aria-selected", String(idx === activeIdx));
    });
    const activeEl = document.getElementById(`${opts.id}-opt-${activeIdx}`);
    if (activeEl) {
      searchInput.setAttribute("aria-activedescendant", activeEl.id);
      activeEl.scrollIntoView({ block: "nearest" });
    }
  }

  function select(nextZone: string): void {
    zone = canonicalZone(nextZone);
    trigger.dataset.zone = zone;
    valueText.textContent = formatTriggerZone(zone, opts.getSampleMs());
    opts.onChange(zone);
    closeAnyPopover(true);
  }

  function close(): void {
    if (!open) return;
    open = false;
    popover.classList.add("is-hidden");
    trigger.setAttribute("aria-expanded", "false");
    searchInput.setAttribute("aria-expanded", "false");
    searchInput.removeAttribute("aria-activedescendant");
    searchInput.value = "";
  }

  function openPopover(): void {
    open = true;
    searchInput.value = "";
    renderList("");
    popover.classList.remove("is-hidden");
    trigger.setAttribute("aria-expanded", "true");
    searchInput.setAttribute("aria-expanded", "true");
    registerPopover(wrap, trigger, popover, close);
    searchInput.focus();
  }

  searchInput.addEventListener("input", () => renderList(searchInput.value));
  searchInput.addEventListener("keydown", (ev) => {
    if (ev.key === "ArrowDown") {
      ev.preventDefault();
      highlight(activeIdx + 1);
    } else if (ev.key === "ArrowUp") {
      ev.preventDefault();
      highlight(activeIdx - 1);
    } else if (ev.key === "Enter") {
      ev.preventDefault();
      if (visibleOptions[activeIdx]) {
        select(visibleOptions[activeIdx].zone);
      }
    }
  });

  trigger.addEventListener("click", () => {
    if (open) closeAnyPopover(true);
    else openPopover();
  });

  trigger.dataset.zone = zone;
  valueText.textContent = formatTriggerZone(zone, opts.getSampleMs());

  return {
    element: wrap,
    setValue(nextZone: string, sampleMs: number) {
      zone = canonicalZone(nextZone);
      trigger.dataset.zone = zone;
      valueText.textContent = formatTriggerZone(zone, sampleMs);
    },
  };
}
