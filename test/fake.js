// Sinov muhiti: xotiradagi soxta Supabase + soxta Telegram. Haqiqiy tarmoqqa chiqmaydi.
const crypto=require('crypto'),http=require('http'),fs=require('fs'),path=require('path');
const R=path.join(__dirname,'..');
process.env.BOT_TOKEN='123:TEST';process.env.ADMIN_ID='999';process.env.SUPABASE_URL='http://db.local';process.env.SUPABASE_KEY='k';
const T={},log=[];let seq=100;const DEF={deals:{pay_mode:'escrow',split:false,worker_card:null,paid_out:false}, profiles:{rating_sum:0,rating_n:0,deals_done:0,resp_n:0,resp_avg:0,verified:false,hidden:false},posts:{vip:false,views:0}};
let delay=0,calls=0;const ai={fn:null};
const J=(s,b,h={})=>new Response(b==null?null:JSON.stringify(b),{status:s,headers:h});
globalThis.fetch=async(u,o={})=>{u=new URL(u);calls++;if(delay)await new Promise(r=>setTimeout(r,delay));
 if(u.host==='api.telegram.org'){let b=o.body;if(b instanceof FormData){b={doc:1,chat_id:b.get('chat_id'),caption:b.get('caption')};}else b=JSON.parse(b||'{}');log.push({m:u.pathname.split('/').pop(),...b});return J(200,{ok:true,result:{message_id:1,username:'x',document:{file_id:'F'+(++seq)}}});}
 if(ai.fn&&/googleapis|groq|openrouter|cerebras/.test(u.host))return ai.fn(u,o);
 if(u.host!=='db.local')throw Error('no net '+u.host);
 const p=u.pathname.replace('/rest/v1/','');const M=o.method||'GET';
 if(p.startsWith('rpc/'))return J(200,p==='rpc/hit_rate'?true:null);
 const t=T[p]=T[p]||[];const F=[];let lim=1e9,ord=null;
 for(const[k,v]of u.searchParams){if(k==='select'||k==='on_conflict'||k==='offset')continue;if(k==='limit'){lim=+v;continue}if(k==='order'){ord=v.split(',')[0].split('.');continue}
  let m=/^(not\.)?(eq|gt|gte|lt|in|is|like|neq)\.(.*)$/.exec(v);const a=m[3];F.push(r=>{const x=r[k];let z;switch(m[2]){case'eq':z=String(x)===a;break;case'neq':z=String(x)!==a;break;case'gt':z=isNaN(a)?String(x)>a:+x>+a;break;case'gte':z=isNaN(a)?String(x)>=a:+x>=+a;break;case'lt':z=isNaN(a)?String(x)<a:+x<+a;break;case'in':z=a.slice(1,-1).split(',').includes(String(x));break;case'is':z=a==='null'?x==null:x===(a==='true');break;case'like':z=new RegExp('^'+a.replace(/[.|/]/g,'\\$&').replace(/\*/g,'.*')).test(x);}return m[1]?!z:z});}
 const hit=t.filter(r=>F.every(f=>f(r)));
 if(M==='POST'){const b=[].concat(JSON.parse(o.body)).map(r=>({id:++seq,created_at:new Date().toISOString(),...(DEF[p]||{}),...r}));t.push(...b);return J(201,b);}
 if(M==='PATCH'){hit.forEach(r=>Object.assign(r,JSON.parse(o.body)));return J(200,hit);}
 if(M==='DELETE'){T[p]=t.filter(r=>!hit.includes(r));return J(200,hit);}
 if(ord)hit.sort((a,b)=>(a[ord[0]]>b[ord[0]]?1:-1)*(ord[1]==='desc'?-1:1));
 return J(200,hit.slice(0,lim),{'content-range':'0-0/'+hit.length});};
const init=(id,username)=>{const p={auth_date:String(Math.floor(Date.now()/1000)),user:JSON.stringify({id,first_name:username,username})};const c=Object.entries(p).map(([k,v])=>k+'='+v).sort().join('\n');const s=crypto.createHmac('sha256','WebAppData').update('123:TEST').digest();return new URLSearchParams({...p,hash:crypto.createHmac('sha256',s).update(c).digest('hex')}).toString()};
const api=require(R+'/api/posts.js');
async function call(uid,qs,method='GET',body,hdr){const h={host:'x',...hdr};if(uid)h['x-telegram-init-data']=init(uid,'user'+uid);let out;const res={code:200,h:{},setHeader(k,v){this.h[k]=v},status(c){this.code=c;return this},json(d){out={code:this.code,...d};return this},end(d){out={code:this.code,raw:d&&d.length,sse:this.sse};return this},send(){return this},write(x){this.sse=(this.sse||'')+x;out={code:this.code,sse:this.sse}}};await api({query:Object.fromEntries(new URLSearchParams(qs)),headers:h,method,body},res);return out;}
const hook=(m)=>call(0,'hook=1','POST',m,{'x-telegram-bot-api-secret-token':crypto.createHmac('sha256','123:TEST').update('webhook').digest('hex')});
module.exports={ai,hook,DEF,T,log,call,init,api,R,setDelay:d=>delay=d,calls:()=>calls};
