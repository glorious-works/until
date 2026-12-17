import { makeSignalIcon } from "@glorious-works/signal-ui/icons";

export const arrowLeftIcon = () =>
  makeSignalIcon("0 0 18 18", ["M14.5 9H3.8", "M8.2 4.6 3.8 9l4.4 4.4"], "icon");

export const copyIcon = () =>
  makeSignalIcon(
    "0 0 18 18",
    [
      "M6.5 6.5h7.8A1.2 1.2 0 0 1 15.5 7.7v7.1a1.2 1.2 0 0 1-1.2 1.2H6.5a1.2 1.2 0 0 1-1.2-1.2V7.7a1.2 1.2 0 0 1 1.2-1.2Z",
      "M3.7 11.5H3.2A1.2 1.2 0 0 1 2 10.3V3.2A1.2 1.2 0 0 1 3.2 2h7.1a1.2 1.2 0 0 1 1.2 1.2v.6",
    ],
    "icon",
  );

export const fullscreenIcon = () =>
  makeSignalIcon(
    "0 0 18 18",
    ["M3 6.6V3h3.6", "M15 6.6V3h-3.6", "M3 11.4V15h3.6", "M15 11.4V15h-3.6"],
    "icon",
  );

export const editIcon = () =>
  makeSignalIcon("0 0 18 18", ["M12.4 2.9a1.8 1.8 0 0 1 2.6 2.6L6.4 14.1 3 15l.9-3.4 8.5-8.7Z"], "icon");

export const plusIcon = () =>
  makeSignalIcon("0 0 18 18", ["M9 3.6v10.8", "M3.6 9h10.8"], "icon");
