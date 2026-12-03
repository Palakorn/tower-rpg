(function (root, factory) {
  const exported = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = exported;
  } else {
    root.YgoTower = root.YgoTower || {};
    root.YgoTower.AvatarGenerator = exported;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  let instanceCounter = 0;

  const FLOOR_PALETTES = {
    1: { primary: '#fbbf24', secondary: '#b45309', rim: '#fde68a', bgTop: '#382208', bgBot: '#100802', motif: 'pyramid' },
    2: { primary: '#38bdf8', secondary: '#0284c7', rim: '#bae6fd', bgTop: '#0a2d4f', bgBot: '#040f20', motif: 'academia' },
    3: { primary: '#60a5fa', secondary: '#1d4ed8', rim: '#bfdbfe', bgTop: '#0d2254', bgBot: '#050b1f', motif: 'speed' },
    4: { primary: '#f472b6', secondary: '#7e22ce', rim: '#fbcfe8', bgTop: '#380c52', bgBot: '#11041c', motif: 'astral' },
    5: { primary: '#c084fc', secondary: '#5b21b6', rim: '#e9d5ff', bgTop: '#260d54', bgBot: '#0a041c', motif: 'pendulum' },
    6: { primary: '#22d3ee', secondary: '#0e7490', rim: '#a5f3fc', bgTop: '#062f42', bgBot: '#020f17', motif: 'cyber' },
    7: { primary: '#fb7185', secondary: '#b91c1c', rim: '#fecdd3', bgTop: '#470a14', bgBot: '#140306', motif: 'crimson' },
  };

  const SKIN_TONES = [
    { base: '#fce0c8', shade: '#deb494', blush: '#eaa186' },
    { base: '#f5cba7', shade: '#d49f77', blush: '#df8c6f' },
    { base: '#e5b08a', shade: '#be835d', blush: '#cc7b5a' },
    { base: '#d19772', shade: '#a76d49', blush: '#b96949' },
    { base: '#fdf0e6', shade: '#dfc5b6', blush: '#eab3b0' },
  ];

  // Classic Yu-Gi-Oh! two-tone anime hair palettes
  const HAIR_PALETTES = [
    { main: '#181629', dark: '#0c0b16', accent: '#fbbf24', shine: '#63599c' }, // Yugi-style Dark + Gold
    { main: '#2e1a12', dark: '#180c08', accent: '#f59e0b', shine: '#7c4b34' }, // Kaiba/Jaden Chestnut
    { main: '#0f172a', dark: '#060a14', accent: '#38bdf8', shine: '#475569' }, // Midnight + Cyber Cyan
    { main: '#310b4f', dark: '#1a042b', accent: '#f472b6', shine: '#7e22ce' }, // Astral Violet + Pink
    { main: '#4c0d16', dark: '#26050a', accent: '#fb7185', shine: '#9f1239' }, // Crimson + Rose
    { main: '#d8e2ef', dark: '#94a3b8', accent: '#60a5fa', shine: '#ffffff' }, // Silver Rival (Bakura/Zane)
    { main: '#b4781e', dark: '#6e450b', accent: '#fef08a', shine: '#fde047' }, // Blonde (Joey/Jack/Mai)
    { main: '#09382b', dark: '#041f18', accent: '#34d399', shine: '#10b981' }, // Emerald + Mint (Yuya vibe)
  ];

  const EYE_PALETTES = [
    { top: '#7c2d12', mid: '#f59e0b', glow: '#fef08a' }, // Amber Gold
    { top: '#1e3a8a', mid: '#3b82f6', glow: '#93c5fd' }, // Sapphire Blue
    { top: '#581c87', mid: '#a855f7', glow: '#f0abfc' }, // Amethyst Violet
    { top: '#881337', mid: '#f43f5e', glow: '#fda4af' }, // Crimson Red
    { top: '#064e3b', mid: '#10b981', glow: '#6ee7b7' }, // Emerald Green
    { top: '#164e63', mid: '#06b6d4', glow: '#a5f3fc' }, // Cyber Cyan
  ];

  function hashString(str) {
    let h = 2166136261;
    const s = String(str || 'duelist');
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function createRng(seed) {
    let a = seed >>> 0;
    return function next() {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function pick(rng, arr) {
    return arr[Math.floor(rng() * arr.length)];
  }

  function getPaletteForFloor(floor) {
    const f = Math.min(7, Math.max(1, Number(floor) || 1));
    return FLOOR_PALETTES[f] || FLOOR_PALETTES[1];
  }

  function renderBackdrop(pal, uid, role) {
    const rays = role === 'boss' || role === 'miniboss'
      ? `<g opacity="0.22" stroke="${pal.primary}" stroke-width="1.6">
           <line x1="60" y1="54" x2="6" y2="8"/><line x1="60" y1="54" x2="114" y2="8"/>
           <line x1="60" y1="54" x2="0" y2="42"/><line x1="60" y1="54" x2="120" y2="42"/>
           <line x1="60" y1="54" x2="8" y2="96"/><line x1="60" y1="54" x2="112" y2="96"/>
         </g>`
      : '';

    let motifSvg = '';
    if (pal.motif === 'pyramid') {
      motifSvg = `<polygon points="60,10 108,100 12,100" fill="none" stroke="${pal.primary}" stroke-opacity="0.24" stroke-width="1.4"/>`;
    } else if (pal.motif === 'academia') {
      motifSvg = `<circle cx="60" cy="54" r="44" fill="none" stroke="${pal.primary}" stroke-opacity="0.2" stroke-width="1.4"/>`;
    } else if (pal.motif === 'speed') {
      motifSvg = `<path d="M4 26L116 12M2 46L118 32M6 66L114 52" stroke="${pal.primary}" stroke-opacity="0.24" stroke-width="1.8"/>`;
    } else if (pal.motif === 'astral') {
      motifSvg = `<ellipse cx="60" cy="54" rx="48" ry="16" transform="rotate(-24 60 54)" fill="none" stroke="${pal.primary}" stroke-opacity="0.28" stroke-width="1.4"/>
                  <ellipse cx="60" cy="54" rx="48" ry="16" transform="rotate(24 60 54)" fill="none" stroke="${pal.primary}" stroke-opacity="0.28" stroke-width="1.4"/>`;
    } else if (pal.motif === 'pendulum') {
      motifSvg = `<polygon points="18,22 25,40 18,58 11,40" fill="${pal.primary}" fill-opacity="0.18"/>
                  <polygon points="102,22 109,40 102,58 95,40" fill="#34d399" fill-opacity="0.18"/>`;
    } else if (pal.motif === 'cyber') {
      motifSvg = `<path d="M12 28h96M12 58h96M12 88h96M30 8v104M60 8v104M90 8v104" stroke="${pal.primary}" stroke-opacity="0.14" stroke-width="1"/>`;
    } else {
      motifSvg = `<path d="M12 90L38 20L60 54L82 20L108 90" fill="none" stroke="${pal.primary}" stroke-opacity="0.26" stroke-width="1.8"/>`;
    }

    return `
      <rect width="120" height="120" rx="14" fill="url(#${uid}-bg)"/>
      ${motifSvg}
      ${rays}
      <circle cx="60" cy="54" r="46" fill="url(#${uid}-aura)"/>
    `;
  }

  function renderBackHair(styleIdx, hair) {
    switch (styleIdx) {
      case 0: // Wild Protagonist Star Spikes (wide rear spikes)
        return `<path d="M26 54 L10 38 L24 36 L14 18 L36 28 L44 10 L60 22 L76 10 L84 28 L106 18 L96 36 L110 38 L94 54 L98 76 L80 78 L40 78 L22 76 Z" fill="${hair.dark}" stroke="#090a12" stroke-width="1.4" stroke-linejoin="round"/>`;
      case 1: // Sharp Rival Swept Hair (Kaiba/Chazz)
        return `<path d="M29 52 L19 72 L34 74 L30 90 L46 82 L74 82 L90 90 L86 74 L101 72 L91 52 C88 22, 32 22, 29 52 Z" fill="${hair.dark}" stroke="#090a12" stroke-width="1.4" stroke-linejoin="round"/>`;
      case 2: // Long Flowing Anime Locks (Marik/Akiza/Reiji)
        return `<path d="M28 42 C20 62, 16 88, 22 108 L98 108 C104 88, 100 62, 92 42 C86 18, 34 18, 28 42 Z" fill="${hair.dark}" stroke="#090a12" stroke-width="1.4"/>`;
      case 3: // Speed-Winged Crest (Yusei/Jaden)
        return `<path d="M24 52 L8 36 L26 32 L20 14 L46 24 L60 10 L74 24 L100 14 L94 32 L112 36 L96 52 L94 78 L26 78 Z" fill="${hair.dark}" stroke="#090a12" stroke-width="1.4" stroke-linejoin="round"/>`;
      default: // Cyber/Flame Spiked Silhouette (Playmaker/Kaito)
        return `<path d="M28 54 L14 44 L26 34 L22 16 L46 24 L60 8 L74 22 L98 14 L92 34 L106 44 L92 56 L92 80 L28 80 Z" fill="${hair.dark}" stroke="#090a12" stroke-width="1.4" stroke-linejoin="round"/>`;
    }
  }

  function renderDuelistOutfit(role, pal, uid) {
    const isBoss = role === 'boss';
    const isMini = role === 'miniboss';
    const isPlayer = role === 'player';

    const coatColor = isPlayer ? '#1b3682' : isBoss ? '#220916' : isMini ? '#131b36' : '#1b2436';
    const coatShadow = '#080c18';
    const trim = isPlayer ? '#f5b942' : isBoss ? pal.primary : isMini ? pal.primary : '#64748b';
    const shirt = isBoss ? '#14060d' : '#090d1a';

    return `
      <!-- Inner shirt & cel-shaded V-neck -->
      <path d="M12 120 C16 90, 32 82, 60 82 C88 82, 104 90, 108 120 Z" fill="${coatColor}" stroke="#070a14" stroke-width="1.8"/>
      <polygon points="44,85 60,118 76,85" fill="${shirt}"/>
      <path d="M14 120 C18 96, 30 88, 42 86 L46 120 Z" fill="${coatShadow}" opacity="0.42"/>
      <path d="M106 120 C102 96, 90 88, 78 86 L74 120 Z" fill="${coatShadow}" opacity="0.42"/>
      <!-- High Popped Duelist Collar & Lapels -->
      ${
        role === 'guard'
          ? `<path d="M36 86 L48 112 L60 118 L72 112 L84 86" fill="none" stroke="${trim}" stroke-width="2.2" stroke-linejoin="round"/>
             <rect x="22" y="92" width="13" height="5" rx="2" fill="${pal.primary}" opacity="0.85"/>
             <rect x="85" y="92" width="13" height="5" rx="2" fill="${pal.primary}" opacity="0.85"/>`
          : `<polygon points="31,85 41,65 50,94 42,102" fill="${coatColor}" stroke="${trim}" stroke-width="1.8" stroke-linejoin="round"/>
             <polygon points="89,85 79,65 70,94 78,102" fill="${coatColor}" stroke="${trim}" stroke-width="1.8" stroke-linejoin="round"/>
             <line x1="20" y1="98" x2="36" y2="94" stroke="${trim}" stroke-width="2" stroke-linecap="round"/>
             <line x1="100" y1="98" x2="84" y2="94" stroke="${trim}" stroke-width="2" stroke-linecap="round"/>`
      }
      ${
        isBoss || isPlayer
          ? `<polygon points="60,92 66,102 60,112 54,102" fill="url(#${uid}-aura)" stroke="#fef08a" stroke-width="1.3"/>
             <circle cx="60" cy="102" r="2.2" fill="#ffffff"/>`
          : `<rect x="57" y="94" width="6" height="12" rx="2" fill="${trim}" opacity="0.85"/>`
      }
    `;
  }

  function renderAnimeEyes(eyePal, isSharp, isGlowing) {
    // Upper lash curve + colored gradient iris + lower lash + twin anime highlights
    const leftBrow = isSharp ? 'M39 46 L55 51' : 'M39 48 Q47 44 55 49';
    const rightBrow = isSharp ? 'M81 46 L65 51' : 'M81 48 Q73 44 65 49';
    const irisFill = isGlowing ? eyePal.glow : eyePal.mid;

    return `
      <!-- Left Eye -->
      <path d="M40 53 Q47 49 54 53 L53 59 Q47 61 41 58 Z" fill="#ffffff"/>
      <ellipse cx="47.5" cy="55.5" rx="4.2" ry="4.1" fill="${irisFill}"/>
      <ellipse cx="47.5" cy="54" rx="4.0" ry="2.1" fill="${eyePal.top}" opacity="0.75"/>
      <circle cx="47.5" cy="55.6" r="1.8" fill="#0b0d17"/>
      <circle cx="45.8" cy="53.6" r="1.4" fill="#ffffff"/>
      <circle cx="49.3" cy="57.4" r="0.75" fill="#ffffff"/>
      <path d="M39 53 Q47 48.2 55.2 53.4" fill="none" stroke="#0d0e18" stroke-width="2.5" stroke-linecap="round"/>
      <path d="M42 59.8 Q47.5 60.8 52.5 59.5" fill="none" stroke="#475569" stroke-width="0.9" stroke-linecap="round"/>

      <!-- Right Eye -->
      <path d="M66 53 Q73 49 80 53 L79 59 Q73 61 67 58 Z" fill="#ffffff"/>
      <ellipse cx="72.5" cy="55.5" rx="4.2" ry="4.1" fill="${irisFill}"/>
      <ellipse cx="72.5" cy="54" rx="4.0" ry="2.1" fill="${eyePal.top}" opacity="0.75"/>
      <circle cx="72.5" cy="55.6" r="1.8" fill="#0b0d17"/>
      <circle cx="70.8" cy="53.6" r="1.4" fill="#ffffff"/>
      <circle cx="74.3" cy="57.4" r="0.75" fill="#ffffff"/>
      <path d="M64.8 53.4 Q73 48.2 81 53" fill="none" stroke="#0d0e18" stroke-width="2.5" stroke-linecap="round"/>
      <path d="M67.5 59.5 Q72.5 60.8 78 59.8" fill="none" stroke="#475569" stroke-width="0.9" stroke-linecap="round"/>

      <!-- Expressive Anime Eyebrows -->
      <path d="${leftBrow}" stroke="#12101d" stroke-width="2.2" stroke-linecap="round" fill="none"/>
      <path d="${rightBrow}" stroke="#12101d" stroke-width="2.2" stroke-linecap="round" fill="none"/>
    `;
  }

  function renderFrontHair(styleIdx, hair, role, pal) {
    if (role === 'guard' && styleIdx % 2 === 0) {
      // Sleek Anime Duelist Hood/Helmet with exposed spiky front bangs
      return `
        <path d="M27 52 C27 20, 93 20, 93 52 L84 40 L60 35 L36 40 Z" fill="#182238" stroke="${pal.primary}" stroke-width="1.8"/>
        <path d="M36 42 L44 55 L52 40 L60 54 L68 40 L76 55 L84 42 Z" fill="${hair.main}" stroke="#090a12" stroke-width="1.2"/>
        <polygon points="55,24 60,17 65,24 60,30" fill="${pal.primary}"/>
      `;
    }

    switch (styleIdx) {
      case 0: // Yugi/Yuma Tri-Layer Star Spikes + Cheek Locks
        return `
          <path d="M33 48 C35 24, 85 24, 87 48 L84 67 L78 53 L71 58 L65 44 L60 60 L54 44 L48 58 L41 53 L36 67 Z" fill="${hair.main}" stroke="#090a12" stroke-width="1.3" stroke-linejoin="round"/>
          <path d="M40 36 L47 20 L55 36 Z M65 36 L73 20 L80 36 Z" fill="${hair.accent}"/>
          <path d="M44 35 Q60 28 76 35" fill="none" stroke="${hair.shine}" stroke-width="2.4" stroke-linecap="round" opacity="0.65"/>
        `;
      case 1: // Kaiba/Chazz Sharp Swept Bangs
        return `
          <path d="M31 54 C31 21, 89 21, 89 54 L84 68 L79 49 L70 57 L64 41 L57 59 L50 43 L42 54 L36 68 Z" fill="${hair.main}" stroke="#090a12" stroke-width="1.3" stroke-linejoin="round"/>
          <path d="M38 35 Q60 24 82 35 Q60 31 38 35 Z" fill="${hair.shine}" opacity="0.72"/>
          <path d="M56 38 L61 55 L64 40 Z" fill="${hair.accent}" opacity="0.85"/>
        `;
      case 2: // Long Framing Anime Part (Reiji/Marik/Pegasus)
        return `
          <path d="M31 56 C31 20, 89 20, 89 56 L86 76 L79 54 L70 46 L56 42 L44 58 L34 76 Z" fill="${hair.main}" stroke="#090a12" stroke-width="1.3" stroke-linejoin="round"/>
          <path d="M39 39 Q59 25 80 36" fill="none" stroke="${hair.accent}" stroke-width="2.4" stroke-linecap="round"/>
        `;
      case 3: // Yusei/Jaden Speed-Swept Bangs
        return `
          <path d="M30 52 C32 22, 88 22, 89 52 L83 66 L76 47 L67 56 L61 39 L53 56 L45 46 L37 66 Z" fill="${hair.main}" stroke="#090a12" stroke-width="1.3" stroke-linejoin="round"/>
          <path d="M36 36 L49 23 L56 37 Z" fill="${hair.accent}"/>
          <path d="M64 37 L72 24 L82 36 Z" fill="${hair.shine}" opacity="0.75"/>
        `;
      default: // Cyber / Flame Swept Bangs (Playmaker/Kaito)
        return `
          <path d="M31 54 C31 20, 89 20, 89 54 L84 66 L76 48 L68 58 L60 40 L51 57 L43 47 L36 66 Z" fill="${hair.main}" stroke="#090a12" stroke-width="1.3" stroke-linejoin="round"/>
          <path d="M52 24 L60 40 L68 23 Z" fill="${hair.accent}"/>
          <path d="M40 36 Q60 28 80 36" fill="none" stroke="${hair.shine}" stroke-width="2" stroke-linecap="round" opacity="0.65"/>
        `;
    }
  }

  function renderAccessoryAndCard(accIdx, role, pal) {
    let accSvg = '';
    if (role === 'boss') {
      if (accIdx % 2 === 0) {
        // Forehead Millennium Diamond + Boss Rim Crown
        accSvg += `
          <polygon points="60,34 63.5,40 60,46 56.5,40" fill="#fde047" stroke="#78350f" stroke-width="1"/>
          <path d="M35 24 L44 13 L60 20 L76 13 L85 24" fill="none" stroke="${pal.primary}" stroke-width="2" stroke-linecap="round"/>
        `;
      } else {
        // Boss Cyber Visor Strip
        accSvg += `<path d="M39 50 H81 L77 58 H43 Z" fill="${pal.primary}" fill-opacity="0.28" stroke="${pal.primary}" stroke-width="1.4"/>`;
      }
      // Foreground Held Glowing Yu-Gi-Oh! Card (Bottom Right corner!)
      accSvg += `
        <g transform="translate(82 78) rotate(14)">
          <rect x="0" y="0" width="24" height="34" rx="2.5" fill="#2d1a0d" stroke="${pal.primary}" stroke-width="1.6"/>
          <rect x="3" y="3" width="18" height="28" rx="1.5" fill="#7c4a1d" stroke="#fde68a" stroke-width="0.9"/>
          <ellipse cx="12" cy="17" rx="5.5" ry="9" fill="#090d1a" stroke="#f5b942" stroke-width="0.9"/>
        </g>
      `;
    } else if (role === 'miniboss') {
      if (accIdx === 0) {
        // ZEXAL Duel Gazer over one eye
        accSvg += `<polygon points="63,49 82,49 83,59 65,59" fill="${pal.primary}" fill-opacity="0.35" stroke="${pal.primary}" stroke-width="1.5"/>
                   <circle cx="73" cy="54" r="3" fill="none" stroke="#ffffff" stroke-width="0.9"/>`;
      } else if (accIdx === 1) {
        // Sharp Rival Glasses
        accSvg += `<rect x="40" y="50" width="15" height="8.5" rx="1.8" fill="rgba(255,255,255,0.12)" stroke="#e2e8f0" stroke-width="1.3"/>
                   <rect x="65" y="50" width="15" height="8.5" rx="1.8" fill="rgba(255,255,255,0.12)" stroke="#e2e8f0" stroke-width="1.3"/>
                   <line x1="55" y1="53.5" x2="65" y2="53.5" stroke="#e2e8f0" stroke-width="1.3"/>`;
      } else if (accIdx === 2) {
        // Anime Cheek Marking (5D's Dark Signer / Duelist mark)
        accSvg += `<path d="M40 62 L46 68 M39 66 L44 71" stroke="${pal.primary}" stroke-width="1.7" stroke-linecap="round"/>`;
      }
      // Card edge in corner for Miniboss
      accSvg += `
        <g transform="translate(86 84) rotate(12)">
          <rect x="0" y="0" width="20" height="28" rx="2" fill="#2d1a0d" stroke="${pal.primary}" stroke-width="1.3"/>
          <ellipse cx="10" cy="14" rx="4.5" ry="7.5" fill="#090d1a" stroke="#f5b942" stroke-width="0.8"/>
        </g>
      `;
    } else if (role === 'guard' && accIdx % 2 === 1) {
      // Tactical Duelist Half-Mask
      accSvg += `<path d="M40 61 Q60 66 80 61 L76 79 Q60 87 44 79 Z" fill="#0f172a" stroke="${pal.primary}" stroke-width="1.4"/>
                 <path d="M48 69 H72 M51 74 H69" stroke="${pal.primary}" stroke-opacity="0.55" stroke-width="1.2"/>`;
    } else if (role === 'player') {
      // Challenger glowing card
      accSvg += `
        <g transform="translate(84 80) rotate(14)">
          <rect x="0" y="0" width="22" height="32" rx="2.5" fill="#1e3a8a" stroke="#f5b942" stroke-width="1.5"/>
          <ellipse cx="11" cy="16" rx="5" ry="8" fill="#090d1a" stroke="#fde047" stroke-width="0.9"/>
        </g>
      `;
    }
    return accSvg;
  }

  function escapeAttr(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /**
   * Generate a deterministic cel-shaded Anime Duelist SVG portrait.
   */
  function generateAvatarSvg(options = {}) {
    const name = String(options.name || 'Duelist');
    const role = String(options.role || 'guard').toLowerCase();
    const floor = Number(options.floor) || 1;
    const size = Math.max(16, Number(options.size) || 64);
    const className = options.className ? ` class="${escapeAttr(options.className)}"` : '';

    const pal = role === 'player'
      ? { primary: '#6c8cff', secondary: '#1d4ed8', rim: '#bfdbfe', bgTop: '#162757', bgBot: '#060a18', motif: 'pyramid' }
      : getPaletteForFloor(floor);

    const seed = hashString(`${name}|${role}|${floor}`);
    const rng = createRng(seed);
    const uid = `av${(seed >>> 0).toString(16)}_${++instanceCounter}`;

    const skin = pick(rng, SKIN_TONES);
    const hair = pick(rng, HAIR_PALETTES);
    const eyePal = pick(rng, EYE_PALETTES);
    const hairStyle = Math.floor(rng() * 5);
    const accIdx = Math.floor(rng() * 4);
    const isSharp = role === 'boss' || role === 'miniboss' || rng() > 0.4;
    const isSmirk = role === 'miniboss' || role === 'boss' || rng() > 0.45;
    const isGlowingEyes = role === 'boss' && rng() > 0.55;

    const mouthPath = isSmirk
      ? 'M53 73 Q61 76.5 68 70.5'
      : 'M54 73.5 Q60 74.5 66 73';

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="${size}" height="${size}"${className} role="img" aria-label="${escapeAttr(name)}">
  <defs>
    <linearGradient id="${uid}-bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${pal.bgTop}"/>
      <stop offset="100%" stop-color="${pal.bgBot}"/>
    </linearGradient>
    <radialGradient id="${uid}-aura" cx="50%" cy="46%" r="54%">
      <stop offset="0%" stop-color="${pal.primary}" stop-opacity="0.72"/>
      <stop offset="68%" stop-color="${pal.secondary}" stop-opacity="0.22"/>
      <stop offset="100%" stop-color="${pal.bgBot}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  ${renderBackdrop(pal, uid, role)}
  ${renderBackHair(hairStyle, hair)}
  ${renderDuelistOutfit(role, pal, uid)}

  <!-- Cel-Shaded Neck -->
  <path d="M51 75 V93 H69 V75 Z" fill="${skin.base}"/>
  <path d="M51 75 Q60 85 69 75 L69 85 Q60 90 51 85 Z" fill="${skin.shade}"/>

  <!-- Ears & Sharp Anime Jawline -->
  <path d="M37 54 C33 54, 33 65, 38 66 Z" fill="${skin.shade}"/>
  <path d="M83 54 C87 54, 87 65, 82 66 Z" fill="${skin.shade}"/>
  <path d="M38 43 C38 29, 82 29, 82 43 L81 61 C80 71, 69 82, 60 84.5 C51 82, 40 71, 39 61 Z" fill="${skin.base}" stroke="#332018" stroke-width="1.2"/>
  <!-- Cheek & Side Cel Shadow -->
  <path d="M77 45 L80 61 C79 70, 69 81, 60 83.5 C67 80, 74 70, 75 60 Z" fill="${skin.shade}" opacity="0.55"/>
  <!-- Subtle Nose Shadow & Anime Mouth -->
  <path d="M60 58 L58 65.5 L61.5 66.2" stroke="${skin.shade}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
  <path d="${mouthPath}" stroke="#4a261d" stroke-width="1.7" stroke-linecap="round" fill="none"/>
  <path d="M58 76.5 H62" stroke="${skin.shade}" stroke-width="1.2" stroke-linecap="round"/>

  ${renderAnimeEyes(eyePal, isSharp, isGlowingEyes)}
  ${renderFrontHair(hairStyle, hair, role, pal)}
  ${renderAccessoryAndCard(accIdx, role, pal)}

  <!-- Outer Anime Portrait Frame -->
  <rect x="1.5" y="1.5" width="117" height="117" rx="13" fill="none" stroke="${pal.primary}" stroke-opacity="0.78" stroke-width="2.2"/>
  <rect x="4" y="4" width="112" height="112" rx="10.5" fill="none" stroke="${pal.rim}" stroke-opacity="0.18" stroke-width="1"/>
</svg>`;
  }

  function generateAvatarDataUri(options = {}) {
    const svg = generateAvatarSvg(options);
    return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
  }

  return {
    generateAvatarSvg,
    generateAvatarDataUri,
    getPaletteForFloor,
  };
});
