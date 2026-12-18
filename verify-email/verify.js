import { request, startSession } from '../cloud-auth.js';

const token = new URLSearchParams(location.search).get('token');
history.replaceState(null, '', location.pathname);
const button = document.getElementById('verify');
const status = document.getElementById('status');
if (!token) {
  button.hidden = true;
  status.textContent = 'Open the full verification link, or sign in to request a new one.';
}
button.onclick = async () => {
  button.disabled = true;
  status.textContent = 'Verifying your email…';
  try {
    const user = await startSession(await request('verify-email', {token}));
    const key = 'ogp.checkout.pending.' + user.email.toLowerCase();
    const modules = localStorage.getItem(key);
    localStorage.removeItem(key);
    location.replace(modules === null ? '../account.html' :
      '../checkout.html?step=delivery&modules=' + encodeURIComponent(modules));
  } catch (error) {
    status.textContent = error.status === 400 ?
      'This link has expired or has already been used. Sign in or request a new link.' : error.message;
    button.disabled = false;
  }
};
