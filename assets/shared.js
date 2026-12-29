(function () {
  'use strict';

  if (window.StudyStore) return;

  const scriptUrl = document.currentScript && document.currentScript.src;
  const protectedRecords = new Map();
  let installPrompt = null;
  let statusTimer = null;
  let uiReady = false;
  let pendingReport = '';

  const MESSAGES = {
    saveFailed: '浏览器禁止本地保存或空间不足。本页仍可刷题，但关闭前请先导出记录。',
    readFailed: '浏览器不允许读取本地记录。请检查是否处于无痕/隐私模式，或浏览器是否禁用了网站存储。',
    protected: '检测到已有记录无法安全读取，已暂停自动保存以避免覆盖原数据。请先下载原始记录，或进入首页导入有效备份。'
  };

  function ensureUI() {
    if (uiReady || !document.body) return;
    uiReady = true;

    const protection = document.createElement('section');
    protection.id = 'study-protection';
    protection.className = 'study-banner';
    protection.hidden = true;
    protection.setAttribute('role', 'alert');

    const warning = document.createElement('div');
    warning.id = 'study-warning';
    warning.className = 'study-banner';
    warning.hidden = true;
    warning.setAttribute('role', 'alert');

    const status = document.createElement('div');
    status.id = 'study-save-status';
    status.hidden = true;
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');

    const input = document.createElement('input');
    input.id = 'study-import';
    input.type = 'file';
    input.accept = '.json,application/json';
    input.hidden = true;
    input.addEventListener('change', function () {
      const file = input.files && input.files[0];
      input.value = '';
      if (!file) return;
      if (typeof window.restore === 'function') {
        window.restore(file);
      } else {
        store.report('导入功能尚未就绪，请稍后重试。');
      }
    });

    const header = document.querySelector('header');
    if (header && header.parentNode) {
      header.insertAdjacentElement('afterend', protection);
      protection.insertAdjacentElement('afterend', warning);
    } else {
      document.body.insertBefore(protection, document.body.firstChild);
      protection.insertAdjacentElement('afterend', warning);
    }
    document.body.append(status, input);

    if (pendingReport) {
      warning.hidden = false;
      warning.textContent = pendingReport;
      status.hidden = false;
      status.dataset.state = 'error';
      status.textContent = '未保存：请先导出备份';
    }
    renderProtection();
  }

  function renderProtection() {
    if (!uiReady) return;
    const box = document.getElementById('study-protection');
    if (!box) return;
    if (!protectedRecords.size) {
      box.hidden = true;
      box.replaceChildren();
      return;
    }

    const entry = Array.from(protectedRecords.values()).at(-1);
    box.replaceChildren();
    const text = document.createElement('p');
    text.textContent = entry.message || MESSAGES.protected;
    const actions = document.createElement('div');
    actions.className = 'study-banner-actions';

    const download = document.createElement('button');
    download.type = 'button';
    download.textContent = '下载原始记录';
    download.addEventListener('click', function () { downloadRaw(entry.key, entry.raw); });

    const abandon = document.createElement('button');
    abandon.type = 'button';
    abandon.textContent = '放弃原记录并重新开始';
    abandon.addEventListener('click', function () {
      if (!window.confirm('将清除这份无法读取的原记录并重新开始，已下载的备份不受影响。确定继续吗？')) return;
      try {
        localStorage.removeItem(entry.key);
        protectedRecords.delete(entry.key);
        renderProtection();
        window.location.reload();
      } catch (error) {
        store.report('无法清除原记录，请手动备份后清除此网站的数据。');
      }
    });

    actions.append(download, abandon);
    box.append(text, actions);
    box.hidden = false;
  }

  function downloadRaw(key, raw) {
    const subject = key.includes('jindai') ? '近现代史' : key.includes('maogai') ? '毛概' : '刷题';
    const blob = new Blob([raw], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = '郑大刷题记录-' + subject + '-原始备份.txt';
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(function () { URL.revokeObjectURL(url); }, 3000);
  }

  const store = {
    read: function (key) {
      try {
        const raw = localStorage.getItem(key);
        if (raw === null) return { status: 'missing', raw: null };
        return { status: 'ok', raw: raw };
      } catch (error) {
        return { status: 'unreadable', raw: null, error: error };
      }
    },

    write: function (key, value) {
      if (protectedRecords.has(key)) return { ok: false, reason: 'protected' };
      try {
        localStorage.setItem(key, value);
        this.clearWarning();
        this.flashSaved();
        return { ok: true };
      } catch (error) {
        return { ok: false, reason: 'storage', error: error };
      }
    },

    protect: function (key, raw, message) {
      protectedRecords.set(key, { key: key, raw: raw, message: message || MESSAGES.protected });
      ensureUI();
      renderProtection();
    },

    unlock: function (key) {
      protectedRecords.delete(key);
      renderProtection();
    },

    isProtected: function (key) {
      return protectedRecords.has(key);
    },

    report: function (message) {
      const text = message || MESSAGES.saveFailed;
      pendingReport = text;
      ensureUI();
      const warning = document.getElementById('study-warning');
      const status = document.getElementById('study-save-status');
      if (warning) {
        warning.textContent = text;
        warning.hidden = false;
      }
      if (status) {
        window.clearTimeout(statusTimer);
        status.hidden = false;
        status.dataset.state = 'error';
        status.textContent = '未保存：请先导出备份';
      }
    },

    clearWarning: function () {
      pendingReport = '';
      if (!uiReady) return;
      const warning = document.getElementById('study-warning');
      if (warning) warning.hidden = true;
    },

    flashSaved: function () {
      if (!uiReady) return;
      const status = document.getElementById('study-save-status');
      if (!status) return;
      window.clearTimeout(statusTimer);
      status.hidden = false;
      status.dataset.state = 'ok';
      status.textContent = '记录已保存到此浏览器';
      statusTimer = window.setTimeout(function () { status.hidden = true; }, 2200);
    },

    chooseImport: function () {
      ensureUI();
      const input = document.getElementById('study-import');
      if (input) input.click();
    },

    getSummary: function (key) {
      const result = this.read(key);
      if (result.status === 'missing') return { available: true, exists: false, seen: 0, wrong: 0, hasRun: false };
      if (result.status === 'unreadable') return { available: false, exists: true, seen: 0, wrong: 0, hasRun: false };
      try {
        const value = JSON.parse(result.raw);
        const count = function (item) {
          return item && typeof item === 'object' && !Array.isArray(item) ? Object.keys(item).length : 0;
        };
        return { available: true, exists: true, seen: count(value.seen), wrong: count(value.wrong), hasRun: !!value.run };
      } catch (error) {
        return { available: true, exists: true, invalid: true, seen: 0, wrong: 0, hasRun: false };
      }
    },

    promptInstall: async function () {
      if (!installPrompt) return 'unavailable';
      const promptEvent = installPrompt;
      installPrompt = null;
      promptEvent.prompt();
      try {
        const choice = await promptEvent.userChoice;
        return choice && choice.outcome ? choice.outcome : 'dismissed';
      } catch (error) {
        return 'unavailable';
      }
    }
  };

  window.StudyStore = store;

  window.addEventListener('beforeinstallprompt', function (event) {
    event.preventDefault();
    installPrompt = event;
    window.dispatchEvent(new CustomEvent('study-install-available'));
  });

  window.addEventListener('appinstalled', function () {
    installPrompt = null;
    window.dispatchEvent(new CustomEvent('study-installed'));
  });

  function registerServiceWorker() {
    if (!('serviceWorker' in navigator) || !/^https?:$/.test(window.location.protocol) || !scriptUrl) return;
    try {
      const workerUrl = new URL('../sw.js', scriptUrl);
      const scopeUrl = new URL('../', scriptUrl);
      navigator.serviceWorker.register(workerUrl.href, { scope: scopeUrl.href }).catch(function () {
        // The study pages remain usable as ordinary browser pages if registration is blocked.
      });
    } catch (error) {
      // Ignore unsupported URL or registration environments.
    }
  }

  function requestPersistentStorage() {
    if (navigator.storage && typeof navigator.storage.persist === 'function') {
      navigator.storage.persist().catch(function () { /* best effort only */ });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', ensureUI, { once: true });
  } else {
    ensureUI();
  }
  window.addEventListener('load', function () {
    registerServiceWorker();
    requestPersistentStorage();
  });
})();
