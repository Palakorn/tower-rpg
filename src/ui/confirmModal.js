(function (root, factory) {
  const exported = factory(root);
  if (typeof module === 'object' && module.exports) {
    module.exports = exported;
  } else {
    root.YgoTower = root.YgoTower || {};
    root.YgoTower.ConfirmModal = exported;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  /**
   * Open an in-app confirmation modal before running a destructive action.
   */
  function openConfirmModal(options = {}) {
    const {
      App = root.YgoTower && root.YgoTower.App,
      title = 'ยืนยันการลบ',
      message = 'คุณแน่ใจหรือไม่ว่าต้องการดำเนินการนี้?',
      details = '',
      confirmLabel = 'ยืนยันการลบ',
      cancelLabel = 'ยกเลิก',
      danger = true,
      onConfirm,
    } = options;

    if (!App || typeof App.openModal !== 'function') {
      throw new Error('App.openModal is required for ConfirmModal');
    }

    const esc = typeof App.escapeHtml === 'function' ? App.escapeHtml : (s) => String(s ?? '');
    const confirmClass = danger ? 'btn-danger' : 'btn-primary';

    App.openModal(`
      <div class="confirm-modal">
        <h3 class="card-title">${esc(title)}</h3>
        ${message ? `<p class="confirm-modal-message">${esc(message)}</p>` : ''}
        ${details ? `<p class="muted confirm-modal-details">${esc(details)}</p>` : ''}
        <div class="form-row confirm-modal-actions">
          <button type="button" class="btn" id="confirmModalCancelBtn">${esc(cancelLabel)}</button>
          <button type="button" class="btn ${confirmClass}" id="confirmModalConfirmBtn">${esc(confirmLabel)}</button>
        </div>
      </div>
    `);

    const doc = root.document || (typeof document !== 'undefined' ? document : null);
    if (!doc) return;

    const cancelBtn = doc.getElementById('confirmModalCancelBtn');
    const confirmBtn = doc.getElementById('confirmModalConfirmBtn');
    let busy = false;

    if (cancelBtn) {
      cancelBtn.addEventListener('click', () => {
        if (!busy && typeof App.closeModal === 'function') {
          App.closeModal();
        }
      });
    }

    if (confirmBtn) {
      confirmBtn.addEventListener('click', async () => {
        if (busy) return;
        busy = true;
        confirmBtn.disabled = true;
        if (cancelBtn) cancelBtn.disabled = true;

        try {
          if (typeof onConfirm === 'function') {
            await onConfirm();
          }
          if (typeof App.closeModal === 'function') {
            App.closeModal();
          }
        } catch (err) {
          busy = false;
          confirmBtn.disabled = false;
          if (cancelBtn) cancelBtn.disabled = false;
          if (typeof App.showToast === 'function') {
            App.showToast((err && err.message) || 'ดำเนินการไม่สำเร็จ');
          }
        }
      });
    }
  }

  return {
    openConfirmModal,
  };
});
