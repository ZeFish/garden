/**
 * 🔒 Password Gate — the visitor's side
 *
 * Sends the password to the server (POST /gate/unlock). The server checks it
 * against a salted hash and, if it is right, sets a signed cookie that opens
 * this one note; the page then reloads and the server renders the note. Nothing
 * about the note is in the page until then, so there is nothing to read here.
 */
function initPasswordGate() {
  const gate = document.querySelector('.password-gate');
  if (!gate || gate.dataset.wired) return;
  gate.dataset.wired = 'true';

  const noteId = gate.dataset.gateId || '';
  const form = gate.querySelector('.password-gate__form');
  const input = gate.querySelector('.password-gate__input');
  const errorEl = gate.querySelector('.password-gate__error');
  const submitBtn = gate.querySelector('.password-gate__submit');

  function showError(msg) {
    if (!errorEl) return;
    errorEl.textContent = msg;
    errorEl.classList.add('visible');
    gate.classList.remove('shake');
    // Force reflow to restart animation
    void gate.offsetWidth;
    gate.classList.add('shake');
  }

  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const password = input?.value;
    if (!password) return;

    if (submitBtn) submitBtn.disabled = true;
    errorEl?.classList.remove('visible');
    try {
      const res = await fetch('/gate/unlock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ noteId, password }),
      });
      if (res.ok) {
        window.location.reload();
        return;
      }
      if (res.status === 429) {
        showError('Too many attempts. Wait a few minutes and try again.');
      } else if (res.status === 401) {
        showError('Wrong password.');
        input?.select();
      } else {
        showError('Something went wrong. Try again.');
      }
    } catch {
      showError('Could not reach the server. Try again.');
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  });
}

// Attach on initial DOM ready and on every client-side page load (View Transitions)
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initPasswordGate);
} else {
  initPasswordGate();
}
document.addEventListener('astro:page-load', initPasswordGate);
