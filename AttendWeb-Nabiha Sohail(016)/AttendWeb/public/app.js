const $=id=>document.getElementById(id);
const PUB=['landing','login','forgot'];
const NAV={teacher:[['t-dash','Dashboard'],['courses','My courses'],['session','Start session'],['live','Live attendance'],['records','Records'],['reports','Reports'],['leave','Leave requests'],['settings','Settings']],
admin:[['a-dash','Overview'],['users','Manage users'],['policies','Policies and audit'],['reports','Reports'],['settings','Settings']]};
let tok=sessionStorage.getItem('tok'),me=JSON.parse(sessionStorage.getItem('me')||'null');
let poll=null,courses=[],cur=null,pre=null,sid=null,rec=null,rep=[],timer=null,sim=null,tick=0;
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const tag=s=>`<span class="tag ${{Present:'ok',Late:'late',Absent:'abs',Waiting:'info'}[s]}">${s}</span>`;
function toast(m){const t=$('toast');t.textContent=m;t.classList.add('on');setTimeout(()=>t.classList.remove('on'),2400)}
function go(h){location.hash='#'+h;if(location.hash==='#'+h)route()}
async function api(p,m='GET',b){
  try{const r=await fetch('/api/'+p,{method:m,headers:{'Content-Type':'application/json',Authorization:'Bearer '+tok},body:b?JSON.stringify(b):undefined});
    const j=await r.json();
    if(r.status===401&&me){logout();toast(j.error);return null}
    if(!r.ok){toast(j.error||'Something went wrong. Please try again.');return null}
    return j}
  catch(e){toast('Cannot reach the server. Start it with: npm start');return null}
}
function logout(){sessionStorage.clear();tok=me=null;clearInterval(timer);clearInterval(sim);timer=null;go('login')}

function route(){
  let id=location.hash.slice(1)||'landing';
  if(!$(id))id='landing';
  if(!PUB.includes(id)&&!me)id='login';
  document.querySelectorAll('.page').forEach(p=>p.classList.toggle('on',p.id===id));
  $('shell').classList.toggle('on',!PUB.includes(id));
  if(me&&!PUB.includes(id))$('nav').innerHTML=NAV[me.role].map(([k,l])=>`<a href="#${k}" class="${k===id||(id==='course'&&k==='courses')?'cur':''}">${l}</a>`).join('');
  ({'t-dash':dash,courses:coursePicker,course:coursePage,session:sessionPage,live:livePage,records:recPage,reports:repPage,leave:leavePage,'a-dash':adminPage,users:usersPage,policies:policyPage}[id]||(()=>{}))();
  window.scrollTo(0,0);
}
async function loadCourses(){if(!courses.length)courses=await api('courses')||[];return courses}

async function dash(){
  $('greet').textContent='Welcome, '+me.name;$('dsub').textContent=new Date().toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
  const d=await api('dashboard');if(!d)return;
  $('d1').textContent=d.avg+'%';$('d2').textContent=d.courses;$('d3').textContent=d.pending;$('d4').textContent=d.below;
  await loadCourses();
  $('dtab').innerHTML=courses.map(c=>`<tr><td>${esc(c.code)} ${esc(c.name)}</td><td>${esc(c.schedule)}</td><td><button class="btn sm" data-st="${c.id}">Start</button> <button class="btn sm info" data-c="${c.id}">View</button></td></tr>`).join('');
}
async function coursePicker(){
  await loadCourses();const q=$('cs').value.toLowerCase();
  const c=courses.filter(x=>(x.code+x.name).toLowerCase().includes(q));
  $('clist').innerHTML=c.length?c.map(x=>`<div class="card"><span class="tag lav">${esc(x.code)}</span><h2 style="margin-top:.5rem">${esc(x.name)}</h2><p class="sub">${x.students} students</p><button class="btn sm info" data-c="${x.id}">View course</button></div>`).join(''):'<p>No courses match. Try a different name or code.</p>';
}
async function coursePage(){
  await loadCourses();const c=courses.find(x=>x.id==cur)||courses[0];if(!c)return;cur=c.id;
  $('ch').textContent=c.code+' '+c.name;$('csub').textContent=c.schedule+', '+c.students+' students';
  const st=await api(`courses/${c.id}/students`)||[];
  $('ctab').innerHTML='<tr><th>Student</th><th>Reg. no.</th></tr>'+st.map(x=>`<tr><td>${esc(x.name)}</td><td>${esc(x.reg_no)}</td></tr>`).join('');
  const ss=await api(`courses/${c.id}/sessions`)||[];
  $('stab').innerHTML=ss.length?ss.map(x=>`<tr><td>${x.date}</td><td><span class="tag ok">${x.present} present</span> <span class="tag abs">${x.absent} absent</span></td></tr>`).join(''):'<tr><td>No sessions yet.</td></tr>';
}

async function drawQR(){const r=await api(`sessions/${sid}/qr`);if(!r)return 30;$('qr').src=r.img;$('mc').textContent=r.code;return r.expires_in}
function showQR(){
  $('qrbox').style.display='block';clearInterval(timer);let t=30;$('cd').textContent=t;
  drawQR().then(e=>{t=e});
  timer=setInterval(()=>{t--;if(t<=0){t=30;drawQR().then(e=>{t=e})}$('cd').textContent=t},1000);
}
async function sessionPage(){
  await loadCourses();
  $('sc').innerHTML=courses.map(c=>`<option value="${c.id}">${esc(c.code)} ${esc(c.name)}</option>`).join('');
  if(pre){$('sc').value=pre;pre=null}
  const o=await api('sessions/open');
  if(o&&!timer){sid=o.id;showQR()}else if(!o){$('qrbox').style.display='none';clearInterval(timer);timer=null}
}
async function startSession(){
  const r=await api('sessions','POST',{course_id:+$('sc').value,window_min:parseInt($('win').value)});if(!r)return;
  sid=r.id;showQR();
  toast('Session started. Students can scan now.');
}
async function livePage(){
  const o=await api('sessions/open');
  if(!o){sid=null;$('ln').textContent='No open session';$('lt').textContent=0;$('lc').textContent=0;$('ltab').innerHTML='<tr><td>No open session. <a href="#session">Start one</a> first.</td></tr>';return}
  sid=o.id;$('ln').textContent=o.course;liveRefresh();clearInterval(poll);poll=setInterval(()=>location.hash==='#live'?liveRefresh():clearInterval(poll),3000);
}
async function liveRefresh(){
  if(!sid)return;const r=await api(`sessions/${sid}/attendance`)||[];
  $('lt').textContent=r.length;$('lc').textContent=r.filter(x=>x.status!=='Waiting').length;
  $('ltab').innerHTML='<tr><th>Student</th><th>Status</th><th>Action</th></tr>'+r.map(x=>`<tr><td>${esc(x.name)}</td><td>${tag(x.status)}</td><td>${x.status==='Waiting'?`<button class="btn sm warn" data-m="${x.sid}">Mark present</button>`:''}</td></tr>`).join('');
}
async function endSession(){
  if(!sid){const o=await api('sessions/open');if(!o){toast('There is no open session to end.');return}sid=o.id}
  clearInterval(timer);clearInterval(sim);timer=null;
  await api(`sessions/${sid}/close`,'POST');sid=null;toast('Session saved to records.');go('records');
}

async function recPage(){
  rec=await api('records/latest');
  if(!rec||!rec.session){$('rh').textContent='No closed sessions yet';$('rtab').innerHTML='';return}
  $('rh').textContent=rec.session.code+', '+rec.session.date;recTable();
}
function recTable(){
  if(!rec||!rec.session)return;const f=$('rf').value;
  $('rtab').innerHTML='<tr><th>Student</th><th>Status</th><th>Correct</th></tr>'+rec.rows.map((x,i)=>f&&x.status!==f?'':`<tr><td>${esc(x.name)}</td><td>${tag(x.status)}</td><td><button class="btn sm ghost" data-e="${i}">Change</button></td></tr>`).join('');
}
async function repPage(){
  const r=await api('reports');if(!r)return;rep=r.all;
  $('wk').innerHTML=r.weekly.length?r.weekly.map(w=>`<p>${w.date}, ${w.pct}%</p><div class="bar"><i style="width:${w.pct}%"></i></div>`).join(''):'<p>No data yet.</p>';
  $('btab').innerHTML=r.below.length?r.below.map(x=>`<tr><td>${esc(x.student)}<br><span class="sub">${esc(x.code)}</span></td><td><span class="tag ${x.pct<65?'abs':'late'}">${x.pct}%</span></td></tr>`).join(''):'<tr><td>No students are below the minimum.</td></tr>';
}
async function leavePage(){
  const l=await api('leave')||[];
  $('vtab').innerHTML='<tr><th>Student</th><th>Reason</th><th>Status</th><th></th></tr>'+l.map(x=>`<tr><td>${esc(x.name)}<br><span class="sub">${esc(x.code)}</span></td><td>${esc(x.reason)}, ${x.date}</td><td><span class="tag ${x.status==='Approved'?'ok':x.status==='Rejected'?'abs':'late'}">${x.status}</span></td><td>${x.status==='Pending'?`<button class="btn sm" data-a="${x.id}">Approve</button> <button class="btn sm danger" data-r="${x.id}">Reject</button>`:''}</td></tr>`).join('');
}
async function adminPage(){
  const a=await api('admin/stats');if(!a)return;
  $('a1').textContent=a.students;$('a2').textContent=a.teachers;$('a3').textContent=a.avg+'%';$('a4').textContent=a.below;
  $('atab2').innerHTML=a.activity.map(x=>`<tr><td>${esc(x.action)}</td><td><span class="tag lav">${esc(x.actor)}</span></td></tr>`).join('');
}
async function usersPage(){
  const [u,cs]=await Promise.all([api('users'),api('courses')]);
  $('ucourses').innerHTML=(cs||[]).map(c=>`<label class="chk"><input type="checkbox" value="${c.id}"> ${esc(c.code)} ${esc(c.name)} <span class="sub">(${esc(c.teacher)})</span></label>`).join('');
  $('utab').innerHTML='<tr><th>Name</th><th>Email</th><th>Role</th><th>Courses</th><th></th></tr>'+(u||[]).map(x=>`<tr><td>${esc(x.name)}</td><td class="sub">${esc(x.email)}</td><td><span class="tag ${x.role==='teacher'?'lav':'info'}">${x.role}</span></td><td class="sub">${esc(x.courses||'None')}</td><td><button class="btn sm danger" data-d="${x.id}">Deactivate</button></td></tr>`).join('');
}
async function policyPage(){
  const s=await api('settings');if(!s)return;
  $('minp').value=s.min_pct;$('latep').value=s.late_min;
  $('atab').innerHTML=s.audit.map(a=>`<tr><td>${esc(a.action)}</td><td><span class="tag lav">${esc(a.actor)}</span></td></tr>`).join('');
}

document.addEventListener('click',async e=>{
  const d=e.target.dataset;if(!d)return;
  if(d.c){cur=d.c;go('course')}
  if(d.st){pre=d.st==='0'?cur:d.st;go('session')}
  if(d.m){await api(`sessions/${sid}/checkin`,'POST',{student_id:+d.m,status:'Present',manual:1});liveRefresh();toast('Marked present.')}
  if(d.e!==undefined){const x=rec.rows[d.e],o=['Present','Late','Absent'],n=o[(o.indexOf(x.status)+1)%3];
    if(await api('attendance','PUT',{session_id:rec.session.id,student_id:x.sid,status:n})){x.status=n;recTable();toast('Status updated.')}}
  if(d.a||d.r){const st=d.a?'Approved':'Rejected';if(await api('leave/'+(d.a||d.r),'PUT',{status:st})){leavePage();toast('Leave '+st.toLowerCase()+'.')}}
  if(d.d&&await api('users/'+d.d,'DELETE')){usersPage();toast('User deactivated.')}
});
$('go').onclick=async()=>{
  const em=$('em').value.trim(),pw=$('pw').value;
  if(!em.includes('@')){$('lerr').textContent='Enter a valid email, for example name@fjwu.edu.pk.';return}
  if(pw.length<4){$('lerr').textContent='Enter your password (at least 4 characters).';return}
  const r=await api('login','POST',{email:em,password:pw,role:$('role').value});
  if(!r){$('lerr').textContent='Email, password or role is incorrect. Check the demo details below.';return}
  $('lerr').textContent='';tok=r.token;me=r.user;courses=[];sessionStorage.setItem('tok',tok);sessionStorage.setItem('me',JSON.stringify(me));
  go(me.role==='admin'?'a-dash':'t-dash');
};
$('send').onclick=()=>{if(!$('fe').value.includes('@')){$('ferr').textContent='Enter the email you registered with.';return}$('ferr').textContent='';toast('Reset link sent. Check your inbox.');go('login')};
$('cs').oninput=coursePicker;$('rf').onchange=recTable;
$('sstart').onclick=startSession;$('send2').onclick=endSession;$('lend').onclick=endSession;
$('ur').onchange=()=>{$('uch').textContent=$('ur').value==='Teacher'?'Courses to teach (replaces the current teacher)':'Enroll in courses'};
$('uadd').onclick=async()=>{
  const n=$('un').value.trim(),p=$('up').value;
  if(!n){$('uerr').textContent="Enter the person's full name.";return}
  if(p.length<6){$('uerr').textContent='Set a password of at least 6 characters.';return}
  $('uerr').textContent='';
  const ids=[...document.querySelectorAll('#ucourses input:checked')].map(i=>+i.value);
  const r=await api('users','POST',{name:n,email:$('ue').value,role:$('ur').value.toLowerCase(),password:p,course_ids:ids});
  if(r){$('un').value=$('ue').value=$('up').value='';usersPage();toast('User added. Login email: '+r.email)}
};
$('psave').onclick=async()=>{const v=+$('minp').value;if(isNaN(v)||v<0||v>100){$('perr').textContent='Enter a percentage from 0 to 100.';return}$('perr').textContent='';
  if(await api('settings','PUT',{min_pct:v,late_min:+$('latep').value})){toast('Policy saved.');policyPage()}};
$('csv').onclick=()=>{const t='Student,Course,Attendance %\n'+rep.map(x=>`${x.student},${x.code},${x.pct}`).join('\n');const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([t],{type:'text/csv'}));a.download='attendance.csv';a.click();toast('CSV downloaded.')};
$('pdf').onclick=()=>toast('PDF export is simulated in this prototype.');
$('ssave').onclick=()=>{document.body.classList.toggle('big',$('ts').value==='big');document.body.classList.toggle('hc',$('hc').value==='hc');toast('Settings saved.')};
$('out').onclick=logout;
window.onhashchange=route;route();

const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}}),{threshold:.12});
document.querySelectorAll('.rv').forEach(el=>io.observe(el));
