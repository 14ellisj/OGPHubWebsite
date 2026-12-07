'use strict';
const get = id => document.getElementById(id);
const stages = ['compare', 'account', 'order', 'payment', 'receipt'];
const hardwarePence = 49900;
const softwarePence = 2999;
const modulePence = 299;
const currency = new Intl.NumberFormat('en-GB', {style: 'currency', currency: 'GBP'});
const money = pence => currency.format(pence / 100);
let stage = 'compare';

function selectedModules() {
  return Array.from(document.querySelectorAll('[name="module"]:checked'), input => input.value);
}

function updateSummary() {
  const modules = selectedModules();
  const monthly = money(softwarePence + modules.length * modulePence);
  const total = money(hardwarePence + softwarePence + modules.length * modulePence);
  for (const input of document.querySelectorAll('[name="module"]')) {
    get(input.value + '-line').hidden = !input.checked;
  }
  get('hardware-cost').textContent = money(hardwarePence);
  get('subscription').textContent = money(softwarePence);
  get('total').textContent = total;
  get('renewal').textContent = 'Then ' + monthly + ' per month for your selected software.';
  get('billing-note').textContent = total + ' due today, including your first month. Then ' + monthly + ' per month.';
  get('pay').textContent = 'Pay ' + total + ' in demo';
  get('total-label').textContent = stage === 'receipt' ? 'Demo payment' : 'Due today';
}

function show(next, focus = true) {
  stage = next;
  for (const id of stages) get(id).hidden = id !== next;
  document.querySelector('.progress').hidden = next === 'receipt';
  document.querySelectorAll('.progress li').forEach((item, index) => {
    if (stages[index] === next) item.setAttribute('aria-current', 'step');
    else item.removeAttribute('aria-current');
  });
  get('issue').hidden = true;
  updateSummary();
  if (focus) get(next).querySelector('h2').focus();
}

get('sample').addEventListener('click', () => {
  const example = {customer:'Alex Taylor', email:'alex@example.com', street:'24 Example Road', town:'Bristol', postcode:'BS1 1AA'};
  for (const [id, value] of Object.entries(example)) get(id).value = value;
  get('account').querySelector('.primary').focus();
});

get('account').addEventListener('submit', event => {
  event.preventDefault();
  show('order');
});
get('compare').addEventListener('change', updateSummary);
get('compare').addEventListener('submit', event => {
  event.preventDefault();
  show('account');
});
get('order').addEventListener('submit', event => {
  event.preventDefault();
  get('delivery').textContent = 'Demo delivery for ' + get('customer').value.trim() + '\n' +
    [get('street'), get('town'), get('postcode')].map(input => input.value.trim()).join(', ');
  show('payment');
});
for (const button of document.querySelectorAll('[data-back]')) {
  button.addEventListener('click', () => show(button.dataset.back));
}
get('card').addEventListener('change', () => { get('issue').hidden = true; });
get('payment').addEventListener('submit', event => {
  event.preventDefault();
  if (stage !== 'payment') return;
  if (get('card').value === 'decline') {
    get('issue').hidden = false;
    get('card').focus();
    return;
  }
  const reference = crypto.getRandomValues(new Uint32Array(1))[0].toString(16).toUpperCase().padStart(8, '0');
  get('reference').textContent = 'Order reference OGP-DEMO-' + reference;
  get('receipt-details').textContent = get('delivery').textContent + '\nAccount email: ' + get('email').value.trim();
  get('hub-preview').href = 'app.html?modules=' + selectedModules().join(',');
  show('receipt');
});
get('print').addEventListener('click', () => window.print());
get('restart').addEventListener('click', () => {
  for (const form of document.forms) form.reset();
  get('reference').textContent = get('receipt-details').textContent = get('delivery').textContent = '';
  show('compare');
});
show('compare', false);
get('journey').hidden = false;
