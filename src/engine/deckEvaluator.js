(function (root, factory) {
  const exported = factory(root);
  if (typeof module === 'object' && module.exports) {
    module.exports = exported;
  } else {
    root.YgoTower = root.YgoTower || {};
    root.YgoTower.DeckEvaluator = exported;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  const DEFAULT_FORMAT = 'NONE';
  const SUPPORTED_FORMATS = new Set(['NONE', 'OCG', 'TCG']);

  // Bitmask สำหรับเก็บบทบาทการ์ด
  const ROLE = {
    STARTER: 1 << 0,      // 1: ตัวเริ่มคอมโบ / Searcher หลัก
    EXTENDER: 1 << 1,     // 2: ตัวต่อคอมโบเมื่อโดนขัด
    HAND_TRAP: 1 << 2,    // 4: ตัวขัดจังหวะจากมือ
    BREAKER: 1 << 3,      // 8: ตัวล้าง/แก้บอร์ดฝั่งเริ่มหลัง
    ANTI_HT: 1 << 4,      // 16: ตัวกัน Hand Trap
    DRAW: 1 << 5,         // 32: การ์ดจั่ว/ลดขนาดเด็ค
    GARNET: 1 << 6,       // 64: การ์ดที่ไม่อยากจั่วขึ้นมือ
    PAYOFF: 1 << 7,       // 128: บอสมอนสเตอร์/กับดักบนบอร์ดจบ
  };

  // Curated Staples ยอดนิยม (กำหนดค่าความแรงและบทบาทแม่นยำ 100%)
  const CURATED_STAPLES = {
    14558127: { roles: ROLE.HAND_TRAP, impact: 0.92, payoff: 0 }, // Ash Blossom
    23434538: { roles: ROLE.HAND_TRAP, impact: 0.98, payoff: 0 }, // Maxx "C"
    10045474: { roles: ROLE.HAND_TRAP, impact: 0.90, payoff: 0 }, // Infinite Impermanence
    97268402: { roles: ROLE.HAND_TRAP, impact: 0.82, payoff: 0 }, // Effect Veiler
    27204311: { roles: ROLE.HAND_TRAP | ROLE.BREAKER, impact: 0.85, payoff: 0 }, // Nibiru
    94145021: { roles: ROLE.HAND_TRAP, impact: 0.80, payoff: 0 }, // Droll & Lock Bird
    24224830: { roles: ROLE.ANTI_HT, impact: 0.95, payoff: 0 },   // Called by the Grave
    65681983: { roles: ROLE.ANTI_HT, impact: 0.88, payoff: 0 },   // Crossout Designator
    54693926: { roles: ROLE.BREAKER, impact: 0.88, payoff: 0 },   // Dark Ruler No More
    24299458: { roles: ROLE.BREAKER, impact: 0.90, payoff: 0 },   // Forbidden Droplet
    14532163: { roles: ROLE.BREAKER, impact: 0.82, payoff: 0 },   // Lightning Storm
    18144506: { roles: ROLE.BREAKER, impact: 0.80, payoff: 0 },   // Harpie's Feather Duster
    84211599: { roles: ROLE.DRAW, impact: 0.90, payoff: 0 },      // Pot of Prosperity
    35261759: { roles: ROLE.DRAW, impact: 0.82, payoff: 0 },      // Pot of Desires
    32807846: { roles: ROLE.STARTER, impact: 0.85, payoff: 0 },   // Reinforcement of the Army
  };

  function normalizeFormat(format) {
    const upper = String(format || DEFAULT_FORMAT).trim().toUpperCase();
    return SUPPORTED_FORMATS.has(upper) ? upper : DEFAULT_FORMAT;
  }

  function getFormatLabel(format) {
    const normalized = normalizeFormat(format);
    if (normalized === 'OCG') return 'OCG';
    if (normalized === 'TCG') return 'TCG';
    return 'No Banlist';
  }

  function getCardFromLookup(cardLookup, id) {
    if (!cardLookup) return null;
    const numId = Number(id);
    if (typeof cardLookup.get === 'function') {
      return cardLookup.get(numId) || cardLookup.get(id) || cardLookup.get(String(id)) || null;
    }
    return cardLookup[numId] || cardLookup[id] || cardLookup[String(id)] || null;
  }

  /**
   * PSCT Heuristic Tagger สำหรับจัดบทบาทการ์ดจากการ์ดในแคช/API
   */
  function classifyCardPSCT(raw) {
    const canonicalId = Number(raw.canonicalId || raw.id);
    if (CURATED_STAPLES[canonicalId]) {
      const preset = CURATED_STAPLES[canonicalId];
      return {
        roles: preset.roles,
        impact: preset.impact,
        payoff: preset.payoff,
        requiresNS: false,
        lock: null,
        isHighLevelBrick: false,
        canNormalSummonPlay: false,
      };
    }

    const desc = raw.desc || '';
    const frame = (raw.frameType || raw.frame || '').toLowerCase();
    const typeStr = (raw.type || '').toLowerCase();
    const isExtra = /^(fusion|synchro|xyz|link)(_pendulum)?$/.test(frame);
    const isSpellOrTrap =
      frame === 'spell' || frame === 'trap' || typeStr.includes('spell') || typeStr.includes('trap');
    const isMainMonster = !isExtra && !isSpellOrTrap && (frame !== '' || typeStr.includes('monster'));
    const isPendulum = frame.includes('pendulum') || typeStr.includes('pendulum') || raw.scale != null;
    const rawLevel = raw.level ?? null;
    const level =
      rawLevel !== null && rawLevel !== '' && Number.isFinite(Number(rawLevel)) ? Number(rawLevel) : null;
    const canSelfSummonFromHand = /Special Summon this card \(?from your hand\)?/i.test(desc);
    const canNoTributeNS = /Normal Summon[^.]*without Tributing/i.test(desc);
    const cannotNS = /cannot be Normal Summoned\/Set/i.test(desc);

    let roles = 0;
    let impact = 0.5;
    let payoff = 0;

    // ตรวจ Hand Trap
    if (/\(Quick Effect\):[^.]*(discard|send) this card|activate this card from your hand/i.test(desc)) {
      roles |= ROLE.HAND_TRAP;
      impact = 0.72;
    }

    // ตรวจ Board Breaker
    if (/(Negate the effects of all|Destroy all|banish all|Send all)[^.]*(opponent controls|on the field)/i.test(desc)) {
      roles |= ROLE.BREAKER;
      impact = Math.max(impact, 0.75);
    }

    // ตรวจ Searcher / Starter
    if (!isExtra) {
      const hasSearch = /Add 1 [^.]* from your Deck to your hand/i.test(desc);
      const hasDeckSummon = /Special Summon 1 [^.]* from your Deck/i.test(desc);
      const onSummon = /If this card is Normal or Special Summoned:/i.test(desc);

      if ((frame === 'spell' && (hasSearch || hasDeckSummon)) || (onSummon && (hasSearch || hasDeckSummon))) {
        roles |= ROLE.STARTER;
      } else if (hasSearch) {
        roles |= ROLE.STARTER;
      }

      // ตรวจ Extender
      if (/If you control [^:]+: You can Special Summon this card|Special Summon this card from your hand/i.test(desc)) {
        roles |= ROLE.EXTENDER;
      }

      // ตรวจ Draw / Excavate
      if (/Draw 2 cards|Excavate the top \d+ cards of your Deck/i.test(desc)) {
        roles |= ROLE.DRAW;
      }

      // ตรวจ Garnet (ต้องอยู่ใน Deck เท่านั้น หรือใช้งานเดี่ยวๆ บนมือไม่ได้)
      const isRitual = frame === 'ritual' || frame === 'ritual_pendulum';
      if (roles === 0 && /while this card is in your Deck/i.test(desc)) {
        roles |= ROLE.GARNET;
      } else if (
        isMainMonster &&
        !(roles & (ROLE.STARTER | ROLE.EXTENDER | ROLE.HAND_TRAP | ROLE.DRAW)) &&
        (isRitual || (cannotNS && !canSelfSummonFromHand))
      ) {
        roles |= ROLE.GARNET;
      }
    }

    // ตรวจ End Board Payoff (Negate / Quick Disruption)
    if (isExtra || frame === 'trap') {
      if (
        /\(Quick Effect\):[^.]*(negate|destroy|banish|return[^.]*to the hand)/i.test(desc) ||
        /When your opponent activates a [^:]+:[^.]*negate/i.test(desc)
      ) {
        roles |= ROLE.PAYOFF;
        payoff = /negate the activation|negate the effect/i.test(desc) ? 1.3 : 0.9;
      }
    }

    // ตรวจ Summon Lock
    const lockMatch = desc.match(/cannot Special Summon[^.]*except ([A-Za-z\- ]+) monsters/i);
    const lock = lockMatch ? lockMatch[1].trim().toUpperCase() : null;

    const requiresNS =
      frame === 'effect' &&
      /If this card is Normal Summoned:/i.test(desc) &&
      !(roles & ROLE.EXTENDER);

    // มอนสเตอร์เลเวล 5+ ที่ลงเองจากมือไม่ได้ และไม่ใช่ Pendulum (Tribute Brick)
    const isHighLevelBrick =
      isMainMonster &&
      level !== null &&
      level >= 5 &&
      !isPendulum &&
      !(roles & (ROLE.STARTER | ROLE.EXTENDER | ROLE.HAND_TRAP | ROLE.DRAW | ROLE.GARNET)) &&
      !canSelfSummonFromHand &&
      !canNoTributeNS;

    // มอนสเตอร์ที่ลง Normal Summon ตั้งบอร์ดเทิร์นแรกได้ทันที (เผื่อเด็คยุคเก่า / Draft)
    const canNormalSummonPlay =
      isMainMonster &&
      !(roles & (ROLE.HAND_TRAP | ROLE.GARNET)) &&
      !isHighLevelBrick &&
      !cannotNS &&
      (level === null || level <= 4 || canNoTributeNS);

    return { roles, impact, payoff, requiresNS, lock, isHighLevelBrick, canNormalSummonPlay };
  }

  function toEvaluatorCard(raw) {
    const canonicalId = Number(raw.canonicalId || raw.id);
    const meta = classifyCardPSCT(raw);
    return {
      id: Number(raw.id),
      canonicalId,
      name: raw.name || `Card #${raw.id}`,
      frame: (raw.frameType || raw.frame || '').toLowerCase(),
      race: (raw.race || '').toUpperCase(),
      attr: (raw.attribute || raw.attr || '').toUpperCase(),
      arch: raw.archetype || raw.arch || '',
      banTCG: raw.banTCG ?? raw.banlist_info?.ban_tcg ?? null,
      banOCG: raw.banOCG ?? raw.banlist_info?.ban_ocg ?? null,
      ...meta,
    };
  }

  /**
   * ตรวจกฎขนาดเด็ค จำนวนซ้ำ (รวม Alt-Art) และ Banlist ตาม format ('NONE' | 'OCG' | 'TCG')
   */
  function validateDeck(parsedDeck, cardLookup, format = DEFAULT_FORMAT) {
    const normFormat = normalizeFormat(format);
    const main = Array.isArray(parsedDeck?.main) ? parsedDeck.main : [];
    const extra = Array.isArray(parsedDeck?.extra) ? parsedDeck.extra : [];
    const side = Array.isArray(parsedDeck?.side) ? parsedDeck.side : [];

    const errors = [];
    if (main.length < 40 || main.length > 60) {
      errors.push(`จำนวนการ์ด Main Deck (${main.length} ใบ) ต้องอยู่ระหว่าง 40–60 ใบ`);
    }
    if (extra.length > 15) {
      errors.push(`จำนวนการ์ด Extra Deck (${extra.length} ใบ) เกิน 15 ใบ`);
    }

    const counts = new Map();
    const representativeCard = new Map();

    for (const rawId of [...main, ...extra, ...side]) {
      const card = getCardFromLookup(cardLookup, rawId);
      const key = card ? Number(card.canonicalId || card.id) : Number(rawId);
      counts.set(key, (counts.get(key) || 0) + 1);
      if (card && !representativeCard.has(key)) {
        representativeCard.set(key, card);
      }
    }

    for (const [keyId, count] of counts.entries()) {
      const card = representativeCard.get(keyId);
      if (!card) {
        errors.push(`ไม่พบข้อมูลการ์ดรหัส ${keyId}`);
        continue;
      }
      const status =
        normFormat === 'TCG'
          ? (card.banTCG ?? card.banlist_info?.ban_tcg ?? null)
          : normFormat === 'OCG'
            ? (card.banOCG ?? card.banlist_info?.ban_ocg ?? null)
            : null;
      const maxAllowed =
        status === 'Banned' ? 0 : status === 'Limited' ? 1 : status === 'Semi-Limited' ? 2 : 3;

      if (count > maxAllowed) {
        const formatSuffix = normFormat === 'NONE' ? '' : ` ในฟอร์แมต ${normFormat}`;
        errors.push(`${card.name} ใส่ได้สูงสุด ${maxAllowed} ใบ${formatSuffix} (ใส่มา ${count} ใบ)`);
      }
    }

    return {
      isLegal: errors.length === 0,
      errors,
      format: normFormat,
    };
  }

  /**
   * Monte Carlo Hand Simulator (10,000 รอบ)
   */
  function runMonteCarlo(mainCards, iterations = 10000, rng = Math.random) {
    const n = mainCards.length;
    const deck = mainCards.slice();
    const drawCount = Math.min(6, n);
    let starter5 = 0;
    let starterExt5 = 0;
    let garnet5 = 0;
    let antiHT5 = 0;
    let disrupt6 = 0;
    let disruptAndStarter6 = 0;

    for (let iter = 0; iter < iterations; iter++) {
      // Partial Fisher-Yates สุ่มหยิบแค่ 6 ใบบนสุด
      for (let i = 0; i < drawCount; i++) {
        const j = i + Math.floor(rng() * (n - i));
        const tmp = deck[i];
        deck[i] = deck[j];
        deck[j] = tmp;
      }

      let s5 = 0;
      let e5 = 0;
      let g5 = 0;
      let h5 = 0;
      let p5 = 0;
      let a5 = 0;
      let d5 = 0;
      for (let i = 0; i < Math.min(5, n); i++) {
        const card = deck[i];
        const r = card.roles;
        if (r & ROLE.STARTER) s5++;
        if (r & ROLE.EXTENDER) e5++;
        if (r & ROLE.GARNET) g5++;
        if (card.isHighLevelBrick) h5++;
        if (card.canNormalSummonPlay) p5++;
        if (r & ROLE.ANTI_HT) a5++;
        if (r & ROLE.DRAW) d5++;
      }

      // นับการ์ดจั่ว (Draw) เป็นตัวช่วยเปิดมือ
      const effectiveS5 = s5 + (d5 > 0 ? 1 : 0);
      if (effectiveS5 >= 1) starter5++;
      if (effectiveS5 >= 1 && (e5 >= 1 || s5 >= 2)) starterExt5++;
      // ความเสี่ยงมือเน่า (เผื่อเด็คยุคเก่า: นับมอนสเตอร์ Lv 1-4 ที่ลงตั้งได้เป็นตัวประคองมือ)
      const hasBrick5 =
        g5 >= 1 ||
        (effectiveS5 === 0 && p5 === 0) ||
        (effectiveS5 === 0 && h5 >= 2) ||
        h5 >= 3;
      if (hasBrick5) garnet5++;
      if (a5 >= 1) antiHT5++;

      // มือ 6 ใบฝั่งเริ่มหลัง
      let s6 = s5;
      let dis6 = 0;
      for (let i = 0; i < drawCount; i++) {
        const r = deck[i].roles;
        if (i === 5 && (r & ROLE.STARTER)) s6++;
        if (r & (ROLE.HAND_TRAP | ROLE.BREAKER)) dis6++;
      }
      if (dis6 >= 2) disrupt6++;
      if (dis6 >= 1 && (s6 + (d5 > 0 ? 1 : 0)) >= 1) disruptAndStarter6++;
    }

    return {
      probStarter5: starter5 / iterations,
      probStarterExt5: starterExt5 / iterations,
      probGarnet5: garnet5 / iterations,
      probAntiHT5: antiHT5 / iterations,
      probDisrupt2Plus6: disrupt6 / iterations,
      probDisruptPlusStarter6: disruptAndStarter6 / iterations,
    };
  }

  const clamp = (val, min = 0, max = 100) => Math.max(min, Math.min(max, val));

  /**
   * ประเมินความเก่งของเด็คจาก parsedDeck ({ main, extra, side }) และ cardLookup
   */
  function evaluateParsedDeck(parsedDeck, cardLookup, options = {}) {
    const format = normalizeFormat(options.format);
    const iterations = Number.isFinite(options.iterations) && options.iterations > 0 ? options.iterations : 10000;
    const rng = typeof options.rng === 'function' ? options.rng : Math.random;

    const validation = validateDeck(parsedDeck, cardLookup, format);

    const mainCards = [];
    for (const id of parsedDeck?.main || []) {
      const raw = getCardFromLookup(cardLookup, id);
      if (raw) mainCards.push(toEvaluatorCard(raw));
    }

    const extraCards = [];
    for (const id of parsedDeck?.extra || []) {
      const raw = getCardFromLookup(cardLookup, id);
      if (raw) extraCards.push(toEvaluatorCard(raw));
    }

    if (mainCards.length < 10) {
      throw new Error('จำนวนการ์ดในไฟล์ .ydk น้อยเกินกว่าจะประเมินได้ (ต้องพบข้อมูลการ์ด Main Deck อย่างน้อย 10 ใบ)');
    }

    const mc = runMonteCarlo(mainCards, iterations, rng);

    // 1. Consistency Score
    const consistency = clamp(
      100 * (0.7 * Math.min(mc.probStarter5 / 0.9, 1) + 0.3 * Math.min(mc.probStarterExt5 / 0.8, 1)) -
        25 * mc.probGarnet5
    );

    // 2. Resilience Score
    const startersAndExt = mainCards.filter((c) => c.roles & (ROLE.STARTER | ROLE.EXTENDER));
    const nonNsRatio = startersAndExt.length
      ? startersAndExt.filter((c) => !c.requiresNS).length / startersAndExt.length
      : 0.5;
    const resilience = clamp(
      100 *
        (0.55 * Math.min(mc.probStarterExt5 / 0.65, 1) +
          0.25 * Math.min(mc.probAntiHT5 / 0.45, 1) +
          0.20 * nonNsRatio)
    );

    // 3. Going 2nd Score
    const disruptCards = mainCards.filter((c) => c.roles & (ROLE.HAND_TRAP | ROLE.BREAKER));
    const avgImpact = disruptCards.length
      ? disruptCards.reduce((sum, c) => sum + c.impact, 0) / disruptCards.length
      : 0;
    const goingSecond = clamp(
      100 *
        (0.45 * Math.min(mc.probDisrupt2Plus6 / 0.7, 1) +
          0.35 * Math.min(mc.probDisruptPlusStarter6 / 0.8, 1) +
          0.20 * avgImpact)
    );

    // 4. Ceiling Score (นับ Payoff ไม่ซ้ำชื่อ/Canonical ID)
    const uniquePayoffs = new Map();
    for (const c of [...mainCards, ...extraCards]) {
      if ((c.roles & ROLE.PAYOFF) && !uniquePayoffs.has(c.canonicalId)) {
        uniquePayoffs.set(c.canonicalId, c.payoff || 0.8);
      }
    }
    const totalPayoff = [...uniquePayoffs.values()].reduce((a, b) => a + b, 0);
    const ceiling = clamp(100 * (1 - Math.exp(-0.24 * totalPayoff)));

    // 5. Synergy & Lock Conflict
    const engineCards = mainCards.filter((c) => !(c.roles & (ROLE.HAND_TRAP | ROLE.BREAKER | ROLE.ANTI_HT)));
    const archCounts = {};
    for (const c of engineCards) {
      if (c.arch) archCounts[c.arch] = (archCounts[c.arch] || 0) + 1;
    }
    const connectedCount = engineCards.filter(
      (c) => (c.arch && archCounts[c.arch] >= 2) || (c.roles & ROLE.DRAW)
    ).length;
    const cohesion = engineCards.length ? connectedCount / engineCards.length : 0;

    // ตรวจ Lock Conflict กับ Extra Deck
    const locks = [...new Set(mainCards.map((c) => c.lock).filter(Boolean))];
    let lockConflicts = 0;
    const conflictDetails = [];
    for (const lockRace of locks) {
      const badExtras = extraCards.filter((ex) => ex.race && ex.race !== lockRace);
      if (badExtras.length > 0 && extraCards.length > 0) {
        lockConflicts++;
        conflictDetails.push(`มีการ์ดที่ล็อกเผ่า ${lockRace} ซึ่งขัดกับ ${badExtras[0].name} ใน Extra Deck`);
      }
    }
    const synergy = clamp(100 * cohesion - 15 * lockConflicts);

    // คะแนนรวมและเกรด
    const overallScore = Math.round(
      0.28 * consistency +
        0.22 * resilience +
        0.22 * goingSecond +
        0.16 * ceiling +
        0.12 * synergy
    );

    const grade =
      overallScore >= 88
        ? 'S'
        : overallScore >= 76
          ? 'A'
          : overallScore >= 62
            ? 'B'
            : overallScore >= 48
              ? 'C'
              : 'D';

    // สร้างคำแนะนำภาษาไทยแบบ Deterministic
    const diagnostics = [];
    if (mc.probStarter5 < 0.82) {
      diagnostics.push(
        `โอกาสเปิดติดตัวตั้งต้นอยู่ที่ ${(mc.probStarter5 * 100).toFixed(1)}% (เกณฑ์แนะนำ 85%+) ควรเพิ่ม Starter/Searcher หรือลดขนาดเด็คให้ใกล้ 40 ใบ`
      );
    }
    if (mc.probGarnet5 >= 0.20) {
      const brickCardNames = [
        ...new Set(
          mainCards
            .filter((c) => (c.roles & ROLE.GARNET) || c.isHighLevelBrick)
            .map((c) => c.name)
        ),
      ];
      if (brickCardNames.length > 0) {
        const preview = brickCardNames.slice(0, 5).join(', ');
        const extraSuffix = brickCardNames.length > 5 ? ` และอีก ${brickCardNames.length - 5} ใบ` : '';
        diagnostics.push(
          `ความเสี่ยงมือเน่าสูง (${(mc.probGarnet5 * 100).toFixed(1)}%) จากการ์ดที่เสี่ยงค้างมือ/ขาดตัวเดินเกม: ${preview}${extraSuffix}`
        );
      } else {
        diagnostics.push(
          `ความเสี่ยงมือเน่าสูง (${(mc.probGarnet5 * 100).toFixed(1)}%) เนื่องจากขาด Starter/Draw และมีมอนสเตอร์เลเวล 1–4 น้อยเกินไป`
        );
      }
    }
    if (mc.probDisrupt2Plus6 < 0.55) {
      diagnostics.push(
        `ฝั่งเริ่มหลังมีโอกาสเปิดติดตัวขัด/แก้บอร์ดอย่างน้อย 2 ใบเพียง ${(mc.probDisrupt2Plus6 * 100).toFixed(1)}% แนะนำเพิ่ม Hand Trap หรือ Board Breaker`
      );
    }
    diagnostics.push(...conflictDetails);

    return {
      overallScore,
      grade,
      format,
      deckCounts: {
        main: parsedDeck?.main?.length || 0,
        extra: parsedDeck?.extra?.length || 0,
        side: parsedDeck?.side?.length || 0,
      },
      validation: {
        isLegal: validation.isLegal,
        errors: validation.errors,
      },
      axes: {
        consistency: Math.round(consistency),
        resilience: Math.round(resilience),
        goingSecond: Math.round(goingSecond),
        ceiling: Math.round(ceiling),
        synergy: Math.round(synergy),
      },
      probabilities: {
        starterGoing1st: +(mc.probStarter5 * 100).toFixed(1),
        starterWithExtender1st: +(mc.probStarterExt5 * 100).toFixed(1),
        garnetRisk1st: +(mc.probGarnet5 * 100).toFixed(1),
        disruption2PlusGoing2nd: +(mc.probDisrupt2Plus6 * 100).toFixed(1),
      },
      diagnostics,
      evaluatedAt: new Date().toISOString(),
    };
  }

  /**
   * ดึงข้อมูลการ์ดจาก IndexedDB / YGOPRODeck API และ backfill archetype + banlist สำหรับหลายเด็คพร้อมกัน
   */
  async function resolveCardsForDecks(parsedDecks, existingCardMap = null) {
    const Api = root.YgoTower && root.YgoTower.Api;
    const cardMap = new Map();
    if (existingCardMap && typeof existingCardMap.forEach === 'function') {
      existingCardMap.forEach((v, k) => cardMap.set(Number(k), v));
    }

    const allIds = [];
    for (const deck of parsedDecks || []) {
      if (!deck) continue;
      for (const id of [...(deck.main || []), ...(deck.extra || []), ...(deck.side || [])]) {
        const num = Number(id);
        if (Number.isFinite(num) && num > 0 && !cardMap.has(num)) {
          allIds.push(num);
        }
      }
    }

    if (allIds.length > 0 && Api && typeof Api.getCardsByIds === 'function') {
      const fetched = await Api.getCardsByIds(allIds);
      fetched.forEach((v, k) => cardMap.set(Number(k), v));
    }

    if (Api && typeof Api.backfillEvaluatorMetadata === 'function') {
      const cardsToCheck = Array.from(cardMap.values());
      const backfilled = await Api.backfillEvaluatorMetadata(cardsToCheck);
      backfilled.forEach((v, k) => cardMap.set(Number(k), v));
    }

    return cardMap;
  }

  /**
   * ประเมินผลไฟล์ .ydk แบบครบวงจร (Parse -> Resolve Cards -> Evaluate)
   */
  async function evaluateYdk(ydkText, options = {}) {
    const Ydk = root.YgoTower && root.YgoTower.Ydk;
    if (!Ydk || typeof Ydk.parseYdk !== 'function') {
      throw new Error('ไม่พบโมดูล YgoTower.Ydk');
    }
    const parsed = Ydk.parseYdk(ydkText);
    const cardMap = await resolveCardsForDecks([parsed], options.cardMap || null);
    return evaluateParsedDeck(parsed, cardMap, options);
  }

  return {
    DEFAULT_FORMAT,
    ROLE,
    CURATED_STAPLES,
    normalizeFormat,
    getFormatLabel,
    classifyCardPSCT,
    validateDeck,
    runMonteCarlo,
    evaluateParsedDeck,
    resolveCardsForDecks,
    evaluateYdk,
  };
});
