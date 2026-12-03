(function (root, factory) {
  const exported = factory(root);
  if (typeof module === 'object' && module.exports) {
    module.exports = exported;
  } else {
    root.YgoTower = root.YgoTower || {};
    root.YgoTower.BattleDialog = exported;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  const ERA_LORE = {
    1: { label: 'DM ERA (2000–2004)', defaultAce: 'Dark Magician' },
    2: { label: 'GX ERA (2004–2008)', defaultAce: 'Elemental HERO Neos' },
    3: { label: "5D's ERA (2008–2011)", defaultAce: 'Stardust Dragon' },
    4: { label: 'ZEXAL ERA (2011–2014)', defaultAce: 'Number 39: Utopia' },
    5: { label: 'ARC-V ERA (2014–2017)', defaultAce: 'Odd-Eyes Pendulum Dragon' },
    6: { label: 'VRAINS ERA (2017–2020)', defaultAce: 'Decode Talker' },
    7: { label: 'MODERN ERA (2020–2026)', defaultAce: 'Divine Arsenal AA-ZEUS' },
  };

  // Generic hand-traps / staples that should not outrank a deck's true boss monster
  const STAPLE_MONSTER_IDS = new Set([
    14558127, // Ash Blossom & Joyous Spring
    23434538, // Maxx "C"
    97268402, // Effect Veiler
    27204311, // Nibiru, the Primal Being
    94145021, // Droll & Lock Bird
    59438930, // Ghost Ogre & Snow Rabbit
    73642296, // Ghost Belle & Haunted Mansion
    52038441, // Ghost Mourner & Moonlit Chill
    42141493, // Mulcharmy Fuwalos
    84192580, // Mulcharmy Purulia
    87126721, // Mulcharmy Meowls
    60643553, // Ghost Reaper & Winter Cherries
    62015408, // Ghost Sister & Spooky Dogwood
    9753964,  // Phantazmay
    24508238, // D.D. Crow
  ]);

  const bucketQueues = new Map();
  const aceCache = new Map();

  let activeCleanup = null;
  let audioCtx = null;

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function shuffleCopy(arr, rng = Math.random) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function getPool() {
    if (root.YgoTower && root.YgoTower.DialogPool) {
      return root.YgoTower.DialogPool;
    }
    if (typeof require === 'function') {
      try {
        return require('../data/dialogPool.js');
      } catch {
        return null;
      }
    }
    return null;
  }

  function getPoolStats() {
    const pool = getPool();
    if (!pool) return { total: 0, bySituation: {} };
    let total = 0;
    const bySituation = {};
    for (const [sit, roles] of Object.entries(pool)) {
      let sitTotal = 0;
      for (const arr of Object.values(roles || {})) {
        if (Array.isArray(arr)) sitTotal += arr.length;
      }
      bySituation[sit] = sitTotal;
      total += sitTotal;
    }
    return { total, bySituation };
  }

  function fillTemplate(tpl, vars) {
    return String(tpl || '').replace(/\{(\w+)\}/g, (_, k) => (vars[k] !== undefined ? vars[k] : ''));
  }

  function drawFromPool(situation, role, rng = Math.random) {
    const pool = getPool();
    if (!pool) return null;
    const sitBuckets = pool[situation];
    if (!sitBuckets) return null;

    let resolvedRole = role;
    let list = sitBuckets[resolvedRole];
    if (!Array.isArray(list) || list.length === 0) {
      const fallbackKeys = Object.keys(sitBuckets).filter(
        (k) => Array.isArray(sitBuckets[k]) && sitBuckets[k].length > 0
      );
      if (!fallbackKeys.length) return null;
      resolvedRole = fallbackKeys[0];
      list = sitBuckets[resolvedRole];
    }

    const key = `${situation}:${resolvedRole}`;
    let queue = bucketQueues.get(key);
    if (!queue || queue.length === 0) {
      queue = shuffleCopy(list, rng);
    }
    const tpl = queue.pop();
    bucketQueues.set(key, queue);

    return {
      tpl,
      bucketTotal: list.length,
      remaining: queue.length,
      resolvedRole,
    };
  }

  function generateDialogDetailed(opts = {}) {
    const floor = Math.min(7, Math.max(1, Number(opts.floor) || 1));
    const role = ['guard', 'miniboss', 'boss'].includes(opts.role) ? opts.role : 'guard';
    const lore = ERA_LORE[floor] || ERA_LORE[1];
    const situation = opts.situation || 'pre_duel';
    const ace = (opts.aceCard && String(opts.aceCard).trim()) || lore.defaultAce;

    const vars = {
      name: (opts.name && String(opts.name).trim()) || 'Duelist',
      ace,
      era: lore.label,
      eraLabel: lore.label,
      rematchCost: opts.rematchCost ?? 100,
    };

    const drawn = drawFromPool(situation, role, opts.rng);
    if (drawn) {
      return {
        text: fillTemplate(drawn.tpl, vars),
        ace,
        eraLabel: lore.label,
        bucketTotal: drawn.bucketTotal,
        remaining: drawn.remaining,
        fromPool: true,
      };
    }

    // Minimal fallback if DialogPool is not loaded
    const fallbacks = {
      pre_duel: `ข้าคือ ${vars.name}! จงรับมือพลังของ ${vars.ace} แห่ง ${vars.era} ซะ... Duel!`,
      player_win: `อึก...! แม้แต่ ${vars.ace} ยังโค่นเจ้าไม่ได้... ข้ายอมรับในฝีมือของเจ้าแล้ว!`,
      player_lose: `นี่แหละคือจุดจบของเจ้าต่อหน้า ${vars.ace}! จงจำความพ่ายแพ้นี้ไว้ให้ดี!`,
      bo3_tie: `1 ต่อ 1 งั้นหรือ... เกมตัดสินนี้แหละ ข้าจะปลดปล่อยพลังที่แท้จริงของ ${vars.ace} ออกมา!`,
      bo3_player_lead: `แค่เกมแรกเท่านั้น! เกมหน้า ${vars.ace} จะพลิกสถานการณ์กลับมาเอาคืนให้สาสม!`,
      bo3_opp_lead: `อีกเพียงชัยชนะเดียว เกมนี้ก็จบแล้ว! เจ้าจะรอดจาก ${vars.ace} ได้อย่างไร?`,
      floor_clear: `อ๊ากก!! ${vars.ace} พังทลายลงแล้ว... ประตูสู่ชั้นถัดไปเป็นของเจ้า!`,
      penalty_taunt: `ประตูชัยชนะปิดลงชั่วคราว! จ่าย ${vars.rematchCost} DP เพื่อ Rematch กับ ${vars.ace} หรือถอยไปตั้งหลักใหม่ซะ!`,
    };

    return {
      text: fallbacks[situation] || fallbacks.pre_duel,
      ace,
      eraLabel: lore.label,
      bucketTotal: 0,
      remaining: 0,
      fromPool: false,
    };
  }

  function generateDialog(opts = {}) {
    return generateDialogDetailed(opts).text;
  }

  function scoreMonsterForAce(card, inExtra) {
    if (!card || !card.name) return -99999;
    const frame = String(card.frameType || card.frame || '').toLowerCase();
    const typeStr = String(card.type || '').toLowerCase();
    const isSpellTrap =
      frame === 'spell' || frame === 'trap' || typeStr.includes('spell') || typeStr.includes('trap');
    if (isSpellTrap) return -50000;

    const id = Number(card.canonicalId || card.id || 0);
    if (STAPLE_MONSTER_IDS.has(id)) return -3000;

    const atk = Number(card.atk);
    const atkVal = Number.isFinite(atk) && atk >= 0 ? atk : 0;
    const level = Number(card.level) || 0;
    const isExtraFrame = /^(fusion|synchro|xyz|link)(_pendulum)?$/.test(frame) || inExtra;
    const isRitual = frame === 'ritual' || typeStr.includes('ritual');

    let score = atkVal;
    if (isExtraFrame) score += 1200;
    else if (isRitual) score += 900;
    if (level >= 7) score += 700;
    if (atkVal >= 2500) score += 450;
    if (/dragon|knight|king|queen|emperor|lord|god|avatar|chaos|number|hero|magician|eyes/i.test(card.name)) {
      score += 120;
    }
    return score;
  }

  function pickAceFromCards(parsedDeck, cardLookup, floor = 1) {
    const lore = ERA_LORE[Math.min(7, Math.max(1, Number(floor) || 1))] || ERA_LORE[1];
    if (!parsedDeck || !cardLookup) {
      return { name: lore.defaultAce, fromDeck: false };
    }

    const extraIds = Array.isArray(parsedDeck.extra) ? parsedDeck.extra : [];
    const mainIds = Array.isArray(parsedDeck.main) ? parsedDeck.main : [];
    const extraSet = new Set(extraIds.map(Number));
    const orderedUnique = [...new Set([...extraIds, ...mainIds].map(Number))].filter((id) => id > 0);

    let bestCard = null;
    let bestScore = -Infinity;

    for (const id of orderedUnique) {
      const card =
        typeof cardLookup.get === 'function'
          ? cardLookup.get(id) || cardLookup.get(String(id))
          : cardLookup[id] || cardLookup[String(id)];
      if (!card) continue;
      const sc = scoreMonsterForAce(card, extraSet.has(id));
      if (sc > bestScore) {
        bestScore = sc;
        bestCard = card;
      }
    }

    if (bestCard && bestScore > -10000) {
      return { name: bestCard.name, fromDeck: true };
    }
    return { name: lore.defaultAce, fromDeck: false };
  }

  async function resolveOpponentAceCard(opp, floor = 1, db = null) {
    const lore = ERA_LORE[Math.min(7, Math.max(1, Number(floor) || 1))] || ERA_LORE[1];
    if (!opp) return { name: lore.defaultAce, fromDeck: false };
    if (opp.aceCard && String(opp.aceCard).trim()) {
      return { name: String(opp.aceCard).trim(), fromDeck: true };
    }

    const ydkRaw = opp.ydkRaw ? String(opp.ydkRaw) : '';
    if (!ydkRaw.trim()) {
      return { name: lore.defaultAce, fromDeck: false };
    }

    const cacheKey = `${opp.rosterId || opp.name || ''}:${floor}:${ydkRaw.length}:${ydkRaw.slice(0, 64)}`;
    if (aceCache.has(cacheKey)) {
      return aceCache.get(cacheKey);
    }

    const Ydk =
      (root.YgoTower && root.YgoTower.Ydk) ||
      (typeof require === 'function' ? (() => { try { return require('../engine/ydk.js'); } catch { return null; } })() : null);
    if (!Ydk || typeof Ydk.parseYdk !== 'function') {
      return { name: lore.defaultAce, fromDeck: false };
    }

    const parsed = Ydk.parseYdk(ydkRaw);
    const allIds = [...new Set([...(parsed.extra || []), ...(parsed.main || [])].map(Number))].filter(
      (id) => Number.isFinite(id) && id > 0
    );
    if (!allIds.length) {
      return { name: lore.defaultAce, fromDeck: false };
    }

    const targetDb = db || (root.YgoTower && root.YgoTower.DB && root.YgoTower.DB.getDB && root.YgoTower.DB.getDB());
    if (!targetDb || !targetDb.cards) {
      return { name: lore.defaultAce, fromDeck: false };
    }

    try {
      let cards = [];
      if (typeof targetDb.cards.bulkGet === 'function') {
        cards = await targetDb.cards.bulkGet(allIds);
      } else if (typeof targetDb.cards.get === 'function') {
        cards = await Promise.all(allIds.map((id) => targetDb.cards.get(id)));
      }
      const lookup = new Map();
      for (const c of cards) {
        if (c && c.id != null) lookup.set(Number(c.id), c);
      }
      const resolved = pickAceFromCards(parsed, lookup, floor);
      if (resolved.fromDeck) {
        aceCache.set(cacheKey, resolved);
      }
      return resolved;
    } catch {
      return { name: lore.defaultAce, fromDeck: false };
    }
  }

  function isMuted() {
    const fx = root.YgoTower && root.YgoTower.BattleEffects;
    return fx && typeof fx.isMuted === 'function' ? fx.isMuted() : false;
  }

  function getAudioContext() {
    if (isMuted() || typeof window === 'undefined') return null;
    if (audioCtx) {
      if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
      return audioCtx;
    }
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    audioCtx = new Ctx();
    return audioCtx;
  }

  function playBlip(role) {
    try {
      const ctx = getAudioContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const baseFreq = role === 'boss' ? 240 : role === 'miniboss' ? 340 : 440;
      osc.type = role === 'boss' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(baseFreq + Math.random() * 45, now);
      gain.gain.setValueAtTime(0.022, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.038);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.045);
    } catch {
      // Optional audio
    }
  }

  function playPreDuelChime() {
    try {
      const ctx = getAudioContext();
      if (!ctx) return;
      const play = (f, off, dur) => {
        const t = ctx.currentTime + off;
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'triangle';
        o.frequency.setValueAtTime(f, t);
        g.gain.setValueAtTime(0.001, t);
        g.gain.exponentialRampToValueAtTime(0.08, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g);
        g.connect(ctx.destination);
        o.start(t);
        o.stop(t + dur + 0.02);
      };
      play(392.0, 0, 0.1);
      play(587.33, 0.07, 0.18);
    } catch {
      // Optional audio
    }
  }

  function renderPortraitHtml(name, role, floor, size) {
    const AvatarGen = root.YgoTower && root.YgoTower.AvatarGenerator;
    if (AvatarGen && typeof AvatarGen.generateAvatarSvg === 'function') {
      return AvatarGen.generateAvatarSvg({ name, role, floor, size });
    }
    const icon = role === 'boss' ? '👑' : role === 'miniboss' ? '⚔️' : '🛡️';
    return `<span class="avatar-emoji-fallback" aria-hidden="true">${icon}</span>`;
  }

  function resolveResultMeta(opts) {
    const { won, res = {}, opponentName, role, clearedFloor, bo3Note, hasPenalty } = opts;
    if (res.seasonCompleted) {
      return {
        situation: 'floor_clear',
        effectTier: 'champion',
        bannerTier: 'tier-floor',
        bannerText: '👑 KING OF DUELIST — CHAMPION!',
        notePill: 'เคลียร์หอคอยครบทั้ง 7 ชั้นแล้ว!',
      };
    }
    if (res.floorCleared) {
      return {
        situation: 'floor_clear',
        effectTier: 'floor',
        bannerTier: 'tier-floor',
        bannerText: `🏆 FLOOR ${clearedFloor} CLEARED!`,
        notePill: `ปลดล็อกซองชั้นที่ ${clearedFloor}`,
      };
    }
    if (hasPenalty) {
      return {
        situation: 'penalty_taunt',
        effectTier: 'penalty',
        bannerTier: 'tier-lose',
        bannerText: `💀 CHECKPOINT TRIGGERED`,
        notePill: 'เลือกจ่าย DP Rematch หรือกลับไปสู้ทหารยาม',
      };
    }
    if (role === 'boss' && !res.matchEnded && opts.bossState) {
      const w = Number(opts.bossState.bo3Wins) || 0;
      const l = Number(opts.bossState.bo3Losses) || 0;
      if (w === 1 && l === 1) {
        return {
          situation: 'bo3_tie',
          effectTier: won ? 'victory' : 'defeat',
          bannerTier: won ? 'tier-win' : 'tier-lose',
          bannerText: `⚡ BOSS BO3 MATCH POINT (1 - 1)`,
          notePill: 'เกมชี้ชะตา Best of 3!',
        };
      }
      if (w > l) {
        return {
          situation: 'bo3_player_lead',
          effectTier: 'victory',
          bannerTier: 'tier-win',
          bannerText: `⚔️ BOSS BO3 GAME WIN (${w} - ${l})`,
          notePill: `ต้องการอีก 1 ชัยชนะ`,
        };
      }
      return {
        situation: 'bo3_opp_lead',
        effectTier: 'defeat',
        bannerTier: 'tier-lose',
        bannerText: `💔 BOSS BO3 GAME LOSS (${w} - ${l})`,
        notePill: 'ยังเหลือโอกาสพลิกเกมใน Bo3',
      };
    }
    if (won) {
      return {
        situation: 'player_win',
        effectTier: 'victory',
        bannerTier: 'tier-win',
        bannerText: `⚔️ VICTORY OVER ${String(opponentName || 'OPPONENT').toUpperCase()}`,
        notePill: bo3Note ? `Boss Bo3 (${bo3Note})` : '',
      };
    }
    return {
      situation: 'player_lose',
      effectTier: 'defeat',
      bannerTier: 'tier-lose',
      bannerText: `💔 DEFEATED BY ${String(opponentName || 'OPPONENT').toUpperCase()}`,
      notePill: bo3Note ? `Boss Bo3 (${bo3Note})` : '',
    };
  }

  function show(opts = {}) {
    if (typeof document === 'undefined' || !document.body || typeof document.createElement !== 'function') {
      return null;
    }

    if (activeCleanup) {
      activeCleanup();
      activeCleanup = null;
    }

    const Constants = root.YgoTower && root.YgoTower.Constants;
    const BattleEffects = root.YgoTower && root.YgoTower.BattleEffects;

    const floor = Math.min(7, Math.max(1, Number(opts.floor) || 1));
    const role = ['guard', 'miniboss', 'boss'].includes(opts.role) ? opts.role : 'guard';
    const name = opts.name || opts.opponentName || 'Duelist';
    const situation = opts.situation || 'pre_duel';
    const floorMeta = Constants && Constants.FLOORS ? Constants.FLOORS.find((f) => f.floor === floor) : null;
    const eraAccent = (floorMeta && floorMeta.theme && floorMeta.theme.neon) || '#fbbf24';

    const bannerTier = opts.bannerTier || 'tier-pre';
    const dlgAccent =
      bannerTier === 'tier-win' || bannerTier === 'tier-floor'
        ? '#34d399'
        : bannerTier === 'tier-lose'
          ? '#f87171'
          : eraAccent;

    const genRes = generateDialogDetailed({
      name,
      role,
      floor,
      aceCard: opts.aceCard,
      situation,
      rematchCost: opts.rematchCost,
    });

    const backdrop = document.createElement('div');
    backdrop.className = 'vn-dialog-backdrop';
    backdrop.style.setProperty('--dlg-accent', dlgAccent);

    let canvas = null;
    let stopParticles = () => {};
    if (opts.withParticles && BattleEffects && typeof BattleEffects.startParticles === 'function') {
      canvas = document.createElement('canvas');
      canvas.className = 'battle-fx-canvas';
      backdrop.appendChild(canvas);
    }

    const rewardsHtml = (opts.pills || []).join('');
    const poolCounterHtml = genRes.fromPool
      ? `<span class="battle-fx-pill battle-fx-pill--muted" id="vnPoolBadge" title="สุ่มไม่ซ้ำในหมวดนี้">📚 ${genRes.bucketTotal - genRes.remaining}/${genRes.bucketTotal}</span>`
      : '';

    const stage = document.createElement('div');
    stage.className = 'vn-stage';
    stage.innerHTML = `
      <div class="vn-result-banner ${escapeHtml(bannerTier)}">${escapeHtml(opts.bannerText || '⚔️ DUELIST ENCOUNTER')}</div>
      <div class="vn-box" id="vnBox" role="dialog" aria-live="polite">
        <div class="vn-portrait-wrap">
          ${renderPortraitHtml(name, role, floor, 124)}
          <div class="vn-portrait-aura"></div>
        </div>
        <div class="vn-body">
          <div class="vn-speaker-row">
            <div class="vn-speaker-left">
              <span class="vn-nameplate">${escapeHtml(name)}</span>
              <span class="badge badge-${escapeHtml(role)}">${role === 'boss' ? 'BOSS' : role === 'miniboss' ? 'MINIBOSS' : 'GUARD'}</span>
              <span class="vn-meta-chip">${escapeHtml(genRes.eraLabel)}</span>
            </div>
            <span class="vn-meta-chip">🃏 Ace: ${escapeHtml(genRes.ace)}</span>
          </div>
          <div class="vn-text" id="vnText"></div>
          <div class="vn-footer">
            <div class="vn-rewards">
              ${rewardsHtml}
              ${poolCounterHtml}
            </div>
            <div class="vn-controls">
              <button type="button" class="btn btn-sm btn-gold" id="vnCloseBtn">${escapeHtml(opts.closeLabel || (situation === 'pre_duel' ? '⚔️ พร้อมดวล! (ปิด)' : 'ไปต่อ ▶'))}</button>
              <span class="vn-hint"><span class="vn-next-arrow">▼</span> คลิกกล่องเพื่อข้าม/ปิด</span>
            </div>
          </div>
        </div>
      </div>
    `;
    backdrop.appendChild(stage);
    document.body.appendChild(backdrop);

    if (opts.shake) {
      document.body.classList.remove('battle-fx-shake');
      void document.body.offsetWidth;
      document.body.classList.add('battle-fx-shake');
    }

    if (canvas && BattleEffects && typeof BattleEffects.startParticles === 'function') {
      stopParticles = BattleEffects.startParticles(canvas, opts.effectTier || 'victory');
    }

    if (opts.soundTier && BattleEffects && typeof BattleEffects.playSound === 'function') {
      BattleEffects.playSound(opts.soundTier);
    } else if (situation === 'pre_duel') {
      playPreDuelChime();
    }

    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => backdrop.classList.add('is-open'));
    } else {
      backdrop.classList.add('is-open');
    }

    const textEl = stage.querySelector('#vnText');
    const closeBtn = stage.querySelector('#vnCloseBtn');
    const boxEl = stage.querySelector('#vnBox');

    let fullText = genRes.text;
    let isTyping = false;
    let typeTimer = 0;
    let dismissed = false;

    const stopTypewriter = () => {
      if (typeTimer) {
        clearInterval(typeTimer);
        typeTimer = 0;
      }
      isTyping = false;
    };

    const finishTypewriterNow = () => {
      stopTypewriter();
      if (textEl) textEl.textContent = fullText;
    };

    const startTypewriter = (text) => {
      stopTypewriter();
      fullText = text;
      if (!textEl) return;
      isTyping = true;
      textEl.innerHTML = '<span class="vn-cursor"></span>';
      let idx = 0;
      typeTimer = setInterval(() => {
        idx += 2;
        if (idx >= fullText.length) {
          finishTypewriterNow();
          return;
        }
        textEl.innerHTML = `${escapeHtml(fullText.slice(0, idx))}<span class="vn-cursor"></span>`;
        if (idx % 6 === 0) playBlip(role);
      }, 22);
    };

    const cleanupImmediate = () => {
      if (dismissed) return;
      dismissed = true;
      stopTypewriter();
      document.removeEventListener('keydown', onKeyDown);
      document.body.classList.remove('battle-fx-shake');
      stopParticles();
      backdrop.remove();
      if (activeCleanup === cleanupImmediate) {
        activeCleanup = null;
      }
    };

    const focusArenaTarget = () => {
      if (typeof opts.onClose === 'function') {
        opts.onClose();
      }
      const target =
        opts.focusTarget ||
        (typeof document.querySelector === 'function' && document.querySelector('.arena-stage')) ||
        (typeof document.getElementById === 'function' && document.getElementById('arenaStage')) ||
        null;
      if (!target) return;

      if (typeof target.setAttribute === 'function' && !target.hasAttribute('tabindex')) {
        target.setAttribute('tabindex', '-1');
      }
      if (typeof target.scrollIntoView === 'function') {
        target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      if (typeof target.focus === 'function') {
        try {
          target.focus({ preventScroll: true });
        } catch {
          target.focus();
        }
      }
      if (target.classList) {
        target.classList.remove('is-dialog-focus');
        void target.offsetWidth;
        target.classList.add('is-dialog-focus');
        setTimeout(() => {
          target.classList.remove('is-dialog-focus');
        }, 950);
      }
    };

    const dismiss = () => {
      if (dismissed) return;
      dismissed = true;
      stopTypewriter();
      document.removeEventListener('keydown', onKeyDown);
      document.body.classList.remove('battle-fx-shake');
      backdrop.classList.remove('is-open');
      focusArenaTarget();
      setTimeout(() => {
        stopParticles();
        backdrop.remove();
        if (activeCleanup === cleanupImmediate) {
          activeCleanup = null;
        }
      }, 220);
    };

    const onKeyDown = (e) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (isTyping) finishTypewriterNow();
        else dismiss();
      }
    };

    if (boxEl) {
      boxEl.addEventListener('click', (e) => {
        if (e.target && e.target.closest && e.target.closest('button')) return;
        if (isTyping) finishTypewriterNow();
        else dismiss();
      });
    }

    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) {
        if (isTyping) finishTypewriterNow();
        else dismiss();
      }
    });

    if (closeBtn) {
      closeBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        dismiss();
      });
    }

    document.addEventListener('keydown', onKeyDown);
    activeCleanup = cleanupImmediate;
    startTypewriter(fullText);

    return { close: dismiss, finishTyping: finishTypewriterNow };
  }

  function showPreDuel(opts = {}) {
    const role = ['guard', 'miniboss', 'boss'].includes(opts.role) ? opts.role : 'guard';
    const name = opts.name || 'Duelist';
    const bannerMap = {
      boss: `👑 BOSS CHALLENGE — ${name.toUpperCase()}`,
      miniboss: `⚔️ MINIBOSS ENCOUNTER — ${name.toUpperCase()}`,
      guard: `🛡️ GUARD ENCOUNTER — ${name.toUpperCase()}`,
    };
    return show({
      ...opts,
      situation: 'pre_duel',
      bannerTier: 'tier-pre',
      bannerText: opts.bannerText || bannerMap[role],
      closeLabel: opts.closeLabel || '⚔️ พร้อมดวล! (ปิด)',
      withParticles: false,
      shake: false,
    });
  }

  function showResult(opts = {}) {
    const meta = resolveResultMeta(opts);
    const res = opts.res || {};
    const pills = [];
    if (res.dpEarned > 0) {
      pills.push(`<span class="battle-fx-pill battle-fx-pill--dp">+${res.dpEarned} DP</span>`);
    }
    if (res.evpEarned > 0) {
      pills.push(`<span class="battle-fx-pill battle-fx-pill--event">+${res.evpEarned} EvP</span>`);
    }
    const triggeredList =
      res.triggeredEvents || (res.triggeredEvent ? [{ type: res.triggeredEvent }] : []);
    for (const ev of triggeredList) {
      if (ev.type === 'free_pack') {
        pills.push(`<span class="battle-fx-pill battle-fx-pill--event">🎁 ครบ ${ev.threshold || 4} EvP! รับซองฟรี</span>`);
      } else if (ev.type === 'pick_card') {
        pills.push(`<span class="battle-fx-pill battle-fx-pill--event">🌟 ครบ ${ev.threshold || 8} EvP! เลือกการ์ดฟรี 1 ใบ</span>`);
      }
    }
    if (meta.notePill) {
      pills.push(`<span class="battle-fx-pill battle-fx-pill--muted">${escapeHtml(meta.notePill)}</span>`);
    }

    const isLoss = meta.effectTier === 'defeat' || meta.effectTier === 'penalty';

    return show({
      name: opts.opponentName,
      role: opts.role,
      floor: opts.floor || opts.clearedFloor || 1,
      aceCard: opts.aceCard,
      rematchCost: opts.rematchCost,
      situation: meta.situation,
      bannerTier: meta.bannerTier,
      bannerText: meta.bannerText,
      effectTier: meta.effectTier,
      soundTier: meta.effectTier,
      withParticles: true,
      shake: isLoss,
      pills,
      closeLabel: 'ไปต่อ ▶',
    });
  }

  function close() {
    if (activeCleanup) {
      activeCleanup();
      activeCleanup = null;
    }
  }

  return {
    ERA_LORE,
    getPoolStats,
    generateDialog,
    generateDialogDetailed,
    pickAceFromCards,
    resolveOpponentAceCard,
    resolveResultMeta,
    show,
    showPreDuel,
    showResult,
    close,
  };
});
