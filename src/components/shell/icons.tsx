const base = "h-[18px] w-[18px] flex-none fill-none stroke-current [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:1.8]";

const Icon = ({ children }: { children: React.ReactNode }) => (
  <svg viewBox="0 0 24 24" className={base} aria-hidden="true">{children}</svg>
);

export const IconOverview = () => (
  <Icon><rect x="3" y="3" width="7" height="9" rx="1.5" /><rect x="14" y="3" width="7" height="5" rx="1.5" /><rect x="14" y="12" width="7" height="9" rx="1.5" /><rect x="3" y="16" width="7" height="5" rx="1.5" /></Icon>
);
export const IconQueue = () => <Icon><path d="M4 6h16M4 12h16M4 18h10" /></Icon>;
export const IconQuotation = () => (
  <Icon><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" /><path d="M14 3v6h6M8 13h8M8 17h5" /></Icon>
);
export const IconPerformance = () => <Icon><path d="M3 20h18" /><path d="M6 16V9M11 16V5M16 16v-4M21 16V8" /></Icon>;
export const IconTruck = () => (
  <Icon><path d="M3 6h11v10H3zM14 10h4l3 3v3h-7" /><circle cx="7" cy="18" r="2" /><circle cx="17" cy="18" r="2" /></Icon>
);
export const IconCustomers = () => (
  <Icon><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18.5 14.5A6.5 6.5 0 0 1 21.5 20" /></Icon>
);
export const IconProduct = () => (
  <Icon><path d="M12 3 3 7.5v9L12 21l9-4.5v-9z" /><path d="M3 7.5 12 12l9-4.5M12 12v9" /></Icon>
);
export const IconTag = () => (
  <Icon><path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9z" /><circle cx="7.5" cy="7.5" r="1.5" /></Icon>
);
export const IconLogout = () => <Icon><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" /></Icon>;
export const IconInbox = () => (
  <Icon><path d="M22 12h-6l-2 3h-4l-2-3H2" /><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z" /></Icon>
);
export const IconReceipt = () => (
  <Icon><path d="M4 2v20l3-2 3 2 3-2 3 2 3-2 1 .67V2l-1 .67L16 2l-3 2-3-2-3 2-3-2Z" /><path d="M8 8h8M8 12h8M8 16h5" /></Icon>
);
export const IconUserPlus = () => (
  <Icon><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M19 8v6M22 11h-6" /></Icon>
);
export const IconCard = () => (
  <Icon><rect x="2" y="5" width="20" height="14" rx="2" /><path d="M2 10h20M6 15h4" /></Icon>
);
export const IconSearch = () => <Icon><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></Icon>;
export const IconPlus = () => <Icon><path d="M12 5v14M5 12h14" /></Icon>;
export const IconMenu = () => <Icon><path d="M4 6h16M4 12h16M4 18h16" /></Icon>;
export const IconClose = () => <Icon><path d="M6 6l12 12M18 6 6 18" /></Icon>;
export const IconUser = () => <Icon><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></Icon>;
/** Chevron kecil untuk tombol dropdown. */
export const Chevron = ({ open = false }: { open?: boolean }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className={`h-3.5 w-3.5 flex-none fill-none stroke-current [stroke-width:2.2] transition-transform ${open ? "rotate-180" : ""}`}>
    <path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
export const IconBell = () => (
  <Icon><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" /></Icon>
);
export const IconFolder = () => (
  <Icon><path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13c0 1.1.9 2 2 2Z" /></Icon>
);
/** Ikon panel samping; `side` = sisi panel yang diciutkan / dibuka. */
export const IconPanel = ({ side }: { side: "left" | "right" }) => (
  <Icon>
    <rect x="3" y="3" width="18" height="18" rx="2" />
    <path d={side === "left" ? "M9 3v18" : "M15 3v18"} />
  </Icon>
);
export const IconRefresh = () => <Icon><path d="M21 12a9 9 0 1 1-2.64-6.36L21 8" /><path d="M21 3v5h-5" /></Icon>;
export const IconFirst = () => <Icon><path d="M6 5v14M18 6l-7 6 7 6" /></Icon>;
export const IconPrev = () => <Icon><path d="m15 6-6 6 6 6" /></Icon>;
export const IconNext = () => <Icon><path d="m9 6 6 6-6 6" /></Icon>;
export const IconLast = () => <Icon><path d="M18 5v14M6 6l7 6-7 6" /></Icon>;
export const IconPrint = () => (
  <Icon><path d="M6 9V3h12v6" /><rect x="3" y="9" width="18" height="8" rx="2" /><path d="M6 14h12v7H6z" /></Icon>
);
export const IconLink = () => (
  <Icon><path d="M10 13a5 5 0 0 0 7.07 0l3-3a5 5 0 0 0-7.07-7.07l-1.5 1.5" /><path d="M14 11a5 5 0 0 0-7.07 0l-3 3a5 5 0 0 0 7.07 7.07l1.5-1.5" /></Icon>
);
export const IconFilter = () => <Icon><path d="M3 5h18l-7 8v6l-4 2v-8z" /></Icon>;
export const IconHelp = () => (
  <Icon><circle cx="12" cy="12" r="9" /><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6M12 17h.01" /></Icon>
);
