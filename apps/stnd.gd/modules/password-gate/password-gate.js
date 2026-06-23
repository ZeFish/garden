/**
 * 🔒 Password Gate — Client-side unlock
 *
 * Hashes visitor input with SHA-256 and compares to the embedded hash.
 * On match, moves <template id="gated-content"> into the page.
 */
(function () {
  const gate = document.querySelector('.password-gate');
  if (!gate) return;

  const expectedHash = gate.dataset.gateHash;
  const gateId = gate.dataset.gateId || 'default';
  const storageKey = `gate:${gateId}`;
  const MAX_ATTEMPTS = 5;
  let attempts = 0;

  const form = gate.querySelector('.password-gate__form');
  const input = gate.querySelector('.password-gate__input');
  const errorEl = gate.querySelector('.password-gate__error');
  const submitBtn = gate.querySelector('.password-gate__submit');

  // Check sessionStorage for previous unlock
  if (sessionStorage.getItem(storageKey) === '1') {
    unlock();
    return;
  }

  // SHA-256 hex hash
  async function sha256(str) {
    const msgUint8 = new TextEncoder().encode(str);
    const hashBuffer = await crypto.subtle.digest('SHA-256', msgUint8);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  }

  function showError(msg) {
    errorEl.textContent = msg;
    errorEl.classList.add('visible');
    gate.classList.remove('shake');
    // Force reflow to restart animation
    void gate.offsetWidth;
    gate.classList.add('shake');
  }

  function unlock() {
    const template = document.getElementById('gated-content');
    if (template) {
      const content = template.content.cloneNode(true);
      
      const f1 = content.querySelector('[data-gated-footer-1]');
      const f2 = content.querySelector('[data-gated-footer-2]');
      const f3 = content.querySelector('[data-gated-footer-3]');
      
      const t1 = document.getElementById('footer-col-1-target');
      const t2 = document.getElementById('footer-col-2-target');
      const t3 = document.getElementById('footer-col-3-target');
      
      if (f1 && t1) {
        while (f1.firstChild) t1.appendChild(f1.firstChild);
        f1.remove();
      }
      if (f2 && t2) {
        while (f2.firstChild) t2.appendChild(f2.firstChild);
        f2.remove();
      }
      if (f3 && t3) {
        while (f3.firstChild) t3.appendChild(f3.firstChild);
        f3.remove();
      }
      
      gate.parentNode.insertBefore(content, gate);
      gate.remove();
      template.remove();
    } else {
      gate.remove();
    }
    try { sessionStorage.setItem(storageKey, '1'); } catch (e) {}
  }

  async function tryPassword(password) {
    if (!password || attempts >= MAX_ATTEMPTS) return;

    const hash = await sha256(String(password));
    if (hash === expectedHash) {
      unlock();
    } else {
      attempts++;
      const remaining = MAX_ATTEMPTS - attempts;
      if (remaining > 0) {
        showError(`Mot de passe incorrect. ${remaining} tentative${remaining > 1 ? 's' : ''} restante${remaining > 1 ? 's' : ''}.`);
      } else {
        showError('Trop de tentatives. Veuillez rafraîchir la page.');
        submitBtn.disabled = true;
        input.disabled = true;
      }
      input.value = '';
      input.focus();
    }
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    tryPassword(input.value);
  });

  // URL hash auto-unlock: standard.garden/@user/note#password
  const hash = window.location.hash;
  if (hash && hash.length > 1) {
    const passwordFromHash = decodeURIComponent(hash.substring(1));
    history.replaceState(null, '', window.location.pathname + window.location.search);
    tryPassword(passwordFromHash);
  } else if (input) {
    input.focus();
  }
})();
