(() => {
  const gate = document.getElementById('private-note-gate');
  const form = document.getElementById('private-note-form');
  const password = document.getElementById('private-note-password');
  const submit = document.getElementById('private-note-submit');
  const status = document.getElementById('private-note-status');
  const reader = document.getElementById('private-note-reader');
  const body = document.getElementById('private-note-body');
  const lock = document.getElementById('private-note-lock');
  const encoder = new TextEncoder();
  const unlockStorage = 'huiyu-private-cs336-key';

  function fromBase64(text) {
    return Uint8Array.from(atob(text), (character) => character.charCodeAt(0));
  }

  function toBase64(bytes) {
    return btoa(String.fromCharCode(...bytes));
  }

  async function loadPayload() {
    const response = await fetch(gate.dataset.payload, {cache: 'no-store'});
    if (!response.ok) throw new Error('Payload unavailable');
    const payload = await response.json();
    if (payload.version !== 1) throw new Error('Unknown payload version');
    return payload;
  }

  async function unlock(payload, rawKey) {
    const key = await crypto.subtle.importKey('raw', rawKey, 'AES-GCM', false, ['decrypt']);
    const decrypted = await crypto.subtle.decrypt({
      name: 'AES-GCM',
      iv: fromBase64(payload.nonce),
      additionalData: encoder.encode(`huiyu-cs336:v1:${gate.dataset.chapter}`)
    }, key, fromBase64(payload.data));
    const uncompressed = new Blob([decrypted]).stream().pipeThrough(new DecompressionStream('gzip'));
    body.innerHTML = await new Response(uncompressed).text();
    password.value = '';
    gate.hidden = true;
    lock.hidden = false;
    reader.hidden = false;
    document.dispatchEvent(new Event('private-note-unlocked'));
    try {
      const target = document.getElementById(decodeURIComponent(location.hash.slice(1)));
      if (target) target.scrollIntoView();
    } catch {
      // A malformed URL fragment doesn't affect the reader.
    }
  }

  if (!window.crypto?.subtle || typeof DecompressionStream === 'undefined') {
    status.textContent = '请用较新版的浏览器通过 HTTPS 打开此页。';
    submit.disabled = true;
    return;
  }

  async function restoreTab() {
    try {
      const saved = JSON.parse(sessionStorage.getItem(unlockStorage));
      if (!saved) return;
      submit.disabled = true;
      const payload = await loadPayload();
      if (saved.salt === payload.salt) await unlock(payload, fromBase64(saved.key));
    } catch {
      // Manual unlock is available if a saved key is unavailable or out of date.
    } finally {
      submit.disabled = false;
    }
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (submit.disabled) return;
    submit.disabled = true;
    status.textContent = '正在解锁…';
    try {
      const payload = await loadPayload();
      const input = await crypto.subtle.importKey('raw', encoder.encode(password.value.trim()), 'PBKDF2', false, ['deriveBits']);
      const rawKey = new Uint8Array(await crypto.subtle.deriveBits({
        name: 'PBKDF2', hash: 'SHA-256', salt: fromBase64(payload.salt), iterations: 600000
      }, input, 256));
      await unlock(payload, rawKey);
      try {
        sessionStorage.setItem(unlockStorage, JSON.stringify({salt: payload.salt, key: toBase64(rawKey)}));
      } catch {
        // The current page still works if tab storage is disabled.
      }
      lock.focus();
    } catch {
      status.textContent = '解锁失败，请检查密码和网络连接。';
    } finally {
      submit.disabled = false;
    }
  });

  lock.addEventListener('click', () => {
    try {
      sessionStorage.removeItem(unlockStorage);
    } catch {
      // Reload also clears the decrypted document.
    }
    location.reload();
  });
  window.addEventListener('pageshow', (event) => {
    if (event.persisted && !reader.hidden) location.reload();
  });
  restoreTab();
})();
