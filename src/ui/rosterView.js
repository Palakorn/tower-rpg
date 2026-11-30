(function (root) {
  root.YgoTower = root.YgoTower || {};
  root.YgoTower.Views = root.YgoTower.Views || {};

  const EVAL_FORMAT_STORAGE_KEY = 'ygo_tower_roster_eval_format';
  const ROSTER_ROLES = [
    { value: 'guard', label: 'GUARD' },
    { value: 'miniboss', label: 'MINI-BOSS' },
    { value: 'boss', label: 'BOSS' },
  ];
  const VALID_ROLE_SET = new Set(ROSTER_ROLES.map((r) => r.value));

  async function patchRosterCharacter(db, char, patch) {
    if (typeof db.roster.update === 'function') {
      await db.roster.update(char.id, patch);
    } else {
      await db.roster.put({ ...char, ...patch });
    }
  }

  function getSavedEvalFormat(DeckEvaluator) {
    let saved = 'NONE';
    try {
      if (typeof localStorage !== 'undefined') {
        saved = localStorage.getItem(EVAL_FORMAT_STORAGE_KEY) || 'NONE';
      }
    } catch {
      saved = 'NONE';
    }
    return DeckEvaluator ? DeckEvaluator.normalizeFormat(saved) : 'NONE';
  }

  function saveEvalFormat(format, DeckEvaluator) {
    const normalized = DeckEvaluator ? DeckEvaluator.normalizeFormat(format) : 'NONE';
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(EVAL_FORMAT_STORAGE_KEY, normalized);
      }
    } catch {
      // ignore storage errors
    }
    return normalized;
  }

  function getFormatBadgeLabel(format, DeckEvaluator) {
    if (DeckEvaluator && typeof DeckEvaluator.getFormatLabel === 'function') {
      return DeckEvaluator.getFormatLabel(format);
    }
    if (format === 'OCG') return 'OCG';
    if (format === 'TCG') return 'TCG';
    return 'No Banlist';
  }

  async function evaluateRosterEntries(entries, format) {
    const Ydk = root.YgoTower.Ydk;
    const DeckEvaluator = root.YgoTower.DeckEvaluator;
    if (!DeckEvaluator || !Ydk) return entries;

    const normFormat = DeckEvaluator.normalizeFormat(format);
    const parsedEntries = entries.map((entry) => {
      if (!entry.ydkRaw || !String(entry.ydkRaw).trim()) {
        return { entry, parsed: null };
      }
      return { entry, parsed: Ydk.parseYdk(entry.ydkRaw) };
    });

    const decksToResolve = parsedEntries.filter((x) => x.parsed).map((x) => x.parsed);
    let cardMap = new Map();
    let resolveError = null;
    if (decksToResolve.length > 0) {
      try {
        cardMap = await DeckEvaluator.resolveCardsForDecks(decksToResolve);
      } catch (err) {
        resolveError = err;
      }
    }

    const updated = [];
    for (let i = 0; i < parsedEntries.length; i++) {
      const { entry, parsed } = parsedEntries[i];
      if (!parsed) {
        updated.push({ ...entry, deckEval: null, deckEvalError: '' });
        continue;
      }
      if (resolveError) {
        updated.push({
          ...entry,
          deckEval: entry.deckEval || null,
          deckEvalError: resolveError.message || 'ไม่สามารถโหลดข้อมูลการ์ดเพื่อประเมินได้',
        });
        continue;
      }
      try {
        const deckEval = DeckEvaluator.evaluateParsedDeck(parsed, cardMap, { format: normFormat });
        updated.push({ ...entry, deckEval, deckEvalError: '' });
      } catch (err) {
        updated.push({
          ...entry,
          deckEval: null,
          deckEvalError: err.message || 'ประเมินเด็คไม่สำเร็จ',
        });
      }

      if (i > 0 && i % 5 === 4) {
        await new Promise((resolve) => setTimeout(resolve, 0));
      }
    }

    return updated;
  }

  function renderEvalCellHtml(c, App, DeckEvaluator) {
    if (!c.ydkRaw || !String(c.ydkRaw).trim()) {
      return '<span class="muted">—</span>';
    }
    if (c.deckEval) {
      const ev = c.deckEval;
      const grade = App.escapeHtml(ev.grade || 'D');
      const formatLabel = App.escapeHtml(getFormatBadgeLabel(ev.format, DeckEvaluator));
      const legalWarn =
        ev.validation && ev.validation.isLegal === false
          ? `<span class="badge" style="border-color:var(--warning); color:var(--warning);" title="${App.escapeHtml(
              (ev.validation.errors || []).join('\n')
            )}">⚠️ ผิดกฎ</span>`
          : '';
      return `
        <div class="eval-score-cell">
          <span class="eval-grade-badge eval-grade-${grade}">${grade}</span>
          <strong>${Number(ev.overallScore) || 0}/100</strong>
          <span class="badge">${formatLabel}</span>
          ${legalWarn}
        </div>
      `;
    }
    if (c.deckEvalError) {
      return `<span class="badge" style="border-color:var(--warning); color:var(--warning);" title="${App.escapeHtml(
        c.deckEvalError
      )}">⚠️ ประเมินไม่ได้</span>`;
    }
    return '<span class="muted">ยังไม่ประเมิน</span>';
  }

  function openEvalDetailModal(character, currentFormat, onUpdated) {
    const App = root.YgoTower.App;
    const DeckEvaluator = root.YgoTower.DeckEvaluator;
    const db = root.YgoTower.DB.getDB();

    const ev = character.deckEval;
    const selectedFormat = DeckEvaluator
      ? DeckEvaluator.normalizeFormat((ev && ev.format) || currentFormat)
      : 'NONE';

    if (!ev) {
      App.openModal(`
        <h3 class="card-title">📊 ผลประเมินเด็ค: ${App.escapeHtml(character.name)}</h3>
        <p class="muted">${App.escapeHtml(character.deckEvalError || 'ยังไม่มีผลประเมินสำหรับเด็คนี้')}</p>
        <div class="form-row" style="margin-top:12px;">
          <button class="btn" id="closeEvalModalBtn">ปิด</button>
        </div>
      `);
      document.getElementById('closeEvalModalBtn').addEventListener('click', App.closeModal);
      return;
    }

    const axisRows = [
      { label: 'ความเสถียร (Consistency)', value: ev.axes?.consistency ?? 0 },
      { label: 'ทนมือขัด (Resilience)', value: ev.axes?.resilience ?? 0 },
      { label: 'เริ่มหลัง (Going 2nd)', value: ev.axes?.goingSecond ?? 0 },
      { label: 'เพดานบอร์ด (Ceiling)', value: ev.axes?.ceiling ?? 0 },
      { label: 'ความเข้ากัน (Synergy)', value: ev.axes?.synergy ?? 0 },
    ];

    const axesHtml = axisRows
      .map(
        (ax) => `
        <div class="eval-axis-row">
          <span>${ax.label}</span>
          <div class="eval-axis-bar"><div class="eval-axis-fill" style="width:${Math.max(0, Math.min(100, ax.value))}%"></div></div>
          <strong>${ax.value}</strong>
        </div>
      `
      )
      .join('');

    const probs = ev.probabilities || {};
    const counts = ev.deckCounts || {};
    const validationErrors = (ev.validation && ev.validation.errors) || [];
    const validationHtml = validationErrors.length
      ? `<div class="card" style="padding:10px 12px; margin-bottom:12px; border-color:var(--warning);">
          <strong style="color:var(--warning);">⚠️ ข้อสังเกตกฎเด็ค (${App.escapeHtml(
            getFormatBadgeLabel(ev.format, DeckEvaluator)
          )})</strong>
          <ul class="eval-diag-list">
            ${validationErrors.map((e) => `<li>${App.escapeHtml(e)}</li>`).join('')}
          </ul>
        </div>`
      : `<div class="card" style="padding:10px 12px; margin-bottom:12px; border-color:var(--success);">
          <strong style="color:var(--success);">✅ ผ่านกฎขนาดเด็ค (${App.escapeHtml(
            getFormatBadgeLabel(ev.format, DeckEvaluator)
          )})</strong>
        </div>`;

    const diagnostics = ev.diagnostics || [];
    const diagHtml = diagnostics.length
      ? `<ul class="eval-diag-list">${diagnostics.map((d) => `<li>${App.escapeHtml(d)}</li>`).join('')}</ul>`
      : '<p class="muted" style="margin:6px 0 0;">✅ โครงสร้างเด็คสมดุลดี ไม่พบจุดอ่อนสำคัญ</p>';

    App.openModal(`
      <div class="eval-modal-header">
        <div style="min-width:0;">
          <h3 style="margin:0; overflow-wrap:anywhere;">📊 ผลประเมินเด็ค: ${App.escapeHtml(character.name)}</h3>
          <div class="muted" style="font-size:0.84rem; margin-top:4px;">
            Main: ${counts.main ?? '-'} ใบ · Extra: ${counts.extra ?? '-'} ใบ · Side: ${counts.side ?? '-'} ใบ ·
            กฎ: <strong>${App.escapeHtml(getFormatBadgeLabel(ev.format, DeckEvaluator))}</strong>
          </div>
        </div>
        <div class="eval-hero-score">
          <span class="eval-grade-badge eval-grade-${App.escapeHtml(ev.grade)}" style="font-size:1.1rem; padding:6px 12px;">
            ${App.escapeHtml(ev.grade)}
          </span>
          <div>
            <div class="eval-hero-number">${Number(ev.overallScore) || 0}</div>
            <div class="muted" style="font-size:0.76rem;">คะแนน / 100</div>
          </div>
        </div>
      </div>

      ${validationHtml}

      <div class="eval-axes-list">${axesHtml}</div>

      <div class="eval-probs-grid">
        <div class="eval-prob-box">🎯 โอกาสติด Starter (เริ่มก่อน 5 ใบ): <strong>${probs.starterGoing1st ?? 0}%</strong></div>
        <div class="eval-prob-box">🔗 Starter + Extender (เริ่มก่อน): <strong>${probs.starterWithExtender1st ?? 0}%</strong></div>
        <div class="eval-prob-box">🧱 ความเสี่ยงมือเน่า (Garnet): <strong>${probs.garnetRisk1st ?? 0}%</strong></div>
        <div class="eval-prob-box">🛡️ ติดขัด/แก้บอร์ด 2+ ใบ (เริ่มหลัง 6 ใบ): <strong>${probs.disruption2PlusGoing2nd ?? 0}%</strong></div>
      </div>

      <div style="margin-bottom:14px;">
        <strong>💡 คำแนะนำจากระบบประเมิน</strong>
        ${diagHtml}
      </div>

      <div class="form-row" style="justify-content:space-between; margin-bottom:0;">
        <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap; max-width:100%;">
          <select id="modalEvalFormatSelect" style="max-width:100%;">
            <option value="NONE" ${selectedFormat === 'NONE' ? 'selected' : ''}>ไม่เช็ค Banlist (No Banlist)</option>
            <option value="OCG" ${selectedFormat === 'OCG' ? 'selected' : ''}>เช็ค Banlist OCG</option>
            <option value="TCG" ${selectedFormat === 'TCG' ? 'selected' : ''}>เช็ค Banlist TCG</option>
          </select>
          <button class="btn btn-primary btn-sm" id="modalReevalBtn">🔄 ประเมินใหม่</button>
        </div>
        <button class="btn" id="closeEvalModalBtn">ปิด</button>
      </div>
    `);

    document.getElementById('closeEvalModalBtn').addEventListener('click', App.closeModal);
    document.getElementById('modalReevalBtn').addEventListener('click', async () => {
      const btn = document.getElementById('modalReevalBtn');
      const fmt = document.getElementById('modalEvalFormatSelect').value;
      btn.disabled = true;
      btn.textContent = 'กำลังประเมิน...';
      try {
        const [updatedChar] = await evaluateRosterEntries([character], fmt);
        await db.roster.put(updatedChar);
        App.showToast(`ประเมิน "${updatedChar.name}" ใหม่เรียบร้อย (${updatedChar.deckEval?.overallScore ?? '-'}/100)`);
        if (typeof onUpdated === 'function') await onUpdated();
        openEvalDetailModal(updatedChar, fmt, onUpdated);
      } catch (err) {
        btn.disabled = false;
        btn.textContent = '🔄 ประเมินใหม่';
        App.showToast(err.message || 'ประเมินเด็คไม่สำเร็จ');
      }
    });
  }

  async function renderRosterView(container) {
    const App = root.YgoTower.App;
    const Constants = root.YgoTower.Constants;
    const DeckEvaluator = root.YgoTower.DeckEvaluator;
    const db = root.YgoTower.DB.getDB();

    const activeFormat = getSavedEvalFormat(DeckEvaluator);
    const roster = await db.roster.toArray();
    const floorOptions = Constants.FLOORS.map(
      (f) => `<option value="${f.floor}">ชั้น ${f.floor}: ${App.escapeHtml(f.name)}</option>`
    ).join('');

    const validFloors = new Set(Constants.FLOORS.map((f) => f.floor));
    const rowsHtml = roster.length
      ? roster
          .map((c) => {
            const hasYdk = Boolean(c.ydkRaw && String(c.ydkRaw).trim());
            const currentRole = VALID_ROLE_SET.has(c.role) ? c.role : 'guard';
            const currentFloor = validFloors.has(Number(c.preferredFloor)) ? Number(c.preferredFloor) : 1;
            const roleSelectOptions = ROSTER_ROLES.map(
              (r) => `<option value="${r.value}" ${currentRole === r.value ? 'selected' : ''}>${r.label}</option>`
            ).join('');
            const floorSelectOptions = Constants.FLOORS.map(
              (f) =>
                `<option value="${f.floor}" ${currentFloor === f.floor ? 'selected' : ''}>ชั้น ${f.floor}: ${App.escapeHtml(
                  f.name
                )}</option>`
            ).join('');
            const evalBtnHtml = hasYdk
              ? `<button class="btn btn-sm" data-eval-roster="${c.id}">${
                  c.deckEval ? '📊 รายละเอียด' : '⚡ ประเมิน'
                }</button>`
              : '';
            return `
          <tr>
            <td class="roster-name-cell"><strong>${App.escapeHtml(c.name)}</strong></td>
            <td>
              <select class="roster-inline-select badge-${currentRole}" data-roster-role="${c.id}" aria-label="บทบาทของ ${App.escapeHtml(
                c.name
              )}">
                ${roleSelectOptions}
              </select>
            </td>
            <td>
              <select class="roster-inline-select" data-roster-floor="${c.id}" aria-label="ชั้นของ ${App.escapeHtml(
                c.name
              )}">
                ${floorSelectOptions}
              </select>
            </td>
            <td class="roster-ydk-cell">${hasYdk ? '✅ มี .ydk' : '—'}</td>
            <td>${renderEvalCellHtml(c, App, DeckEvaluator)}</td>
            <td>
              <div class="roster-actions">
                ${evalBtnHtml}
                <button type="button" class="btn btn-sm btn-danger" data-del-roster="${c.id}">ลบ</button>
              </div>
            </td>
          </tr>
        `;
          })
          .join('')
      : `<tr><td colspan="6" class="muted">ยังไม่มีตัวละครในคลัง (สามารถเพิ่มทีละคน หรือ Bulk Import ไฟล์ .ydk หลายไฟล์พร้อมกันได้)</td></tr>`;

    container.innerHTML = `
      <div class="roster-view">
        <div class="card">
          <h3 class="card-title">
            <span>⚙️ เกณฑ์ประเมินความเก่ง Deck (.ydk)</span>
            <div class="roster-toolbar-group">
              <label for="rosterEvalFormatSelect" class="muted" style="font-size:0.85rem;">Banlist:</label>
              <select id="rosterEvalFormatSelect">
                <option value="NONE" ${activeFormat === 'NONE' ? 'selected' : ''}>ไม่เช็ค Banlist (No Banlist)</option>
                <option value="OCG" ${activeFormat === 'OCG' ? 'selected' : ''}>เช็ค Banlist OCG</option>
                <option value="TCG" ${activeFormat === 'TCG' ? 'selected' : ''}>เช็ค Banlist TCG</option>
              </select>
            </div>
          </h3>
          <p class="muted" style="margin:0;">
            เมื่ออัปโหลดไฟล์ <code>.ydk</code> ระบบจะประเมินความเก่งเป็นคะแนน <strong>0–100 (เกรด S–D)</strong> จาก 5 แกนและการจำลองจั่วมือ 10,000 รอบอัตโนมัติ (ค่าเริ่มต้น: ไม่เช็ค Banlist)
          </p>
        </div>

        <div class="card">
          <h3 class="card-title">
            <span>➕ เพิ่มตัวละครใหม่</span>
            <div class="roster-header-actions">
              <button class="btn btn-sm" id="exportRosterBtn">📥 Export Roster JSON</button>
              <label class="btn btn-sm" style="cursor:pointer;">
                📤 Import Roster JSON
                <input type="file" id="importRosterJsonInput" accept=".json" style="display:none;" />
              </label>
            </div>
          </h3>
          <div class="form-row roster-form-row">
            <input type="text" id="rosterNameInput" class="roster-name-input" placeholder="ชื่อตัวละคร (เช่น Yugi, Kaiba)" />
            <select id="rosterRoleSelect" class="roster-select">
              <option value="guard">Guard (ทหารเฝ้ายาม)</option>
              <option value="miniboss">Mini-boss (มินิบอส)</option>
              <option value="boss">Boss (บอสประจำชั้น)</option>
            </select>
            <select id="rosterFloorSelect" class="roster-select">${floorOptions}</select>
            <input type="file" id="rosterSingleYdk" class="roster-file-input" accept=".ydk" />
            <button class="btn btn-primary" id="addRosterBtn">เพิ่มตัวละคร</button>
          </div>
        </div>

        <div class="card">
          <h3 class="card-title">📦 Bulk Import ไฟล์ .ydk ทีละหลายไฟล์</h3>
          <p class="muted">ระบบจะใช้ชื่อไฟล์เป็นชื่อตัวละครอัตโนมัติ (เช่น <code>Kaiba_DM.ydk</code> → <code>Kaiba_DM</code>) และประเมินคะแนนให้ทุกไฟล์ที่มีการ์ดครบ</p>
          <div class="form-row roster-form-row">
            <select id="bulkRoleSelect" class="roster-select">
              <option value="guard">Guard</option>
              <option value="miniboss">Mini-boss</option>
              <option value="boss">Boss</option>
            </select>
            <select id="bulkFloorSelect" class="roster-select">${floorOptions}</select>
            <input type="file" id="bulkYdkInput" class="roster-file-input" accept=".ydk" multiple />
            <button class="btn btn-gold" id="runBulkImportBtn">นำเข้าทั้งหมด</button>
          </div>
        </div>

        <div class="card">
          <h3 class="card-title">
            <span>👥 รายชื่อตัวละครทั้งหมด (${roster.length} คน)</span>
            <button class="btn btn-sm" id="reevalAllRosterBtn" ${
              roster.some((c) => c.ydkRaw && String(c.ydkRaw).trim()) ? '' : 'disabled'
            }>🔄 ประเมินทั้งหมดใหม่</button>
          </h3>
          <div class="roster-table-wrap">
            <table class="roster-table">
              <colgroup>
                <col class="roster-col-name" />
                <col class="roster-col-role" />
                <col class="roster-col-floor" />
                <col class="roster-col-ydk" />
                <col class="roster-col-eval" />
                <col class="roster-col-actions" />
              </colgroup>
              <thead>
                <tr>
                  <th>ชื่อ</th>
                  <th>บทบาท</th>
                  <th>ชั้นที่สังกัด</th>
                  <th>Deck (.ydk)</th>
                  <th>คะแนนประเมิน (0–100)</th>
                  <th>จัดการ</th>
                </tr>
              </thead>
              <tbody>${rowsHtml}</tbody>
            </table>
          </div>
        </div>
      </div>
    `;

    const formatSelect = document.getElementById('rosterEvalFormatSelect');
    formatSelect.addEventListener('change', () => {
      saveEvalFormat(formatSelect.value, DeckEvaluator);
    });

    document.getElementById('addRosterBtn').addEventListener('click', async () => {
      const name = document.getElementById('rosterNameInput').value.trim();
      if (!name) {
        App.showToast('กรุณากรอกชื่อตัวละคร');
        return;
      }
      const btn = document.getElementById('addRosterBtn');
      const role = document.getElementById('rosterRoleSelect').value;
      const preferredFloor = Number(document.getElementById('rosterFloorSelect').value);
      const fileEl = document.getElementById('rosterSingleYdk');
      const ydkRaw = fileEl.files && fileEl.files[0] ? await fileEl.files[0].text() : '';
      const format = formatSelect.value;

      btn.disabled = true;
      const originalText = btn.textContent;
      if (ydkRaw.trim()) btn.textContent = 'กำลังประเมิน...';

      try {
        const [evaluated] = await evaluateRosterEntries([{ name, role, preferredFloor, ydkRaw }], format);
        await db.roster.add(evaluated);

        if (evaluated.deckEval) {
          App.showToast(
            `เพิ่ม "${name}" เรียบร้อย (คะแนน ${evaluated.deckEval.overallScore}/100 เกรด ${evaluated.deckEval.grade})`
          );
        } else if (evaluated.deckEvalError) {
          App.showToast(`เพิ่ม "${name}" แล้ว แต่ประเมินเด็คไม่ได้: ${evaluated.deckEvalError}`);
        } else {
          App.showToast(`เพิ่มตัวละคร "${name}" เรียบร้อย`);
        }
        App.renderCurrentView();
      } finally {
        btn.disabled = false;
        btn.textContent = originalText;
      }
    });

    document.getElementById('runBulkImportBtn').addEventListener('click', async () => {
      const files = document.getElementById('bulkYdkInput').files;
      if (!files || !files.length) {
        App.showToast('กรุณาเลือกไฟล์ .ydk อย่างน้อย 1 ไฟล์');
        return;
      }
      const btn = document.getElementById('runBulkImportBtn');
      const role = document.getElementById('bulkRoleSelect').value;
      const preferredFloor = Number(document.getElementById('bulkFloorSelect').value);
      const format = formatSelect.value;

      btn.disabled = true;
      const originalText = btn.textContent;
      btn.textContent = `กำลังอ่านและประเมิน (${files.length} ไฟล์)...`;

      try {
        const rawItems = [];
        for (const f of files) {
          const ydkRaw = await f.text();
          const name = f.name.replace(/\.ydk$/i, '');
          rawItems.push({ name, role, preferredFloor, ydkRaw });
        }

        const evaluatedItems = await evaluateRosterEntries(rawItems, format);
        await db.roster.bulkAdd(evaluatedItems);

        const successCount = evaluatedItems.filter((x) => x.deckEval).length;
        const failCount = evaluatedItems.filter((x) => x.deckEvalError).length;
        if (failCount > 0) {
          App.showToast(`นำเข้า ${evaluatedItems.length} คน (ประเมินได้ ${successCount} คน, ประเมินไม่ได้ ${failCount} คน)`);
        } else {
          App.showToast(`นำเข้าและประเมินตัวละคร ${evaluatedItems.length} คนเรียบร้อย!`);
        }
        App.renderCurrentView();
      } finally {
        btn.disabled = false;
        btn.textContent = originalText;
      }
    });

    document.getElementById('reevalAllRosterBtn').addEventListener('click', async () => {
      const targets = roster.filter((c) => c.ydkRaw && String(c.ydkRaw).trim());
      if (!targets.length) return;
      const btn = document.getElementById('reevalAllRosterBtn');
      const format = formatSelect.value;
      btn.disabled = true;
      btn.textContent = 'กำลังประเมิน...';

      try {
        const updated = await evaluateRosterEntries(targets, format);
        await db.roster.bulkPut(updated);
        const okCount = updated.filter((x) => x.deckEval).length;
        App.showToast(
          `ประเมินใหม่เสร็จสิ้น ${okCount}/${updated.length} คน (${getFormatBadgeLabel(format, DeckEvaluator)})`
        );
        App.renderCurrentView();
      } finally {
        btn.disabled = false;
        btn.textContent = '🔄 ประเมินทั้งหมดใหม่';
      }
    });

    document.getElementById('exportRosterBtn').addEventListener('click', () => {
      root.YgoTower.SaveManager.downloadFile('ygo_tower_roster.json', JSON.stringify(roster, null, 2));
    });

    document.getElementById('importRosterJsonInput').addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      try {
        const parsed = JSON.parse(await file.text());
        if (!Array.isArray(parsed)) throw new Error('รูปแบบไฟล์ Roster JSON ไม่ถูกต้อง');
        const cleaned = parsed.map((c) => ({
          name: c.name || 'Unnamed',
          role: c.role || 'guard',
          preferredFloor: Number(c.preferredFloor) || 1,
          ydkRaw: c.ydkRaw || '',
          deckEval: c.deckEval || null,
          deckEvalError: c.deckEvalError || '',
        }));
        await db.roster.bulkAdd(cleaned);
        App.showToast(`นำเข้าตัวละคร ${cleaned.length} คนเรียบร้อย`);
        App.renderCurrentView();
      } catch (err) {
        App.showToast(err.message);
      }
    });

    const rosterById = new Map(roster.map((c) => [c.id, c]));

    container.querySelectorAll('[data-roster-role]').forEach((selectEl) => {
      selectEl.addEventListener('change', async () => {
        const id = Number(selectEl.dataset.rosterRole);
        const char = rosterById.get(id);
        const newRole = selectEl.value;
        if (!char || !VALID_ROLE_SET.has(newRole)) return;
        await patchRosterCharacter(db, char, { role: newRole });
        const roleInfo = ROSTER_ROLES.find((r) => r.value === newRole);
        App.showToast(`ปรับบทบาท "${char.name}" เป็น ${roleInfo ? roleInfo.label : newRole}`);
        await App.renderCurrentView();
      });
    });

    container.querySelectorAll('[data-roster-floor]').forEach((selectEl) => {
      selectEl.addEventListener('change', async () => {
        const id = Number(selectEl.dataset.rosterFloor);
        const char = rosterById.get(id);
        const newFloor = Number(selectEl.value);
        if (!char || !validFloors.has(newFloor)) return;
        await patchRosterCharacter(db, char, { preferredFloor: newFloor });
        App.showToast(`ย้าย "${char.name}" ไปชั้น ${newFloor} เรียบร้อย`);
        await App.renderCurrentView();
      });
    });

    container.querySelectorAll('[data-eval-roster]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = Number(btn.dataset.evalRoster);
        const char = rosterById.get(id);
        if (!char) return;
        const format = formatSelect.value;

        if (char.deckEval) {
          openEvalDetailModal(char, format, () => App.renderCurrentView());
          return;
        }

        btn.disabled = true;
        btn.textContent = 'กำลังประเมิน...';
        try {
          const [updatedChar] = await evaluateRosterEntries([char], format);
          await db.roster.put(updatedChar);
          await App.renderCurrentView();
          openEvalDetailModal(updatedChar, format, () => App.renderCurrentView());
        } catch (err) {
          btn.disabled = false;
          btn.textContent = '⚡ ประเมิน';
          App.showToast(err.message || 'ประเมินเด็คไม่สำเร็จ');
        }
      });
    });

    container.querySelectorAll('[data-del-roster]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = Number(btn.dataset.delRoster);
        const char = rosterById.get(id);
        const charName = char ? char.name : `#${id}`;
        const ConfirmModal = root.YgoTower.ConfirmModal;
        if (!ConfirmModal || typeof ConfirmModal.openConfirmModal !== 'function') {
          return;
        }
        ConfirmModal.openConfirmModal({
          App,
          title: '⚠️ ยืนยันการลบตัวละคร',
          message: `ต้องการลบตัวละคร "${charName}" ออกจากคลังใช่หรือไม่?`,
          details: 'การลบจะนำตัวละครนี้ออกจากคลังถาวร (ไม่สามารถกู้คืนได้)',
          confirmLabel: 'ลบตัวละคร',
          onConfirm: async () => {
            await db.roster.delete(id);
            App.showToast(`ลบตัวละคร "${charName}" แล้ว`);
            await App.renderCurrentView();
          },
        });
      });
    });
  }

  root.YgoTower.Views.renderRosterView = renderRosterView;
})(typeof globalThis !== 'undefined' ? globalThis : this);
