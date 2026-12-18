import { restoreSession } from './cloud-auth.js';
import { explainField } from './field-help.js';
import { printed, randomCode, save, signedIn } from './demo-account.js?v=cloud1';
let customer;
const get = id => document.getElementById(id);
const stages = ['compare', 'order', 'payment', 'receipt'];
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
  get('pay').textContent = 'Pay ' + total + ' in demo';
  get('compare').querySelector('.primary').textContent = customer ? 'Continue to delivery' : 'Continue to account';
  get('renewal').textContent = 'Then ' + monthly + ' per month for your selected software.';
  get('billing-note').textContent = total + ' demo total, including your first month. Then ' + monthly + ' per month.';

}

function show(next, focus = true) {
  stage = next;
  get('payment-error').hidden = true;
  for (const id of stages) get(id).hidden = id !== next;
  document.querySelector('.progress').hidden = next === 'receipt';
  document.querySelectorAll('.progress li').forEach((item, index) => {
    if (stages[index] === next) item.setAttribute('aria-current', 'step');
    else item.removeAttribute('aria-current');
  });
  updateSummary();
  if (focus) get(next).querySelector('h2').focus();
}

get('sample').addEventListener('click', () => {
  const example = {street:'24 Example Road', town:'Bristol', postcode:'BS1 1AA'};
  for (const [id, value] of Object.entries(example)) get(id).value = value;
  get('order').querySelector('.primary').focus();
});

get('compare').addEventListener('change', updateSummary);
get('compare').addEventListener('submit', event => {
  event.preventDefault();
  if (!customer) {
    location.assign('account.html?next=order&modules=' + selectedModules().join(','));
    return;
  }
  show('order');
});
get('order').addEventListener('submit', event => {
  event.preventDefault();
  if (stage !== 'order') return;
  const delivery = 'Demo delivery for ' + customer.name + '\n' +
    [get('street'), get('town'), get('postcode')].map(input => input.value.trim()).join(', ');
  get('delivery').textContent = delivery;
  show('payment');
});
get('card').addEventListener('change', () => { get('payment-error').hidden = true; });
get('payment').addEventListener('submit', event => {
  event.preventDefault();
  if (stage !== 'payment') return;
  const current = signedIn();
  if (!current || current.id !== customer.id) { location.replace('account.html'); return; }
  if (current.order) return receipt(current);
  if (get('card').value === 'decline') {
    get('payment-error').textContent = 'Test payment declined. Choose Approve test payment to try again.';
    get('payment-error').hidden = false;
    get('card').focus();
    return;
  }
  current.order = {reference:'OGP-DEMO-'+randomCode().slice(0,8),code:randomCode(),modules:selectedModules(),
    monthly:money(softwarePence + selectedModules().length * modulePence) + ' per month',
    delivery:get('delivery').textContent};
  try {
    save(current);
  } catch {
    get('payment-error').textContent = 'This browser could not save the order. Check site storage and try again.';
    get('payment-error').hidden = false;
    return;
  }
  receipt(current);
});
for (const button of document.querySelectorAll('[data-back]')) {
  button.addEventListener('click', () => show(button.dataset.back));
}
function receipt(person) {
  const order=person.order;
  for (const input of document.querySelectorAll('[name="module"]')) input.checked=order.modules.includes(input.value);
  document.querySelector('.purchase-head h1').textContent = 'Your demo receipt';
  document.querySelector('.purchase-head p').hidden = true;
  get('arrived').hidden = Boolean(person.house);
  get('reference').textContent='Order reference '+order.reference;
  get('receipt-details').textContent=order.delivery;
  get('box-label').textContent=printed(order.code);
  show('receipt');
}
get('print').addEventListener('click', () => window.print());
get('arrived').onclick = () => location.assign('account.html');
const requested = new URLSearchParams(location.search).get('modules');
if (requested !== null) {
  const selected = new Set(requested.split(','));
  for (const input of document.querySelectorAll('[name="module"]')) input.checked = selected.has(input.value);
}
async function resumeCheckout() {
  const previousId = customer?.id;
  customer = null;
  try {
    await restoreSession();
    customer = signedIn();
  } catch (failure) {
    get('storage-warning').textContent = failure.message;
    get('storage-warning').hidden = false;
    get('compare').querySelector('.primary').disabled = true;
  }
  if (previousId && previousId !== customer?.id) {
    location.reload();
    return;
  }
  get('customer-label').textContent = customer ? 'Ordering as ' + customer.name + ' (' + customer.email + ')' : '';
  if (customer?.order) receipt(customer);
  else show(customer && new URLSearchParams(location.search).get('step') === 'delivery' ? 'order' : 'compare', false);
  get('journey').hidden = false;
}
window.addEventListener('pageshow', event => { if (event.persisted) resumeCheckout(); });
window.addEventListener('storage', event => {
  if (event.key === null || event.key === 'ogp.website.household.v2.' + customer?.id) resumeCheckout();
});
resumeCheckout();

const checkoutHelp = [
  ['[value="battery"]','Optional subscription module for battery actions. Leave it unchecked for the base monitoring package.'],
  ['[value="ev"]','Optional subscription module for an EV charger. Leave it unchecked if the home has no compatible charger.'],
  ['#street','Used to deliver the box. Use sample address to fill in a fictional delivery address.'],
  ['#town','Identifies the town for delivery. The sample address uses Bristol.'],
  ['#postcode','Identifies the delivery area. The sample postcode can be used for this walkthrough.'],
];
for (const [selector,why] of checkoutHelp) explainField(document.querySelector(selector),why);
