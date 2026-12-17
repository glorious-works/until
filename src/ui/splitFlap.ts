import type { CountdownCell, CountdownConfig, CountdownReading } from "../lib/countdown";

const FLIP_DURATION_MS = 380;

interface DigitController {
  root: HTMLElement;
  topStatic: HTMLElement;
  bottomStatic: HTMLElement;
  topFall: HTMLElement;
  bottomLand: HTMLElement;
  current: string;
  timer: number | null;
}

interface BayController {
  root: HTMLElement;
  digitsWrap: HTMLElement;
  valueMirror: HTMLElement;
  labelEl: HTMLElement;
  digits: DigitController[];
  accent: "cobalt" | "tomato" | "settled";
}

export interface SplitFlapBoardController {
  element: HTMLElement;
  update(reading: CountdownReading, config: CountdownConfig, animate: boolean): void;
  destroy(): void;
}

function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function createDigit(initial: string): DigitController {
  const root = document.createElement("span");
  root.className = "flap-card";
  root.setAttribute("aria-hidden", "true");

  const topStatic = document.createElement("span");
  topStatic.className = "flap-half flap-top-static";
  const topStaticGlyph = document.createElement("span");
  topStaticGlyph.className = "flap-glyph";
  topStaticGlyph.textContent = initial;
  topStatic.appendChild(topStaticGlyph);

  const bottomStatic = document.createElement("span");
  bottomStatic.className = "flap-half flap-bottom-static";
  const bottomStaticGlyph = document.createElement("span");
  bottomStaticGlyph.className = "flap-glyph";
  bottomStaticGlyph.textContent = initial;
  bottomStatic.appendChild(bottomStaticGlyph);

  const topFall = document.createElement("span");
  topFall.className = "flap-leaf flap-top-fall";
  const topFallGlyph = document.createElement("span");
  topFallGlyph.className = "flap-glyph";
  topFallGlyph.textContent = initial;
  topFall.appendChild(topFallGlyph);

  const bottomLand = document.createElement("span");
  bottomLand.className = "flap-leaf flap-bottom-land";
  const bottomLandGlyph = document.createElement("span");
  bottomLandGlyph.className = "flap-glyph";
  bottomLandGlyph.textContent = initial;
  bottomLand.appendChild(bottomLandGlyph);

  const seam = document.createElement("span");
  seam.className = "flap-seam";

  root.append(topStatic, bottomStatic, topFall, bottomLand, seam);

  return {
    root,
    topStatic: topStaticGlyph,
    bottomStatic: bottomStaticGlyph,
    topFall: topFallGlyph,
    bottomLand: bottomLandGlyph,
    current: initial,
    timer: null,
  };
}

/**
 * Stage a digit change without forcing layout. Returns the controller if it needs
 * a flip animation triggered after a single shared layout flush.
 */
function stageDigit(ctrl: DigitController, next: string, animate: boolean): { ctrl: DigitController; next: string } | null {
  if (ctrl.current === next) return null;
  const prev = ctrl.current;
  ctrl.current = next;

  if (ctrl.timer !== null) {
    window.clearTimeout(ctrl.timer);
    ctrl.timer = null;
  }

  if (!animate || prefersReducedMotion()) {
    ctrl.root.classList.remove("is-flipping");
    ctrl.topStatic.textContent = next;
    ctrl.bottomStatic.textContent = next;
    ctrl.topFall.textContent = next;
    ctrl.bottomLand.textContent = next;
    return null;
  }

  ctrl.root.classList.remove("is-flipping");
  ctrl.topFall.textContent = prev;
  ctrl.bottomStatic.textContent = prev;
  ctrl.topStatic.textContent = next;
  ctrl.bottomLand.textContent = next;
  return { ctrl, next };
}

function bayAccentFor(cell: CountdownCell, reading: CountdownReading, config: CountdownConfig): "cobalt" | "tomato" | "settled" {
  if (reading.status === "concluded") return "settled";
  if (cell.key === "seconds") return "tomato";
  if (config.unit === "d" && cell.value === 1) return "tomato";
  return "cobalt";
}

function createBay(cell: CountdownCell, accent: "cobalt" | "tomato" | "settled", mini: boolean): BayController {
  const root = document.createElement("div");
  root.className = `flap-bay flap-accent-${accent}`;
  if (!mini) root.dataset.testid = `cell-${cell.key}`;

  const valueMirror = document.createElement("span");
  valueMirror.className = "sr-only";
  valueMirror.textContent = cell.formatted;
  if (!mini) valueMirror.dataset.testid = `value-${cell.key}`;

  const digitsWrap = document.createElement("div");
  digitsWrap.className = "flap-digits";
  if (!mini) digitsWrap.dataset.testid = `digits-${cell.key}`;

  const digits: DigitController[] = [];
  for (const ch of cell.formatted) {
    const d = createDigit(ch);
    digits.push(d);
    digitsWrap.appendChild(d.root);
  }

  const labelEl = document.createElement("span");
  labelEl.className = "flap-label";
  labelEl.textContent = cell.label;
  if (!mini) labelEl.dataset.testid = `label-${cell.key}`;

  root.append(valueMirror, digitsWrap, labelEl);

  return { root, digitsWrap, valueMirror, labelEl, digits, accent };
}

function updateBay(
  bay: BayController,
  cell: CountdownCell,
  accent: "cobalt" | "tomato" | "settled",
  animate: boolean,
  pendingFlips: { ctrl: DigitController; next: string }[],
): void {
  if (bay.accent !== accent) {
    bay.root.classList.remove(`flap-accent-${bay.accent}`);
    bay.root.classList.add(`flap-accent-${accent}`);
    bay.accent = accent;
  }

  if (bay.valueMirror.textContent !== cell.formatted) {
    bay.valueMirror.textContent = cell.formatted;
  }
  if (bay.labelEl.textContent !== cell.label) {
    bay.labelEl.textContent = cell.label;
  }

  const chars = Array.from(cell.formatted);
  if (chars.length !== bay.digits.length) {
    for (const d of bay.digits) {
      if (d.timer !== null) window.clearTimeout(d.timer);
    }
    bay.digits = chars.map((ch) => createDigit(ch));
    bay.digitsWrap.replaceChildren(...bay.digits.map((d) => d.root));
    return;
  }

  for (let i = 0; i < chars.length; i++) {
    const staged = stageDigit(bay.digits[i], chars[i], animate);
    if (staged) pendingFlips.push(staged);
  }
}

export function createSplitFlapBoard(options: { mini?: boolean } = {}): SplitFlapBoardController {
  const mini = Boolean(options.mini);
  const element = document.createElement("div");
  element.className = mini ? "flap-board is-mini" : "flap-board";
  if (!mini) element.dataset.testid = "clock-band";

  const rack = document.createElement("div");
  rack.className = "flap-rack";
  if (!mini) rack.dataset.testid = "clock-grid";
  element.appendChild(rack);

  let mode: "cells" | "today" | null = null;
  let unitKey = "";
  const bays = new Map<string, BayController>();

  function clearBays(): void {
    for (const bay of bays.values()) {
      for (const d of bay.digits) {
        if (d.timer !== null) window.clearTimeout(d.timer);
      }
    }
    bays.clear();
  }

  function applyDensityAttrs(cells: CountdownCell[], unit: CountdownConfig["unit"]): void {
    const totalDrums = cells.reduce((sum, c) => sum + c.formatted.length, 0);
    const maxBay = cells.reduce((m, c) => Math.max(m, c.formatted.length), 0);
    rack.dataset.drums = String(totalDrums);
    rack.classList.toggle("is-wide", (unit === "dhms" && totalDrums >= 9) || (unit === "wdhms" && totalDrums >= 10) || (unit === "d" && maxBay >= 3));
    rack.classList.toggle("is-xwide", (unit === "dhms" && totalDrums >= 10) || (unit === "wdhms" && totalDrums >= 11) || (unit === "d" && maxBay >= 4));
  }

  function update(reading: CountdownReading, config: CountdownConfig, animate: boolean): void {
    element.classList.toggle("is-concluded", reading.status === "concluded");
    element.classList.toggle("is-today", reading.status === "today");

    if (reading.status === "today") {
      if (mode !== "today") {
        clearBays();
        mode = "today";
        unitKey = config.unit;
        rack.className = "flap-rack is-today-rack";
        delete rack.dataset.drums;

        const slat = document.createElement("div");
        slat.className = "flap-today-slat";

        const topHalf = document.createElement("span");
        topHalf.className = "flap-half flap-today-top";
        topHalf.setAttribute("aria-hidden", "true");
        const topGlyph = document.createElement("span");
        topGlyph.className = "flap-today-glyph";
        topGlyph.textContent = "TODAY.";
        topHalf.appendChild(topGlyph);

        const bottomHalf = document.createElement("span");
        bottomHalf.className = "flap-half flap-today-bottom";
        bottomHalf.setAttribute("aria-hidden", "true");
        const bottomGlyph = document.createElement("span");
        bottomGlyph.className = "flap-today-glyph";
        bottomGlyph.textContent = "TODAY.";
        bottomHalf.appendChild(bottomGlyph);

        const seam = document.createElement("span");
        seam.className = "flap-seam";

        const wordSr = document.createElement("span");
        wordSr.className = "sr-only";
        wordSr.textContent = "Today.";
        if (!mini) wordSr.dataset.testid = "today-word";

        slat.append(wordSr, topHalf, bottomHalf, seam);
        rack.replaceChildren(slat);
      }
      return;
    }

    const layoutClass =
      config.unit === "wdhms" ? "flap-rack cols-5" : config.unit === "dhms" ? "flap-rack cols-4" : "flap-rack cols-1";

    if (mode !== "cells" || unitKey !== config.unit) {
      clearBays();
      mode = "cells";
      unitKey = config.unit;
      rack.className = layoutClass;
      rack.replaceChildren();

      for (const cell of reading.cells) {
        const accent = bayAccentFor(cell, reading, config);
        const bay = createBay(cell, accent, mini);
        bays.set(cell.key, bay);
        rack.appendChild(bay.root);
      }
      applyDensityAttrs(reading.cells, config.unit);
      return;
    }

    const pendingFlips: { ctrl: DigitController; next: string }[] = [];
    for (const cell of reading.cells) {
      const bay = bays.get(cell.key);
      if (bay) {
        updateBay(bay, cell, bayAccentFor(cell, reading, config), animate, pendingFlips);
      }
    }
    applyDensityAttrs(reading.cells, config.unit);

    // Trigger all queued 3D flips after a single shared layout flush (zero layout thrash in loops).
    if (pendingFlips.length > 0) {
      void rack.offsetWidth;
      for (const { ctrl, next } of pendingFlips) {
        ctrl.root.classList.add("is-flipping");
        ctrl.timer = window.setTimeout(() => {
          ctrl.bottomStatic.textContent = next;
          ctrl.topFall.textContent = next;
          ctrl.root.classList.remove("is-flipping");
          ctrl.timer = null;
        }, FLIP_DURATION_MS);
      }
    }
  }

  function destroy(): void {
    clearBays();
  }

  return { element, update, destroy };
}
