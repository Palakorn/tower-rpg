(function (root) {
  root.YgoTower = root.YgoTower || {};
  root.YgoTower.Views = root.YgoTower.Views || {};

  let selectedFloorState = {
    seasonId: null,
    lastCurrentFloor: null,
    selectedFloor: null,
    targetRole: null,
    targetIndex: 0,
  };

  let towerOrderAsc = false; // Default: 7 -> 1 (summit at top)

  const SCOPE_LABELS = {
    all: 'ทั้งชั้น',
    guards: 'ทหารยาม',
    minibosses: 'มินิบอส',
    boss: 'บอสประจำชั้น',
  };

  const ERA_SCENERY_BY_FLOOR = {
    1: `<svg class="era-scenery" viewBox="0 0 500 110" preserveAspectRatio="none" aria-hidden="true"><rect x="260" y="15" width="24" height="95" fill="#fbbf24"/><rect x="305" y="5" width="28" height="105" fill="#f59e0b"/><rect x="355" y="20" width="22" height="90" fill="#fbbf24"/><polygon points="430,108 468,24 506,108" fill="#d97706"/></svg>`,
    2: `<svg class="era-scenery" viewBox="0 0 500 110" preserveAspectRatio="none" aria-hidden="true"><path d="M280 110c0-42 32-70 70-70s70 28 70 70z" fill="#38bdf8"/><rect x="265" y="88" width="170" height="22" fill="#0284c7"/><rect x="342" y="22" width="16" height="20" fill="#7dd3fc"/></svg>`,
    3: `<svg class="era-scenery" viewBox="0 0 500 110" preserveAspectRatio="none" aria-hidden="true"><rect x="250" y="34" width="22" height="76" fill="#60a5fa"/><rect x="282" y="16" width="28" height="94" fill="#3b82f6"/><rect x="320" y="42" width="24" height="68" fill="#60a5fa"/><path d="M230 96 Q360 32 490 92" stroke="#93c5fd" stroke-width="4" fill="none"/></svg>`,
    4: `<svg class="era-scenery" viewBox="0 0 500 110" preserveAspectRatio="none" aria-hidden="true"><polygon points="240,110 380,10 410,10 290,110" fill="#e879f9"/><polygon points="330,110 440,0 470,0 380,110" fill="#a855f7"/><circle cx="385" cy="54" r="32" stroke="#f0abfc" stroke-width="2" fill="none"/></svg>`,
    5: `<svg class="era-scenery" viewBox="0 0 500 110" preserveAspectRatio="none" aria-hidden="true"><polygon points="270,110 290,14 310,110" fill="#a855f7"/><polygon points="340,110 365,6 390,110" fill="#c084fc"/><polygon points="415,110 438,22 460,110" fill="#7c3aed"/></svg>`,
    6: `<svg class="era-scenery" viewBox="0 0 500 110" preserveAspectRatio="none" aria-hidden="true"><path d="M240 25h250M240 55h250M240 85h250M290 0v110M350 0v110M410 0v110" stroke="#22d3ee" stroke-width="1.5"/><rect x="330" y="18" width="42" height="72" stroke="#67e8f9" stroke-width="2.5" fill="rgba(34,211,238,0.12)"/></svg>`,
    7: `<svg class="era-scenery" viewBox="0 0 500 110" preserveAspectRatio="none" aria-hidden="true"><path d="M270 105 Q320 20 390 48 Q350 70 360 105z" fill="#ef4444"/><path d="M365 105 Q415 10 485 38 Q440 65 448 105z" fill="#f97316"/></svg>`,
  };

  const ERA_EMBLEM_BY_FLOOR = {
    1: `<svg viewBox="0 0 64 64" width="38" height="38" fill="none" aria-hidden="true"><polygon points="32,54 11,18 53,18" fill="#f59e0b" stroke="#fef08a" stroke-width="2.5"/><path d="M21 31c4-4 18-4 22 0-4 4-18 4-22 0z" fill="#1e1304" stroke="#fef08a" stroke-width="1.6"/><circle cx="32" cy="31" r="3" fill="#fde047"/></svg>`,
    2: `<svg viewBox="0 0 64 64" width="38" height="38" fill="none" aria-hidden="true"><path d="M12 22l18 10-8 14-10-24zM52 22L34 32l8 14 10-24z" fill="#38bdf8" stroke="#bae6fd" stroke-width="1.8"/><circle cx="32" cy="30" r="10" fill="#0c2d48" stroke="#7dd3fc" stroke-width="2.5"/></svg>`,
    3: `<svg viewBox="0 0 64 64" width="38" height="38" fill="none" aria-hidden="true"><circle cx="32" cy="32" r="20" stroke="#93c5fd" stroke-width="3" stroke-dasharray="10 4"/><circle cx="32" cy="32" r="12" stroke="#60a5fa" stroke-width="2.5"/><polygon points="32,16 36,32 32,48 28,32" fill="#e0f2fe"/></svg>`,
    4: `<svg viewBox="0 0 64 64" width="38" height="38" fill="none" aria-hidden="true"><ellipse cx="32" cy="32" rx="22" ry="10" transform="rotate(-28 32 32)" stroke="#f0abfc" stroke-width="2.5"/><ellipse cx="32" cy="32" rx="22" ry="10" transform="rotate(28 32 32)" stroke="#c084fc" stroke-width="2.5"/><circle cx="32" cy="32" r="7" fill="#fdf4ff"/></svg>`,
    5: `<svg viewBox="0 0 64 64" width="38" height="38" fill="none" aria-hidden="true"><polygon points="22,16 30,32 22,48 14,32" fill="#c084fc" stroke="#f3e8ff" stroke-width="1.8"/><polygon points="42,16 50,32 42,48 34,32" fill="#34d399" stroke="#d1fae5" stroke-width="1.8"/></svg>`,
    6: `<svg viewBox="0 0 64 64" width="38" height="38" fill="none" aria-hidden="true"><polygon points="32,11 50,21 50,43 32,53 14,43 14,21" stroke="#22d3ee" stroke-width="3" fill="rgba(8,51,68,0.8)"/><polygon points="32,16 37,24 27,24" fill="#a5f3fc"/><polygon points="32,48 37,40 27,40" fill="#a5f3fc"/></svg>`,
    7: `<svg viewBox="0 0 64 64" width="38" height="38" fill="none" aria-hidden="true"><path d="M10 38L24 14l8 12 8-12 14 24-22 14-22-14z" fill="#dc2626" stroke="#fca5a5" stroke-width="2"/><circle cx="32" cy="34" r="6" fill="#fde047"/></svg>`,
  };

  async function openNewSeasonModal() {
    const App = root.YgoTower.App;
    const DB = root.YgoTower.DB;
    const db = DB.getDB();

    const allSeasons = await db.seasons.toArray();
    const lastSeason = allSeasons[allSeasons.length - 1] || null;

    App.openModal(`
      <h3 class="card-title">🌟 สร้าง Season ใหม่</h3>
      <div class="form-row">
        <label>ชื่อ Season:</label>
        <input type="text" id="newSeasonName" value="Season ${allSeasons.length + 1}" style="flex:1" />
      </div>
      <div class="form-row">
        <label>รูปแบบการเริ่ม:</label>
        <select id="newSeasonMode" style="flex:1">
          <option value="fresh">Fresh Start (เริ่มใหม่หมด: คลังการ์ดใหม่ + 0 DP)</option>
          ${
            lastSeason
              ? `<option value="carryover">Carry Over / New Game+ (นำคลังการ์ดและ ${lastSeason.dp} DP จาก ${App.escapeHtml(lastSeason.name)} มาใช้ต่อ)</option>`
              : ''
          }
        </select>
      </div>
      <div class="form-row">
        <label>Starter Deck (.ydk):</label>
        <input type="file" id="starterYdkFile" accept=".ydk" />
      </div>
      <p class="muted">การ์ดใน Starter Deck จะถูกเพิ่มเข้าคลังการ์ด (Collection) ของ Season นี้โดยอัตโนมัติ</p>
      <div class="form-row" style="justify-content:flex-end; margin-top:16px;">
        <button class="btn" id="cancelSeasonBtn">ยกเลิก</button>
        <button class="btn btn-gold" id="confirmSeasonBtn">เริ่ม Season!</button>
      </div>
    `);

    document.getElementById('cancelSeasonBtn').addEventListener('click', App.closeModal);
    document.getElementById('confirmSeasonBtn').addEventListener('click', async () => {
      const name = document.getElementById('newSeasonName').value.trim() || `Season ${allSeasons.length + 1}`;
      const mode = document.getElementById('newSeasonMode').value;
      const fileInput = document.getElementById('starterYdkFile');

      let starterDeck = { main: [], extra: [], side: [] };
      if (fileInput.files && fileInput.files[0]) {
        const text = await fileInput.files[0].text();
        starterDeck = root.YgoTower.Ydk.parseYdk(text);
      }

      let collection = {};
      let dp = 0;
      if (mode === 'carryover' && lastSeason) {
        collection = { ...(lastSeason.collection || {}) };
        dp = lastSeason.dp || 0;
      }
      collection = root.YgoTower.Ydk.addDeckToCollection(collection, starterDeck);

      for (const s of allSeasons) {
        if (s.status === 'active') {
          s.status = 'archived';
          await DB.saveSeason(s);
        }
      }

      const settings = await DB.getSettings();
      const roster = await db.roster.toArray();
      const floorStates = root.YgoTower.Tower.createAllFloorStates(roster, settings);
      const newSeason = {
        name,
        mode,
        status: 'active',
        createdAt: new Date().toISOString(),
        currentFloor: 1,
        dp,
        eventPoints: 0,
        unlockedFloors: [],
        pendingEvents: [],
        collection,
        playerDeck: starterDeck,
        floorStates,
        floorState: floorStates[1],
      };

      await DB.saveSeason(newSeason);
      App.closeModal();
      App.showToast(`เริ่ม ${name} เรียบร้อย!`);
      App.renderCurrentView();
    });
  }

  function renderRerandomButton({ id, scope, label, check, escapeHtml }) {
    const disabledAttr = check.allowed ? '' : 'disabled';
    const titleAttr = check.allowed ? '' : `title="${escapeHtml(check.reason)}"`;
    const idAttr = id ? `id="${id}"` : '';
    const scopeAttr = scope ? `data-rerandom-scope="${scope}"` : '';
    return `<button type="button" class="btn btn-sm" ${idAttr} ${scopeAttr} ${disabledAttr} ${titleAttr}>🎲 ${label}</button>`;
  }

  function getFloorProgress(fs) {
    const guards = fs?.guards || [];
    const minibosses = fs?.minibosses || [];
    const total = guards.length + minibosses.length + 1;
    const done =
      guards.filter((g) => g.defeated).length +
      minibosses.filter((m) => m.defeated).length +
      (fs?.boss?.defeated ? 1 : 0);
    return {
      done,
      total,
      pct: total > 0 ? Math.round((done / total) * 100) : 0,
    };
  }

  function resolveDefaultTarget(fs, isViewingCurrent) {
    if (isViewingCurrent && fs.pendingPenalty) {
      return {
        role: fs.pendingPenalty.role,
        index: Number(fs.pendingPenalty.index) || 0,
      };
    }
    if (fs.phase === 'guards') {
      const idx = (fs.guards || []).findIndex((g) => !g.defeated);
      return { role: 'guard', index: Math.max(0, idx) };
    }
    if (fs.phase === 'minibosses') {
      const idx = (fs.minibosses || []).findIndex((m) => !m.defeated);
      return { role: 'miniboss', index: Math.max(0, idx) };
    }
    return { role: 'boss', index: 0 };
  }

  function resolveTargetSelection(fs, isViewingCurrent) {
    const role = selectedFloorState.targetRole;
    const idx = Number(selectedFloorState.targetIndex) || 0;
    if (role === 'guard' && fs.guards && fs.guards[idx]) {
      return { role: 'guard', index: idx, opp: fs.guards[idx], activePhase: 'guards' };
    }
    if (role === 'miniboss' && fs.minibosses && fs.minibosses[idx]) {
      return { role: 'miniboss', index: idx, opp: fs.minibosses[idx], activePhase: 'minibosses' };
    }
    if (role === 'boss' && fs.boss) {
      return { role: 'boss', index: 0, opp: fs.boss, activePhase: 'boss' };
    }
    const def = resolveDefaultTarget(fs, isViewingCurrent);
    selectedFloorState.targetRole = def.role;
    selectedFloorState.targetIndex = def.index;
    const opp =
      def.role === 'guard'
        ? fs.guards[def.index]
        : def.role === 'miniboss'
          ? fs.minibosses[def.index]
          : fs.boss;
    const activePhase = def.role === 'guard' ? 'guards' : def.role === 'miniboss' ? 'minibosses' : 'boss';
    return { role: def.role, index: def.index, opp, activePhase };
  }

  function renderPortraitHtml({ name, role, floor, size }) {
    const AvatarGen = root.YgoTower.AvatarGenerator;
    if (AvatarGen && typeof AvatarGen.generateAvatarSvg === 'function') {
      return AvatarGen.generateAvatarSvg({ name, role, floor, size });
    }
    const fallbackIcon = role === 'player' ? '🧙‍♂️' : role === 'boss' ? '👑' : role === 'miniboss' ? '⚔️' : '🛡️';
    return `<span class="avatar-emoji-fallback" aria-hidden="true">${fallbackIcon}</span>`;
  }

  function renderEvpGaugeHtml(evp, eventCfg, pendingEvents) {
    const maxSteps = Math.max(1, eventCfg.pickCardThreshold || 8);
    const pendingCount = (pendingEvents || []).length;
    const pendingBtnHtml =
      pendingCount > 0
        ? `<button type="button" class="btn btn-sm btn-gold" id="towerGoShopEventBtn">🎁 รับรางวัล (${pendingCount})</button>`
        : '';

    let trackHtml = '';
    if (maxSteps <= 16) {
      const dots = Array.from({ length: maxSteps }, (_, i) => {
        const step = i + 1;
        const filled = step <= evp;
        const isPack = step === eventCfg.packThreshold;
        const isPick = step === eventCfg.pickCardThreshold;
        const label = isPick ? '🌟' : isPack ? '🎁' : step;
        return `<div class="evp-dot ${filled ? 'filled' : ''} ${isPack || isPick ? 'milestone' : ''}" title="${step} EvP">${label}</div>`;
      }).join('');
      trackHtml = `<div class="evp-nodes">${dots}</div>`;
    } else {
      const pct = Math.min(100, Math.round((evp / maxSteps) * 100));
      trackHtml = `
        <div class="evp-bar-fallback">
          <div class="progress-bar-wrap" style="margin:0; width:180px;"><div class="progress-bar-fill" style="width:${pct}%"></div></div>
          <span class="badge">${evp}/${maxSteps} EvP</span>
        </div>
      `;
    }

    return `
      <div class="evp-track-card">
        <div>
          <strong style="font-size:0.88rem;">⚡ Event Reward Gauge (${evp}/${maxSteps} EvP)</strong>
          <div class="muted" style="font-size:0.78rem;">ครบ ${eventCfg.packThreshold} ช่อง = เปิดซองฟรี 🎁 • ครบ ${eventCfg.pickCardThreshold} ช่อง = เลือกการ์ดฟรี 🌟</div>
        </div>
        <div class="evp-track-right">
          ${trackHtml}
          ${pendingBtnHtml}
        </div>
      </div>
    `;
  }

  async function renderTowerView(container, state) {
    const App = root.YgoTower.App;
    const Constants = root.YgoTower.Constants;
    const Tower = root.YgoTower.Tower;
    const DB = root.YgoTower.DB;
    const db = DB.getDB();

    const season = state.activeSeason;
    const settings = state.settings;

    if (!season) {
      selectedFloorState = {
        seasonId: null,
        lastCurrentFloor: null,
        selectedFloor: null,
        targetRole: null,
        targetIndex: 0,
      };
      container.innerHTML = `
        <div class="card" style="text-align:center; padding:40px 20px;">
          <h2>🏰 ยินดีต้อนรับสู่ Yu-Gi-Oh! Tower RPG</h2>
          <p class="muted">ยังไม่มี Season ที่กำลังเล่นอยู่ในขณะนี้ กดสร้าง Season ใหม่เพื่อเริ่มต้นไต่หอคอย 7 ชั้น</p>
          <div style="margin-top:16px; display:flex; gap:10px; justify-content:center; flex-wrap:wrap;">
            <button class="btn btn-gold" id="startSeasonBtn">🌟 เริ่ม Season ใหม่</button>
            <button class="btn" id="goSettingsBtn">⚙️ ซิงค์การ์ด YGOPRODeck ก่อน</button>
            <button class="btn" id="goRosterBtn">👥 จัดการตัวละครคู่ต่อสู้</button>
          </div>
        </div>
      `;
      document.getElementById('startSeasonBtn').addEventListener('click', openNewSeasonModal);
      document.getElementById('goSettingsBtn').addEventListener('click', () => App.switchTab('settings'));
      document.getElementById('goRosterBtn').addEventListener('click', () => App.switchTab('roster'));
      return;
    }

    const needsMigration =
      !season.floorStates ||
      Constants.FLOORS.some((f) => !season.floorStates[f.floor]) ||
      typeof season.eventPoints !== 'number';
    if (needsMigration) {
      const roster = await db.roster.toArray();
      const { changed } = Tower.ensureFloorStates(season, roster, settings);
      if (changed) {
        await DB.saveSeason(season);
      }
    }

    const seasonKey = season.id ?? season.createdAt ?? season.name ?? null;
    if (
      selectedFloorState.seasonId !== seasonKey ||
      selectedFloorState.lastCurrentFloor !== season.currentFloor
    ) {
      const currentFs = Tower.getFloorState(season, season.currentFloor) || season.floorState;
      const defTarget = resolveDefaultTarget(currentFs, true);
      selectedFloorState = {
        seasonId: seasonKey,
        lastCurrentFloor: season.currentFloor,
        selectedFloor: season.currentFloor,
        targetRole: defTarget.role,
        targetIndex: defTarget.index,
      };
    }

    const viewingFloor = selectedFloorState.selectedFloor || season.currentFloor;
    const isViewingCurrent = viewingFloor === season.currentFloor;
    const viewingFloorMeta =
      Constants.FLOORS.find((f) => f.floor === viewingFloor) ||
      Constants.FLOORS.find((f) => f.floor === season.currentFloor);
    const fs = Tower.getFloorState(season, viewingFloor) || season.floorState;
    const isViewingCleared =
      (season.unlockedFloors || []).includes(viewingFloor) ||
      fs.phase === 'cleared' ||
      viewingFloor < season.currentFloor;
    const isViewingLocked = !isViewingCurrent && !isViewingCleared;

    const viewingTheme = viewingFloorMeta.theme || {
      rowBg: 'linear-gradient(95deg, #171c28, #1f2637)',
      neon: '#6c8cff',
      glow: 'rgba(108, 140, 255, 0.3)',
    };

    const orderedFloors = towerOrderAsc ? Constants.FLOORS.slice() : Constants.FLOORS.slice().reverse();
    const clearedTotal = Constants.FLOORS.filter(
      (f) =>
        (season.unlockedFloors || []).includes(f.floor) ||
        (Tower.getFloorState(season, f.floor)?.phase === 'cleared') ||
        f.floor < season.currentFloor
    ).length;

    const floorBannersHtml = orderedFloors
      .map((f) => {
        const nodeFs = Tower.getFloorState(season, f.floor);
        const isCurrent = f.floor === season.currentFloor;
        const isCleared =
          (season.unlockedFloors || []).includes(f.floor) ||
          nodeFs?.phase === 'cleared' ||
          f.floor < season.currentFloor;
        const isLocked = !isCurrent && !isCleared;
        const isViewing = f.floor === viewingFloor;
        const eco = Tower.getFloorEconomy(f.floor, settings);
        const prog = getFloorProgress(nodeFs);
        const theme = f.theme || {
          rowBg: 'linear-gradient(95deg, #171c28, #1f2637)',
          neon: '#6c8cff',
          glow: 'rgba(108, 140, 255, 0.3)',
        };
        const scenery = ERA_SCENERY_BY_FLOOR[f.floor] || '';
        const emblem = ERA_EMBLEM_BY_FLOOR[f.floor] || '';
        const boxLabel = isCleared ? '✅ CLEARED' : isCurrent ? '🔥 ACTIVE' : '🔒 LOCKED';
        const boxValue = isCleared ? '100% WIN' : `+${eco.winDp} DP`;
        const eraSub = f.eraTitle && f.eraYears ? `${f.eraTitle} ${f.eraYears}` : f.era;
        const ribbonText = f.eraSummary || f.description;

        return `
          <button
            type="button"
            class="era-banner ${isCurrent ? 'active is-current' : ''} ${isCleared ? 'cleared is-cleared' : ''} ${isLocked ? 'is-locked' : ''} ${isViewing ? 'viewing is-viewing' : ''}"
            style="--row-bg:${theme.rowBg}; --row-neon:${theme.neon}; --row-glow:${theme.glow};"
            data-select-floor="${f.floor}"
          >
            ${scenery}
            <div class="era-emblem-wrap">
              <span class="era-floor-chip">F${f.floor}</span>
              ${emblem}
            </div>
            <div class="era-center">
              <div class="era-title-line">
                <span class="era-name">${App.escapeHtml(f.name)}</span>
                <span class="era-years">ชั้น ${f.floor}</span>
              </div>
              <div class="era-floor-sub">${App.escapeHtml(eraSub)}</div>
              <div class="era-ribbon">${App.escapeHtml(ribbonText)}</div>
            </div>
            <div class="era-neon-box">
              <span class="era-neon-label">${boxLabel}</span>
              <span class="era-neon-value">${boxValue}</span>
              <div class="era-neon-bar"><div style="width:${prog.pct}%"></div></div>
            </div>
          </button>
        `;
      })
      .join('');

    const eco = Tower.getFloorEconomy(viewingFloor, settings);
    const eventCfg = Constants.getEventConfig(settings);
    const evp = Tower.getEventPoints(season);
    const allCheck = Tower.canRerandomFloor(season, viewingFloor, 'all');
    const guardsCheck = Tower.canRerandomFloor(season, viewingFloor, 'guards');
    const minibossesCheck = Tower.canRerandomFloor(season, viewingFloor, 'minibosses');
    const bossCheck = Tower.canRerandomFloor(season, viewingFloor, 'boss');

    let previewBannerHtml = '';
    if (!isViewingCurrent) {
      const msg = isViewingCleared
        ? `✅ คุณกำลังดูข้อมูล<strong>ชั้นที่ ${viewingFloor} (ผ่านแล้ว)</strong> — ไม่สามารถ Re-random หรือต่อสู้ซ้ำได้`
        : `👁️ คุณกำลังดูข้อมูล<strong>ชั้นที่ ${viewingFloor}</strong> ล่วงหน้า — สามารถกด Re-random คู่ต่อสู้ของชั้นนี้ได้ (เริ่มต่อสู้ได้เมื่อไต่มาถึงชั้นนี้)`;
      previewBannerHtml = `
        <div class="alert-box" style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-top:12px; margin-bottom:0;">
          <span>${msg}</span>
          <button type="button" class="btn btn-sm btn-gold" id="backToCurrentFloorBtn">
            ⚔️ กลับไปชั้นปัจจุบัน (ชั้น ${season.currentFloor})
          </button>
        </div>
      `;
    }

    // Build Gauntlet Rail Encounters
    const selected = resolveTargetSelection(fs, isViewingCurrent);
    const encounters = [
      ...(fs.guards || []).map((opp, idx) => ({
        opp,
        role: 'guard',
        idx,
        unlocked: !isViewingLocked,
        activePhase: 'guards',
      })),
      ...(fs.minibosses || []).map((opp, idx) => ({
        opp,
        role: 'miniboss',
        idx,
        unlocked: isViewingCleared || (isViewingCurrent && (fs.phase === 'minibosses' || fs.phase === 'boss' || fs.phase === 'cleared')),
        activePhase: 'minibosses',
      })),
      ...(fs.boss
        ? [
            {
              opp: fs.boss,
              role: 'boss',
              idx: 0,
              unlocked: isViewingCleared || (isViewingCurrent && (fs.phase === 'boss' || fs.phase === 'cleared')),
              activePhase: 'boss',
            },
          ]
        : []),
    ];

    const gauntletRailHtml = encounters
      .map(({ opp, role, idx, unlocked, activePhase }) => {
        const isSel = selected.role === role && selected.index === idx;
        const isActive = isViewingCurrent && !fs.pendingPenalty && fs.phase === activePhase && !opp.defeated;
        const roleTag = role === 'boss' ? 'BOSS (Bo3)' : role === 'miniboss' ? 'MINIBOSS' : 'GUARD';
        const avatarHtml = renderPortraitHtml({
          name: opp.name,
          role,
          floor: viewingFloor,
          size: 48,
        });

        return `
          <button
            type="button"
            class="encounter-node ${role === 'boss' ? 'is-boss' : ''} ${role === 'miniboss' ? 'is-checkpoint' : ''} ${opp.defeated ? 'is-defeated' : ''} ${isActive ? 'is-active' : ''} ${isSel ? 'is-selected' : ''} ${!unlocked && !opp.defeated ? 'is-locked' : ''}"
            data-pick-encounter="${role}:${idx}"
          >
            <span class="encounter-role-tag role-${role}">${roleTag}</span>
            <div class="encounter-avatar">
              ${avatarHtml}
              ${opp.defeated ? '<div class="encounter-defeated-badge">✅</div>' : ''}
            </div>
            <strong class="encounter-name">${App.escapeHtml(opp.name)}</strong>
          </button>
        `;
      })
      .join('');

    // Build Active Duel Arena Stage
    let arenaHtml = '';
    const isPenaltyMode = Boolean(isViewingCurrent && fs.pendingPenalty);

    if (isPenaltyMode) {
      const p = fs.pendingPenalty;
      const canAfford = season.dp >= p.rematchCost;
      const penOpp =
        p.role === 'boss'
          ? fs.boss
          : (fs.minibosses && fs.minibosses[p.index]) || { name: 'มินิบอส' };
      const penAvatar = renderPortraitHtml({
        name: penOpp.name,
        role: p.role,
        floor: viewingFloor,
        size: 72,
      });

      arenaHtml = `
        <div class="arena-penalty-box">
          <div class="duelist-portrait" style="margin:0 auto 10px;">${penAvatar}</div>
          <strong>💥 คุณพ่ายแพ้ให้กับ ${p.role === 'boss' ? 'บอสประจำชั้น' : 'มินิบอส'} (${App.escapeHtml(penOpp.name)})!</strong>
          <p class="muted" style="margin:6px auto 14px; max-width:560px;">
            เลือกจ่าย <strong>${p.rematchCost} DP</strong> เพื่อขอ Rematch ตัวเดิมทันที หรือกลับไปตีทหารยามใหม่ (มินิบอสที่ชนะแล้วจะยังคง Checkpoint ไว้)
          </p>
          <div class="form-row" style="margin:0; justify-content:center;">
            <button class="btn btn-gold" id="payRematchBtn" ${canAfford ? '' : 'disabled'}>
              ⚡ จ่าย ${p.rematchCost} DP เพื่อ Rematch ทันที
            </button>
            <button class="btn btn-danger" id="returnGuardsBtn">
              🔄 กลับไปสู้ทหารยามใหม่
            </button>
          </div>
        </div>
      `;
    } else if (selected.opp) {
      const target = selected.opp;
      const targetRole = selected.role;
      const targetIdx = selected.index;
      const isBoss = targetRole === 'boss';
      const canFight = isViewingCurrent && !fs.pendingPenalty && fs.phase === selected.activePhase && !target.defeated;
      const playerAvatar = renderPortraitHtml({
        name: season.name || 'Challenger',
        role: 'player',
        floor: viewingFloor,
        size: 82,
      });
      const oppAvatar = renderPortraitHtml({
        name: target.name,
        role: targetRole,
        floor: viewingFloor,
        size: 82,
      });
      const bo3Html = isBoss
        ? `
          <div class="bo3-crystals" title="สกอร์ Bo3 (ชนะ 2 ใน 3)">
            <span class="muted" style="margin-right:4px;">Bo3: ${target.bo3Wins} - ${target.bo3Losses}</span>
            ${[0, 1].map((i) => `<span class="crystal ${i < target.bo3Wins ? 'win' : ''}"></span>`).join('')}
            <span class="muted" style="margin:0 3px;">vs</span>
            ${[0, 1].map((i) => `<span class="crystal ${i < target.bo3Losses ? 'loss' : ''}"></span>`).join('')}
          </div>
        `
        : '';

      const statusNote = target.defeated
        ? '✅ ชนะแล้ว'
        : isViewingLocked
          ? '🔒 ปลดล็อกเมื่อไต่ถึงชั้นนี้'
          : !isViewingCurrent
            ? '👁️ กำลังดูข้อมูลชั้นอื่น'
            : !canFight
              ? `⏳ เคลียร์ด่าน ${fs.phase === 'guards' ? 'ทหารยาม' : 'มินิบอส'} ให้ครบก่อน`
              : '🔥 พร้อมท้าดวลใน MDPro4!';

      const playerDeckCount = (season.playerDeck?.main || []).length;
      const playerExtraCount = (season.playerDeck?.extra || []).length;

      arenaHtml = `
        <div class="arena-vs-grid">
          <div class="duelist-box">
            <div class="duelist-portrait">${playerAvatar}</div>
            <div style="min-width:0;">
              <div class="muted" style="font-size:0.72rem; letter-spacing:0.06em;">CHALLENGER</div>
              <strong>${App.escapeHtml(season.name)}</strong>
              <div class="muted" style="font-size:0.8rem;">Main ${playerDeckCount} • Extra ${playerExtraCount}</div>
            </div>
          </div>

          <div class="vs-center">
            <div class="vs-emblem">VS</div>
            <span class="muted" style="font-size:0.75rem;">${isBoss ? 'Best of 3' : 'Best of 1'}</span>
          </div>

          <div class="duelist-box is-opponent is-clickable" id="arenaOppBox" title="คลิกเพื่อฟังคำท้าดวลจากคู่ต่อสู้">
            <div class="duelist-portrait">${oppAvatar}</div>
            <div style="min-width:0;">
              <div class="muted" style="font-size:0.72rem; letter-spacing:0.06em;">
                <span class="badge badge-${targetRole}">${targetRole.toUpperCase()}</span>
              </div>
              <strong style="display:block; margin-top:4px; overflow-wrap:anywhere;">${App.escapeHtml(target.name)}</strong>
              <div class="duelist-ace-line" id="arenaOppAce"></div>
              ${bo3Html || `<div class="muted" style="font-size:0.8rem; margin-top:2px;">${statusNote}</div>`}
            </div>
          </div>
        </div>

        <div class="arena-actions">
          <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
            <button type="button" class="btn btn-sm" id="preDuelTalkBtn">💬 คำท้าดวล</button>
            <button type="button" class="btn btn-sm" data-export-ydk="${targetRole}:${targetIdx}" ${target.ydkRaw ? '' : 'disabled'}>
              📥 .ydk บอท
            </button>
            <span class="muted" style="font-size:0.8rem;">${statusNote}</span>
          </div>
          <div class="arena-duel-btns">
            <button type="button" class="btn btn-success" data-duel="${targetRole}:${targetIdx}:win" ${canFight ? '' : 'disabled'}>
              🏆 ชนะ (+${eco.winDp} DP)
            </button>
            <button type="button" class="btn btn-danger" data-duel="${targetRole}:${targetIdx}:lose" ${canFight ? '' : 'disabled'}>
              💀 แพ้ (+${eco.lossDp} DP)
            </button>
          </div>
        </div>
      `;
    }

    const heroEraLabel =
      viewingFloorMeta.eraTitle && viewingFloorMeta.eraYears
        ? `${viewingFloorMeta.eraTitle} ${viewingFloorMeta.eraYears}`
        : viewingFloorMeta.era;
    const statusIcon = isViewingCleared ? '✅' : isViewingLocked ? '🔒' : '🔥';

    container.innerHTML = `
      <div class="tower-layout" style="--era-accent:${viewingTheme.neon}; --era-glow:${viewingTheme.glow};">
        <aside class="poster-frame">
          <div class="poster-header">
            <div class="poster-header-top">
              <span class="muted">${clearedTotal}/7 CLEARED</span>
              <div style="display:flex; gap:6px; align-items:center;">
                <button type="button" class="btn btn-sm" id="toggleFloorOrderBtn" title="สลับลำดับการแสดงชั้น">
                  ${towerOrderAsc ? '🔀 1 → 7' : '🔀 7 → 1'}
                </button>
                <button type="button" class="btn btn-sm" id="newSeasonTopBtn">+ Season ใหม่</button>
              </div>
            </div>
            <h3 class="poster-title">🗼 7-FLOOR DUEL TOWER</h3>
            <div class="poster-sub">เลือกชั้นเพื่อดูคู่ต่อสู้หรือ Re-random</div>
          </div>
          <div class="era-stack">${floorBannersHtml}</div>
        </aside>

        <section class="tower-arena-col">
          <div class="floor-hero">
            <div class="floor-hero-top">
              <div>
                <h2 class="floor-hero-title">
                  <span>ชั้นที่ ${viewingFloorMeta.floor}: ${App.escapeHtml(viewingFloorMeta.name)} ${statusIcon}</span>
                </h2>
                <div class="floor-hero-era">${App.escapeHtml(heroEraLabel)}</div>
                <p class="muted" style="margin:4px 0 0;">${App.escapeHtml(viewingFloorMeta.description)}</p>
              </div>
              <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                ${renderRerandomButton({
                  id: 'rerandomFloorBtn',
                  scope: 'all',
                  label: 'Re-random ทั้งชั้น',
                  check: allCheck,
                  escapeHtml: App.escapeHtml,
                })}
              </div>
            </div>
            <div class="floor-meta-strip">
              <span class="badge">ชนะ +${eco.winDp} DP (+${eventCfg.winEvp} EvP) / แพ้ +${eco.lossDp} DP (+${eventCfg.lossEvp} EvP)</span>
              <span class="badge">🎴 ราคาซองชั้นนี้: ${eco.packPrice} DP</span>
            </div>
            ${previewBannerHtml}
          </div>

          ${renderEvpGaugeHtml(evp, eventCfg, season.pendingEvents)}

          <div class="card gauntlet-panel">
            <div class="gauntlet-header">
              <div>
                <strong>⚔️ เส้นทางบุกประจำชั้น (Guards → Miniboss → Boss)</strong>
                <div class="muted" style="font-size:0.78rem;">คลิกที่ตัวละครเพื่อเลือกขึ้นเวทีดวลด้านล่าง</div>
              </div>
              <div class="gauntlet-rerandom-group">
                ${renderRerandomButton({
                  scope: 'guards',
                  label: 'สุ่มทหารยาม',
                  check: guardsCheck,
                  escapeHtml: App.escapeHtml,
                })}
                ${renderRerandomButton({
                  scope: 'minibosses',
                  label: 'สุ่มมินิบอส',
                  check: minibossesCheck,
                  escapeHtml: App.escapeHtml,
                })}
                ${renderRerandomButton({
                  scope: 'boss',
                  label: 'สุ่มบอส',
                  check: bossCheck,
                  escapeHtml: App.escapeHtml,
                })}
              </div>
            </div>
            <div class="gauntlet-rail">${gauntletRailHtml}</div>
          </div>

          <div class="arena-stage ${isPenaltyMode ? 'is-penalty-mode' : ''}">
            ${arenaHtml}
          </div>
        </section>
      </div>
    `;

    document.getElementById('newSeasonTopBtn').addEventListener('click', openNewSeasonModal);

    const orderBtn = document.getElementById('toggleFloorOrderBtn');
    if (orderBtn) {
      orderBtn.addEventListener('click', () => {
        towerOrderAsc = !towerOrderAsc;
        App.renderCurrentView();
      });
    }

    const goShopEventBtn = document.getElementById('towerGoShopEventBtn');
    if (goShopEventBtn) {
      goShopEventBtn.addEventListener('click', () => App.switchTab('shop'));
    }

    container.querySelectorAll('[data-select-floor]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextFloor = Number(btn.dataset.selectFloor);
        selectedFloorState.selectedFloor = nextFloor;
        const nextFs = Tower.getFloorState(season, nextFloor) || season.floorState;
        const def = resolveDefaultTarget(nextFs, nextFloor === season.currentFloor);
        selectedFloorState.targetRole = def.role;
        selectedFloorState.targetIndex = def.index;
        App.renderCurrentView();
      });
    });

    const backBtn = document.getElementById('backToCurrentFloorBtn');
    if (backBtn) {
      backBtn.addEventListener('click', () => {
        selectedFloorState.selectedFloor = season.currentFloor;
        const curFs = Tower.getFloorState(season, season.currentFloor) || season.floorState;
        const def = resolveDefaultTarget(curFs, true);
        selectedFloorState.targetRole = def.role;
        selectedFloorState.targetIndex = def.index;
        App.renderCurrentView();
      });
    }

    const BattleDialog = root.YgoTower.BattleDialog || null;

    async function openPreDuelDialogFor(opp, role, floor, customBanner) {
      if (!BattleDialog || !opp) return;
      const aceInfo = await BattleDialog.resolveOpponentAceCard(opp, floor, db);
      BattleDialog.showPreDuel({
        name: opp.name,
        role,
        floor,
        aceCard: aceInfo.name,
        bannerText: customBanner,
      });
    }

    if (BattleDialog && !isPenaltyMode && selected.opp) {
      const targetRef = selected.opp;
      const targetRoleRef = selected.role;
      const targetIdxRef = selected.index;
      const aceEl = container.querySelector('#arenaOppAce');
      if (aceEl) {
        BattleDialog.resolveOpponentAceCard(targetRef, viewingFloor, db).then((aceInfo) => {
          if (
            selectedFloorState.selectedFloor === viewingFloor &&
            selectedFloorState.targetRole === targetRoleRef &&
            selectedFloorState.targetIndex === targetIdxRef
          ) {
            aceEl.textContent = aceInfo.fromDeck ? `🃏 Ace: ${aceInfo.name}` : `🃏 Theme: ${aceInfo.name}`;
          }
        });
      }

      const oppBoxEl = container.querySelector('#arenaOppBox');
      if (oppBoxEl) {
        oppBoxEl.addEventListener('click', () => openPreDuelDialogFor(targetRef, targetRoleRef, viewingFloor));
      }
      const preTalkBtn = container.querySelector('#preDuelTalkBtn');
      if (preTalkBtn) {
        preTalkBtn.addEventListener('click', () => openPreDuelDialogFor(targetRef, targetRoleRef, viewingFloor));
      }
    }

    container.querySelectorAll('[data-pick-encounter]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const [pickRole, idxStr] = btn.dataset.pickEncounter.split(':');
        const pickIdx = Number(idxStr) || 0;
        selectedFloorState.targetRole = pickRole;
        selectedFloorState.targetIndex = pickIdx;
        await App.renderCurrentView();

        if (BattleDialog) {
          const picked = encounters.find((e) => e.role === pickRole && e.idx === pickIdx);
          if (picked && picked.opp && picked.unlocked && !picked.opp.defeated) {
            await openPreDuelDialogFor(picked.opp, pickRole, viewingFloor);
          }
        }
      });
    });

    container.querySelectorAll('[data-rerandom-scope]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const scope = btn.dataset.rerandomScope || 'all';
        try {
          const roster = await db.roster.toArray();
          Tower.rerandomFloor(season, viewingFloor, scope, roster, settings);
          await DB.saveSeason(season);
          const scopeLabel = SCOPE_LABELS[scope] || scope;
          App.showToast(`🎲 สุ่มคู่ต่อสู้ชั้นที่ ${viewingFloor} (${scopeLabel}) ใหม่แล้ว!`);
          App.renderCurrentView();
        } catch (err) {
          App.showToast(err.message);
        }
      });
    });

    if (isViewingCurrent && fs.pendingPenalty) {
      document.getElementById('payRematchBtn').addEventListener('click', async () => {
        try {
          const penalty = fs.pendingPenalty;
          const rematchOpp =
            penalty.role === 'boss'
              ? fs.boss
              : (fs.minibosses && fs.minibosses[penalty.index]) || null;
          Tower.payRematch(season);
          await DB.saveSeason(season);
          App.showToast('จ่าย DP ขอ Rematch สำเร็จ!');
          await App.renderCurrentView();
          if (BattleDialog && rematchOpp) {
            await openPreDuelDialogFor(
              rematchOpp,
              penalty.role,
              season.currentFloor,
              `⚡ REMATCH ACCEPTED — ${String(rematchOpp.name || 'DUELIST').toUpperCase()}`
            );
          }
        } catch (err) {
          App.showToast(err.message);
        }
      });

      document.getElementById('returnGuardsBtn').addEventListener('click', async () => {
        Tower.returnToGuards(season);
        await DB.saveSeason(season);
        App.showToast('กลับไปสู้ทหารยามใหม่ (Checkpoint มินิบอสยังคงอยู่)');
        App.renderCurrentView();
      });
    }

    container.querySelectorAll('[data-export-ydk]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const [role, idxStr] = btn.dataset.exportYdk.split(':');
        const idx = Number(idxStr);
        const opp = role === 'guard' ? fs.guards[idx] : role === 'miniboss' ? fs.minibosses[idx] : fs.boss;
        if (!opp || !opp.ydkRaw) return;
        const safeName = opp.name.replace(/[^a-z0-9ก-๙_-]/gi, '_');
        root.YgoTower.SaveManager.downloadFile(`${safeName}.ydk`, opp.ydkRaw, 'text/plain');
      });
    });

    container.querySelectorAll('[data-duel]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const [role, idxStr, outcome] = btn.dataset.duel.split(':');
        const idx = Number(idxStr);
        const won = outcome === 'win';
        const roster = await db.roster.toArray();
        const opp = role === 'guard' ? fs.guards[idx] : role === 'miniboss' ? fs.minibosses[idx] : fs.boss;
        const opponentName = opp ? opp.name : 'คู่ต่อสู้';
        const floorBefore = season.currentFloor;

        try {
          const aceInfo = BattleDialog
            ? await BattleDialog.resolveOpponentAceCard(opp, floorBefore, db)
            : { name: '' };

          const res = Tower.recordDuelResult(season, role, idx, won, roster, settings);
          await DB.saveSeason(season);

          // Advance selected target to next active opponent on current floor
          const updatedFs = Tower.getFloorState(season, season.currentFloor) || season.floorState;
          const nextTarget = resolveDefaultTarget(updatedFs, true);
          selectedFloorState.targetRole = nextTarget.role;
          selectedFloorState.targetIndex = nextTarget.index;

          const bo3Note =
            role === 'boss' && !res.matchEnded
              ? `ชนะ ${fs.boss.bo3Wins} - แพ้ ${fs.boss.bo3Losses}`
              : '';

          if (BattleDialog) {
            BattleDialog.showResult({
              won,
              res,
              opponentName,
              role,
              floor: floorBefore,
              clearedFloor: floorBefore,
              hasPenalty: Boolean(fs.pendingPenalty),
              bo3Note,
              bossState: fs.boss,
              aceCard: aceInfo.name,
              rematchCost: fs.pendingPenalty ? fs.pendingPenalty.rematchCost : undefined,
            });
          } else if (root.YgoTower.BattleEffects) {
            root.YgoTower.BattleEffects.show({
              won,
              res,
              opponentName,
              role,
              clearedFloor: floorBefore,
              hasPenalty: Boolean(fs.pendingPenalty),
              bo3Note,
            });
          }

          if (res.seasonCompleted) {
            await db.hallOfFame.add({
              seasonName: season.name,
              title: 'King of Duelist',
              completedAt: season.completedAt,
              finalDp: season.dp,
              collectionCount: Object.values(season.collection || {}).reduce((a, b) => a + b, 0),
            });
            App.showToast('🏆 ยินดีด้วย! คุณเคลียร์หอคอยครบ 7 ชั้น ได้รับฉายา King of Duelist!');
          } else if (res.floorCleared) {
            App.showToast(`🎉 ผ่านชั้นที่ ${season.currentFloor - 1} แล้ว! ปลดล็อกซองและขึ้นสู่ชั้นที่ ${season.currentFloor}`);
          } else if (res.dpEarned > 0 || res.evpEarned > 0) {
            const parts = [];
            if (res.dpEarned > 0) parts.push(`+${res.dpEarned} DP`);
            if (res.evpEarned > 0) parts.push(`+${res.evpEarned} EvP`);
            App.showToast(`${won ? 'ชนะ' : 'แพ้'}! ได้รับ ${parts.join(' / ')}`);
          }

          const triggeredList =
            res.triggeredEvents || (res.triggeredEvent ? [{ type: res.triggeredEvent }] : []);
          for (const ev of triggeredList) {
            if (ev.type === 'free_pack') {
              App.showToast(
                `🎁 ครบ ${ev.threshold || eventCfg.packThreshold} EvP! ได้รับสิทธิ์เปิดซองฟรีในหน้า ร้านค้า & เปิดซอง`
              );
            } else if (ev.type === 'pick_card') {
              App.showToast(
                `🌟 ครบ ${ev.threshold || eventCfg.pickCardThreshold} EvP! ได้รับสิทธิ์เลือกการ์ดฟรี 1 ใบในหน้า ร้านค้า & เปิดซอง`
              );
            }
          }

          App.renderCurrentView();
        } catch (err) {
          App.showToast(err.message);
        }
      });
    });
  }

  root.YgoTower.Views.renderTowerView = renderTowerView;
})(typeof globalThis !== 'undefined' ? globalThis : this);
