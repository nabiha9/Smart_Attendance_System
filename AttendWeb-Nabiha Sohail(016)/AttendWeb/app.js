const $=id=>document.getElementById(id);
const PUB=['landing','login','forgot'];
const NAV={teacher:[['t-dash','Dashboard'],['courses','My courses'],['session','Start session'],['live','Live attendance'],['records','Records'],['reports','Reports'],['leave','Leave requests'],['settings','Settings']],
admin:[['a-dash','Overview'],['users','Manage users'],['policies','Policies and audit'],['reports','Reports'],['settings','Settings']]};
let role=sessionStorage.getItem('role');
const tag=s=>`<span class="tag ${{Present:'ok',Late:'late',Absent:'abs',Waiting:'info'}[s]}">${s}</span>`;
const names=['Ayesha Noor','Bilal Ahmed','Hira Malik','Usman Raza','Sara Iqbal','Zain Ali'];
let live=names.map(n=>({n,s:'Waiting'})),rec=names.map((n,i)=>({n,s:['Present','Absent','Present','Late','Present','Present'][i]}));
let leaves=[{n:'Hira Malik',d:'Medical, 15 Dec',s:'Pending'},{n:'Usman Raza',d:'Family event, 16 Dec',s:'Pending'},{n:'Zain Ali',d:'Sports trip, 10 Dec',s:'Approved'}];
let users=[['Ayesha Noor','Student'],['Dr. Khan','Teacher'],['Bilal Ahmed','Student'],['Dr. Rehman','Teacher']];
let audit=[['Policy set to 75%','Admin'],['Record edited: Bilal Ahmed','Dr. Khan'],['User added: Dr. Rehman','Admin']];
let timer,sim,tick=0;

function toast(m){const t=$('toast');t.textContent=m;t.classList.add('on');setTimeout(()=>t.classList.remove('on'),2200)}
function go(h){location.hash='#'+h}

function route(){
  let id=location.hash.slice(1)||'landing';
  if(!$(id))id='landing';
  if(!PUB.includes(id)&&!role){id='login'}
  document.querySelectorAll('.page').forEach(p=>p.classList.toggle('on',p.id===id));
  $('shell').classList.toggle('on',!PUB.includes(id));
  if(role&&!PUB.includes(id)){
    const list=NAV[role];
    $('nav').innerHTML=list.map(([k,l])=>`<a href="#${k}" class="${k===id||(id==='course'&&k==='courses')?'cur':''}">${l}</a>`).join('');
  }
  render(id);window.scrollTo(0,0);
}

function render(id){
  if(id==='courses')courseList();
  if(id==='course')$('ctab').innerHTML=names.map(n=>`<tr><td>${n}</td><td>${tag('Present')}</td></tr>`).join('');
  if(id==='live')liveTable();
  if(id==='records')recTable();
  if(id==='leave')leaveTable();
  if(id==='users')userTable();
  if(id==='policies')$('atab').innerHTML=audit.map(a=>`<tr><td>${a[0]}</td><td><span class="tag lav">${a[1]}</span></td></tr>`).join('');
  if(id==='session'&&!timer)$('qrbox').style.display='none';
}

function courseList(){
  const q=$('cs').value.toLowerCase();
  const c=[['CS-301','Human-Computer Interaction',32],['CS-210','Databases',41],['CS-105','Programming',58]].filter(x=>(x[0]+x[1]).toLowerCase().includes(q));
  $('clist').innerHTML=c.length?c.map(x=>`<div class="card"><span class="tag lav">${x[0]}</span><h2 style="margin-top:.5rem">${x[1]}</h2><p class="sub">${x[2]} students</p><a class="btn sm info" href="#course">View course</a></div>`).join(''):'<p>No courses match. Try a different name or code.</p>';
}
function liveTable(){
  $('lc').textContent=live.filter(x=>x.s!=='Waiting').length;
  $('ltab').innerHTML='<tr><th>Student</th><th>Status</th><th>Action</th></tr>'+live.map((x,i)=>`<tr><td>${x.n}</td><td>${tag(x.s)}</td><td>${x.s==='Waiting'?`<button class="btn sm warn" data-m="${i}">Mark present</button>`:''}</td></tr>`).join('');
}
function recTable(){
  const f=$('rf').value;
  $('rtab').innerHTML='<tr><th>Student</th><th>Status</th><th>Correct</th></tr>'+rec.map((x,i)=>f&&x.s!==f?'':`<tr><td>${x.n}</td><td>${tag(x.s)}</td><td><button class="btn sm ghost" data-e="${i}">Change</button></td></tr>`).join('');
}
function leaveTable(){
  $('vtab').innerHTML='<tr><th>Student</th><th>Reason</th><th>Status</th><th></th></tr>'+leaves.map((x,i)=>`<tr><td>${x.n}</td><td>${x.d}</td><td><span class="tag ${x.s==='Approved'?'ok':x.s==='Rejected'?'abs':'late'}">${x.s}</span></td><td>${x.s==='Pending'?`<button class="btn sm" data-a="${i}">Approve</button> <button class="btn sm danger" data-r="${i}">Reject</button>`:''}</td></tr>`).join('');
}
function userTable(){
  $('utab').innerHTML='<tr><th>Name</th><th>Role</th><th></th></tr>'+users.map((u,i)=>`<tr><td>${u[0]}</td><td><span class="tag ${u[1]==='Teacher'?'lav':'info'}">${u[1]}</span></td><td><button class="btn sm danger" data-d="${i}">Deactivate</button></td></tr>`).join('');
}

function drawQR(){
  const c=$('qr').getContext('2d'),n=21,s=10;tick++;
  c.fillStyle='#fff';c.fillRect(0,0,210,210);c.fillStyle='#27332F';
  let r=tick*9301+49297;
  const rnd=()=>{r=(r*9301+49297)%233280;return r/233280};
  const fin=(x,y)=>{c.fillRect(x*s,y*s,7*s,7*s);c.fillStyle='#fff';c.fillRect((x+1)*s,(y+1)*s,5*s,5*s);c.fillStyle='#27332F';c.fillRect((x+2)*s,(y+2)*s,3*s,3*s)};
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const corner=(x<8&&y<8)||(x>12&&y<8)||(x<8&&y>12);
    if(!corner&&rnd()>.5)c.fillRect(x*s,y*s,s,s);
  }
  c.fillStyle='#fff';c.fillRect(0,0,80,80);c.fillRect(130,0,80,80);c.fillRect(0,130,80,80);c.fillStyle='#27332F';
  fin(0,0);fin(14,0);fin(0,14);
}
function startSession(){
  $('qrbox').style.display='block';let t=30;drawQR();$('cd').textContent=t;
  clearInterval(timer);clearInterval(sim);
  timer=setInterval(()=>{t--;if(t<=0){t=30;drawQR()}$('cd').textContent=t},1000);
  live.forEach(x=>x.s='Waiting');let i=0;
  sim=setInterval(()=>{if(i<live.length-1){live[i].s=i===3?'Late':'Present';i++;if(location.hash==='#live')liveTable()}else clearInterval(sim)},2500);
  toast('Session started. Students can scan now.');
}
function endSession(){
  clearInterval(timer);clearInterval(sim);timer=null;
  live.forEach(x=>{if(x.s==='Waiting')x.s='Absent'});
  rec=live.map(x=>({...x}));toast('Session saved to records.');go('records');
}

document.addEventListener('click',e=>{
  const d=e.target.dataset;if(!d)return;
  if(d.m!==undefined){live[d.m].s='Present';audit.unshift(['Manual mark: '+live[d.m].n,'Dr. Khan']);liveTable();toast('Marked present.')}
  if(d.e!==undefined){const o=['Present','Late','Absent'];rec[d.e].s=o[(o.indexOf(rec[d.e].s)+1)%3];audit.unshift(['Record edited: '+rec[d.e].n,'Dr. Khan']);recTable();toast('Status updated.')}
  if(d.a!==undefined){leaves[d.a].s='Approved';leaveTable();toast('Leave approved.')}
  if(d.r!==undefined){leaves[d.r].s='Rejected';leaveTable();toast('Leave rejected.')}
  if(d.d!==undefined){users.splice(d.d,1);userTable();toast('User deactivated.')}
});

$('go').onclick=()=>{
  const em=$('em').value.trim(),pw=$('pw').value;
  if(!em.includes('@')){$('lerr').textContent='Enter a valid email, for example name@university.edu.';return}
  if(pw.length<4){$('lerr').textContent='Enter your password (at least 4 characters).';return}
  $('lerr').textContent='';role=$('role').value;sessionStorage.setItem('role',role);
  go(role==='admin'?'a-dash':'t-dash');
};
$('send').onclick=()=>{if(!$('fe').value.includes('@')){$('ferr').textContent='Enter the email you registered with.';return}$('ferr').textContent='';toast('Reset link sent. Check your inbox.');go('login')};
$('cs').oninput=courseList;$('rf').onchange=recTable;
$('sstart').onclick=startSession;$('send2').onclick=endSession;$('lend').onclick=endSession;
$('uadd').onclick=()=>{const n=$('un').value.trim();if(!n){$('uerr').textContent='Enter the person\'s full name.';return}$('uerr').textContent='';users.unshift([n,$('ur').value]);audit.unshift(['User added: '+n,'Admin']);$('un').value='';userTable();toast('User added.')};
$('psave').onclick=()=>{const v=+$('minp').value;if(v<0||v>100||isNaN(v)){$('perr').textContent='Enter a percentage from 0 to 100.';return}$('perr').textContent='';audit.unshift(['Policy set to '+v+'%','Admin']);toast('Policy saved.');route()};
$('csv').onclick=()=>{const t='Student,Status\n'+rec.map(x=>x.n+','+x.s).join('\n');const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([t],{type:'text/csv'}));a.download='attendance.csv';a.click();toast('CSV downloaded.')};
$('pdf').onclick=()=>toast('PDF export is simulated in this prototype.');
$('ssave').onclick=()=>{document.body.classList.toggle('big',$('ts').value==='big');document.body.classList.toggle('hc',$('hc').value==='hc');toast('Settings saved.')};
$('out').onclick=()=>{sessionStorage.removeItem('role');role=null;go('login')};
window.onhashchange=route;route();
