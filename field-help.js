// One keyboard-accessible help dialog per page, shared by all field labels.
let dialog;
export function infoButton(title, explanation) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'field-info';
  button.setAttribute('aria-label', 'About ' + title);
  button.setAttribute('aria-haspopup', 'dialog');
  button.onclick = () => {
    if (!dialog) {
      dialog = document.createElement('dialog');
      dialog.className = 'help-dialog';
      dialog.setAttribute('aria-labelledby', 'field-help-title');
      dialog.innerHTML = '<div class="dialog-head"><h2 id="field-help-title"></h2><form method="dialog"><button autofocus>Close</button></form></div><p></p>';
      document.body.append(dialog);
    }
    dialog.querySelector('h2').textContent = title;
    dialog.querySelector('p').textContent = explanation;
    dialog.showModal();
  };
  return button;
}
export function explainField(input, explanation) {
  const label = input.labels[0];
  const title = (label.querySelector('strong') || label).textContent.trim();
  const row = document.createElement('div');
  row.className = 'field-heading';
  label.before(row);
  row.append(label, infoButton(title, explanation));
}
