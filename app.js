import { restoreSession } from './cloud-auth.js';
import './energy-demo.js';
import { supplierRows } from './octopus-connection.js';
const views = {
  home: ['Home energy overview in the OGP Hub app', 'The Home screen brings solar, home, grid and battery readings together. A missing reading is marked with a dash.'],
  controls: ['Battery controls in the OGP Hub app', 'The Controls screen shows the active battery action and its remaining time. This example shows a simulated hold at full charge.']
};
for (const button of document.querySelectorAll('[data-view]')) {
  button.addEventListener('click', () => {
    const view = button.dataset.view;
    for (const option of document.querySelectorAll('[data-view]')) {
      option.setAttribute('aria-pressed', String(option === button));
    }
    const screen = document.querySelector('#screen');
    screen.src = 'assets/' + view + '-screen.png';
    screen.alt = views[view][0];
    document.querySelector('#description').textContent = views[view][1];
  });
}

const previewQuery = new URLSearchParams(location.search);
const legacyPackage = previewQuery.get('package');
if (previewQuery.has('modules') || ['core', 'complete'].includes(legacyPackage)) {
  const selection = previewQuery.get('modules') ?? (legacyPackage === 'complete' ? 'battery,ev' : '');
  const modules = new Set(selection.split(','));
  const active = [];
  if (modules.has('battery')) active.push('Battery controls');
  if (modules.has('ev')) active.push('EV charger controls');
  document.getElementById('sample-title').textContent = 'Your OGP Hub system';
  document.querySelector('[data-view="controls"]').hidden = !modules.has('battery');
  document.querySelector('.switch').hidden = !modules.has('battery');
  document.getElementById('screen-intro').hidden = false;
  document.getElementById('screen-intro').textContent = active.length
    ? 'Your base software includes home monitoring and scheduling. Selected modules: ' + active.join(' and ') + '.'
    : 'Your base system includes home energy monitoring and scheduling.';
}

import { signedIn } from './demo-account.js?v=cloud1';
async function showHousehold() {
  if (previewQuery.get('view') !== 'household') return;
  try { await restoreSession(); }
  catch { location.replace('account.html?screen=login'); return; }
  const person = signedIn();
  if (!person?.settings) {location.replace('account.html');return;}
  document.title = person.house + ' | OGP Hub app preview';
  document.getElementById('sample-title').textContent = person.house;
  document.body.dataset.displayTheme=person.settings.appearance || 'Light';
  document.documentElement.dataset.displaySize=person.settings.textSize || 'Default';
  const panel = document.getElementById('household-settings');
  const rows = [['Account', person.email],['Network',person.network],['Battery', person.settings.controller+' · '+person.settings.capacity+' kWh'],
    ['Reserve', person.settings.reserve+'%'],['Preference',person.settings.preset],...supplierRows(person)];
  const details = document.getElementById('household-details');
  details.replaceChildren(...rows.map(([label,value])=>{
    const row=document.createElement('div'),dt=document.createElement('dt'),dd=document.createElement('dd');
    dt.textContent=label;dd.textContent=value;row.append(dt,dd);return row;
  }));
  panel.hidden=false;
  document.getElementById('app').hidden=true;
  document.querySelector('.readings > .order-link').hidden=true;
}
window.addEventListener('pageshow',showHousehold);
window.addEventListener('storage', showHousehold);
showHousehold();
