import { authMessage, getSession, onAuthChange, recovery, signOut } from './auth.js';
import { toast } from './api.js';

const page = window.location.pathname.split('/').pop() || 'index.html';

function namesOf(current) {
  const user = current?.user;
  const fullName = typeof user?.user_metadata?.full_name === 'string'
    ? user.user_metadata.full_name.replace(/\s+/g, ' ').trim()
    : '';
  const email = String(user?.email || '');
  const full = fullName || email;
  const short = fullName ? fullName.split(' ')[0] : email.split('@')[0];
  return { full, short: short || 'Mi cuenta' };
}

function paint(current) {
  const logged = Boolean(current);
  const { full, short } = namesOf(current);

  document.querySelectorAll('[data-session]').forEach((box) => {
    const login = box.querySelector('[data-session-login]');
    const account = box.querySelector('[data-session-account]');
    const logout = box.querySelector('[data-session-logout]');

    login.hidden = logged;
    account.hidden = !logged;
    logout.hidden = !logged;

    if (logged) {
      box.querySelector('[data-session-name]').textContent = short;
      box.querySelector('[data-session-initial]').textContent = short.charAt(0).toUpperCase();
      account.setAttribute('aria-label', `Mi cuenta: ${full}`);
      account.title = full;
    }

    box.dataset.state = logged ? 'in' : 'out';
  });
}

document.addEventListener('click', async (event) => {
  const button = event.target.closest('[data-session-logout]');
  if (!button) return;

  button.disabled = true;
  try {
    await signOut();
    if (page === 'cuenta.html' || page === 'restablecer.html') {
      recovery.set(false);
      window.location.assign('cuenta.html');
      return;
    }
    toast('Cerraste sesión correctamente.', 'success');
  } catch (err) {
    toast(authMessage(err), 'error');
  } finally {
    button.disabled = false;
  }
});

getSession()
  .then((current) => {
    paint(current);
    return onAuthChange((event, next) => paint(next));
  })
  .catch(() => paint(null));