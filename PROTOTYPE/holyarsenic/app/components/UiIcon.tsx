const paths = {
  server: "M4 4h16v6H4zM4 14h16v6H4zM8 7h.01M8 17h.01m4-10h4m-4 10h4",
  key: "M15 13a5 5 0 1 0-4-4L3 17v4h4v-3h3v-3l3-3m4-5h.01",
  activity: "M3 12h4l3-7 4 14 3-7h4",
  chip: "M6 6h12v12H6zM9 9h6v6H9zM9 3v3m6-3v3M9 18v3m6-3v3M3 9h3m-3 6h3m12-6h3m-3 6h3",
  memory: "M3 7h18v10H3zM7 10v4m5-4v4m5-4v4M6 17v3m6-3v3m6-3v3",
  disk: "M5 4h14l3 12v4H2v-4L5 4zm-3 12h20m-4 2h.01",
  search: "M16 16l4 4m-2-9a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z",
  refresh: "M20 7v5h-5M4 17v-5h5m-4-3a8 8 0 0 1 13-3l2 2M4 16l2 2a8 8 0 0 0 13-3",
  plus: "M12 5v14M5 12h14",
  menu: "M4 6h16M4 12h16M4 18h16",
  close: "m6 6 12 12M18 6 6 18",
  exit: "M10 4H5v16h5m5-12 4 4-4 4m4-4H9",
  chevron: "m10 6 6 6-6 6",
  arrow: "M4 12h15m-6-6 6 6-6 6",
  user: "M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21v-2a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2",
  stop: "M6 6h12v12H6z",
  clock: "M12 7v5l3 2m6-2a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z",
  check: "m5 12 4 4L19 6",
  warning: "M12 9v4m0 3h.01M3 19l9-15 9 15H3Z",
  signal: "M4 20h16M6 16v-2m6 2V9m6 7V4",
  flask: "M9 3h6m-5 0v7l-5 8a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-8V3M8 15h8",
  sun: "M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z",
  moon: "M20.9 13.5A9 9 0 0 1 10.5 3.1 9 9 0 1 0 20.9 13.5Z",
};

export type IconName = keyof typeof paths;

export function UiIcon({ name }: { name: IconName }) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="shrink-0"
    >
      <path d={paths[name]} />
    </svg>
  );
}
