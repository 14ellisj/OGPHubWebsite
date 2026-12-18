import { currentUser } from './cloud-auth.js';

// Only the simulated order and installation live in this browser.
const profilePrefix = 'ogp.website.household.v2.';
export function signedIn() {
  const user = currentUser();
  if (!user) return null;
  const saved = JSON.parse(localStorage.getItem(profilePrefix + user.id) || '{}');
  return {...saved, id: user.id, name: user.display_name || user.email, email: user.email};
}
export function save(value) {
  if (currentUser()?.id !== value.id) throw new Error('Please sign in again.');
  localStorage.setItem(profilePrefix + value.id, JSON.stringify(value));
}
export function reset() {
  const user = currentUser();
  if (user) localStorage.removeItem(profilePrefix + user.id);
  sessionStorage.removeItem('ogp.octopus.last-check');
}
export function randomCode() {
  return Array.from(crypto.getRandomValues(new Uint8Array(8)), byte => byte.toString(16).padStart(2,'0')).join('').toUpperCase();
}
export function printed(code) {
  return code.match(/.{4}/g).join('-');
}
