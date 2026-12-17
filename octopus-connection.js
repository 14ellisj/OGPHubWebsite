import { infoButton } from './field-help.js';

export const allowSupplierCheck = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
const api = 'https://api.octopus.energy/v1/';
const resultKey = 'ogp.octopus.last-check';
export function clearCheck() {sessionStorage.removeItem(resultKey);}
export function readCheck(id) {
  const entry = JSON.parse(sessionStorage.getItem(resultKey) || 'null');
  return entry?.id === id ? entry.report : null;
}
export function supplierRows(person) {
  if (!allowSupplierCheck || person.settings?.supplierMode !== 'live') return [['Supplier','Octopus Energy · sample data']];
  const report = readCheck(person.id);
  return report ? [['Supplier','Octopus Energy · checked '+new Date(report.checked).toLocaleString('en-GB')],...report.rows] :
    [['Supplier','Octopus Energy · check again to load readings in this tab']];
}
async function get(path,key,signal) {
  if (!allowSupplierCheck) throw new Error('Supplier checks are available only in the local walkthrough.');
  let response;
  try {
    response = await fetch(api+path,{headers:{Authorization:'Basic '+btoa(key+':')},signal,credentials:'omit',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer'});
  } catch {
    throw new Error(signal.aborted?'Octopus took too long to respond. Try again.':'Could not reach Octopus. Check your internet connection and try again.');
  }
  if (response.status===401) throw new Error('Octopus rejected the API key. Copy the full key from your Octopus account and try again.');
  if (response.status===403) throw new Error('This key does not have access to the requested account or meter.');
  if (response.status===404) throw new Error(path.startsWith('accounts/')?'Octopus could not find this account for this key. Check the A-number against your bill.':'Octopus could not find this meter.');
  if (response.status===429) throw new Error('Octopus has received too many requests. Wait a moment and try again.');
  if (!response.ok) throw new Error('Octopus could not complete the request (HTTP '+response.status+'). Try again.');
  return response.json();
}
export async function checkAccount(number,key,signal) {
  if(!/^A-[A-Z0-9]+$/.test(number)) throw new Error('Enter your Octopus account number, starting with A-.');
  if(!/^[!-~]+$/.test(key) || key.includes(':')) throw new Error('Enter the full API key from your Octopus account, without spaces.');
  const data = await get('accounts/'+encodeURIComponent(number)+'/',key,signal);
  if(data.number!==number || !Array.isArray(data.properties)) throw new Error('Octopus returned an unrecognised account response. Try again.');
  return data.properties.filter(p=>(!p.moved_out_at || Date.parse(p.moved_out_at)>Date.now()) && (!p.moved_in_at || Date.parse(p.moved_in_at)<=Date.now()));
}
export async function readProperty(property,key,signal) {
  const rows=[];
  const failures=[];
  let meterCount=0;
  for(const point of property?.electricity_meter_points || []) {
    const direction=point.is_export===true?'Export':point.is_export===false?'Import':'Electricity';
    const tariff=point.agreements?.find(a=>(!a.valid_from || Date.parse(a.valid_from)<=Date.now()) && (!a.valid_to || Date.parse(a.valid_to)>Date.now()));
    if(tariff?.tariff_code) rows.push([direction+' tariff',tariff.tariff_code]);
    for(const serial of new Set((point.meters || []).map(m=>m.serial_number).filter(Boolean))) {
      meterCount++;
      const path='electricity-meter-points/'+encodeURIComponent(point.mpan)+'/meters/'+encodeURIComponent(serial)+'/consumption/?page_size=1';
      try {
        const data=await get(path,key,signal);
        if(!Array.isArray(data.results)) throw new Error('Unexpected meter response from Octopus.');
        const reading=data.results[0];
        if(reading && (!Number.isFinite(reading.consumption) || !Number.isFinite(Date.parse(reading.interval_end)))) throw new Error('Octopus returned an incomplete reading.');
        rows.push([direction+' meter · '+String(serial).slice(-4),reading
          ? reading.consumption+' kWh · interval ending '+new Date(reading.interval_end).toLocaleString('en-GB',{timeZone:'Europe/London'})+' UK time'
          : 'No readings returned by Octopus yet.']);
      } catch(e) {
        if(signal.aborted) throw e;
        failures.push(e.message);
      }
    }
  }
  if(!meterCount) rows.push(['Meter status','Account verified. No electricity meter is listed for this property.']);
  for(const reason of new Set(failures)) rows.push(['Meter data unavailable',reason]);
  return {rows,checked:Date.now()};
}

export function showOctopusForm({fields,form,next,actions,message,id,onContinue}) {
  const text=(tag,value)=>{const node=document.createElement(tag);node.textContent=value;return node;};
  function input(label,type,help) {
    const node=document.createElement('input');node.type=type;node.autocomplete='off';node.spellcheck=false;
    node.id=type==='password'?'setup-apiKey':'setup-account';
    const heading=text('div','');heading.className='field-heading';
    const title=text('label',label);title.htmlFor=node.id;
    heading.append(title,infoButton(label,help));fields.append(heading,node);
    return node;
  }
  const number=input('Octopus account number','text','Use the A-number on your electricity bill or Octopus account dashboard.');
  number.placeholder='A-XXXXXXXX';
  const key=input('Octopus API key','password','Copy your key from the developer settings in your Octopus account. It is sent directly to Octopus and is never saved by this website.');
  const choice=text('select','');choice.id='octopus-property';
  const choiceLabel=text('label','Which property supplies this hub?');choiceLabel.htmlFor=choice.id;
  choice.hidden=choiceLabel.hidden=true;fields.append(choiceLabel,choice);
  const details=text('dl','');details.className='setup-review';details.hidden=true;
  message.after(details);
  message.setAttribute('aria-live','polite');
  const sample=text('button','Use sample data instead');sample.type='button';sample.className='secondary';actions.append(sample);
  let controller, properties, report;
  function display(msg,isError=false) {message.textContent=msg;message.style.color=isError?'#982d23':'';}
  function idle() {report=null;details.hidden=true;next.disabled=false;next.textContent='Check Octopus connection';}
  function reset() {controller?.abort();controller=null;properties=null;choice.hidden=choiceLabel.hidden=true;idle();display('');}
  number.oninput=key.oninput=reset;
  choice.onchange=()=>{controller?.abort();controller=null;idle();display('Check the meter for the selected property.');next.textContent='Get meter data';};
  sample.onclick=()=>{reset();key.value='';clearCheck();onContinue('sample');};
  idle();
  form.onsubmit=async event=>{
    event.preventDefault();
    if(report) {sessionStorage.setItem(resultKey,JSON.stringify({id,report}));key.value='';onContinue('live');return;}
    const current=new AbortController();controller?.abort();controller=current;
    const timer=setTimeout(()=>current.abort(),30000);
    next.disabled=true;display(properties?'Getting meter readings…':'Checking account and API key with Octopus…');
    const valid=()=>controller===current && form.isConnected && !form.closest('[hidden]');
    try {
      const account=number.value.trim().toUpperCase(), secret=key.value.trim();
      if(!properties) {
        const found=await checkAccount(account,secret,current.signal);
        if(!valid())return;
        properties=found;
        if(found.length>1) {
          choice.replaceChildren(...found.map((p,i)=>new Option([p.address_line_1,p.postcode].filter(Boolean).join(', ') || 'Property '+(i+1),i)));
          choice.hidden=choiceLabel.hidden=false;
          display('Account verified. Choose the property for this hub.');next.textContent='Get meter data';return;
        }
      }
      display('Account verified. Getting the latest reported meter readings…');
      const result=properties.length ? await readProperty(properties[Number(choice.value)||0],secret,current.signal) :
        {rows:[['Property status','Account verified. No current electricity property is listed.']],checked:Date.now()};
      if(!valid())return;
      report=result;details.replaceChildren(...result.rows.flatMap(([k,v])=>[text('dt',k),text('dd',v)]));
      details.hidden=false;display('Octopus account verified.');next.textContent='Continue';
      if(result.rows.some(([k])=>k==='Meter data unavailable')) {
        const retry=text('button','Retry meter readings');retry.type='button';retry.className='secondary';
        retry.onclick=()=>{idle();form.requestSubmit();};details.append(retry);
      }
    } catch(e) {if(valid())display(e.message,true);}
    finally {clearTimeout(timer);if(valid())next.disabled=false;}
  };
}
