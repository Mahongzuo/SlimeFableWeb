/**
 * Hand-inked watercolor SVG icon library for Direction A (Watercolor Field Journal).
 * Replaces OS-rendered color emojis across Dewdrop Harbor UI with cohesive
 * warm sepia dip-pen linework + soft offset watercolor wash fills.
 */

const INK = '#3a2e25';

const ICON_BODY = {
  shell: `<path d="M12.6 19.6C8.2 19.6 4.4 16.4 4.2 12c-.2-4.6 3.5-8 8.3-8s8.3 3.4 8.1 8c-.2 4.4-4 7.6-8 7.6z" fill="#e9d8d2" opacity=".72"/>
    <path d="M12 19.5c-4.4 0-8.1-3-8.3-7.4-.2-4.4 3.4-7.8 8.3-7.8s8.5 3.4 8.3 7.8c-.2 4.4-3.9 7.4-8.3 7.4z" fill="none" stroke="${INK}" stroke-width="1.65" stroke-linejoin="round"/>
    <path d="M12 19.2L7.5 7.4M12 19.2l4.5-11.8M12 19.2V5.3M12 19.2L5 11.4M12 19.2l7-7.8" stroke="${INK}" stroke-width="1.15" stroke-linecap="round" opacity=".75"/>
    <path d="M9.5 19.8h5" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"/>`,

  book: `<path d="M4.8 6.4c3.2-.8 5.9-.2 7.5 1.3 1.7-1.5 4.4-2.1 7.6-1.3v12.2c-3.1-.7-5.8 0-7.6 1.4-1.7-1.4-4.3-2.1-7.5-1.4z" fill="#eedbb4" opacity=".82"/>
    <path d="M4 5.8c3.1-.9 6-.2 8 1.4 2-1.6 4.9-2.3 8-1.4v12.4c-3.1-.8-6-.1-8 1.5-2-1.6-4.9-2.3-8-1.5z" fill="none" stroke="${INK}" stroke-width="1.65" stroke-linejoin="round"/>
    <path d="M12 7.2v12.4M6.8 9.7h2.8M6.8 12.8h2.6M14.6 9.7h2.8M14.6 12.8h2.5" stroke="${INK}" stroke-width="1.2" stroke-linecap="round"/>`,

  journal: `<rect x="5.6" y="4.2" width="13.4" height="16.4" rx="2.2" fill="#e5d5b5" opacity=".82"/>
    <path d="M6.4 3.8h11.6a1.8 1.8 0 0 1 1.8 1.8v13.2a1.8 1.8 0 0 1-1.8 1.8H6.4a1.6 1.6 0 0 1-1.6-1.6V5.4a1.6 1.6 0 0 1 1.6-1.6z" fill="none" stroke="${INK}" stroke-width="1.65"/>
    <path d="M8.5 3.8v16.8M11.2 9h5.4M11.2 12.5h4.6" stroke="${INK}" stroke-width="1.3" stroke-linecap="round"/>
    <path d="M14.8 3.8v4.3l1.4-1.1 1.4 1.1V3.8" fill="#c95b42" stroke="${INK}" stroke-width="1.1"/>`,

  map: `<path d="M4.2 6.8l5-1.8 5.8 2 5.2-1.8v12.4l-5.2 1.8-5.8-2-5 1.8z" fill="#cde4d8" opacity=".78"/>
    <path d="M3.8 6.4l5.2-1.8 5.8 2 5.4-1.8v12.4l-5.4 1.8-5.8-2-5.2 1.8z" fill="none" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="M9 4.8v12.4M14.8 6.8v12.4M6.4 11.2q2.6-1.6 4.4.4t4.2-.2" stroke="${INK}" stroke-width="1.15" stroke-linecap="round" stroke-dasharray="2.2 2"/>`,

  compass: `<circle cx="12.5" cy="12.4" r="8.2" fill="#efdca8" opacity=".72"/>
    <circle cx="12" cy="12" r="8.3" fill="none" stroke="${INK}" stroke-width="1.65"/>
    <path d="M15.8 8.2l-2.3 5.3-5.3 2.3 2.3-5.3z" fill="#c8553d" opacity=".82" stroke="${INK}" stroke-width="1.35" stroke-linejoin="round"/>
    <circle cx="12" cy="12" r="1.2" fill="${INK}"/>`,

  gear: `<circle cx="12.4" cy="12.4" r="6.4" fill="#d9cbb3" opacity=".75"/>
    <path d="M12 3.8l1.2 2.1a6.4 6.4 0 0 1 2 .8l2.2-.8 1.5 1.5-.8 2.2c.3.6.6 1.3.8 2l2.1 1.2v2.1l-2.1 1.2a6.4 6.4 0 0 1-.8 2l.8 2.2-1.5 1.5-2.2-.8a6.4 6.4 0 0 1-2 .8L12 20.8l-1.2-2.1a6.4 6.4 0 0 1-2-.8l-2.2.8-1.5-1.5.8-2.2a6.4 6.4 0 0 1-.8-2L3 11.8V9.7l2.1-1.2a6.4 6.4 0 0 1 .8-2l-.8-2.2 1.5-1.5 2.2.8a6.4 6.4 0 0 1 2-.8z"
      fill="none" stroke="${INK}" stroke-width="1.45" stroke-linejoin="round"/>
    <circle cx="12" cy="12" r="2.9" fill="#f8f1e1" stroke="${INK}" stroke-width="1.5"/>`,

  help: `<circle cx="12.4" cy="12.4" r="8.4" fill="#dcece6" opacity=".8"/>
    <circle cx="12" cy="12" r="8.4" fill="none" stroke="${INK}" stroke-width="1.65"/>
    <path d="M9.6 9.5a2.6 2.6 0 0 1 5 .8c0 1.7-2.6 2-2.6 3.5" fill="none" stroke="${INK}" stroke-width="1.75" stroke-linecap="round"/>
    <circle cx="12" cy="16.8" r="1.05" fill="${INK}"/>`,

  eye: `<path d="M3.2 12.2C5.5 8 8.6 6.4 12.2 6.4c3.6 0 6.7 1.6 8.8 5.8-2.1 4.1-5.2 5.8-8.8 5.8-3.6 0-6.7-1.7-9-5.8z" fill="#d7ebe4" opacity=".72"/>
    <path d="M2.8 12C5.2 7.8 8.3 6.2 12 6.2s6.8 1.6 9.2 5.8c-2.4 4.2-5.5 5.8-9.2 5.8S5.2 16.2 2.8 12z" fill="none" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/>
    <circle cx="12" cy="12" r="2.8" fill="#4e968e" stroke="${INK}" stroke-width="1.5"/>`,

  menu: `<rect x="4.5" y="5.2" width="15.5" height="14.2" rx="2.5" fill="#f0e4c8" opacity=".72"/>
    <path d="M5.5 7.6h13M5.5 12h13M5.5 16.4h9.5" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"/>`,

  home: `<path d="M5.4 11.4L12.4 5.2l7 6.2v8.2H5.4z" fill="#eed6b6" opacity=".82"/>
    <path d="M3.6 11.5L12 4.2l8.4 7.3" fill="none" stroke="#c8553d" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M5.8 10.6v8.8h12.4v-8.8" fill="none" stroke="${INK}" stroke-width="1.65" stroke-linejoin="round"/>
    <path d="M10.2 19.4v-5.2h3.6v5.2" fill="#8bb9ae" stroke="${INK}" stroke-width="1.45" stroke-linejoin="round"/>`,

  people: `<circle cx="12.4" cy="8.4" r="3.6" fill="#eed3b8" opacity=".88"/>
    <path d="M5.6 19.6c.8-3.6 3.5-5.6 6.8-5.6s6 2 6.8 5.6z" fill="#89b8b0" opacity=".72"/>
    <circle cx="12" cy="8" r="3.5" fill="none" stroke="${INK}" stroke-width="1.6"/>
    <path d="M5.2 19.6c.8-3.7 3.6-5.7 6.8-5.7s6 2 6.8 5.7" fill="none" stroke="${INK}" stroke-width="1.65" stroke-linecap="round"/>`,

  museum: `<path d="M4.2 9.2L12.3 4.4l8 4.8z" fill="#dfcaa0" opacity=".85"/>
    <path d="M3.6 9.2L12 4.1l8.4 5.1zM4.4 19.4h15.2M6.8 9.4v9.6M10.3 9.4v9.6M13.7 9.4v9.6M17.2 9.4v9.6" fill="none" stroke="${INK}" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round"/>`,

  ranch: `<path d="M8.5 14.2c0-3.2 2.4-5.2 5.4-5.2 2.8 0 4.8 1.9 4.8 4.9v5.4h-10.2z" fill="#e5c195" opacity=".78"/>
    <path d="M7.5 11.2c-1.8-.3-2.9-1.5-3.1-3.3M8.8 10.2c-.3-1.8.4-3.3 1.8-4.2M15.4 10.2c.3-1.8-.4-3.3-1.8-4.2" fill="none" stroke="${INK}" stroke-width="1.45" stroke-linecap="round"/>
    <path d="M8.2 12.2c0-2.5 1.8-4.1 4.1-4.1s4.1 1.6 4.1 4.1c0 2.7-1.6 4.7-4.1 4.7s-4.1-2-4.1-4.7z" fill="#f1d7b4" stroke="${INK}" stroke-width="1.55"/>
    <circle cx="10.8" cy="11.8" r=".9" fill="${INK}"/><circle cx="13.8" cy="11.8" r=".9" fill="${INK}"/>
    <path d="M11.6 14.3h1.4" stroke="${INK}" stroke-width="1.3" stroke-linecap="round"/>`,

  artisan: `<path d="M5.5 13.8h13.5v4.5c0 1.4-1.2 2.2-2.8 2.2H8.3c-1.6 0-2.8-.8-2.8-2.2z" fill="#d8b993" opacity=".82"/>
    <path d="M5.2 13.4h13.6v4.4a2.4 2.4 0 0 1-2.4 2.4H7.6a2.4 2.4 0 0 1-2.4-2.4z" fill="none" stroke="${INK}" stroke-width="1.6"/>
    <path d="M9.4 10.2c0-1.6 1.6-1.8 1.6-3.4M14.2 10.2c0-1.6 1.6-1.8 1.6-3.4" fill="none" stroke="#6aa59c" stroke-width="1.4" stroke-linecap="round"/>
    <path d="M18.8 14.6h1.5a1.5 1.5 0 0 1 0 3h-1.5" fill="none" stroke="${INK}" stroke-width="1.45"/>`,

  fish: `<path d="M5.8 12.4c2.4-3.6 6.4-4.8 10.6-3.4 1.6.5 2.9 1.6 3.9 3.4-1 1.8-2.3 2.9-3.9 3.4-4.2 1.4-8.2.2-10.6-3.4z" fill="#90c5be" opacity=".78"/>
    <path d="M6.2 12c2.5-3.6 6.6-4.7 10.5-3.2 1.5.6 2.8 1.6 3.7 3.2-.9 1.6-2.2 2.6-3.7 3.2-3.9 1.5-8 .4-10.5-3.2z" fill="none" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="M6.2 12L3.2 8.8v6.4z" fill="#77b3ab" stroke="${INK}" stroke-width="1.45" stroke-linejoin="round"/>
    <circle cx="15.8" cy="11.2" r="1.1" fill="${INK}"/>`,

  ecology: `<path d="M6.2 17.5C6.2 10.6 11.2 5.4 18.6 5.2c-.2 7.4-5.4 12.3-12.4 12.3z" fill="#a2c997" opacity=".78"/>
    <path d="M5.8 17.8C5.8 10.5 11.1 5 18.8 4.8c-.2 7.7-5.7 13-13 13z" fill="none" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="M5.2 18.6L14.5 9.3M10.2 13.6V9.8M11.6 12.2h3.6" stroke="${INK}" stroke-width="1.25" stroke-linecap="round"/>`,

  codex: `<rect x="4.8" y="4.5" width="14.8" height="15.6" rx="2" fill="#e8d8b7" opacity=".8"/>
    <path d="M5.2 4.2h13.6a1.4 1.4 0 0 1 1.4 1.4v12.8a1.4 1.4 0 0 1-1.4 1.4H5.2a1.4 1.4 0 0 1-1.4-1.4V5.6a1.4 1.4 0 0 1 1.4-1.4z" fill="none" stroke="${INK}" stroke-width="1.6"/>
    <path d="M12 7.4l1.3 2.7 3 .4-2.2 2.1.5 3-2.6-1.4-2.6 1.4.5-3-2.2-2.1 3-.4z" fill="#e5b856" stroke="${INK}" stroke-width="1.25" stroke-linejoin="round"/>`,

  boat: `<path d="M12 5.4l5.4 8.2H12z" fill="#f7f0df" stroke="${INK}" stroke-width="1.45" stroke-linejoin="round"/>
    <path d="M11.2 7.4L7.2 13.6h4z" fill="#e8b89b" opacity=".82" stroke="${INK}" stroke-width="1.35" stroke-linejoin="round"/>
    <path d="M4.6 15.8h14.8l-1.9 3.4H6.5z" fill="#c9855a" opacity=".85" stroke="${INK}" stroke-width="1.55" stroke-linejoin="round"/>
    <path d="M3.5 20.5q4.2-1.4 8.5 0t8.5 0" fill="none" stroke="#4e968e" stroke-width="1.5" stroke-linecap="round"/>`,

  firefly: `<rect x="7.4" y="8.2" width="9.6" height="11.2" rx="3.4" fill="#f7e39c" opacity=".78"/>
    <path d="M8.8 5.2h6.4v2.6H8.8z" fill="#c99c68" stroke="${INK}" stroke-width="1.4" stroke-linejoin="round"/>
    <rect x="7" y="7.8" width="10" height="11.8" rx="3.5" fill="none" stroke="${INK}" stroke-width="1.6"/>
    <circle cx="12" cy="13.8" r="2.2" fill="#f4c74e"/>
    <path d="M12 10.6v1M12 16.5v1M9.2 13.8h1M13.8 13.8h1" stroke="${INK}" stroke-width="1.15" stroke-linecap="round"/>`,

  teacup: `<path d="M5.4 11.8h11.2v4.6a4.8 4.8 0 0 1-4.8 4.8h-1.6a4.8 4.8 0 0 1-4.8-4.8z" fill="#b7d8ce" opacity=".82"/>
    <path d="M5 11.4h11.6v4.6a4.8 4.8 0 0 1-4.8 4.8H9.8A4.8 4.8 0 0 1 5 16z" fill="none" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="M16.6 12.6h1.9a2 2 0 0 1 0 4h-1.9" fill="none" stroke="${INK}" stroke-width="1.5"/>
    <path d="M8.8 8.6q-.8-1.4.4-2.8M12.2 8.4q-.8-1.4.4-2.8" fill="none" stroke="${INK}" stroke-width="1.25" stroke-linecap="round" opacity=".7"/>`,

  paw: `<ellipse cx="12.3" cy="15.4" rx="4.2" ry="3.3" fill="#deb796" stroke="${INK}" stroke-width="1.5"/>
    <circle cx="7.4" cy="10.4" r="1.8" fill="#deb796" stroke="${INK}" stroke-width="1.35"/>
    <circle cx="10.6" cy="8.2" r="1.9" fill="#deb796" stroke="${INK}" stroke-width="1.35"/>
    <circle cx="14.4" cy="8.2" r="1.9" fill="#deb796" stroke="${INK}" stroke-width="1.35"/>
    <circle cx="17.4" cy="10.6" r="1.7" fill="#deb796" stroke="${INK}" stroke-width="1.35"/>`,

  sport: `<circle cx="12.4" cy="12.4" r="7.8" fill="#cde4a7" opacity=".82"/>
    <circle cx="12" cy="12" r="7.8" fill="none" stroke="${INK}" stroke-width="1.6"/>
    <path d="M6.4 7.2c2.8 2.6 2.8 7 0 9.6M17.6 7.2c-2.8 2.6-2.8 7 0 9.6" fill="none" stroke="#fffbf0" stroke-width="1.6" stroke-linecap="round"/>
    <path d="M6.4 7.2c2.8 2.6 2.8 7 0 9.6M17.6 7.2c-2.8 2.6-2.8 7 0 9.6" fill="none" stroke="${INK}" stroke-width="1" stroke-linecap="round" opacity=".55"/>`,

  sprout: `<path d="M12.4 13.2c0-4.2 3-6.8 6.8-6.8 0 3.8-2.6 6.8-6.8 6.8z" fill="#9bc98d" opacity=".85" stroke="${INK}" stroke-width="1.45" stroke-linejoin="round"/>
    <path d="M11.6 15c0-3.4-2.4-5.4-5.6-5.4 0 3.2 2.2 5.4 5.6 5.4z" fill="#b6d8a6" opacity=".85" stroke="${INK}" stroke-width="1.45" stroke-linejoin="round"/>
    <path d="M12 19.6v-7.4M7.8 19.8h8.4" stroke="${INK}" stroke-width="1.6" stroke-linecap="round"/>`,

  star: `<path d="M12.4 4.4l2.1 5.3 5.6.5-4.3 3.7 1.3 5.5-4.7-3-4.7 3 1.3-5.5-4.3-3.7 5.6-.5z" fill="#f1c75a" opacity=".84"/>
    <path d="M12 4l2.2 5.3 5.7.5-4.4 3.7 1.3 5.6-4.8-3-4.8 3 1.3-5.6L4.1 9.8l5.7-.5z" fill="none" stroke="${INK}" stroke-width="1.5" stroke-linejoin="round"/>`,

  gift: `<path d="M6.8 11.4c-.9 2.6-1.2 6.8 1.4 8.2h8c2.6-1.4 2.3-5.6 1.4-8.2l-1.6-2H8.4z" fill="#dfbe8a" opacity=".85" stroke="${INK}" stroke-width="1.55" stroke-linejoin="round"/>
    <path d="M8.8 9.2L7.5 5.4h9L15.2 9.2" fill="#e8cfa0" stroke="${INK}" stroke-width="1.5" stroke-linejoin="round"/>
    <path d="M8.2 9.4h7.6M12 9.4l2.2 2.2" stroke="#b84832" stroke-width="1.7" stroke-linecap="round"/>`,

  seal: `<path d="M12.3 4.2c1.4-.4 2.8.8 4.1 1.4 1.3.7 2.8 1.5 3.1 2.9.3 1.4-.3 2.9-.2 4.3.1 1.4.8 2.9.1 4.2-.7 1.3-2.3 1.7-3.6 2.3-1.3.6-2.5 1.5-3.9 1.4-1.4-.1-2.6-1-3.9-1.6-1.3-.6-2.9-1-3.5-2.3-.6-1.3.1-2.8.2-4.2.1-1.4-.5-2.9-.1-4.3.4-1.4 1.9-2.1 3.2-2.8 1.3-.7 2.6-1.7 4.5-1.3z" fill="#c64d36" opacity=".88" stroke="#531e14" stroke-width="1.5"/>
    <circle cx="12" cy="12.2" r="4.8" fill="none" stroke="#f8d8cb" stroke-width="1.2" opacity=".8"/>
    <path d="M9.6 12.2l1.6 1.7 3.4-3.4" fill="none" stroke="#fff9ef" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"/>`,

  scroll: `<path d="M6.4 5.2h11.6a1.8 1.8 0 0 1 1.8 1.8v10.6a1.8 1.8 0 0 1-1.8 1.8H6.4a1.8 1.8 0 0 1-1.8-1.8V7a1.8 1.8 0 0 1 1.8-1.8z" fill="#f0e2c3" opacity=".86" stroke="${INK}" stroke-width="1.55"/>
    <path d="M8.4 9.5h7.2M8.4 12.8h7.2M8.4 16h4.4" stroke="${INK}" stroke-width="1.3" stroke-linecap="round"/>`,

  save: `<path d="M5.4 5h10.8l3 3v11a1.4 1.4 0 0 1-1.4 1.4H5.4A1.4 1.4 0 0 1 4 19V6.4A1.4 1.4 0 0 1 5.4 5z" fill="#c8ddd7" opacity=".82" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="M7.6 5v5h7.4V5M7.8 20.4v-6.2h8.4v6.2" fill="#f9f2e3" stroke="${INK}" stroke-width="1.35" stroke-linejoin="round"/>`,

  download: `<path d="M12 4.5v10.2M8.2 11.4L12 15.2l3.8-3.8" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M5 17.4v1.8h14v-1.8" fill="none" stroke="#3f8f8a" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>`,

  upload: `<path d="M12 15.4V5.2M8.2 8.6L12 4.8l3.8 3.8" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M5 17.4v1.8h14v-1.8" fill="none" stroke="#c8553d" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>`,

  rewind: `<path d="M6.4 8.8A7.2 7.2 0 1 1 5.6 15" fill="none" stroke="${INK}" stroke-width="1.75" stroke-linecap="round"/>
    <path d="M5.6 5.2v4.4H10" fill="none" stroke="#4e968e" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"/>`,

  trash: `<path d="M6.4 7.6h11.2l-.9 11.6a1.5 1.5 0 0 1-1.5 1.4H8.8a1.5 1.5 0 0 1-1.5-1.4z" fill="#e6c3b8" opacity=".72" stroke="${INK}" stroke-width="1.55" stroke-linejoin="round"/>
    <path d="M4.8 7.6h14.4M9.4 7.4V5.2h5.2v2.2M10.2 11v6M13.8 11v6" stroke="${INK}" stroke-width="1.45" stroke-linecap="round"/>`,

  build: `<path d="M4.8 19.2L19.2 4.8v14.4z" fill="#e9d39f" opacity=".82" stroke="${INK}" stroke-width="1.55" stroke-linejoin="round"/>
    <path d="M10.4 16.4h6v-6z" fill="#f8f1e1" stroke="${INK}" stroke-width="1.2" stroke-linejoin="round"/>`,

  voxel: `<path d="M12 4.2l7.2 4v7.6L12 19.8l-7.2-4V8.2z" fill="#deb98d" opacity=".82" stroke="${INK}" stroke-width="1.55" stroke-linejoin="round"/>
    <path d="M12 12l7.2-3.8M12 12L4.8 8.2M12 12v7.8" stroke="${INK}" stroke-width="1.35" stroke-linecap="round"/>`,

  furniture: `<path d="M7.2 5.4h9.6v6.2H7.2z" fill="#d9b28a" opacity=".8" stroke="${INK}" stroke-width="1.5" stroke-linejoin="round"/>
    <path d="M6.2 11.6h11.6v2.6H6.2zM7.6 14.2v5.4M16.4 14.2v5.4" fill="#c7996e" stroke="${INK}" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round"/>`,

  snapshot: `<rect x="4.6" y="5.6" width="15.2" height="13.2" rx="1.8" fill="#dcebe5" opacity=".78" stroke="${INK}" stroke-width="1.55"/>
    <path d="M5.6 16.4l4-4.2 3.2 2.8 2.4-2.2 3.4 3.6" fill="none" stroke="${INK}" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="9.2" cy="9.4" r="1.4" fill="#e8ba55" stroke="${INK}" stroke-width="1"/>`,

  tree: `<circle cx="12.2" cy="9.6" r="5.4" fill="#94c28d" opacity=".85" stroke="${INK}" stroke-width="1.55"/>
    <path d="M12 14.8v5M8.8 19.8h6.4" stroke="${INK}" stroke-width="1.75" stroke-linecap="round"/>`,

  lock: `<rect x="6.4" y="10.8" width="11.2" height="8.8" rx="2" fill="#e2c282" opacity=".85" stroke="${INK}" stroke-width="1.55"/>
    <path d="M8.8 10.8V8.2a3.2 3.2 0 0 1 6.4 0v2.6" fill="none" stroke="${INK}" stroke-width="1.6" stroke-linecap="round"/>
    <circle cx="12" cy="15" r="1.2" fill="${INK}"/>`,

  warn: `<path d="M12 4.6l8.2 14.6H3.8z" fill="#f3d284" opacity=".85" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="M12 9.6v4.6" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"/>
    <circle cx="12" cy="16.8" r="1" fill="${INK}"/>`,

  check: `<path d="M5.2 12.6l4.6 4.6 9-9.8" fill="none" stroke="#2c6b66" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/>`,

  sparkle: `<path d="M12 3.6l1.7 5.8 5.9 1.8-5.9 1.8L12 18.8l-1.7-5.8-5.9-1.8 5.9-1.8z" fill="#f0c85e" opacity=".85" stroke="${INK}" stroke-width="1.4" stroke-linejoin="round"/>`,

  heart: `<path d="M12.2 19.2S4.8 14.6 4.8 9.4A4.1 4.1 0 0 1 12 6.8a4.1 4.1 0 0 1 7.2 2.6c0 5.2-7 9.8-7 9.8z" fill="#d96b56" opacity=".82" stroke="${INK}" stroke-width="1.55" stroke-linejoin="round"/>`,

  wave: `<path d="M3.4 14.2c2.2-2.6 4.8-2.6 7 0s4.8 2.6 7 0c1.2-1.4 2.4-2 3.4-1.8" fill="none" stroke="#3f8f8a" stroke-width="2.1" stroke-linecap="round"/>
    <path d="M3.4 18.2c2.2-2 4.8-2 7 0s4.8 2 7 0c1.2-1.1 2.4-1.5 3.4-1.4" fill="none" stroke="${INK}" stroke-width="1.35" stroke-linecap="round" opacity=".65"/>
    <path d="M6.4 9.6c2.2-2.4 5.4-2.8 7.8-.6" fill="none" stroke="#7cbeb6" stroke-width="1.8" stroke-linecap="round"/>`,

  weather: `<circle cx="9.6" cy="9.4" r="3.4" fill="#f2c456" stroke="${INK}" stroke-width="1.4"/>
    <path d="M8.6 17.8h8.2a3.2 3.2 0 0 0 .4-6.4 4.4 4.4 0 0 0-8.4-1 2.8 2.8 0 0 0-.2 7.4z" fill="#e6efe9" stroke="${INK}" stroke-width="1.5" stroke-linejoin="round"/>`,

  rod: `<path d="M5 19.4C8.4 12.2 13 6.2 18.4 4.8" fill="none" stroke="${INK}" stroke-width="1.75" stroke-linecap="round"/>
    <path d="M18.4 4.8v9.8a2.2 2.2 0 0 1-4.4 0" fill="none" stroke="#4e968e" stroke-width="1.4" stroke-linecap="round"/>`,

  bait: `<circle cx="12.2" cy="13.4" r="5.2" fill="#e4b78b" opacity=".82" stroke="${INK}" stroke-width="1.5"/>
    <path d="M9.6 8.4h5.2M10.4 13.4q1.8-1.6 3.6 0" stroke="${INK}" stroke-width="1.4" stroke-linecap="round"/>`,

  keyboard: `<rect x="3.8" y="6.8" width="16.4" height="10.8" rx="2.2" fill="#f0e4ca" stroke="${INK}" stroke-width="1.55"/>
    <path d="M7 10.4h2M11 10.4h2M15 10.4h2M8.2 14.2h7.6" stroke="${INK}" stroke-width="1.6" stroke-linecap="round"/>`,

  umbrella: `<path d="M4.2 12.6a7.8 7.8 0 0 1 15.6 0z" fill="#cf765e" opacity=".82" stroke="${INK}" stroke-width="1.55" stroke-linejoin="round"/>
    <path d="M12 12.6v5.2a1.8 1.8 0 0 1-3.6 0" fill="none" stroke="${INK}" stroke-width="1.6" stroke-linecap="round"/>`,

  target: `<circle cx="12" cy="12" r="7.4" fill="#f4d8c8" opacity=".65" stroke="${INK}" stroke-width="1.55"/>
    <circle cx="12" cy="12" r="3.6" fill="none" stroke="#c8553d" stroke-width="1.55"/>
    <circle cx="12" cy="12" r="1.2" fill="${INK}"/>`,

  sword: `<path d="M6 18l11.6-11.6L19 5l-1.4 1.4M8.4 12.8l2.8 2.8" stroke="${INK}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M18 18L6.4 6.4M15.6 12.8l-2.8 2.8" stroke="#c8553d" stroke-width="1.55" stroke-linecap="round"/>`,

  bell: `<path d="M12 4.6a5.4 5.4 0 0 0-5.4 5.4v4.2L4.8 16.6h14.4l-1.8-2.4V10A5.4 5.4 0 0 0 12 4.6z" fill="#ecc469" opacity=".85" stroke="${INK}" stroke-width="1.55" stroke-linejoin="round"/>
    <path d="M10.2 18.8a2 2 0 0 0 3.6 0" fill="none" stroke="${INK}" stroke-width="1.55" stroke-linecap="round"/>`,

  wheat: `<path d="M12 19.8V5.2M12 8.4l-3-2M12 8.4l3-2M12 12l-3.4-2.1M12 12l3.4-2.1M12 15.6l-3-2M12 15.6l3-2" stroke="#c49538" stroke-width="1.8" stroke-linecap="round"/>
    <path d="M12 19.8V6" stroke="${INK}" stroke-width="1.15" stroke-linecap="round" opacity=".7"/>`,

  'el-water': `<path d="M12.3 4.4c2.8 4.4 6 7.5 6 10.6a6 6 0 0 1-12 0c0-3.1 3.2-6.2 6-10.6z" fill="#63b2d9" opacity=".82"/>
    <path d="M12 4.2c2.8 4.4 5.9 7.5 5.9 10.6a5.9 5.9 0 0 1-11.8 0c0-3.1 3.1-6.2 5.9-10.6z" fill="none" stroke="${INK}" stroke-width="1.55" stroke-linejoin="round"/>
    <path d="M9.6 14.8a2.5 2.5 0 0 0 2.4 2.4" fill="none" stroke="#fffbf0" stroke-width="1.5" stroke-linecap="round"/>`,

  'el-wind': `<path d="M4.2 10.2h11.2a2.6 2.6 0 1 0-2.5-3.2M3.6 14h13.6a2.4 2.4 0 1 1-2.2 3.2M6.2 17.6h5.8" fill="none" stroke="#4ca896" stroke-width="2" stroke-linecap="round"/>
    <path d="M4.5 10.2h10.5M4 14h12.6" fill="none" stroke="${INK}" stroke-width="1" stroke-linecap="round" opacity=".55"/>`,

  'el-fire': `<path d="M12.5 4.2c2.4 3 5.4 5.4 5.4 9.6a5.8 5.8 0 0 1-11.6 0c0-2.4 1.3-4.4 2.6-6.2.4 1.4 1.2 2.2 2.1 2.2.3-2.1.6-3.8 1.5-5.6z" fill="#e57249" opacity=".85" stroke="${INK}" stroke-width="1.5" stroke-linejoin="round"/>
    <path d="M12 17.6c-1.5 0-2.4-1.1-2.4-2.5 0-1.2.9-2.2 2.2-3.4 1.1 1.2 2.2 2.2 2.2 3.4 0 1.4-.9 2.5-2 2.5z" fill="#f7d26a"/>`,

  'el-electro': `<path d="M13.6 3.8L6.8 13h4.6l-1.2 7.2 7-9.6h-4.6z" fill="#a884d9" opacity=".85" stroke="${INK}" stroke-width="1.5" stroke-linejoin="round"/>`,

  'el-geo': `<path d="M12 4.2l6.4 4.2-1.8 8.6-4.6 2.8-4.6-2.8-1.8-8.6z" fill="#d9a657" opacity=".84" stroke="${INK}" stroke-width="1.55" stroke-linejoin="round"/>
    <path d="M12 4.4v15.2M5.8 8.6l6.2 3.2 6.2-3.2" stroke="${INK}" stroke-width="1.15" opacity=".6"/>`,

  'el-void': `<path d="M15.8 5.2a7.4 7.4 0 1 0 3.2 13.8A6.4 6.4 0 0 1 15.8 5.2z" fill="#7c6ba8" opacity=".82" stroke="${INK}" stroke-width="1.55" stroke-linejoin="round"/>
    <circle cx="15.8" cy="9.4" r="1.1" fill="#f2d57c"/>`,

  'el-light': `<circle cx="12" cy="12" r="4.2" fill="#f5ce63" stroke="${INK}" stroke-width="1.45"/>
    <path d="M12 3.8v2.4M12 17.8v2.4M3.8 12h2.4M17.8 12h2.4M6.2 6.2l1.8 1.8M16 16l1.8 1.8M17.8 6.2L16 8M8 16l-1.8 1.8" stroke="#d89d2f" stroke-width="1.7" stroke-linecap="round"/>`,

  'skill-e': `<path d="M5.5 14.5c2.2-4.6 6.4-7.8 12.6-8.4-1.6 5.4-4.8 9.6-9.8 11.4z" fill="#77b8ae" opacity=".78" stroke="${INK}" stroke-width="1.55" stroke-linejoin="round"/>`,
  'skill-r': `<path d="M6.4 8.2a6.6 6.6 0 0 1 10.6-.4M17.6 15.8a6.6 6.6 0 0 1-10.6.4" fill="none" stroke="#c8553d" stroke-width="1.9" stroke-linecap="round"/>
    <path d="M16.8 4.8v3.6h-3.6M7.2 19.2v-3.6h3.6" fill="none" stroke="${INK}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>`,
  'skill-q': `<circle cx="12" cy="12" r="7.2" fill="#f3d280" opacity=".62" stroke="${INK}" stroke-width="1.5" stroke-dasharray="3.2 2.2"/>
    <path d="M12 5.6l1.6 4.8 4.8 1.6-4.8 1.6L12 18.4l-1.6-4.8-4.8-1.6 4.8-1.6z" fill="#cf573e" stroke="${INK}" stroke-width="1.35" stroke-linejoin="round"/>`,

  arrowLeft: `<path d="M14.5 6.4L8.5 12l6 5.6" fill="none" stroke="${INK}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>`,
  arrowRight: `<path d="M9.5 6.4l6 5.6-6 5.6" fill="none" stroke="${INK}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>`,
  close: `<path d="M7.2 7.2l9.6 9.6M16.8 7.2l-9.6 9.6" fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round"/>`,
} as const;

export type HandIconId = keyof typeof ICON_BODY;

export const ALL_HAND_ICON_IDS = Object.keys(ICON_BODY) as HandIconId[];

const LEGACY_EMOJI_MAP: Record<string, HandIconId> = {
  '🐚': 'shell',
  '📖': 'book',
  '📚': 'codex',
  '📓': 'journal',
  '🗺': 'map', '🗺️': 'map',
  '🧭': 'compass',
  '⚙': 'gear', '⚙️': 'gear',
  '💡': 'sparkle',
  '🏡': 'home', '🏠': 'home',
  '🏛': 'museum', '🏛️': 'museum',
  '🦌': 'ranch', '🐇': 'ranch',
  '🍳': 'artisan', '🍽': 'teacup', '🍽️': 'teacup', '🧺': 'gift', '☕': 'teacup',
  '🐟': 'fish', '🎣': 'rod', '🪱': 'bait',
  '🌿': 'ecology', '🌱': 'sprout', '🌳': 'tree', '🌲': 'tree', '🌾': 'wheat', '🚜': 'wheat',
  '⛵': 'boat', '🌊': 'wave',
  '🐾': 'paw', '👣': 'paw',
  '🎾': 'sport',
  '🎁': 'gift',
  '🏅': 'seal', '🎖': 'seal', '🎖️': 'seal', '🎉': 'sparkle', '✨': 'sparkle',
  '💾': 'save',
  '⬇': 'download', '⬇️': 'download',
  '⬆': 'upload', '⬆️': 'upload',
  '↩': 'rewind', '↩️': 'rewind',
  '🗑': 'trash', '🗑️': 'trash',
  '📐': 'build', '🧱': 'voxel', '🪑': 'furniture', '📷': 'snapshot',
  '🔒': 'lock',
  '⚠': 'warn', '⚠️': 'warn', '❌': 'close',
  '❤': 'heart', '❤️': 'heart', '♥': 'heart',
  '◀': 'arrowLeft', '▶': 'arrowRight',
  '🔔': 'bell',
  '⌨': 'keyboard', '⌨️': 'keyboard',
  '☂': 'umbrella', '☂️': 'umbrella',
  '🎯': 'target',
  '⚔': 'sword', '⚔️': 'sword',
  '🧗': 'sport',
  '💧': 'el-water', '🫧': 'el-water',
  '🍃': 'el-wind', '🌬': 'el-wind', '🌬️': 'el-wind',
  '🔥': 'el-fire',
  '⚡': 'el-electro',
  '🪨': 'el-geo',
  '🌑': 'el-void',
  '☀️': 'el-light', '☀': 'el-light', '✨️': 'el-light',
  '🏰': 'museum', '🐉': 'star',
};

const ELEMENT_ICON_BY_ID: Record<number, HandIconId> = {
  0: 'el-water',
  1: 'el-wind',
  2: 'el-fire',
  3: 'el-electro',
  4: 'el-void',
  5: 'el-geo',
  6: 'el-light',
};

export interface HandIconOptions {
  size?: number;
  className?: string;
}

/** Renders an inline hand-inked watercolor SVG icon. */
export function handIcon(id: HandIconId, opts: HandIconOptions = {}): string {
  const size = opts.size ?? 18;
  const cls = opts.className ? `hi ${opts.className}` : 'hi';
  return `<svg class="${cls}" data-icon="${id}" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true">${ICON_BODY[id]}</svg>`;
}

/** Maps a HandIconId or legacy emoji string into a hand-drawn SVG icon (with safe fallback). */
export function iconFromLegacy(token: string, opts: HandIconOptions = {}): string {
  const trimmed = token.trim();
  if (trimmed in ICON_BODY) return handIcon(trimmed as HandIconId, opts);
  const cleaned = trimmed.replace(/\uFE0F/g, '');
  const mapped = LEGACY_EMOJI_MAP[trimmed] ?? LEGACY_EMOJI_MAP[cleaned];
  if (mapped) return handIcon(mapped, opts);
  // Safe graceful fallback for dynamic/custom third-party registrations
  return handIcon('star', opts);
}

/** Maps a slime element numeric ID (0..6) to its hand-drawn watercolor SVG icon. */
export function elementHandIcon(elementId: number, opts: HandIconOptions = {}): string {
  return handIcon(ELEMENT_ICON_BY_ID[elementId] ?? 'el-water', opts);
}
