// Prova le regole: migliaia di cartelle, di scelte e di partite intere. Si lancia con: node prove/motore.test.js
const M=require('../motore.js');const A=require('assert');
let t=Date.now(),brutte=0,uguali=0;const viste=new Set();
for(let cod=0;cod<3000;cod++){const c=String(cod).padStart(4,'0');
 for(const k of [0,1,4]){const s=M.serie(c,k);const tutti=[];
  for(const cart of s){A.equal(cart.length,3);
   for(const r of cart){A.equal(r.length,9);A.equal(r.filter(Boolean).length,5)}
   for(let j=0;j<9;j++){const col=cart.map(r=>r[j]).filter(Boolean);A(col.length>=1&&col.length<=3);
     for(let i=1;i<col.length;i++)A(col[i]>col[i-1]);
     for(const x of col)A(j===0?x>=1&&x<=9:j===8?x>=80&&x<=90:x>=j*10&&x<j*10+10)}
   const f=cart.flat().filter(Boolean);A.equal(new Set(f).size,15);tutti.push(...f);
   for(const r of cart){let run=1;for(let j=1;j<9;j++){run=!!r[j]===!!r[j-1]?run+1:1;if(run>3){brutte++;break}}}
   const key=f.slice().sort((a,b)=>a-b).join();if(viste.has(key))uguali++;viste.add(key)}
  A.deepEqual(tutti.sort((a,b)=>a-b),Array.from({length:90},(_,i)=>i+1))}}
console.log('cartelle controllate',viste.size,'doppioni',uguali,'righe con piu di 3 di fila',brutte,(Date.now()-t)+'ms');
A.deepEqual(M.cartella('4821',7),M.serie('4821',1)[0]);
// partite intere
let durate=[],pari=0;const freq=Array(91).fill(0);
for(let g=0;g<4000;g++){const cod=String(g%10000).padStart(4,'0');const tomb=g%2===0;
 const gio=[];const quanti=1+g%6;for(let i=0;i<quanti;i++){const c=[];const x={id:'g'+i,nome:'G'+i,cartelle:c};gio.push(x);for(let j=0;j<1+(g+i)%3;j++)c.push(M.libere(gio,M.MAZZO)[0])}
 const tutte=gio.flatMap(x=>x.cartelle);A.equal(new Set(tutte).size,tutte.length);A.equal(Math.max(...tutte),tutte.length);
 const e=[],pr={};let ord=[];
 while(e.length<90){const n=M.estrai(e);A(n>=1&&n<=90&&!e.includes(n));e.push(n);if(e.length===1)freq[n]++;
  const prima=Object.keys(pr).length;const nuovi=M.assegna(cod,gio,e,pr,tomb);A(nuovi.length<=1,'due premi insieme '+nuovi);
  for(const id of nuovi){ord.push(id);if(pr[id].chi.length>1)pari++;
   for(const w of pr[id].chi){const v=M.valuta(M.cartella(cod,w.c),e);const p=M.PREMI.find(p=>p.id===id);if(p.n===15)A.equal(v.tot,15);else{A.equal(v.righe[w.r],p.n);A(M.cartella(cod,w.c)[w.r].includes(n),'vince con il numero appena uscito')}
     A(gio.find(x=>x.id===w.g).cartelle.includes(w.c))}}
  // nessuno aveva già i requisiti prima e non è stato premiato
  if(!nuovi.length){const pross=M.prossimo(pr,tomb);if(pross&&pross.n<15)for(const c of tutte)A(M.valuta(M.cartella(cod,c),e).max<pross.n)}
  if(pr.tombola&&(!tomb||pr.tombolino||tutte.length===pr.tombola.chi.length))break}
 A.deepEqual(ord.filter(x=>x!=='tombolino'),['ambo','terno','quaterna','cinquina','tombola']);durate.push(e.length)}
console.log('partite 4000, estrazioni medie',(durate.reduce((a,b)=>a+b)/durate.length).toFixed(1),'min',Math.min(...durate),'max',Math.max(...durate),'premi divisi',pari);
const f=freq.slice(1);console.log('primo numero: min/max uscite',Math.min(...f),Math.max(...f),'attese',(4000/90).toFixed(1));
for(let n=1;n<=60;n++)for(const p of [1,5,10,20,50,100])for(const t of[false,true]){const m=M.montepremi(n,p,p===1?[1]:[10,5,1],t);A.equal(Object.values(m.parti).reduce((a,b)=>a+b),n*p);A(Object.values(m.parti).every(x=>x>=0),JSON.stringify([n,p,t,m]));const o=['ambo','terno','quaterna','cinquina'].map(k=>m.parti[k]);for(let i=1;i<4;i++)A(o[i]>=o[i-1],JSON.stringify([n,p,t,m]));A(m.parti.tombola>=m.parti.cinquina,'tombola<cinquina '+JSON.stringify([n,p,t,m]))}
console.log('montepremi ok, es. 14 cartelle da 20 cent:',JSON.stringify(M.montepremi(14,20,[10,5,1],false)));
// il mazzo: tanti giocatori che chiedono a caso, spesso le stesse cartelle; nessuna finisce mai a due persone
{let mosse=0,negate=0,grande=0;
for(let g=0;g<400;g++){let mazzo=M.MAZZO;const v=Array.from({length:2+g%14},(_,i)=>({id:'g'+i,cartelle:[]}));
 for(let k=0;k<60;k++){const x=v[Math.floor(Math.random()*v.length)];const vuole=x.cartelle.filter(()=>Math.random()<.8);for(let j=0;j<1+k%3;j++)vuole.push(1+Math.floor(Math.random()*(mazzo+4)));
  x.cartelle=M.concedi(v,x.id,vuole,mazzo);negate+=new Set(vuole).size-x.cartelle.length;mazzo=M.allarga(v,mazzo);mosse++;
  const t=v.flatMap(y=>y.cartelle);A.equal(new Set(t).size,t.length,'cartella doppia');A(t.every(c=>c>=1&&c<=mazzo));A(M.libere(v,mazzo).length>=6);A(x.cartelle.length<=M.MASSIMO)}
 grande=Math.max(grande,mazzo)}
const tutte=new Set();for(let c=1;c<=240;c++)tutte.add(M.cartella('4821',c).flat().filter(Boolean).sort((a,b)=>a-b).join());A.equal(tutte.size,240);
console.log('scelte',mosse,'negate perche gia prese',negate,'cartelle doppie 0, mazzo piu grande',grande)}
// dopo ogni partita i soldi dati piu quelli avanzati fanno sempre il piatto
{let divisi=0,resti=0;for(let g=0;g<3000;g++){const cod=String(1000+g),posta=[5,10,20,25,50,100,7][g%7],tomb=g%2===0;const gio=[];let c=1;for(let i=0;i<2+g%9;i++)gio.push({id:'g'+i,nome:'G'+i,cartelle:Array.from({length:1+(g+i)%3},()=>c++)});
 const n=c-1,parti=M.montepremi(n,posta,[10,5,1],tomb).parti,e=[],pr={};
 while(e.length<90&&!(pr.tombola&&(!tomb||pr.tombolino||pr.tombola.chi.length===n))){e.push(M.estrai(e));M.assegna(cod,gio,e,pr,tomb)}
 const k=M.spartisci(parti,pr);let dato=0,fuori=0;for(const id in k){const x=k[id];if(!x.quanti){dato+=x.tot;continue}dato+=x.testa*x.quanti;if(x.quanti===1)A.equal(x.testa,x.tot);if(x.quanti>1)divisi++;if(M.PREMI.find(p=>p.id===id).n===15)fuori+=x.avanzo;resti+=x.avanzo>0}
 A.equal(dato+fuori,n*posta,JSON.stringify([n,posta,k]))}
console.log('soldi tornano sempre; premi divisi',divisi,'volte con un resto',resti)}
