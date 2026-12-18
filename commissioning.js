import { allowSupplierCheck, showOctopusForm } from './octopus-connection.js';
import { save } from './demo-account.js?v=cloud1';
import { infoButton } from './field-help.js';

const features = [
  ['intelligent_sync','Intelligent charging',true,'Uses eligible Octopus smart charging slots. The wizard enables it by default so compatible tariffs can use those slots.'],
  ['smart_export','Smart export',true,'Plans exports using the energy forecast and your chosen reserve. Enabled by default for systems that support export.'],
  ['auto_schedule','Automatic schedules',true,'Plans charging during lower-priced periods. Enabled by default to use your tariff and maximum import rate.'],
  ['join_saving_sessions','Saving Sessions',false,'Allows participation in eligible Octopus saving events. Leave off unless you want to participate.'],
  ['battery_care','Battery care',false,'Allows periodic maintenance charges to help calibrate battery readings. Leave off until your installer confirms this suits your battery.'],
  ['storm_protect','Storm protection',false,'Allows the system to prepare extra stored energy before severe weather. Off by default because it requires location and weather settings.'],
  ['power_cut_safety','Power-cut protection',false,'Adds checks to pause automatic export during grid loss. The original default is off. Ask the installer about your grid-loss protection and backup capability.'],
  ['auto_set_capacity','Detect battery capacity',false,'Uses the capacity reported by the battery for planning. Leave off to use the installer-confirmed capacity unless the system can report it reliably.']
];
const exportFields = [
  ['min_soc_target','Battery reserve (%)',20,'The normal charge level to keep for your home when planning exports. The wizard starts at 20%.',0,100],
  ['min_soc_absolute','Absolute reserve floor (%)',10,'The lowest reserve allowed by the export safeguards. The wizard starts at 10%. Keep it at or below the normal reserve.',0,100],
  ['safety_soc_increase','Extra safety reserve (percentage points)',10,'Adds a buffer for uncertain demand when the next charging target is further away. The wizard adds 10 percentage points by default.',0,100],
  ['safety_hours','Safety allowance (hours)',5,'Shortens the export window and triggers the extra reserve when the next target is further away. The default buffer is 5 hours.',0],
  ['default_export','Default export setpoint (W)',-10,'The inverter’s fallback setpoint between export plans. The original value is −10 W. Your permitted maximum export is entered separately.'],
  ['max_spend','Maximum import rate (p/kWh)',8,'Sets the price threshold used to find cheap charging periods. The default is 8 p/kWh. Your bill still follows your actual tariff.',0]
];
const demoAddress = '192.168.1.50';
const serial = 'DEMO-VICTRON-001';
const steps = [
  ['Network','Connect your hub','Choose how the hub connects to your router. The sample Wi-Fi details are filled in.'],
  ['Providers','Your energy connections','The demo home uses Octopus Energy and a Victron inverter.'],
  ['Features','Choose your features','Select the features you want to use in this demo home.'],
  ['Find system','Find your Victron','Select the sample GX system or try the manual address option. Discovery is simulated.'],
  ['Display','Personalise the display','Choose how the household dashboard looks.'],
  ['Export settings','Set your export preferences','Keep the starting values or adjust them for your demo household.'],
  ['Your system','Confirm the installation','Equipment values are examples for this demo home. A real installation needs its own confirmed limits.'],
  ['Octopus account','Connect Octopus Energy','Check your key and see your latest electricity readings, or use sample data.'],
  ['Finish','Review your setup','Check the details before opening your household dashboard.']
];
function initial(p) {
  const stored = p.settings || {};
  return {
    ...Object.fromEntries(features.map(([key,,value]) => [key,value])),
    ...Object.fromEntries(exportFields.map(([key,,value]) => [key,value])),
    connection:p.network==='Ethernet'?'Ethernet':'Wi-Fi', network:p.network && p.network!=='Ethernet'?p.network:'Willow House Wi-Fi', hiddenSsid:'Demo home',
    provider:'Octopus Energy',controller:'Victron Energy', discovery:'Nearby GX system', address:demoAddress, mqttBrokerUrl:demoAddress, mqttBrokerPort:1883,
    systemName:p.house,customer:p.name,location:'Main house',site:'Home',capacity:13.5,importWatts:3000,exportWatts:3000,
    appearance:'Light',textSize:'Default',preset:'Use solar at home first',supplierMode:'sample',
    ...stored, controller:'Victron Energy', min_soc_target:stored.min_soc_target ?? stored.reserve ?? 20,
    ...p.commission?.values
  };
}
function el(tag,text) {
  const node=document.createElement(tag);
  if (text!==undefined) node.textContent=text;
  return node;
}
export function mountCommissioning(p,complete,focus=true) {
  const root=document.getElementById('commission');
  let step=p.commission?.step ?? (p.network?1:0);
  const values=initial(p);
  let editingReview = Boolean(p.commission?.editingReview);
  // Credentials exist only in this demo form and are excluded from the stored draft.
  const secrets={wifiPassword:'HomeWifi26',developerPassword:'SolarHouse26'};
  const temporary={developerEmail:'developer@example.com',showWifi:false};
  function persist() {p.commission={step,editingReview,values:{...values}};save(p);}
  function render(shouldFocus=true) {
    const [label,title,description] = step === 7 && !allowSupplierCheck
      ? ['Supplier', 'Sample electricity data', 'This walkthrough uses example Octopus Energy readings. Continue with the sample home.']
      : steps[step];
    const kicker = el('p', editingReview ? 'Editing ' + label.toLowerCase() : label + ' (' + (step + 1) + ' of ' + steps.length + ')');
    kicker.className = 'wizard-kicker';
    const progressBar = el('progress');
    progressBar.max = steps.length;
    progressBar.value = editingReview ? steps.length : step + 1;
    progressBar.setAttribute('aria-label', 'Installation setup progress');
    const heading=el('h1',title);heading.tabIndex=-1;
    const form=el('form');form.autocomplete='off';
    const message=el('p');message.setAttribute('role','status');
    const fields=el('div');fields.className='wizard-fields';
    const actions=el('div');actions.className='buttons';
    const stepHelp = [
      'The hub needs one working link to the home router so it can reach the controller and upload readings. A wired connection can continue immediately.',
      'The supplier provides tariff and usage information. The inverter supplies battery and power readings. These choices identify the services to connect.',
      'These eight switches record which automation features you want. The three enabled by default match the original commissioning wizard. This demo only saves the choices.',
      'The hub needs the correct battery controller on the local network. The sample GX is already selected. You can also try a known address or restore a household.',
      'Appearance and text size affect how easily you can read the home dashboard.',
      'Reserve, power and price settings guide export planning. The prefilled values are the original wizard defaults. Keep them for the walkthrough if you are unsure.',
      'Names identify the household; equipment limits and the MQTT connection describe the system used for readings. The prefilled numbers belong to the fictional home.',
      'The account number identifies the customer, and the API key authorises access to meter readings. Your API key goes directly to Octopus and is cleared after the check.',
      'Review your choices before saving. Use Back to make changes. Finish setup makes the saved installation available in the app preview.'
    ];
    if (!allowSupplierCheck) stepHelp[7] = 'The sample home lets you explore the dashboard without entering supplier credentials.';
    const headingRow=el('div');headingRow.className='step-heading';
    headingRow.append(heading,infoButton(title,stepHelp[step]));
    root.replaceChildren(kicker,progressBar,headingRow,el('p',description),form);
    form.append(fields,message,actions);
    const progress=document.querySelectorAll('#progress li');
    progress.forEach(li=>li.removeAttribute('aria-current'));
    progress[step===0?3:4].setAttribute('aria-current','step');
    document.title=title+' | OGP Hub';
    let fieldGroup = fields;
    function groupFields(title) {
      fieldGroup = el('fieldset');
      fieldGroup.append(el('legend', title));
      fields.append(fieldGroup);
    }
    function field(key,title,help,options={}) {
      const box=el('div');box.className='wizard-field';
      const head=el('div');head.className='field-heading';
      const label=el('label',title);label.htmlFor='setup-'+key;
      const input=el(options.choices?'select':'input');
      input.id=label.htmlFor;
      const model=key in secrets?secrets:key in temporary?temporary:values;
      if (options.choices) {
        for (const choice of options.choices) input.append(new Option(choice,choice));
      } else input.type=options.type || 'text';
      if (options.type==='checkbox') {
        input.checked=Boolean(model[key]);label.prepend(input);box.classList.add('switch-row');
      } else {
        input.value=model[key] ?? '';
        input.required=true;
        if (options.type==='number') {
          input.step=options.step ?? '1';
          if (options.min!==undefined) input.min=options.min;
          if (options.max!==undefined) input.max=options.max;
        }
        if (options.readOnly) input.readOnly=true;
      }
      head.append(label,infoButton(title,help));box.append(head);
      if(options.type!=='checkbox') box.append(input);
      input.addEventListener('input',()=>{
        model[key]=options.type==='checkbox'?input.checked:input.value;
        if (key==='address' && values.discovery==='Enter an address') values.mqttBrokerUrl=input.value;
        input.setCustomValidity('');
        if (model===values) persist();
        if(options.change) options.change(input);
      });
      fieldGroup.append(box);
      return input;
    }
    function action(container,text,fn) {
      const button=el('button',text);button.type='button';button.className='secondary';button.onclick=fn;container.append(button);
      return button;
    }
    function note(text) {fields.append(el('p',text));}
    if (step===0) {
      field('connection','Connection method','Wi-Fi uses the home wireless network. Ethernet uses a cable and needs no Wi-Fi name or password. Choose whichever connects your Pi to the router.',{choices:['Wi-Fi','Ethernet'],change:()=>render(false)});
      if(values.connection==='Ethernet') note('Demo Ethernet cable connected. Continue with this wired connection.');
      else {
        const choices=['Willow House Wi-Fi','Home network','Demo guest (open)','Other network'];
        if (!choices.includes(values.network)) choices.unshift(values.network);
        field('network','Wi-Fi network','Select the router used by the hub. For a hidden network, choose Other network and enter its name. The sample home network is selected by default.',{choices,change:()=>render(false)});
        action(fields,'Scan for networks again',()=>{message.textContent='Demo scan complete. Choose a network from the list.';});
        if(values.network==='Other network') field('hiddenSsid','Hidden network name','Enter the wireless network name exactly as shown on the router, so the hub can find it. Demo home is a fictional example.');
        if(values.network!=='Demo guest (open)') {
          const pass=field('wifiPassword','Demo Wi-Fi password','The router needs this to join a protected network. HomeWifi26 is the fictional password. Ethernet and open networks skip this field.',{type:temporary.showWifi?'text':'password'});
          const toggle=action(fields,temporary.showWifi?'Hide password':'Show password',()=>{temporary.showWifi=!temporary.showWifi;pass.type=temporary.showWifi?'text':'password';toggle.textContent=temporary.showWifi?'Hide password':'Show password';});
        }
      }
    }
    if (step===1) {
      field('provider','Electricity provider','Your supplier provides tariff prices and meter data. Octopus Energy is the supported supplier in this walkthrough.',{choices:['Octopus Energy']});
      field('controller','Inverter','The inverter manages energy between home, battery and grid. Victron Energy is the supported system in the original wizard.',{choices:['Victron Energy']});
    }
    if (step===2) {
      for(const [key,name,on,why] of features) field(key,name,why+' Original default: '+(on?'on.':'off.'),{type:'checkbox'});
      action(fields,'Restore feature defaults',()=>{for(const [key,,on] of features) values[key]=on;persist();render(false);});
    }
    if (step===3) {
      field('discovery','How to find the system','Use the sample GX found on the network, restore a demo household, or enter the local GX address. Developer preview uses fictional sign-in details to bypass discovery.',{choices:['Nearby GX system','Existing household','Enter an address','Developer preview'],change:()=>{
        if(values.discovery!=='Enter an address'){values.address=demoAddress;values.mqttBrokerUrl=demoAddress;}
        persist();render(false);
      }});
      if(values.discovery==='Developer preview') {
        field('developerEmail','Developer email','In the original wizard a developer can sign in for a test household. Use the prefilled fictional email here.',{type:'email'});
        field('developerPassword','Demo developer password','SolarHouse26 opens the simulated test household. No credentials are sent to another service.',{type:'password'});
      }
      if(values.discovery==='Existing household' || values.discovery==='Developer preview') {
        values.household=p.house;field('household','Household','Select the household to associate with this display. This browser contains only your demo installation.',{choices:[p.house]});
      }
      field('address','Victron system address','Find the GX local IP in Settings → Connectivity on the Victron display. The demo GX is at 192.168.1.50. Use the home network address to identify the system.',{readOnly:values.discovery!=='Enter an address'});
      note('Sample GX serial · '+serial);
      action(fields,'Scan network again',()=>{message.textContent='Demo scan found one Victron GX at '+demoAddress+'.';});
      action(fields,'Check Victron address',()=>{message.textContent=values.address.trim()===demoAddress?'Sample GX verified · '+serial:'No demo GX at that address. Try '+demoAddress+'.';});
    }
    if (step===4) {
      field('appearance','Appearance','Choose Light or Dark for the dashboard. Light is the starting appearance for this demo.',{choices:['Light','Dark'],change:preview});
      field('textSize','Text size','Small fits more readings on screen. Default balances space and readability. Large helps you read the display from further away.',{choices:['Small','Default','Large'],change:preview});
      const sample=el('div','Home energy · 2.4 kW');sample.className='display-sample';fields.append(sample);
      function preview(){const node=fields.querySelector('.display-sample');if(node){node.dataset.theme=values.appearance;node.dataset.size=values.textSize;}}
      preview();
    }
    if (step===5) {
      for(const [key,name,,why,min,max] of exportFields) field(key,name,why,{type:'number',min,max,step:key==='max_spend'?'any':1});
      action(fields,'Restore export defaults',()=>{for(const [key,,value] of exportFields) values[key]=value;persist();render(false);});
    }
    if (step===6) {
      groupFields('Household');
      field('systemName','System name','This identifies the system in the app. The name you gave the hub is filled in.');
      field('customer','Customer name','The household contact for this installation. We have used the name on your demo account.');
      field('location','Location name','Describe where the equipment is installed so it is easy to recognise. Main house is the example.');
      field('site','Site name','Use a short site label to distinguish installations. Home is the starting label.');
      groupFields('Battery and grid limits');
      field('capacity','Battery capacity (kWh)','Used to plan how much energy the battery can hold. 13.5 kWh is the sample battery’s capacity. Check the battery specification for a real home.',{type:'number',min:0.01,step:'any'});
      field('importWatts','Maximum import (W)','The sample installation supports 3,000 W. The real limit depends on your equipment and supply. Confirm it with your installer. Zero means import is unsupported.',{type:'number',min:0});
      field('exportWatts','Maximum export (W)','The sample installation permits 3,000 W. For a real home use the permitted site and inverter limit confirmed by your installer. Zero means export is unsupported.',{type:'number',min:0});
      groupFields('Controller connection');
      field('mqttBrokerUrl','MQTT broker address','The hub uses this local address to receive system readings. It starts with the address found during discovery.');
      field('mqttBrokerPort','MQTT broker port','The communications port supplied by discovery. The original wizard uses 1883 when discovery supplies no port.',{type:'number',min:1,max:65535});
      fieldGroup = fields;
      field('preset','Energy preference','Choose the emphasis for the demo household summary. The individual reserve and feature choices stay as entered.',{choices:['Use solar at home first','Keep a backup reserve','Optimise for tariff']});
    }
    if(step===8) {
      const list=el('dl');list.className='setup-review';
      const featureList=features.filter(([key])=>values[key]).map(([,name])=>name);
      const rows=[['Network',connectionLabel()],['Supplier',values.provider+(values.supplierMode==='live'?' · verified':' · sample data')],['System',values.systemName+' · '+values.controller],['Customer / site',values.customer+' · '+values.site+' · '+values.location],
        ['Controller',values.address+' · '+serial],['MQTT',values.mqttBrokerUrl+' · '+values.mqttBrokerPort],
        ['Battery',values.capacity+' kWh'],['Import / export limits',values.importWatts+' W / '+values.exportWatts+' W'],['Enabled features',featureList.join(', ') || 'None'],
        ...exportFields.map(([key,name])=>[name,values[key]]),['Display',values.appearance+' · '+values.textSize],['Energy preference',values.preset]];
      for (const [name,value] of rows) list.append(el('dt',name),el('dd',value));
      const editLabel = el('label', 'Change a setup section');
      editLabel.htmlFor = 'edit-section';
      const section = el('select');
      section.id = editLabel.htmlFor;
      steps.slice(0, -1).forEach(([name], index) => section.add(new Option(name, index)));
      const editRow = el('div');
      editRow.className = 'edit-section';
      editRow.append(section);
      action(editRow, 'Edit section', () => {
        step = Number(section.value);
        editingReview = true;
        persist();
        render();
      });
      fields.append(editLabel, editRow, list);
    }
    if (step>0 && !editingReview) action(actions,'Back',()=>{step--;persist();render();});
    const next=el('button',step===8?'Finish setup':editingReview?'Return to review':'Continue');next.className='primary';actions.append(next);
    function connectionLabel(){return values.connection==='Ethernet'?'Ethernet':values.network==='Other network'?values.hiddenSsid:values.network;}
    form.onsubmit=event=>{
      event.preventDefault();
      const fail=(key,reason)=>{const input=document.getElementById('setup-'+key);input.setCustomValidity(reason);input.reportValidity();input.setCustomValidity('');};
      if(step===0 && values.connection==='Wi-Fi' && values.network!=='Demo guest (open)' && secrets.wifiPassword!=='HomeWifi26') return fail('wifiPassword','Use HomeWifi26 for this demo network.');
      if(step===3 && values.discovery==='Developer preview' && (temporary.developerEmail!=='developer@example.com' || secrets.developerPassword!=='SolarHouse26')) return fail('developerPassword','Use developer@example.com and SolarHouse26 for the preview.');
      if(step===3 && values.address.trim()!==demoAddress) return fail('address','The simulated GX responds at 192.168.1.50.');
      if(step===5 && Number(values.min_soc_absolute)>Number(values.min_soc_target)) return fail('min_soc_absolute','The absolute floor must be at or below the normal reserve.');

      for(const input of form.querySelectorAll('input[type=text]')) if(!input.value.trim()) return fail(input.id.slice(6),'Enter a value to continue.');
      if (step < 8) {
        step = editingReview ? 8 : step + 1;
        editingReview = false;
        persist();
        render();
        return;
      }
      p.network=connectionLabel();p.house=values.systemName.trim();
      p.settings={...values,version:2,reserve:Number(values.min_soc_target)};
      delete p.commission;save(p);complete();
    };
    if (step === 7 && !allowSupplierCheck) {
      next.textContent = 'Use sample data';
      form.onsubmit = event => {
        event.preventDefault();
        values.supplierMode = 'sample';
        editingReview = false;
        step = 8;
        persist();
        render();
      };
    } else if(step===7) showOctopusForm({fields,form,next,actions,message,id:p.id,onContinue:mode=>{
      values.supplierMode=mode;editingReview=false;step++;persist();render();
    }});
    if(shouldFocus) heading.focus();
  }
  render(focus);
}
