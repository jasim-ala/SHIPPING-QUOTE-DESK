export const labels = {contact:'Contact email',origin:'Origin',destination:'Destination',cargo:'Cargo description',weight:'Weight',unit:'Weight unit',readyDate:'Ready date',mode:'Transport mode'};
export const modes = ['Ocean','Air','Road','Rail','Multimodal'];
export const units = ['kg','tonne','lb'];
export function validate(fields, unresolved={}) {
 const issues={...unresolved};
 for(const [k,label] of Object.entries(labels)) {
  if(typeof fields[k] !== 'string' || !fields[k].trim()) issues[k]??= `${label} is required.`;
  else if(fields[k].length>300 || /[\x00-\x1f\x7f]/.test(fields[k])) issues[k]='Use a single line, at most 300 characters.';
 }
 if(fields.contact && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.contact)) issues.contact='Enter a valid contact email.';
 if(fields.origin && fields.origin.toLowerCase()===fields.destination?.toLowerCase()) issues.destination='Origin and destination must differ.';
 if(fields.weight && (!/^\d+(\.\d{1,3})?$/.test(fields.weight)||+fields.weight<=0||+fields.weight>100000000)) issues.weight='Use a positive weight up to 100,000,000 (three decimals maximum).';
 if(fields.unit && !units.includes(fields.unit)) issues.unit='Choose kg, tonne or lb. “Ton” is ambiguous.';
 if(fields.mode && !modes.includes(fields.mode)) issues.mode='Choose a supported transport mode.';
 if(fields.readyDate && (!/^\d{4}-\d{2}-\d{2}$/.test(fields.readyDate)||!Number.isFinite(Date.parse(fields.readyDate))||new Date(fields.readyDate).toISOString().slice(0,10)!==fields.readyDate)) issues.readyDate='Use a real date in YYYY-MM-DD format.';
 return issues;
}
export function cleanFields(input) {
 if(!input || typeof input!=='object' || Array.isArray(input)) throw new Error('Fields must be an object.');
 const f={}; for(const k of Object.keys(labels)) {if(typeof input[k]!=='string'||input[k].length>300) throw new Error('Every field must be text of at most 300 characters.'); f[k]=input[k].trim();} return f;
}
export function parse(raw) {
 const f=Object.fromEntries(Object.keys(labels).map(k=>[k,''])), ambiguity={};
 const aliases={contact:'contact(?: email)?|email|reply-to',origin:'origin|pickup|pol',destination:'destination|delivery|pod',cargo:'cargo(?: description)?|goods|commodity',weight:'(?:total |gross )?weight',readyDate:'ready date|ship date|ready on',mode:'(?:transport )?mode'};
 for(const [k,p] of Object.entries(aliases)) {
  const matches=[...raw.matchAll(new RegExp('^\\s*(?:'+p+')\\s*[:=]\\s*(.+)$','gim'))].map(m=>m[1].trim());
  if(new Set(matches).size>1) ambiguity[k]='Conflicting values in the source. Confirm with the sender.';
  else f[k]=matches[0]||'';
 }
 const emails=[...new Set(raw.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi)||[])];
 if(emails.length===1) f.contact=emails[0];
 if(emails.length>1) {f.contact='';ambiguity.contact='Multiple contact emails. Select the intended contact.';}
 if(!f.origin&&!f.destination) {const m=raw.match(/\bfrom +([^\n:.!?]+?) +to +([^\n:.!?]+?)(?=\.|\n|$| +(?:for|by|with|on)\b)/i);if(m){f.origin=m[1].trim();f.destination=m[2].trim();}}
 if(!f.weight && !ambiguity.weight) {const ws=[...raw.matchAll(/\b(\d+(?:[.,]\d+)*\s*(?:kg|kgs|kilograms?|tonnes?|tons?|lbs?|pounds?))\b/gi)];if(ws.length===1 && !/[-~≈]\s*$|(?:about|approx(?:imately)?)\s*$/i.test(raw.slice(Math.max(0,ws[0].index-20),ws[0].index))) f.weight=ws[0][1];else if(ws.length>1) ambiguity.weight='Multiple weights. Confirm total gross weight.';}
 const w=f.weight.match(/^(\d+(?:\.\d+)?)\s*(kg|kgs|kilograms?|tonne?s?|lb|lbs|pounds?)$/i);
 if(w){f.weight=w[1];f.unit=/^k/i.test(w[2])?'kg':/^t/i.test(w[2])?'tonne':'lb';}
 else if(f.weight) {ambiguity.weight='Confirm a single total weight and an explicit unit.';f.weight='';}
 if(!f.readyDate){const dates=[...raw.matchAll(/\b(?:ready|ship|pickup)(?: date)?(?: on| by| is)?\s+(\d{4}-\d{2}-\d{2})\b/gi)];if(dates.length===1)f.readyDate=dates[0][1];else if(dates.length>1)ambiguity.readyDate='Multiple dates. Confirm the ready date.';}
 const map={sea:'Ocean',ocean:'Ocean',air:'Air',road:'Road',truck:'Road',rail:'Rail',multimodal:'Multimodal'};
 if(f.mode)f.mode=map[f.mode.toLowerCase()]||f.mode;
 else {const hits=[...new Set([...raw.matchAll(/\b(ocean|sea|air|road|rail|truck|multimodal)\s+(?:freight|quote|shipment|transport)/gi)].map(m=>map[m[1].toLowerCase()]))];if(hits.length===1)f.mode=hits[0];else if(hits.length>1)ambiguity.mode='Multiple transport modes mentioned. Confirm the intended mode.';}
 for(const k of Object.keys(ambiguity)) f[k]='';
 return {fields:f,issues:validate(f,ambiguity)};
}
export function draft(record) {
 const missing=Object.keys(record.issues);
 return missing.length ? `Hello,\n\nThank you for your freight enquiry. Please confirm:\n\n${missing.map(k=>`• ${labels[k]}: ${record.issues[k]}`).join('\n')}\n\nReference: ${record.id}\nRegards,\nShipping Quote Desk` : `Hello,\n\nWe have reviewed the following enquiry:\n\n${Object.entries(labels).map(([k,label])=>`${label}: ${record.fields[k]}`).join('\n')}\n\nReference: ${record.id}\nThis is an acknowledgement for operations review, not a rate quote or booking confirmation.\n\nRegards,\nShipping Quote Desk`;
}
export function minimal(r) {const {contact,...shipment}=r.fields;return {schema:'shipping-quote-desk.approved.v1',rfqKey:r.id,revision:r.revision,...shipment};}
