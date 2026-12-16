const B='http://localhost:3199/api'; let cookie='';
const H=()=>({'content-type':'application/json','x-requested-with':'jz-sales-assistant',cookie});
async function call(p,m='GET',body){const r=await fetch(B+p,{method:m,headers:H(),body:body?JSON.stringify(body):undefined});const sc=r.headers.get('set-cookie');if(sc)cookie=sc.split(';')[0];const t=await r.text();return {status:r.status,body:t?JSON.parse(t):null};}
await call('/auth/dev-login','POST',{user:'a'});
const imp=await call('/import/make-run','POST',{}); console.error('import',imp.status,imp.body.created);
const out={};
for(const p of ['/me/config','/config','/dashboard','/leads','/followups','/preparations']) out[p]=await call(p);
for(const l of out['/leads'].body){ out['/leads/'+l.id]=await call('/leads/'+l.id); for(const pu of ['leadbeoordeling','gespreksvoorbereiding']) out[`/leads/${l.id}/ai-preview?purpose=${pu}`]=await call(`/leads/${l.id}/ai-preview?purpose=${pu}`); }
console.error(Object.entries(out).filter(([k,v])=>v.status!==200).map(([k,v])=>k+' '+v.status).slice(0,10));
process.stdout.write(JSON.stringify(out));
