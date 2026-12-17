const SVG_NS = "http://www.w3.org/2000/svg";

function makeSvg(viewBox: string, paths: string[], className = "icon"): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", viewBox);
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "1.8");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("class", className);
  for (const d of paths) {
    const p = document.createElementNS(SVG_NS, "path");
    p.setAttribute("d", d);
    svg.appendChild(p);
  }
  return svg;
}

export const calendarIcon = () =>
  makeSvg("0 0 20 20", [
    "M4 5.5A1.5 1.5 0 0 1 5.5 4h9A1.5 1.5 0 0 1 16 5.5v9a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 4 14.5v-9Z",
    "M4 8.2h12",
    "M7.2 2.6v2.6",
    "M12.8 2.6v2.6",
  ]);

export const clockIcon = () =>
  makeSvg("0 0 20 20", [
    "M10 17a7 7 0 1 0 0-14 7 7 0 0 0 0 14Z",
    "M10 6.2V10l2.7 1.6",
  ]);

export const globeIcon = () =>
  makeSvg("0 0 20 20", [
    "M10 17a7 7 0 1 0 0-14 7 7 0 0 0 0 14Z",
    "M3.3 10h13.4",
    "M10 3a10.5 10.5 0 0 1 0 14",
    "M10 3a10.5 10.5 0 0 0 0 14",
  ]);

export const chevronDownIcon = () =>
  makeSvg("0 0 16 16", ["M4.2 6.2 8 10l3.8-3.8"], "icon icon-chevron");

export const chevronLeftIcon = () =>
  makeSvg("0 0 16 16", ["M9.8 4.2 6 8l3.8 3.8"], "icon");

export const chevronRightIcon = () =>
  makeSvg("0 0 16 16", ["M6.2 4.2 10 8l-3.8 3.8"], "icon");

export const chevronsLeftIcon = () =>
  makeSvg("0 0 16 16", ["M8.8 4.2 5 8l3.8 3.8", "M12.2 4.2 8.4 8l3.8 3.8"], "icon");

export const chevronsRightIcon = () =>
  makeSvg("0 0 16 16", ["M3.8 4.2 7.6 8l-3.8 3.8", "M7.2 4.2 11 8l-3.8 3.8"], "icon");

export const arrowLeftIcon = () =>
  makeSvg("0 0 18 18", ["M14.5 9H3.8", "M8.2 4.6 3.8 9l4.4 4.4"]);

export const searchIcon = () =>
  makeSvg("0 0 18 18", [
    "M8.2 13.8a5.6 5.6 0 1 0 0-11.2 5.6 5.6 0 0 0 0 11.2Z",
    "m15.2 15.2-3-3",
  ]);

export const copyIcon = () =>
  makeSvg("0 0 18 18", [
    "M6.5 6.5h7.8A1.2 1.2 0 0 1 15.5 7.7v7.1a1.2 1.2 0 0 1-1.2 1.2H6.5a1.2 1.2 0 0 1-1.2-1.2V7.7a1.2 1.2 0 0 1 1.2-1.2Z",
    "M3.7 11.5H3.2A1.2 1.2 0 0 1 2 10.3V3.2A1.2 1.2 0 0 1 3.2 2h7.1a1.2 1.2 0 0 1 1.2 1.2v.6",
  ]);

export const fullscreenIcon = () =>
  makeSvg("0 0 18 18", [
    "M3 6.6V3h3.6",
    "M15 6.6V3h-3.6",
    "M3 11.4V15h3.6",
    "M15 11.4V15h-3.6",
  ]);

export const editIcon = () =>
  makeSvg("0 0 18 18", [
    "M12.4 2.9a1.8 1.8 0 0 1 2.6 2.6L6.4 14.1 3 15l.9-3.4 8.5-8.7Z",
  ]);

export const plusIcon = () =>
  makeSvg("0 0 18 18", [
    "M9 3.6v10.8",
    "M3.6 9h10.8",
  ]);
