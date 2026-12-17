import { allowSupplierCheck, supplierRows } from './octopus-connection.js';
import { mountCommissioning } from './commissioning.js';
import { explainField } from './field-help.js';
import { demoPassword, printed, profile, randomCode, reset, save, signedIn, signIn, signOut } from './demo-account.js';
const get = id => document.getElementById(id);
const stages = {register:0, login:0, shop:1, claim:2, commission:4, ready:5, 'app-login':5};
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
  get('restart').hidden = !profile();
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
    const existing = profile();
    if (existing) get('login-email').value = existing.email;
    show(existing ? 'login' : 'register',focus);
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
  if (query.get('view') === 'app') {get('app-email').value=p.email;show('app-login',focus);return;}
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
  get(screen).querySelector('form').addEventListener('submit',event=>{
    event.preventDefault();error('');
    try {submit();} catch {error('The demo could not save your progress. Allow browser storage and try again.');}
  });
}
function afterAuth() {
  if (query.get('next')==='order' && !signedIn().order) location.assign('checkout.html' + (query.has('modules') ? '?modules=' + encodeURIComponent(query.get('modules')) : ''));
  else render();
}
get('sample-profile').onclick = ()=>{
  get('name').value='Sarah Stretton';get('email').value='sarah@example.com';get('new-password').value=demoPassword;
};
onSubmit('register',()=>{
  if (profile()) {render();return;}
  if (!get('name').value.trim()) {error('Enter a name for your demo account.');return;}
  if (get('new-password').value!==demoPassword) {error('Use the walkthrough password SolarHouse26.');return;}
  const p={id:randomCode(),name:get('name').value.trim(),email:get('email').value.trim().toLowerCase()};
  save(p);signIn(p);get('new-password').value='';afterAuth();
});
function matches(email,password) {
  return profile()?.email === get(email).value.trim().toLowerCase() && get(password).value===demoPassword;
}
onSubmit('login',()=>{
  if (!matches('login-email','password')) {error('Use your demo email and the walkthrough password.');return;}
  signIn(profile());get('password').value='';afterAuth();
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
onSubmit('app-login',()=>{
  if(!matches('app-email','app-password')) {error('Use your demo account email and the walkthrough password.');return;}
  get('app-password').value='';location.assign('app.html?view=household');
});
get('logout').onclick=()=>{signOut();location.replace('account.html');};
get('restart').onclick=()=>{if(confirm('Clear this browser’s demo account and start again?')) {reset();location.replace('account.html');}};
const explanations={
  name:'Use the household contact name. Setup uses this as the default customer name. Use sample details fills in Sarah Stretton.',
  email:'This email identifies your demo account when you return to claim the hub or open the app preview.',
  'new-password':'Use SolarHouse26 for this fictional account. The website will use the same walkthrough password when you return.',
  'login-email':'Use the email entered at registration so the website can find your order.',
  password:'Use the walkthrough password SolarHouse26 to return to the saved demo household.',
  code:'The unique 16-character label links this box to your order. Use box label fills in the demo code.',
  'house-name':'Choose a name you will recognise in the app. Use box label suggests Willow House.',
  'app-email':'This is the same account used to claim your hub. The demo fills in its email.',
  'app-password':'Use SolarHouse26 to open the read-only dashboard for this home.'
};
for (const [id,why] of Object.entries(explanations)) explainField(get(id),why);
function restoreAccount() {
  try {
    render(false);
  } catch (failure) {
    if (!(failure instanceof DOMException || failure instanceof SyntaxError)) throw failure;
    error('Your demo could not open. Check browser storage or restart the demo to clear its saved details.');
    get('restart').hidden = false;
  }
}
window.addEventListener('pageshow', restoreAccount);
window.addEventListener('storage', restoreAccount);
restoreAccount();
