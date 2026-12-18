import { allowSupplierCheck, supplierRows } from './octopus-connection.js';
import { mountCommissioning } from './commissioning.js?v=cloud1';
import { explainField } from './field-help.js';
import { printed, reset, save, signedIn } from './demo-account.js?v=cloud1';
import { request, startSession, logout, restoreSession } from './cloud-auth.js';
const get = id => document.getElementById(id);
const stages = {register:0, login:0, shop:1, claim:2, commission:4, ready:5, pending:0};
const query = new URLSearchParams(location.search);
function error(message) {
  get('error').textContent = message;
  get('error').hidden = !message;
}
function show(screen, focus = true) {
  for (const key of Object.keys(stages)) get(key).hidden = key !== screen;
  for (const [index,li] of Array.from(get('progress').children).entries()) {
    li.dataset.step = index + 1;
    if (index === stages[screen]) li.setAttribute('aria-current','step');
    else li.removeAttribute('aria-current');
  }
  error('');
  get('logout').hidden = !signedIn();
  get('restart').hidden = !signedIn()?.order;
  if (screen === 'login' || screen === 'register') {
    get('side-title').textContent = 'Your home energy system';
  }
  const heading = get(screen).querySelector('h1');
  document.title = heading.textContent + ' | OGP Hub';
  if (focus) { heading.tabIndex = -1; heading.focus(); }
}
function render(focus = true) {
  const p = signedIn();
  if (!p) {
    show(query.get('screen') === 'login' ? 'login' : 'register',focus);
    return;
  }
  get('side-title').textContent = p.house || 'Your home energy system';
  if (!p.order) {show('shop',focus);return;}
  if (!p.house) {get('printed-code').textContent = printed(p.order.code);show('claim',focus);return;}
  if (!p.settings || p.commission) {
    show('commission',false);
    mountCommissioning(p,()=>render(),focus);
    return;
  }
  if (query.get('view') === 'app') {location.replace('app.html?view=household');return;}
  get('ready-home').textContent = p.house + ' is linked to your account.';
  const moduleNames = {battery: 'Battery controls', ev: 'EV charger controls'};
  const selected = (p.order.modules || []).map(key => moduleNames[key] || key);
  const rows = [['Order reference', p.order.reference], ['Optional modules', selected.join(', ') || 'None'], ['Subscription', p.order.monthly],['Network',p.network],...supplierRows(p),['Battery',p.settings.controller+' · '+p.settings.capacity+' kWh'],['Reserve',p.settings.reserve+'%'],['Preference',p.settings.preset]];
  get('summary').replaceChildren(...rows.flatMap(([label,value])=>{
    const dt=document.createElement('dt'), dd=document.createElement('dd');
    dt.textContent=label;dd.textContent=value;return [dt,dd];
  }));
  show('ready',focus);
}
function onSubmit(screen, submit) {
  get(screen).querySelector('form').addEventListener('submit',async event=>{
    event.preventDefault();error('');
    const button = event.target.querySelector('.primary');
    if (button.disabled) return;
    button.disabled = true;
    try { await submit(); }
    catch (failure) { error(failure.message || 'Please try again.'); }
    finally { button.disabled = false; }
  });
}
function afterAuth() {
  if (query.get('next')==='order' && !signedIn().order) location.assign('checkout.html?step=delivery&modules=' + encodeURIComponent(query.get('modules') || ''));
  else render();
}
let pendingEmail;
function pending(email) {
  pendingEmail = email;
  get('login-email').value = email;
  get('pending-copy').textContent = 'Open the verification link for ' + email + ' to finish creating your account.';
  if (['localhost', '127.0.0.1'].includes(location.hostname)) {
    get('pending-copy').textContent += ' In this local demo, the link is written to the backend console.';
  }
  get('resend-status').textContent = '';
  show('pending');
}
for (const button of document.querySelectorAll('[data-screen]')) {
  button.onclick = () => show(button.dataset.screen);
}
get('resend').onclick = async event => {
  const button = event.currentTarget;
  button.disabled = true;
  error('');
  try {
    await request('resend-verification', {email: pendingEmail});
    get('resend-status').textContent = 'A new verification link was requested.';
  } catch (failure) { error(failure.message); }
  finally { button.disabled = false; }
};
onSubmit('register', async () => {
  const email = get('email').value.trim();
  await request('register', {display_name: get('name').value.trim(), email, password: get('new-password').value});
  get('new-password').value = '';
  if (query.get('next') === 'order') {
    localStorage.setItem('ogp.checkout.pending.' + email.toLowerCase(), query.get('modules') || '');
  }
  pending(email);
});
onSubmit('login', async () => {
  const email = get('login-email').value.trim();
  try {
    const tokens = await request('login', {email, password: get('password').value});
    await startSession(tokens);
  } catch (failure) {
    if (failure.code !== 'email_unverified') throw failure;
    pending(email);
    return;
  } finally { get('password').value = ''; }
  afterAuth();
});
get('fill-code').onclick=()=>{get('code').value=printed(signedIn().order.code);if (!get('house-name').value)get('house-name').value='Willow House';};
onSubmit('claim',()=>{
  const p=signedIn();
  if(get('code').value.replace(/[\s-]/g,'').toUpperCase()!==p.order.code) {error('That code doesn’t match this demo box. Check all 16 characters.');return;}
  if(!get('house-name').value.trim()) {error('Enter an installation name.');return;}
  p.house=get('house-name').value.trim();save(p);render();
});
get('check-supplier').hidden = !allowSupplierCheck;
get('check-supplier').onclick=()=>{
  const p=signedIn();
  p.commission={step:7};save(p);render();
};
get('review-settings').onclick=()=>{
  const p=signedIn();
  p.commission={step:0};save(p);render();
};
get('logout').onclick = async () => {
  try { await logout(); }
  finally { location.replace('account.html?screen=login'); }
};
get('restart').onclick = () => {
  if (confirm('Clear the simulated order and setup for this account on this browser?')) {
    reset(); location.replace('account.html');
  }
};
const explanations={
  code:'The unique 16-character label links this box to your order. Use box label fills in the demo code.',
  'house-name':'Choose a name you will recognise in the app. Use box label suggests Willow House.',

};
for (const [id,why] of Object.entries(explanations)) explainField(get(id),why);
async function restoreAccount() {
  try {
    await restoreSession();
    render(false);
  } catch (failure) {
    show('login', false);
    error(failure.message);
  }
}
window.addEventListener('pageshow', event => { if (event.persisted) restoreAccount(); });
window.addEventListener('storage', event => {
  if (event.key === null || event.key?.startsWith('ogp.website.household.v2.')) restoreAccount();
});
restoreAccount();
