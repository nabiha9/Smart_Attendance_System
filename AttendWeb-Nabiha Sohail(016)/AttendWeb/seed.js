module.exports=db=>{
const ins=(q,...a)=>db.prepare(q).run(...a).lastInsertRowid,pw=db.hash('password123');
let r=7;const rnd=()=>(r=(r*9301+49297)%233280)/233280;
db.transaction(()=>{
const dep={};['Computer Science','Software Engineering','Data Science'].forEach(n=>dep[n]=ins('INSERT INTO departments(name) VALUES(?)',n));
const cs=dep['Computer Science'];
const U=(n,e,role,reg)=>ins('INSERT INTO users(name,email,password,role,reg_no,dept_id) VALUES(?,?,?,?,?,?)',n,e,pw,role,reg,cs);
U('Registrar Office','admin@fjwu.edu.pk','admin',null);
const T=[['Dr. Ayesha Khan','ayesha.khan'],['Dr. Sana Rehman','sana.rehman'],['Ms. Maryam Tariq','maryam.tariq']].map(([n,e])=>U(n,e+'@fjwu.edu.pk','teacher',null));
const S=['Aisha Noor','Hira Malik','Sara Iqbal','Zainab Ali','Fatima Raza','Mahnoor Shah','Rida Aslam','Iqra Nadeem','Laiba Sheikh','Noor Fatima','Areeba Khan','Sana Javed']
 .map((n,i)=>U(n,n.toLowerCase().replace(' ','.')+'@student.fjwu.edu.pk','student','2023-BSCS-'+String(i+1).padStart(3,'0')));
const C=[['CS-301','Human-Computer Interaction',T[0],'Mon and Thu, 9:00 AM',S],['CS-210','Databases',T[1],'Tue and Fri, 11:30 AM',S.slice(0,8)],
 ['CS-105','Programming Fundamentals',T[2],'Wed, 2:00 PM',S.slice(4)],['CS-220','Software Engineering',T[0],'Tue, 1:00 PM',S.slice(2,10)]];
const P=[.97,.62,.9,.7,.95,.85],cid=[];
C.forEach(([code,name,t,sch,st])=>{
 const c=ins('INSERT INTO courses(code,name,teacher_id,dept_id,schedule) VALUES(?,?,?,?,?)',code,name,t,cs,sch);cid.push(c);
 st.forEach(s=>ins('INSERT INTO enrollments VALUES(?,?)',c,s));
 for(let k=0;k<6;k++){
  const d=new Date(Date.now()-86400000*7*(6-k)).toISOString().slice(0,10);
  const sid=ins("INSERT INTO sessions(course_id,session_date,token,status,closed_at) VALUES(?,?,?,'closed',?)",c,d,'seed',d+' 10:00:00');
  st.forEach(s=>{const x=rnd(),p=P[S.indexOf(s)%6];ins('INSERT INTO attendance(session_id,student_id,status) VALUES(?,?,?)',sid,s,x<p?(rnd()<.12?'Late':'Present'):'Absent')});
 }});
[[S[1],cid[0],'Medical appointment','2026-12-15','Pending'],[S[3],cid[0],'Family event','2026-12-16','Pending'],[S[2],cid[3],'Sports trip','2026-12-10','Approved'],[S[4],cid[1],'Illness','2026-12-12','Pending']]
 .forEach(l=>ins('INSERT INTO leave_requests(student_id,course_id,reason,leave_date,status) VALUES(?,?,?,?,?)',...l));
ins("INSERT INTO settings VALUES('min_pct','75')");ins("INSERT INTO settings VALUES('late_min','10')");
[['Policy set to 75%','Registrar Office'],['Teacher added: Ms. Maryam Tariq','Registrar Office'],['Record edited: Hira Malik','Dr. Ayesha Khan']].forEach(a=>ins('INSERT INTO audit_log(action,actor) VALUES(?,?)',...a));
})();};
