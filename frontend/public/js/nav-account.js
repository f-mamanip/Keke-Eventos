import { getSession, onAuthChange } from './auth.js';

function paint(current) {
  document.querySelectorAll('[data-account-link]').forEach((link) => {
    link.textContent = current ? 'Mi cuenta' : 'Ingresar';
  });
}

getSession()
  .then((current) => {
    paint(current);
    return onAuthChange((event, next) => paint(next));
  })
  .catch(() => paint(null));
