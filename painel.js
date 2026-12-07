/* painel.js – diagnóstico Fibravit: visão geral, mapa interativo, pessoas, remanejamento, antes × depois */
(function(){
"use strict";
const $=id=>document.getElementById(id),NS="http://www.w3.org/2000/svg";
const E=s=>String(s==null?"":s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
let C,R=[],BY={},PK=()=>"",LAB={},XL={},T={},sel="",cur="vg",HD=8,MS=null,TR="",ADp="";
try{HD=+localStorage.getItem("fv_hd")||8}catch(e){}
const cap=()=>22*HD,pc=x=>Math.round(x*100),H=r=>C.horas(r),fmt=n=>C.fmt(n),pn=c=>C.pname(c);
const side=c=>C.P[c]?C.P[c].s.side:"o",isA=c=>side(c)==="a";
const lab=k=>LAB[k]||XL[k]||k,eff=r=>T[r.id]?T[r.id].k:PK(r);
const sum=(a,f)=>a.reduce((s,x)=>s+f(x),0);
const pt=x=>'<span class="tag'+(x==="Apoio"?" a":x==="Misto"?" m":"")+'">'+x+'</span>';
let tt;function toast(t){const e=$("toast");e.textContent=t;e.classList.add("on");clearTimeout(tt);tt=setTimeout(()=>e.classList.remove("on"),3500)}
const sync=()=>{XL={};Object.values(T).forEach(t=>{if(!LAB[t.k])XL[t.k]=t.l})};

function stats(fn){const o={};R.forEach(r=>{const k=fn(r),h=H(r),p=o[k]=o[k]||{k,l:lab(k),h:0,N:0,A:0,sets:{},rs:[],sem:0,gar:0};
  p.h+=h;p.rs.push(r);if(isA(r.code))p.A+=h;else p.N+=h;p.sets[r.code]=(p.sets[r.code]||0)+h;if(!r.min)p.sem++;if(r.problema)p.gar++});return o}
const zero=k=>({k,l:lab(k),h:0,N:0,A:0,sets:{},rs:[],sem:0,gar:0});

/* ---------- análise crítica (regras transparentes) ---------- */
function ana(p){
  const t=p.h,n=t?p.N/t:0,carga=t/cap(),ns=Object.keys(p.sets).length;
  const perfil=!t?"Sem tempo":n>=.65?"Negócio":n<=.35?"Apoio":"Misto",dom=n>=.5?"n":"a";
  const nm=dom==="n"?"Negócio":"Apoio",om=dom==="n"?"Apoio":"Negócio";
  const mover=t?p.rs.filter(r=>H(r)>0&&isA(r.code)===(dom==="n")).sort((a,b)=>H(b)-H(a)):[],hM=sum(mover,H);
  const top=Object.keys(p.sets).sort((a,b)=>p.sets[b]-p.sets[a])[0],fl=[];
  if(carga>1.1)fl.push("Acima da capacidade");if(t&&carga<.4)fl.push("Baixa carga registrada");if(ns>=5)fl.push("Dispersa em "+ns+" setores");
  const b=[fmt(t)+" h/mês registradas = "+pc(carga)+"% da capacidade ("+cap()+" h: 22 dias × "+HD+" h), em "+ns+" setor"+(ns===1?"":"es")+"."];
  if(t)b.push(pc(n)+"% do tempo no Negócio ("+fmt(p.N)+" h) e "+(100-pc(n))+"% no Apoio ("+fmt(p.A)+" h).");
  if(top&&t)b.push("Maior concentração: "+pn(top)+" ("+fmt(p.sets[top])+" h, "+pc(p.sets[top]/t)+"% do tempo).");
  if(p.sem)b.push(p.sem+" atividade(s) sem tempo informado: a carga real pode ser maior.");
  if(p.gar)b.push(p.gar+" atividade(s) com gargalo relatado pela própria pessoa.");
  if(ns>=5)b.push("Atuação pulverizada: muitos setores diluem a responsabilidade e dificultam substituição.");
  let rec;
  if(!t)rec="Nenhuma atividade tem tempo informado. Complete os tempos antes de discutir esta pessoa.";
  else if(hM<Math.max(2,t*.1))rec="Perfil bem definido em "+nm+". Não há o que remanejar por perfil.";
  else if(perfil==="Misto")rec="Perfil dividido ("+pc(n)+"% Negócio / "+(100-pc(n))+"% Apoio). Defina em reunião se a função é de Negócio ou de Apoio. Pelo volume atual, o caminho mais curto é "+nm+": passar "+fmt(hM)+" h/mês de "+om+" para outra pessoa.";
  else rec="Mais inserida no "+nm.toUpperCase()+" ("+pc(dom==="n"?n:1-n)+"%). Deve concentrar-se nele e passar "+fmt(hM)+" h/mês de atividades de "+om.toUpperCase()+" ("+mover.length+" atividade"+(mover.length===1?"":"s")+") para quem atua em "+om+".";
  return{perfil,dom,n,carga,ns,fl,b,rec,rec2:carga>1.1?"Para sair da sobrecarga é preciso liberar "+fmt(t-cap())+" h/mês.":"",mover,hM};
}
function sugere(r,from,S){
  const A=isA(r.code),h=H(r);let best="",bs=0;
  Object.values(S).forEach(q=>{if(q.k===from)return;const free=cap()-q.h,pcn=q.h?q.N/q.h:.5;
    let s=(q.sets[r.code]!=null?3:0)+((A?pcn<=.5:pcn>=.5)?2:0)+Math.max(0,Math.min(1,free/cap()))*2;if(free<h)s-=5;
    if(s>bs){bs=s;best=q.k}});return best}
function motivo(r,from,to,S){const a=ana(S[from]);
  return "Atividade de "+(isA(r.code)?"apoio":"negócio")+" ("+fmt(H(r))+" h/mês) fora do perfil predominante de "+lab(from)+" ("+a.perfil+"). "+lab(to)+" "+(S[to]&&S[to].sets[r.code]!=null?"já atua em "+pn(r.code):"tem perfil de "+(isA(r.code)?"apoio":"negócio"))+" e capacidade livre."}

/* ---------- mapa com destaque ---------- */
function badge(l,t){const r=l.querySelector("rect");if(!r)return;const x=+r.getAttribute("x")+ +r.getAttribute("width"),y=+r.getAttribute("y"),w=Math.max(40,t.length*8+14),g=document.createElementNS(NS,"g");
  g.setAttribute("style","pointer-events:none");
  g.innerHTML='<rect x="'+(x-w+8)+'" y="'+(y-12)+'" width="'+w+'" height="22" rx="11" style="fill:var(--surface);stroke:var(--ink);stroke-width:1.5"/><text x="'+(x-w/2+8)+'" y="'+(y+4)+'" text-anchor="middle" style="font:700 14px Barlow,sans-serif;fill:var(--ink)">'+E(t)+'</text>';l.appendChild(g)}
function drawMap(svg,hl,focus){
  C.MAPA.render(svg,C.setores(),{P:{},badge:()=>"",legend:"* Parte da execução é feita por empresa terceirizada."});
  svg.querySelectorAll("[data-s]").forEach(g=>{const ls=[...g.querySelectorAll(".leaf")];
    g.style.opacity=!focus||ls.some(l=>hl[l.dataset.c])?"":".25";
    ls.forEach(l=>{const h=hl[l.dataset.c];l.style.opacity=!focus||h?"":".35";if(h){l.classList.add("hl");badge(l,fmt(h.h)+" h")}})});
}

/* ---------- Visão geral ---------- */
function donut(N,A){const t=N+A||1,L=2*Math.PI*54;
  return '<svg viewBox="0 0 140 140" width="170" height="170" role="img" aria-label="Negócio '+pc(N/t)+'%, Apoio '+pc(A/t)+'%"><circle cx="70" cy="70" r="54" fill="none" stroke="var(--a)" stroke-width="22"/><circle cx="70" cy="70" r="54" fill="none" stroke="var(--n)" stroke-width="22" stroke-dasharray="'+N/t*L+' '+L+'" transform="rotate(-90 70 70)"/><text x="70" y="78" text-anchor="middle" style="font:700 28px Barlow Condensed,sans-serif;fill:var(--ink)">'+pc(N/t)+'%</text></svg>'}
const sbar=(p,mx,big)=>'<div class="t'+(big?" big":"")+'"><i style="width:'+p.N/mx*100+'%;background:var(--n)"></i><i style="width:'+p.A/mx*100+'%;background:var(--a)"></i></div>';
function vg(){
  const S=stats(PK),L=Object.values(S).sort((a,b)=>b.h-a.h),an={};L.forEach(p=>an[p.k]=ana(p));
  const Ht=sum(L,p=>p.h),N=sum(L,p=>p.N),A=Ht-N,mx=Math.max(1,...L.map(p=>p.h));
  const hs={};R.forEach(r=>{hs[r.code]=(hs[r.code]||0)+H(r)});
  const cods=Object.keys(hs).filter(c=>C.P[c]).sort((a,b)=>hs[b]-hs[a]),mxs=Math.max(1,...cods.map(c=>hs[c]));
  const mxc=Math.max(1,...L.map(p=>Math.max(0,...cods.map(c=>p.sets[c]||0))));
  const cards=[[L.length,"pessoas"],[fmt(Ht),"h/mês nas atividades"],[pc(N/(Ht||1))+"% / "+pc(A/(Ht||1))+"%","Negócio / Apoio"],
    [L.filter(p=>an[p.k].carga>1.1).length,"acima da capacidade ("+cap()+" h)"],[fmt(sum(L,p=>an[p.k].hM)),"h/mês fora do perfil de quem faz"],[Object.keys(T).filter(id=>BY[id]).length,"atividades com remanejamento"]];
  $("tabVG").innerHTML='<div class="bar noprint"><label style="display:flex;gap:8px;align-items:center;font-weight:600">Horas por dia útil <input id="hd" type="number" min="1" max="12" step=".5" value="'+HD+'" style="width:80px"></label><span class="muted">Capacidade do mês = 22 dias × '+HD+' h = '+cap()+' h por pessoa.</span></div>'+
  '<div class="cards">'+cards.map(c=>'<div class="card"><b>'+c[0]+'</b><span>'+c[1]+'</span></div>').join("")+'</div>'+
  '<div class="g2" style="margin-top:12px"><div class="box" style="display:flex;gap:16px;align-items:center;flex-wrap:wrap">'+donut(N,A)+'<div><h3>Onde o tempo está</h3><p style="margin:6px 0"><span class="tag">Negócio</span> '+fmt(N)+' h/mês</p><p style="margin:6px 0"><span class="tag a">Apoio</span> '+fmt(A)+' h/mês</p><p class="muted" style="font-size:14px;margin:0">Filiais contam como Negócio.</p></div></div>'+
  '<div class="box"><h3 style="margin-bottom:8px">Setores que mais consomem horas</h3>'+cods.slice(0,8).map(c=>'<div class="sb" data-k="s:'+E(c)+'|"><span>'+E(pn(c))+'</span><div class="t"><i style="width:'+hs[c]/mxs*100+'%;background:var(--'+(isA(c)?"a":"n")+')"></i></div><span>'+fmt(hs[c])+' h</span></div>').join("")+'</div></div>'+
  '<h2>Cada pessoa: Negócio × Apoio</h2><div class="box">'+L.map(p=>'<div class="sb" data-k="p:'+E(p.k)+'"><span><b>'+E(p.l)+'</b></span>'+sbar(p,mx)+'<span>'+fmt(p.h)+' h · '+pc(an[p.k].carga)+'%</span></div>').join("")+'<p class="muted" style="margin:8px 0 0;font-size:14px"><span class="tag">Negócio</span> <span class="tag a">Apoio</span> Clique numa pessoa para abrir a análise.</p></div>'+
  '<h2>Quem atua em qual setor (horas/mês)</h2><div class="scroll" style="padding:8px"><table class="mx"><thead><tr><th></th>'+cods.map(c=>'<th><div class="vt">'+E(pn(c))+'</div></th>').join("")+'</tr></thead><tbody>'+
  L.map(p=>'<tr><th>'+E(p.l)+'</th>'+cods.map(c=>{const h=p.sets[c];return h==null?"<td></td>":'<td data-k="c:'+E(p.k)+'|'+E(c)+'" style="background:color-mix(in srgb,var(--'+(isA(c)?"a":"n")+') '+Math.max(14,h/mxc*100)+'%,transparent)">'+(h?fmt(h):"·")+'</td>'}).join("")+'</tr>').join("")+'</tbody></table></div>';
}

/* ---------- Mapa interativo ---------- */
function mi(){
  const S=stats(PK),L=Object.values(S).sort((a,b)=>b.h-a.h);if(sel&&!S[sel])sel="";
  $("miChips").innerHTML=L.map(p=>'<button class="btn" data-k="m:'+E(p.k)+'" aria-pressed="'+(sel===p.k)+'">'+E(p.l)+' · '+fmt(p.h)+' h</button>').join("")+(sel?'<button class="btn" data-k="m:">Limpar</button>':"");
  const p=S[sel];
  $("miInfo").innerHTML=p?(()=>{const a=ana(p);return '<div class="ph2"><h3>'+E(p.l)+'</h3> '+pt(a.perfil)+a.fl.map(f=>'<span class="tag a">'+E(f)+'</span>').join("")+'<button class="btn" data-k="p:'+E(p.k)+'">Ver análise e transferir</button></div>'+sbar(p,p.h||1,1)+
    '<p class="muted" style="margin:8px 0 4px">'+fmt(p.h)+' h/mês em '+a.ns+' setor'+(a.ns===1?"":"es")+'. Passa por (clique para ver processos e atividades):</p>'+
    Object.keys(p.sets).sort((x,y)=>p.sets[y]-p.sets[x]).map(c=>'<span class="tag'+(isA(c)?" a":"")+'" style="cursor:pointer" data-k="s:'+E(c)+'|'+E(p.k)+'">'+E(pn(c))+' · '+fmt(p.sets[c])+' h</span>').join("")})():
    '<span class="muted">Clique no nome de uma pessoa para destacar os setores por onde ela passa. Clique em um setor do mapa para ver processos, atividades, tempo e total no mês.</span>';
  const hl={};R.forEach(r=>{if(sel&&PK(r)!==sel)return;(hl[r.code]=hl[r.code]||{h:0}).h+=H(r)});
  drawMap($("mapaI"),hl,!!sel);
}

/* ---------- Pessoas ---------- */
function pe(){
  const S=stats(PK),L=Object.values(S).map(p=>({p,a:ana(p)})).sort((x,y)=>y.a.hM-x.a.hM||y.p.h-x.p.h),mx=Math.max(1,...L.map(x=>x.p.h));
  $("tabPE").innerHTML='<p class="muted">Ordenado pelas horas que estão fora do perfil de cada pessoa. Clique no cartão para abrir a análise crítica e transferir atividades.</p><div class="pg">'+
  L.map(({p,a})=>{const nt=p.rs.filter(r=>T[r.id]).length;return '<div class="pcard" data-k="p:'+E(p.k)+'" tabindex="0" role="button"><h3>'+E(p.l)+'</h3><div>'+pt(a.perfil)+a.fl.map(f=>'<span class="tag a">'+E(f)+'</span>').join("")+(nt?'<span class="tag m">'+nt+' a transferir</span>':"")+'</div>'+sbar(p,mx,1)+
    '<div class="gz'+(a.carga>1.1?" o":"")+'" title="Carga"><i style="width:'+Math.min(100,a.carga*100)+'%"></i></div><span class="muted">'+fmt(p.h)+' h/mês · '+pc(a.carga)+'% da capacidade · '+a.ns+' setor'+(a.ns===1?"":"es")+'</span>'+
    '<b>'+(a.hM>=Math.max(2,p.h*.1)?"Remanejar até "+fmt(a.hM)+" h/mês de "+(a.dom==="n"?"Apoio":"Negócio"):"Perfil bem definido")+'</b></div>'}).join("")+'</div>';
}

/* ---------- Modal (pessoa / setor) ---------- */
const mh=(t,r)=>'<div class="ph"><h3>'+t+'</h3>'+(r||"")+'<button class="x" data-k="z:" aria-label="Fechar">×</button></div>';
function trRow(r,n){
  const from=PK(r),S=stats(PK);
  const op=Object.values(S).filter(p=>p.k!==from).sort((a,b)=>a.l.localeCompare(b.l,"pt-BR")).map(p=>'<option value="'+E(p.k)+'">'+E(p.l)+' ('+fmt(p.h)+' h/mês · '+pc(p.h/cap())+'% da capacidade)</option>').join("");
  return '<tr><td colspan="'+n+'"><div class="trf"><b>Transferir “'+E(r.atividade)+'” ('+fmt(H(r))+' h/mês) de '+E(lab(from))+'</b><div class="row2"><label>Para quem<select id="tr_p"><option value="">Escolha…</option>'+op+'</select></label><label>…ou digite outro nome<input id="tr_n" placeholder="Ex.: nova contratação"></label></div>'+
  '<label>Motivo da transferência (obrigatório)<textarea id="tr_m" rows="3" placeholder="Por que esta atividade deve mudar de pessoa?"></textarea></label><div class="bar"><button class="btn pri" data-k="y:'+E(r.id)+'">Confirmar transferência</button><button class="btn" data-k="g:'+E(r.id)+'">Sugerir destino e motivo</button><button class="btn" data-k="x:">Cancelar</button></div><span id="tr_e" class="muted" role="alert"></span></div></td></tr>'}
function tbl(rs,o){
  const cols=[o.chk&&"",o.lado&&"Lado",o.setor&&"Setor",o.proc&&"Processo","Atividade",o.who&&"Quem","Freq.","Tempo por vez","Cálculo no mês","Horas/mês",""].filter(Boolean),n=cols.length;
  return '<div class="box"><table><thead><tr>'+cols.map(c=>'<th>'+c+'</th>').join("")+'</tr></thead><tbody>'+rs.map(r=>{
    const t=T[r.id],v=C.VEZES[r.freq]||1;
    let x='<tr>'+(o.chk?'<td><input type="checkbox" data-mv="'+E(r.id)+'" aria-label="Marcar"></td>':"")+(o.lado?'<td>'+pt(isA(r.code)?"Apoio":"Negócio")+'</td>':"")+(o.setor?'<td>'+E(pn(r.code))+'</td>':"")+(o.proc?'<td>'+E(r.processo||"")+'</td>':"")+
      '<td><b>'+E(r.atividade)+'</b>'+(r.c0!==r.code?' <span class="tag m">movida de '+E(pn(r.c0))+'</span> <button class="x" data-k="mu:'+E(r.id)+'" title="Voltar ao setor original" aria-label="Voltar ao setor original">↩</button>':"")+(r.descricao?'<br><span class="muted">'+E(r.descricao)+'</span>':"")+'</td>'+(o.who?'<td>'+E(lab(PK(r)))+(t?' <span class="tag m">→ '+E(t.l)+'</span>':"")+'</td>':"")+
      '<td>'+E(r.freq)+'</td><td>'+(r.min?C.fmtT(r.min):'<span class="muted">—</span>')+'</td><td>'+(r.min?v+' × '+C.fmtT(r.min):'<span class="muted">sem tempo</span>')+'</td><td><b>'+fmt(H(r))+'</b></td><td>'+
      (t?'<button class="x" data-k="u:'+E(r.id)+'" title="Desfazer transferência" aria-label="Desfazer transferência">↩</button>':'<button class="btn" data-k="t:'+E(r.id)+'">Transferir</button>')+'</td></tr>';
    if(t)x+='<tr class="mt"><td colspan="'+n+'">Transferida para <b>'+E(t.l)+'</b>. Motivo: '+E(t.m)+'</td></tr>';
    if(TR===r.id)x+=trRow(r,n);return x}).join("")+'</tbody></table></div>';
}
function bodyP(){
  const S=stats(PK),p=S[MS.k];if(!p)return mh("Pessoa não encontrada");
  const a=ana(p),rcv=R.filter(r=>T[r.id]&&T[r.id].k===p.k),rs=p.rs.slice().sort((x,y)=>(isA(x.code)-isA(y.code))||H(y)-H(x));
  return mh(E(p.l),pt(a.perfil)+a.fl.map(f=>'<span class="tag a">'+E(f)+'</span>').join(""))+
  '<div class="kp"><div class="card"><b>'+fmt(p.h)+'</b><span>h/mês nas atividades</span></div><div class="card"><b>'+pc(a.carga)+'%</b><span>da capacidade de '+cap()+' h</span></div><div class="card"><b>'+pc(a.n)+'%</b><span>no Negócio (Apoio: '+(p.h?100-pc(a.n):0)+'%)</span></div></div>'+sbar(p,p.h||1,1)+
  '<h4>Análise crítica</h4><ul>'+a.b.map(x=>'<li>'+E(x)+'</li>').join("")+'</ul><div class="q"><b>Recomendação:</b> '+E(a.rec)+(a.rec2?'<br>'+E(a.rec2):"")+'<small>Regra automática (≥65% de um lado = perfil daquele lado). Serve de ponto de partida para a discussão, não substitui o julgamento da diretoria.</small></div>'+
  '<h4>Atividades: use “Transferir” para remanejar</h4>'+tbl(rs,{lado:1,setor:1,proc:1})+(rcv.length?'<h4>Atividades que esta pessoa passará a receber</h4>'+tbl(rcv,{lado:1,setor:1,proc:1,who:1}):"");
}
function bodyS(){
  const {code,k}=MS,all=R.filter(r=>r.code===code);let rs=k?all.filter(r=>PK(r)===k):all;
  const g={};rs.forEach(r=>{const x=C.nk(r.processo)||"-";(g[x]=g[x]||{l:String(r.processo||"").trim()||"(processo não informado)",r:[]}).r.push(r)});
  const tot=sum(rs,H),ps={};all.forEach(r=>{const q=PK(r);ps[q]=(ps[q]||0)+H(r)});
  return mh(E(pn(code)),pt(isA(code)?"Apoio":"Negócio"))+
  '<p style="margin:6px 0"><b>'+rs.length+' atividade'+(rs.length===1?"":"s")+' · '+fmt(tot)+' h/mês</b> <span class="muted">= '+fmt(tot/HD)+' dias de '+HD+' h (o mês tem 22 dias úteis)'+(k?" · só "+E(lab(k)):"")+'</span></p>'+
  '<div class="bar"><span class="muted">Quem atua aqui:</span><button class="btn" data-k="s:'+E(code)+'|" aria-pressed="'+(!k)+'">Todos</button>'+Object.keys(ps).sort((x,y)=>ps[y]-ps[x]).map(q=>'<button class="btn" data-k="s:'+E(code)+'|'+E(q)+'" aria-pressed="'+(k===q)+'">'+E(lab(q))+' · '+fmt(ps[q])+' h</button>').join("")+'</div>'+
  (rs.length?'<div class="trf" style="margin:8px 0"><b>Mover atividades para outro setor</b><span class="muted">Marque as atividades nas tabelas abaixo e escolha o setor de destino (o setor precisa existir em “Editar mapa”).</span><div class="bar"><select id="mv_s"><option value="">Setor de destino…</option>'+C.setores().map(s=>'<optgroup label="'+E(s.name)+'">'+s.ps.map(q=>'<option value="'+E(q[0])+'">'+E(q[3])+'</option>').join("")+'</optgroup>').join("")+'</select><button class="btn" data-k="ma:">Marcar todas</button><button class="btn pri" data-k="mv:">Mover marcadas</button></div></div>':"")+
  (rs.length?Object.values(g).sort((x,y)=>sum(y.r,H)-sum(x.r,H)).map(o=>'<h4>Processo: '+E(o.l)+' <span class="muted" style="font:400 15px Barlow">· '+o.r.length+' atividade'+(o.r.length===1?"":"s")+' · '+fmt(sum(o.r,H))+' h/mês</span></h4>'+tbl(o.r,{who:1,chk:1})).join(""):'<p class="muted">'+(all.length?"Esta pessoa não preencheu atividades neste setor.":"Ninguém preencheu este setor ainda.")+'</p>');
}
function redraw(){if(!MS)return;const m=$("mdp"),st=m.scrollTop;m.innerHTML=MS.t==="p"?bodyP():bodyS();$("md").classList.add("on");m.scrollTop=st}
const close=()=>{MS=null;TR="";$("md").classList.remove("on")};

/* ---------- Remanejamento ---------- */
function trTable(){
  const ids=Object.keys(T).filter(id=>BY[id]);if(!ids.length)return '<p class="muted">Nenhuma transferência registrada ainda.</p>';
  return '<div class="box"><table><thead><tr><th>Setor</th><th>Atividade</th><th>De</th><th>Para</th><th>Horas/mês</th><th>Motivo</th><th class="noprint"></th></tr></thead><tbody>'+ids.map(id=>{const r=BY[id],t=T[id];
    return '<tr><td>'+E(pn(r.code))+'</td><td><b>'+E(r.atividade)+'</b><br><span class="muted">'+E(r.processo||"")+'</span></td><td>'+E(lab(PK(r)))+'</td><td><b>'+E(t.l)+'</b></td><td>'+fmt(H(r))+'</td><td>'+E(t.m)+'</td><td class="noprint"><button class="x" data-k="u:'+E(id)+'" aria-label="Desfazer">↩</button></td></tr>'}).join("")+'</tbody></table></div>';
}
function rm(){
  const S=stats(PK),ids=Object.keys(T).filter(id=>BY[id]),sug=[];
  Object.values(S).forEach(p=>ana(p).mover.slice(0,3).forEach(r=>{if(T[r.id])return;const to=sugere(r,p.k,S);if(to)sug.push({r,from:p.k,to})}));
  sug.sort((a,b)=>H(b.r)-H(a.r));
  $("tabRM").innerHTML='<div class="cards"><div class="card"><b>'+ids.length+'</b><span>atividades a transferir</span></div><div class="card"><b>'+fmt(sum(ids,id=>H(BY[id])))+'</b><span>h/mês que mudam de mãos</span></div></div>'+
  '<h2>Transferências registradas</h2>'+trTable()+
  '<h2 class="noprint">Sugestões automáticas para discutir</h2><p class="muted noprint">Atividades fora do perfil de quem faz, com o destino que tem afinidade e capacidade livre. Aceitar apenas registra a transferência; você pode desfazer.</p>'+
  (sug.length?'<div class="box noprint"><table><thead><tr><th>Atividade</th><th>Setor</th><th>De</th><th>Para (sugestão)</th><th>Horas/mês</th><th></th></tr></thead><tbody>'+sug.slice(0,15).map(s=>'<tr><td><b>'+E(s.r.atividade)+'</b></td><td>'+E(pn(s.r.code))+'</td><td>'+E(lab(s.from))+'</td><td>'+E(lab(s.to))+'</td><td>'+fmt(H(s.r))+'</td><td><button class="btn" data-k="a:'+E(s.r.id)+'">Aceitar</button> <button class="btn" data-k="p:'+E(s.from)+'">Abrir</button></td></tr>').join("")+'</tbody></table></div>':'<p class="muted">Sem sugestões: ninguém tem atividades relevantes fora do próprio perfil.</p>');
}

/* ---------- Antes × Depois ---------- */
function mapHL(fn,k){const o={};R.forEach(r=>{if(k?fn(r)!==k:!T[r.id])return;(o[r.code]=o[r.code]||{h:0}).h+=H(r)});return o}
function lst(rs,mode){
  if(!rs.length)return '<p class="muted">Sem atividades.</p>';const g={};rs.forEach(r=>(g[r.code]=g[r.code]||[]).push(r));
  return Object.keys(g).sort((a,b)=>sum(g[b],H)-sum(g[a],H)).map(c=>'<p style="margin:8px 0 2px"><b>'+E(pn(c))+'</b> '+pt(isA(c)?"Apoio":"Negócio")+' <span class="muted">'+fmt(sum(g[c],H))+' h</span></p><ul style="margin:0">'+g[c].map(r=>'<li>'+E(r.atividade)+' <span class="muted">· '+E(r.processo||"")+' · '+fmt(H(r))+' h</span>'+(T[r.id]?(mode==="a"?' <span class="tag m">→ vai para '+E(T[r.id].l)+'</span>':' <span class="tag">recebida de '+E(lab(PK(r)))+'</span>'):"")+'</li>').join("")+'</ul>').join("")}
function ad(){
  const A=stats(PK),D=stats(eff),ks=[...new Set([...Object.keys(A),...Object.keys(D)])].sort((a,b)=>lab(a).localeCompare(lab(b),"pt-BR"));
  const a0={},d0={};ks.forEach(k=>{a0[k]=ana(A[k]||zero(k));d0[k]=ana(D[k]||zero(k))});
  const ch=(x,y)=>x===y?String(x):x+' → <b>'+y+'</b>',ids=Object.keys(T).filter(id=>BY[id]);
  const kp=[["h/mês fora do perfil",fmt(sum(ks,k=>a0[k].hM)),fmt(sum(ks,k=>d0[k].hM))],["pessoas acima da capacidade",ks.filter(k=>a0[k].carga>1.1).length,ks.filter(k=>d0[k].carga>1.1).length],["pessoas com perfil misto",ks.filter(k=>a0[k].perfil==="Misto").length,ks.filter(k=>d0[k].perfil==="Misto").length],["pessoas dispersas (5+ setores)",ks.filter(k=>a0[k].ns>=5).length,ks.filter(k=>d0[k].ns>=5).length]];
  $("tabAD").innerHTML='<div class="bar noprint"><button class="btn pri" data-k="pr:">Imprimir relatório final</button><span class="muted">Depois = situação com as transferências registradas aplicadas.</span></div><h2 style="margin-top:0">Relatório final: antes e depois</h2><p class="muted" style="margin:0 0 10px">'+new Date().toLocaleDateString("pt-BR")+' · '+ids.length+' atividade(s) transferida(s) · '+fmt(sum(ids,id=>H(BY[id])))+' h/mês</p>'+
  '<div class="cards">'+kp.map(c=>'<div class="card"><b>'+c[1]+' → '+c[2]+'</b><span>'+c[0]+'</span></div>').join("")+'</div>'+
  '<h2>Pessoa por pessoa</h2><div class="box"><table><thead><tr><th>Pessoa</th><th>Horas/mês</th><th>% Negócio</th><th>Perfil</th><th>Carga</th><th>Setores</th></tr></thead><tbody>'+ks.map(k=>{const a=A[k]||zero(k),d=D[k]||zero(k),x=a0[k],y=d0[k];
    return '<tr><td><b>'+E(lab(k))+'</b></td><td>'+ch(fmt(a.h),fmt(d.h))+'</td><td>'+ch(pc(x.n)+"%",pc(y.n)+"%")+'</td><td>'+ch(x.perfil,y.perfil)+'</td><td>'+ch(pc(x.carga)+"%",pc(y.carga)+"%")+'</td><td>'+ch(x.ns,y.ns)+'</td></tr>'}).join("")+'</tbody></table></div>'+
  '<h2>Mapa de processos</h2><div class="bar noprint"><label style="display:flex;gap:8px;align-items:center;font-weight:600">Ver <select id="adp"><option value="">Todos (setores afetados pelas transferências)</option>'+ks.map(k=>'<option value="'+E(k)+'"'+(k===ADp?" selected":"")+'>'+E(lab(k))+'</option>').join("")+'</select></label></div>'+
  '<div class="mp"><h3>ANTES</h3><div class="scroll"><svg id="mapaA" viewBox="0 0 1450 860" role="group" aria-label="Mapa antes"></svg></div><h3 style="margin-top:14px">DEPOIS</h3><div class="scroll"><svg id="mapaD" viewBox="0 0 1450 860" role="group" aria-label="Mapa depois"></svg></div></div>'+
  '<h2>Transferências e motivos</h2>'+trTable()+
  '<h2>Processos e atividades de cada pessoa</h2>'+ks.map(k=>{const a=A[k]||zero(k),d=D[k]||zero(k);return '<details class="vs pp" open><summary><b>'+E(lab(k))+'</b> <span class="muted">· '+fmt(a.h)+' h → <b>'+fmt(d.h)+' h/mês</b></span></summary><div class="g2"><div><h4>Antes</h4>'+lst(a.rs,"a")+'</div><div><h4>Depois</h4>'+lst(d.rs,"d")+'</div></div></details>'}).join("");
  drawMap($("mapaA"),mapHL(PK,ADp),true);drawMap($("mapaD"),mapHL(eff,ADp),true);
}

/* ---------- ações ---------- */
function persist(){return C.saveTr(T).then(ok=>toast(ok?"Salvo.":"Salvo só neste navegador (sem permissão na nuvem)."))}
function upd(){try{({vg,mi,pe,rm,ad})[cur]&&({vg,mi,pe,rm,ad})[cur]();if(MS&&$("md").classList.contains("on"))redraw()}catch(e){console.error(e)}}
function setTr(r,k,m,S){T[r.id]={k,l:lab(k),m,de:lab(PK(r)),ts:Date.now()};sync();persist()}
function act(k){
  const i=k.indexOf(":"),c=k.slice(0,i),v=k.slice(i+1);
  if(c==="m"){sel=sel===v?"":v;mi()}
  else if(c==="p"){MS={t:"p",k:v};TR="";redraw()}
  else if(c==="s"||c==="c"){const j=v.indexOf("|");MS={t:"s",code:v.slice(0,j),k:v.slice(j+1)};if(c==="c")MS={t:"s",code:v.slice(j+1),k:v.slice(0,j)};TR="";redraw()}
  else if(c==="t"){TR=TR===v?"":v;redraw()}
  else if(c==="x"){TR="";redraw()}
  else if(c==="z")close();
  else if(c==="ma")document.querySelectorAll("#mdp [data-mv]").forEach(i=>{i.checked=true});
  else if(c==="mv"){const ids=[...document.querySelectorAll("#mdp [data-mv]:checked")].map(i=>i.dataset.mv),to=$("mv_s").value;
    if(!ids.length)return toast("Marque pelo menos uma atividade.");if(!to)return toast("Escolha o setor de destino.");
    C.moveSet(ids,to).then(ok=>toast(ok?ids.length+" atividade(s) movida(s).":"Movido só neste navegador (sem permissão na nuvem)."))}
  else if(c==="mu")C.moveSet([v],null).then(()=>toast("Atividade voltou ao setor original."));
  else if(c==="pr")window.print();
  else if(c==="u"){delete T[v];sync();persist();upd();redraw()}
  else if(c==="g"){const r=BY[v],S=stats(PK),to=sugere(r,PK(r),S);if(!to){$("tr_e").textContent="Ninguém com capacidade livre para esta atividade.";return}$("tr_p").value=to;$("tr_n").value="";$("tr_m").value=motivo(r,PK(r),to,S)}
  else if(c==="y"){const r=BY[v],s=$("tr_p").value,n=$("tr_n").value.trim(),m=$("tr_m").value.trim(),e=$("tr_e");let q=s;
    if(n){const hit=Object.keys(LAB).find(x=>C.nk(LAB[x])===C.nk(n));q=hit||"+"+C.nk(n);if(!hit)XL[q]=n}
    if(!q){e.textContent="Escolha para quem transferir.";return}if(q===PK(r)){e.textContent="A atividade já é desta pessoa.";return}if(!m){e.textContent="Descreva o motivo da transferência.";return}
    setTr(r,q,m);TR="";upd();redraw()}
  else if(c==="a"){const r=BY[v],S=stats(PK),to=sugere(r,PK(r),S);if(to){setTr(r,to,motivo(r,PK(r),to,S));upd()}}
}
function wire(){
  document.addEventListener("click",e=>{const b=e.target.closest("[data-k]");if(b)act(b.dataset.k)});
  document.addEventListener("keydown",e=>{if(e.key==="Escape"&&MS)close();if((e.key==="Enter"||e.key===" ")&&e.target.matches&&e.target.matches(".pcard[data-k]")){e.preventDefault();act(e.target.dataset.k)}});
  document.addEventListener("change",e=>{if(e.target.id==="hd"){HD=Math.min(12,Math.max(1,+e.target.value||8));try{localStorage.setItem("fv_hd",HD)}catch(x){}upd()}if(e.target.id==="adp"){ADp=e.target.value;ad()}});
  $("md").addEventListener("click",e=>{if(e.target.id==="md")close()});
  $("mapaI").addEventListener("click",e=>{const l=e.target.closest(".leaf");if(l)act("s:"+l.dataset.c+"|"+sel)});
}
window.PN={
  init(c){C=c;wire()},
  data(r,pk,lb){R=r;PK=pk;LAB=lb;BY={};r.forEach(x=>BY[x.id]=x);sync()},
  async load(){try{T=(await C.loadTr())||{}}catch(e){T={}}sync();upd()},
  update:upd,show(t){cur=t;upd()}
};
})();
