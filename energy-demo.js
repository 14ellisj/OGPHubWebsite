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
  document.getElementById('sample-home').dataset.time = key;
}
for (const button of document.querySelectorAll('[data-scenario]')) {
  button.addEventListener('click', () => selectScenario(button.dataset.scenario));
}
selectScenario('sun');
