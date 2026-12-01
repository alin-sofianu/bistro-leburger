export function Icon({ name, size = 20 }) {
  const paths = {
    phone: <path d="M7 3H4a1 1 0 0 0-1 1c0 9.4 7.6 17 17 17a1 1 0 0 0 1-1v-3l-5-2-2 2a14 14 0 0 1-7-7l2-2-2-5Z" />,
    pin: <><path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="2.5" /></>,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    search: <><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 5 5" /></>,
    close: <path d="m6 6 12 12M6 18 18 6" />,
    bag: <><path d="M5 7h14l1 14H4L5 7Z" /><path d="M8 8V6a4 4 0 0 1 8 0v2" /></>,
    pause: <path d="M8 5v14M16 5v14" />,
    play: <path d="m8 5 11 7-11 7V5Z" />,
    chevron: <path d="m8 5 7 7-7 7" />,
    asterisk: <path d="M12 2v20M2 12h20M5 5l14 14M5 19 19 5" />,
  }
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>
}

export function BurgerMark() {
  return <svg viewBox="0 0 64 64" fill="none" aria-hidden="true"><path d="M12 29c1-11 8-18 20-18s19 7 20 18H12Z" stroke="currentColor" strokeWidth="2"/><path d="m12 36 8 4 8-4 8 4 8-4 8 4M12 46h40c0 5-4 8-9 8H21c-5 0-9-3-9-8Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"/><path d="m24 21 1-2m9 4 1-2m7 1 1-2" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg>
}

