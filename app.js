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

const scenarios = {
  sun: {
    solar: '5.2', home: '1.4', grid: '1.8', battery: '2.0',
    gridLabel: 'Grid export', batteryLabel: 'Battery charging',
    flow: 'Roof → Home, battery and grid',
    story: 'Solar covers the home’s demand. The remaining power charges the battery and feeds into the grid.'
  },
  night: {
    solar: '0.0', home: '2.4', grid: '0.6', battery: '1.8',
    gridLabel: 'Grid import', batteryLabel: 'Battery supplying',
    flow: 'Battery and grid → Home',
    story: 'After sunset the panels stop generating. The battery supplies most of the home’s power, and the grid supplies the rest.'
  }
};
function selectScenario(key) {
  const scenario = scenarios[key];
  for (const button of document.querySelectorAll('[data-scenario]')) {
    button.setAttribute('aria-pressed', String(button.dataset.scenario === key));
  }
  for (const reading of ['solar', 'home', 'grid', 'battery']) {
    document.getElementById(reading + '-value').textContent = scenario[reading] + ' kW';
  }
  document.getElementById('grid-label').textContent = scenario.gridLabel;
  document.getElementById('battery-label').textContent = scenario.batteryLabel;
  document.getElementById('flow').textContent = scenario.flow;
  document.getElementById('scenario-story').textContent = scenario.story;
  document.querySelector('.energy-board').dataset.time = key;
}
for (const button of document.querySelectorAll('[data-scenario]')) {
  button.addEventListener('click', () => selectScenario(button.dataset.scenario));
}
selectScenario('sun');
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

import { signedIn } from './demo-account.js';
function showHousehold() {
  if (previewQuery.get('view') !== 'household') return;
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
