const express=require('express'),QRCode=require('qrcode'),crypto=require('crypto'),db=require('./db');
const app=express();app.use(express.json());app.use(express.static(__dirname+'/public'));
app.use((q,s,n)=>{s.set({'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'Content-Type,Authorization','Access-Control-Allow-Methods':'GET,POST,PUT,DELETE'});q.method==='OPTIONS'?s.sendStatus(204):n()});
const sess=new Map(),minPct=()=>+db.prepare("SELECT value FROM settings WHERE key='min_pct'").get().value;
const log=(a,w)=>db.prepare('INSERT INTO audit_log(action,actor) VALUES(?,?)').run(a,w);
const nm=id=>db.prepare('SELECT name FROM users WHERE id=?').get(id).name;
const auth=(q,s,n)=>{const u=sess.get((q.headers.authorization||'').replace('Bearer ',''));if(!u)return s.status(401).json({error:'Please log in again.'});q.u=u;n()};
const only=(...r)=>(q,s,n)=>r.includes(q.u.role)?n():s.status(403).json({error:'Not allowed for your role.'});
const scope=u=>u.role==='admin'?'':' AND c.teacher_id='+u.id;
const PCT="SELECT a.student_id sid,u.name student,c.code,ROUND(100.0*SUM(a.status!='Absent')/COUNT(*)) pct FROM attendance a JOIN sessions s ON s.id=a.session_id JOIN courses c ON c.id=s.course_id JOIN users u ON u.id=a.student_id WHERE s.status='closed'";
const GRP=' GROUP BY a.student_id,c.id',avg=r=>r.length?Math.round(r.reduce((a,x)=>a+x.pct,0)/r.length):0;
const roster=id=>db.prepare("SELECT u.id sid,u.name,u.reg_no,COALESCE(a.status,'Waiting') status FROM sessions s JOIN enrollments e ON e.course_id=s.course_id JOIN users u ON u.id=e.student_id LEFT JOIN attendance a ON a.session_id=s.id AND a.student_id=u.id WHERE s.id=? ORDER BY u.name").all(id);

app.post('/api/login',(q,s)=>{const{email,password,role}=q.body,u=db.prepare('SELECT * FROM users WHERE email=? AND role=? AND active=1').get(email,role);
 if(!u||!db.verify(password,u.password))return s.status(401).json({error:'Email, password or role is incorrect.'});
 const t=crypto.randomUUID(),user={id:u.id,name:u.name,role:u.role};sess.set(t,user);s.json({token:t,user})});

app.get('/api/dashboard',auth,only('teacher'),(q,s)=>{const rows=db.prepare(PCT+scope(q.u)+GRP).all();
 s.json({avg:avg(rows),below:rows.filter(r=>r.pct<minPct()).length,
 courses:db.prepare('SELECT COUNT(*) n FROM courses c WHERE 1=1'+scope(q.u)).get().n,
 pending:db.prepare("SELECT COUNT(*) n FROM leave_requests l JOIN courses c ON c.id=l.course_id WHERE l.status='Pending'"+scope(q.u)).get().n})});
app.get('/api/courses',auth,(q,s)=>s.json(db.prepare('SELECT c.id,c.code,c.name,c.schedule,(SELECT name FROM users WHERE id=c.teacher_id) teacher,(SELECT COUNT(*) FROM enrollments e WHERE e.course_id=c.id) students FROM courses c WHERE 1=1'+scope(q.u)).all()));
app.get('/api/courses/:id/students',auth,(q,s)=>s.json(db.prepare('SELECT u.id,u.name,u.reg_no FROM enrollments e JOIN users u ON u.id=e.student_id WHERE e.course_id=? ORDER BY u.name').all(q.params.id)));
app.get('/api/courses/:id/sessions',auth,(q,s)=>s.json(db.prepare("SELECT s.id,s.session_date date,SUM(a.status!='Absent') present,SUM(a.status='Absent') absent FROM sessions s LEFT JOIN attendance a ON a.session_id=s.id WHERE s.course_id=? AND s.status='closed' GROUP BY s.id ORDER BY s.id DESC LIMIT 5").all(q.params.id)));

app.post('/api/sessions',auth,only('teacher'),(q,s)=>{const{course_id,window_min}=q.body;
 if(!db.prepare('SELECT 1 FROM courses WHERE id=? AND teacher_id=?').get(course_id,q.u.id))return s.status(403).json({error:'That is not your course.'});
 const r=db.prepare("INSERT INTO sessions(course_id,session_date,token,window_min,started_at) VALUES(?,?,?,?,datetime('now'))").run(course_id,new Date().toISOString().slice(0,10),crypto.randomBytes(8).toString('hex'),window_min||15);
 s.json({id:r.lastInsertRowid})});
app.get('/api/sessions/open',auth,only('teacher'),(q,s)=>s.json(db.prepare("SELECT s.id,c.code course FROM sessions s JOIN courses c ON c.id=s.course_id WHERE s.status='open'"+scope(q.u)+' ORDER BY s.id DESC LIMIT 1').get()||null));
app.get('/api/sessions/:id/attendance',auth,(q,s)=>s.json(roster(q.params.id)));
app.post('/api/sessions/:id/checkin',auth,(q,s)=>{const{student_id,status,manual}=q.body;
 db.prepare("INSERT INTO attendance(session_id,student_id,status,marked_by) VALUES(?,?,?,?) ON CONFLICT(session_id,student_id) DO UPDATE SET status=excluded.status,marked_by=excluded.marked_by").run(q.params.id,student_id,status||'Present',manual?'teacher':'qr');
 if(manual)log('Manual mark: '+nm(student_id),q.u.name);s.json({ok:1})});
app.post('/api/sessions/:id/close',auth,only('teacher'),(q,s)=>{
 db.prepare("INSERT OR IGNORE INTO attendance(session_id,student_id,status,marked_by) SELECT ?,e.student_id,'Absent','system' FROM sessions s JOIN enrollments e ON e.course_id=s.course_id WHERE s.id=?").run(q.params.id,q.params.id);
 db.prepare("UPDATE sessions SET status='closed',closed_at=datetime('now') WHERE id=?").run(q.params.id);s.json({ok:1})});

app.get('/api/records/latest',auth,only('teacher'),(q,s)=>{const x=db.prepare("SELECT s.id,s.session_date date,c.code FROM sessions s JOIN courses c ON c.id=s.course_id WHERE s.status='closed'"+scope(q.u)+' ORDER BY s.closed_at DESC,s.id DESC LIMIT 1').get();
 s.json(x?{session:x,rows:roster(x.id)}:{session:null,rows:[]})});
app.put('/api/attendance',auth,only('teacher'),(q,s)=>{const{session_id,student_id,status}=q.body;
 db.prepare("UPDATE attendance SET status=?,marked_by='teacher' WHERE session_id=? AND student_id=?").run(status,session_id,student_id);log('Record edited: '+nm(student_id),q.u.name);s.json({ok:1})});
app.get('/api/reports',auth,(q,s)=>{const all=db.prepare(PCT+scope(q.u)+GRP).all();
 const weekly=db.prepare("SELECT s.session_date date,ROUND(100.0*SUM(a.status!='Absent')/COUNT(*)) pct FROM sessions s JOIN attendance a ON a.session_id=s.id JOIN courses c ON c.id=s.course_id WHERE s.status='closed'"+scope(q.u)+' GROUP BY s.session_date ORDER BY s.session_date DESC LIMIT 4').all().reverse();
 s.json({weekly,all,below:all.filter(r=>r.pct<minPct()).sort((a,b)=>a.pct-b.pct)})});
app.get('/api/leave',auth,only('teacher'),(q,s)=>s.json(db.prepare('SELECT l.id,u.name,c.code,l.reason,l.leave_date date,l.status FROM leave_requests l JOIN users u ON u.id=l.student_id JOIN courses c ON c.id=l.course_id WHERE 1=1'+scope(q.u)+' ORDER BY l.id').all()));
app.put('/api/leave/:id',auth,only('teacher'),(q,s)=>{db.prepare('UPDATE leave_requests SET status=? WHERE id=?').run(q.body.status,q.params.id);log('Leave '+q.body.status.toLowerCase()+': request '+q.params.id,q.u.name);s.json({ok:1})});

app.get('/api/admin/stats',auth,only('admin'),(q,s)=>{const n=r=>db.prepare('SELECT COUNT(*) n FROM users WHERE active=1 AND role=?').get(r).n,rows=db.prepare(PCT+GRP).all();
 s.json({students:n('student'),teachers:n('teacher'),avg:avg(rows),below:rows.filter(r=>r.pct<minPct()).length,activity:db.prepare('SELECT action,actor FROM audit_log ORDER BY id DESC LIMIT 5').all()})});
app.get('/api/users',auth,only('admin'),(q,s)=>s.json(db.prepare("SELECT u.id,u.name,u.email,u.role,CASE u.role WHEN 'student' THEN (SELECT group_concat(c.code,', ') FROM enrollments e JOIN courses c ON c.id=e.course_id WHERE e.student_id=u.id) ELSE (SELECT group_concat(code,', ') FROM courses WHERE teacher_id=u.id) END courses FROM users u WHERE u.active=1 AND u.role!='admin' ORDER BY u.id DESC").all()));
app.post('/api/users',auth,only('admin'),(q,s)=>{
 const{name,role,password}=q.body,ids=Array.isArray(q.body.course_ids)?q.body.course_ids.map(Number):[];
 if(!name||!name.trim()||!['student','teacher'].includes(role))return s.status(400).json({error:'Enter a name and choose a role.'});
 if(!password||password.length<6)return s.status(400).json({error:'The password must be at least 6 characters.'});
 let email=(q.body.email||'').trim().toLowerCase();
 if(email){if(!/^\S+@\S+\.\S+$/.test(email))return s.status(400).json({error:'Enter a valid email address.'});
  if(db.prepare('SELECT 1 FROM users WHERE email=?').get(email))return s.status(400).json({error:'That email is already used by another account.'})}
 else email=name.toLowerCase().replace(/[^a-z ]/g,'').trim().replace(/ +/g,'.')+Math.floor(Math.random()*900+100)+(role==='student'?'@student.fjwu.edu.pk':'@fjwu.edu.pk');
 db.transaction(()=>{
  const id=db.prepare('INSERT INTO users(name,email,password,role,reg_no) VALUES(?,?,?,?,?)').run(name.trim(),email,db.hash(password),role,role==='student'?'2026-NEW-'+Date.now()%10000:null).lastInsertRowid;
  ids.forEach(c=>role==='student'?db.prepare('INSERT OR IGNORE INTO enrollments(course_id,student_id) SELECT id,? FROM courses WHERE id=?').run(id,c):db.prepare('UPDATE courses SET teacher_id=? WHERE id=?').run(id,c));
 })();
 log('User added: '+name.trim(),q.u.name);s.json({ok:1,email})});
app.delete('/api/users/:id',auth,only('admin'),(q,s)=>{db.prepare('UPDATE users SET active=0 WHERE id=?').run(q.params.id);log('User deactivated: '+nm(q.params.id),q.u.name);s.json({ok:1})});
app.get('/api/settings',auth,only('admin'),(q,s)=>s.json({...Object.fromEntries(db.prepare('SELECT key,value FROM settings').all().map(x=>[x.key,x.value])),audit:db.prepare('SELECT action,actor FROM audit_log ORDER BY id DESC LIMIT 8').all()}));
app.put('/api/settings',auth,only('admin'),(q,s)=>{const m=+q.body.min_pct,l=+q.body.late_min;if(isNaN(m)||m<0||m>100||isNaN(l)||l<0)return s.status(400).json({error:'Enter a percentage from 0 to 100.'});
 db.prepare('UPDATE settings SET value=? WHERE key=?').run(m,'min_pct');db.prepare('UPDATE settings SET value=? WHERE key=?').run(l,'late_min');log('Policy set to '+m+'%',q.u.name);s.json({ok:1})});

// ---- rotating QR codes (teacher) and scanning (student) ----
const SECRET=crypto.randomBytes(16),slot=()=>Math.floor(Date.now()/30000);
const tok=(id,sl)=>crypto.createHmac('sha256',SECRET).update(id+':'+sl).digest('hex').slice(0,8);
app.get('/api/sessions/:id/qr',auth,only('teacher'),async(q,s)=>{
 const x=db.prepare("SELECT id FROM sessions WHERE id=? AND status='open'").get(q.params.id);if(!x)return s.status(404).json({error:'Session is not open.'});
 const t=tok(x.id,slot());
 s.json({img:await QRCode.toDataURL('ATTENDQR:'+x.id+':'+t,{margin:1,width:240,color:{dark:'#27332F'}}),code:x.id+'-'+t,expires_in:30-Math.floor(Date.now()/1000)%30})});
app.post('/api/scan',auth,only('student'),(q,s)=>{
 const m=String(q.body.payload||'').trim().match(/(\d+)[:-]([a-f0-9]{8})$/i);
 if(!m)return s.status(400).json({error:'That is not an AttendQR code. Point the camera at the code on the screen.'});
 const id=+m[1],t=m[2].toLowerCase(),sl=slot();
 if(t!==tok(id,sl)&&t!==tok(id,sl-1))return s.status(400).json({error:'This code has expired. Scan the code that is showing now.'});
 const x=db.prepare("SELECT s.*,c.code,c.name,(julianday('now')-julianday(COALESCE(s.started_at,datetime('now'))))*1440 mins FROM sessions s JOIN courses c ON c.id=s.course_id WHERE s.id=?").get(id);
 if(!x||x.status!=='open'||x.mins>x.window_min)return s.status(400).json({error:'This session is closed. Ask your teacher for help.'});
 if(!db.prepare('SELECT 1 FROM enrollments WHERE course_id=? AND student_id=?').get(x.course_id,q.u.id))return s.status(403).json({error:'You are not enrolled in '+x.code+'.'});
 const had=db.prepare('SELECT status FROM attendance WHERE session_id=? AND student_id=?').get(id,q.u.id),course=x.code+' '+x.name;
 if(had)return s.json({ok:1,already:1,status:had.status,course});
 const st=x.mins>+db.prepare("SELECT value FROM settings WHERE key='late_min'").get().value?'Late':'Present';
 db.prepare("INSERT INTO attendance(session_id,student_id,status,marked_by) VALUES(?,?,?,'qr')").run(id,q.u.id,st);s.json({ok:1,status:st,course})});

// ---- student app data ----
const ME="SELECT c.id,c.code,c.name,c.schedule,t.name teacher,(SELECT COUNT(*) FROM attendance a JOIN sessions s ON s.id=a.session_id WHERE s.course_id=c.id AND s.status='closed' AND a.student_id=e.student_id) total,(SELECT COUNT(*) FROM attendance a JOIN sessions s ON s.id=a.session_id WHERE s.course_id=c.id AND s.status='closed' AND a.student_id=e.student_id AND a.status!='Absent') attended FROM enrollments e JOIN courses c ON c.id=e.course_id JOIN users t ON t.id=c.teacher_id WHERE e.student_id=? ORDER BY c.code";
app.get('/api/me/summary',auth,only('student'),(q,s)=>{
 const c=db.prepare(ME).all(q.u.id).map(x=>({...x,pct:x.total?Math.round(100*x.attended/x.total):100})),t=c.reduce((a,x)=>a+x.total,0),a=c.reduce((a,x)=>a+x.attended,0);
 s.json({name:q.u.name,min:minPct(),overall:t?Math.round(100*a/t):100,courses:c,profile:db.prepare('SELECT reg_no,email FROM users WHERE id=?').get(q.u.id)})});
app.get('/api/me/courses/:id',auth,only('student'),(q,s)=>s.json(db.prepare("SELECT s.session_date date,a.status FROM sessions s LEFT JOIN attendance a ON a.session_id=s.id AND a.student_id=? WHERE s.course_id=? AND s.status='closed' ORDER BY s.id DESC LIMIT 20").all(q.u.id,q.params.id)));
app.get('/api/me/history',auth,only('student'),(q,s)=>s.json(db.prepare('SELECT c.code,s.session_date date,a.status,a.marked_by FROM attendance a JOIN sessions s ON s.id=a.session_id JOIN courses c ON c.id=s.course_id WHERE a.student_id=? ORDER BY s.id DESC LIMIT 25').all(q.u.id)));
app.get('/api/me/leave',auth,only('student'),(q,s)=>s.json(db.prepare('SELECT l.id,c.code,l.reason,l.leave_date date,l.status FROM leave_requests l JOIN courses c ON c.id=l.course_id WHERE l.student_id=? ORDER BY l.id DESC').all(q.u.id)));
app.post('/api/me/leave',auth,only('student'),(q,s)=>{const{course_id,reason,leave_date}=q.body;
 if(!db.prepare('SELECT 1 FROM enrollments WHERE course_id=? AND student_id=?').get(course_id,q.u.id))return s.status(400).json({error:'Choose one of your courses.'});
 if(!reason||!reason.trim())return s.status(400).json({error:'Write a short reason for your leave.'});
 if(!/^\d{4}-\d{2}-\d{2}$/.test(leave_date||''))return s.status(400).json({error:'Enter the date as YYYY-MM-DD.'});
 db.prepare('INSERT INTO leave_requests(student_id,course_id,reason,leave_date) VALUES(?,?,?,?)').run(q.u.id,course_id,reason.trim(),leave_date);log('Leave requested by '+q.u.name,q.u.name);s.json({ok:1})});

app.use((err,q,s,n)=>{console.error(err);s.status(500).json({error:'Server error: '+err.message})});
app.listen(3000,()=>console.log('Open http://localhost:3000'));
