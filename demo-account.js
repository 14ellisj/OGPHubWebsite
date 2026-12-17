// Fictional walkthrough on this browser. No account or device requests go to a server.
const profileKey = 'ogp.website.walkthrough.v1';
const sessionKey = 'ogp.website.walkthrough.session';

export const demoPassword = 'SolarHouse26';
export function profile() {
  const stored = localStorage.getItem(profileKey);
  if (!stored) return null;
  const person=JSON.parse(stored);
  // Update accounts created with the earlier sample-fill button.
  if(person.email==='sarah@example.com' && person.name==='Sarah Taylor') {
    person.name='Sarah Stretton';
    if (person.order?.delivery) person.order.delivery=person.order.delivery.replace(/^Demo delivery for Sarah Taylor(?=\n|$)/,'Demo delivery for Sarah Stretton');
    save(person);
  }
  return person;
}
export function save(value) {
  localStorage.setItem(profileKey, JSON.stringify(value));
}
export function signedIn() {
  const current = profile();
  return current && sessionStorage.getItem(sessionKey) === current.id ? current : null;
}
export function signIn(person) {
  sessionStorage.setItem(sessionKey, person.id);
}
export function signOut() {
  sessionStorage.removeItem(sessionKey);
  sessionStorage.removeItem('ogp.octopus.last-check');
}
export function reset() {
  signOut();
  localStorage.removeItem(profileKey);
}
export function randomCode() {
  return Array.from(crypto.getRandomValues(new Uint8Array(8)), byte => byte.toString(16).padStart(2,'0')).join('').toUpperCase();
}
export function printed(code) {
  return code.match(/.{4}/g).join('-');
}
