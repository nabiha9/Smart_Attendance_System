import React, { useEffect, useRef, useState } from 'react';
import { View, TextInput, ScrollView, Switch, TouchableOpacity } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { api, setToken, BASE } from './api';
import { useApp, C, Txt, Btn, Card, Tag, Bar, Header, useLoad, Load } from './ui';

const Body = ({ children }) => <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 30 }}>{children}</ScrollView>;
const Input = p => <TextInput placeholderTextColor="#8A9691" {...p} style={[{ borderWidth: 1, borderColor: '#C5CEC9', borderRadius: 10, padding: 12, fontSize: 16, backgroundColor: '#fff', color: C.ink, marginTop: 6 }, p.style]} />;
const Err = ({ t }) => (t ? <Txt s={13} c="#8F4444" style={{ marginTop: 6 }} accessibilityLiveRegion="polite">{t}</Txt> : null);
const today = () => new Date().toISOString().slice(0, 10);

/* 1. Welcome / onboarding */
export function Welcome() {
  const { go } = useApp(); const [i, setI] = useState(0);
  const P = [['Scan to check in', 'Point your camera at the QR code your teacher shows in class.', C.pri], ['Track your attendance', 'See your percentage for every course and get a warning before it drops too low.', C.blue], ['Request leave', 'Send a leave request to your teacher from your phone.', C.lav]];
  const [t, d, col] = P[i];
  return (
    <View style={{ flex: 1, backgroundColor: col, padding: 24, justifyContent: 'space-between' }}>
      <View style={{ marginTop: 40 }}>
        <Txt c="#DCEBE4" b>Fatima Jinnah Women University</Txt>
        <Txt s={30} b c="#fff" style={{ marginTop: 4 }}>AttendQR</Txt>
      </View>
      <View>
        <Txt s={26} b c="#fff">{t}</Txt>
        <Txt s={17} c="#F1F6F3" style={{ marginTop: 10, lineHeight: 25 }}>{d}</Txt>
        <View style={{ flexDirection: 'row', marginTop: 20 }}>{P.map((_, k) => <View key={k} style={{ width: k === i ? 26 : 9, height: 9, borderRadius: 5, backgroundColor: '#fff', opacity: k === i ? 1 : 0.5, marginRight: 6 }} />)}</View>
      </View>
      <View>
        <Btn v="light" t={i < 2 ? 'Next' : 'Get started'} onPress={() => (i < 2 ? setI(i + 1) : go('Login'))} />
        {i < 2 && <TouchableOpacity onPress={() => go('Login')} style={{ padding: 14, alignItems: 'center' }}><Txt c="#fff" b>Skip</Txt></TouchableOpacity>}
      </View>
    </View>
  );
}

/* 2. Login */
export function Login() {
  const { setUser, reset, load } = useApp();
  const [email, setEmail] = useState(''), [pw, setPw] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const submit = async () => {
    if (!email.includes('@')) return setErr('Enter a valid email, for example name@student.fjwu.edu.pk.');
    if (pw.length < 4) return setErr('Enter your password (at least 4 characters).');
    setErr(''); setBusy(true);
    const r = await api('login', 'POST', { email: email.trim(), password: pw, role: 'student' });
    if (r.error) { setBusy(false); return setErr(r.error); }
    setToken(r.data.token); setUser(r.data.user); await load(); setBusy(false); reset('Home');
  };
  return (
    <View style={{ flex: 1 }}>
      <Header title="Log in" sub="Student account" back={false} />
      <Body>
        <Txt b style={{ marginTop: 8 }}>Email</Txt><Input value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" placeholder="name@student.fjwu.edu.pk" />
        <Txt b style={{ marginTop: 14 }}>Password</Txt><Input value={pw} onChangeText={setPw} secureTextEntry placeholder="Your password" />
        <Err t={err} />
        <Btn t={busy ? 'Logging in...' : 'Log in'} onPress={submit} disabled={busy} style={{ marginTop: 18 }} />
        <Card style={{ marginTop: 20, backgroundColor: '#E1EBF3' }}><Txt s={13} c="#3A5F80">Demo: aisha.noor@student.fjwu.edu.pk, password: password123{'\n'}Server: {BASE}</Txt></Card>
      </Body>
    </View>
  );
}

/* 3. Home */
export function Home() {
  const { sum, load, go, tab, user } = useApp();
  useEffect(() => { load(); }, []);
  if (!sum) return <View style={{ flex: 1 }}><Header title={`Hello, ${user.name.split(' ')[0]}`} back={false} /><Load d={null} e="">{() => null}</Load></View>;
  const low = sum.overall < sum.min;
  return (
    <View style={{ flex: 1 }}>
      <Header title={`Hello, ${sum.name.split(' ')[0]}`} sub="Here is your attendance" back={false} />
      <Body>
        <Card style={{ backgroundColor: low ? '#F4E1E1' : '#E3EEE9', alignItems: 'center' }}>
          <Txt s={44} b c={low ? '#8F4444' : '#2F5A4D'}>{sum.overall}%</Txt>
          <Txt c={low ? '#8F4444' : '#2F5A4D'}>Overall attendance (minimum {sum.min}%)</Txt>
        </Card>
        <Btn t="Scan QR to check in" onPress={() => tab('Scan')} style={{ marginBottom: 14 }} />
        <Txt s={17} b style={{ marginBottom: 8 }}>Your courses</Txt>
        {sum.courses.map(c => (
          <Card key={c.id} onPress={() => go('CourseDetail', { c })}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Txt b>{c.code}</Txt><Tag t={`${c.pct}%`} k={c.pct < sum.min ? 'Absent' : 'Present'} /></View>
            <Txt c={C.mute}>{c.name}</Txt><Bar pct={c.pct} min={sum.min} />
          </Card>
        ))}
        <View style={{ flexDirection: 'row' }}>
          <Btn v="info" t="History" onPress={() => go('History')} style={{ flex: 1, marginRight: 8 }} />
          <Btn v="warn" t="Alerts" onPress={() => go('Alerts')} style={{ flex: 1 }} />
        </View>
      </Body>
    </View>
  );
}

/* 4. Courses */
export function Courses() {
  const { sum, load, go } = useApp();
  useEffect(() => { load(); }, []);
  return (
    <View style={{ flex: 1 }}>
      <Header title="My courses" sub="Tap a course for details" back={false} />
      <Body>{sum ? sum.courses.map(c => (
        <Card key={c.id} onPress={() => go('CourseDetail', { c })}>
          <Tag t={c.code} k="Lav" /><Txt s={17} b style={{ marginTop: 8 }}>{c.name}</Txt>
          <Txt c={C.mute}>{c.teacher}</Txt><Txt c={C.mute} s={13}>{c.schedule}</Txt>
          <Bar pct={c.pct} min={sum.min} /><Txt s={13} c={C.mute} style={{ marginTop: 4 }}>{c.attended} of {c.total} classes attended ({c.pct}%)</Txt>
        </Card>
      )) : <Load d={null} e="">{() => null}</Load>}</Body>
    </View>
  );
}

/* 5. Course detail */
export function CourseDetail({ c }) {
  const { go, sum } = useApp(); const [d, e] = useLoad(`me/courses/${c.id}`, [c.id]);
  const min = sum ? sum.min : 75;
  return (
    <View style={{ flex: 1 }}>
      <Header title={c.code} sub={c.name} />
      <Body>
        <Card><Txt s={34} b c={c.pct < min ? '#8F4444' : '#2F5A4D'}>{c.pct}%</Txt><Txt c={C.mute}>{c.attended} of {c.total} classes attended</Txt><Bar pct={c.pct} min={min} />
          {c.pct < min && <Txt s={13} c="#8F4444" style={{ marginTop: 8 }}>Below the {min}% minimum. Try not to miss the next classes.</Txt>}</Card>
        <Txt s={17} b style={{ marginBottom: 8 }}>Recent classes</Txt>
        <Load d={d} e={e}>{list => list.map((x, i) => <Card key={i} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 12 }}><Txt>{x.date}</Txt><Tag t={x.status || 'Absent'} /></Card>)}</Load>
        <Btn v="warn" t="Request leave for this course" onPress={() => go('LeaveNew', { course: c })} style={{ marginTop: 6 }} />
      </Body>
    </View>
  );
}

/* 6. Scan (camera + manual code fallback) */
export function Scan() {
  const { replace, load } = useApp(); const [perm, ask] = useCameraPermissions();
  const [code, setCode] = useState(''), [busy, setBusy] = useState(false); const lock = useRef(false);
  const send = async p => {
    if (lock.current) return; lock.current = true; setBusy(true);
    const r = await api('scan', 'POST', { payload: p });
    if (!r.error) load();
    replace('ScanResult', r.error ? { error: r.error } : r.data);
  };
  return (
    <View style={{ flex: 1 }}>
      <Header title="Scan to check in" sub="Point the camera at the QR code on the screen" back={false} />
      <Body>
        {perm && perm.granted ? (
          <View style={{ height: 300, borderRadius: 16, overflow: 'hidden', borderWidth: 3, borderColor: C.pri }}>
            <CameraView style={{ flex: 1 }} facing="back" barcodeScannerSettings={{ barcodeTypes: ['qr'] }} onBarcodeScanned={({ data }) => send(data)} />
          </View>
        ) : (
          <Card><Txt b>Camera access is needed to scan</Txt><Txt c={C.mute} style={{ marginVertical: 8 }}>You can also type the code below if you cannot use the camera.</Txt><Btn v="info" t="Allow camera" onPress={ask} /></Card>
        )}
        <Txt s={13} c={C.mute} style={{ textAlign: 'center', marginTop: 8 }}>{busy ? 'Checking your code...' : 'Hold steady. It scans automatically.'}</Txt>
        <Card style={{ marginTop: 16 }}>
          <Txt b>Cannot scan? Enter the manual code</Txt>
          <Input value={code} onChangeText={setCode} autoCapitalize="none" placeholder="For example 25-a1b2c3d4" />
          <Btn t="Submit code" onPress={() => send(code)} disabled={!code.trim() || busy} style={{ marginTop: 10 }} />
        </Card>
      </Body>
    </View>
  );
}

/* 7. Scan result */
export function ScanResult({ ok, status, already, course, error }) {
  const { tab, go } = useApp(); const good = !error;
  const col = !good ? '#8F4444' : status === 'Late' ? '#7D5F1E' : '#2F5A4D', bg = !good ? '#F4E1E1' : status === 'Late' ? '#F5ECD8' : '#E3EEE9';
  return (
    <View style={{ flex: 1, backgroundColor: bg, padding: 24, justifyContent: 'center', alignItems: 'center' }}>
      <View style={{ width: 96, height: 96, borderRadius: 48, backgroundColor: col, alignItems: 'center', justifyContent: 'center' }}><Txt s={48} b c="#fff">{good ? '✓' : '✕'}</Txt></View>
      <Txt s={24} b c={col} style={{ marginTop: 18, textAlign: 'center' }}>{!good ? 'Could not mark attendance' : already ? 'Already marked' : status === 'Late' ? 'Marked as late' : 'Attendance marked'}</Txt>
      <Txt s={16} c={col} style={{ marginTop: 8, textAlign: 'center' }}>{good ? `${course}\nStatus: ${status}` : error}</Txt>
      <View style={{ width: '100%', marginTop: 30 }}>
        <Btn t={good ? 'Back to home' : 'Try again'} onPress={() => tab(good ? 'Home' : 'Scan')} />
        {good ? <Btn v="ghost" t="View history" onPress={() => go('History')} style={{ marginTop: 10 }} /> : <Btn v="ghost" t="Back to home" onPress={() => tab('Home')} style={{ marginTop: 10 }} />}
      </View>
    </View>
  );
}

/* 8. History */
export function History() {
  const [d, e] = useLoad('me/history');
  return (
    <View style={{ flex: 1 }}>
      <Header title="Attendance history" sub="Your last 25 records" />
      <Body><Load d={d} e={e}>{list => list.map((x, i) => (
        <Card key={i} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 12 }}>
          <View><Txt b>{x.code}</Txt><Txt s={13} c={C.mute}>{x.date}, {x.marked_by === 'qr' ? 'scanned' : x.marked_by === 'teacher' ? 'by teacher' : 'auto'}</Txt></View>
          <Tag t={x.status} />
        </Card>))}</Load></Body>
    </View>
  );
}

/* 9. Leave requests */
export function Leave() {
  const { go } = useApp(); const [d, e] = useLoad('me/leave');
  return (
    <View style={{ flex: 1 }}>
      <Header title="Leave requests" sub="Your requests and their status" back={false} />
      <Body>
        <Btn t="New leave request" onPress={() => go('LeaveNew')} style={{ marginBottom: 14 }} />
        <Load d={d} e={e}>{list => list.length ? list.map(x => (
          <Card key={x.id}><View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Txt b>{x.code}</Txt><Tag t={x.status} /></View>
            <Txt c={C.mute} style={{ marginTop: 4 }}>{x.reason}</Txt><Txt s={13} c={C.mute}>For {x.date}</Txt></Card>
        )) : <Card><Txt c={C.mute}>You have not sent any leave requests yet.</Txt></Card>}</Load>
      </Body>
    </View>
  );
}

/* 10. New leave request */
export function LeaveNew({ course }) {
  const { sum, replace } = useApp();
  const [cid, setCid] = useState(course ? course.id : null), [reason, setReason] = useState(''), [date, setDate] = useState(today()), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const submit = async () => {
    if (!cid) return setErr('Choose a course first.');
    if (!reason.trim()) return setErr('Write a short reason for your leave.');
    setErr(''); setBusy(true);
    const r = await api('me/leave', 'POST', { course_id: cid, reason, leave_date: date });
    setBusy(false);
    if (r.error) return setErr(r.error);
    replace('Leave');
  };
  return (
    <View style={{ flex: 1 }}>
      <Header title="New leave request" sub="Your teacher will approve or reject it" />
      <Body>
        <Txt b>Course</Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 6 }}>
          {(sum ? sum.courses : []).map(c => <TouchableOpacity key={c.id} onPress={() => setCid(c.id)} accessibilityLabel={`Course ${c.code}`} style={{ paddingVertical: 8, paddingHorizontal: 14, borderRadius: 99, marginRight: 8, marginBottom: 8, backgroundColor: cid === c.id ? C.pri : '#fff', borderWidth: 1, borderColor: C.line }}><Txt b c={cid === c.id ? '#fff' : C.ink}>{c.code}</Txt></TouchableOpacity>)}
        </View>
        <Txt b style={{ marginTop: 10 }}>Date of leave (YYYY-MM-DD)</Txt><Input value={date} onChangeText={setDate} placeholder="2026-12-30" />
        <Txt b style={{ marginTop: 14 }}>Reason</Txt><Input value={reason} onChangeText={setReason} placeholder="For example: doctor appointment" multiline style={{ minHeight: 80, textAlignVertical: 'top' }} />
        <Err t={err} />
        <Btn t={busy ? 'Sending...' : 'Send request'} onPress={submit} disabled={busy} style={{ marginTop: 18 }} />
      </Body>
    </View>
  );
}

/* 11. Alerts */
export function Alerts() {
  const { sum } = useApp(); const [d, e] = useLoad('me/leave');
  const low = sum ? sum.courses.filter(c => c.pct < sum.min) : [];
  const done = d ? d.filter(x => x.status !== 'Pending') : [];
  return (
    <View style={{ flex: 1 }}>
      <Header title="Alerts" sub="Warnings and updates" />
      <Body>
        {low.map(c => <Card key={c.id} style={{ backgroundColor: '#F4E1E1' }}><Tag t="Low attendance" k="Absent" /><Txt style={{ marginTop: 6 }}>{c.code} is at {c.pct}%, below the {sum.min}% minimum. Attend the next classes to recover.</Txt></Card>)}
        {done.map(x => <Card key={x.id} style={{ backgroundColor: x.status === 'Approved' ? '#E3EEE9' : '#F4E1E1' }}><Tag t={`Leave ${x.status.toLowerCase()}`} k={x.status} /><Txt style={{ marginTop: 6 }}>Your leave for {x.code} on {x.date} was {x.status.toLowerCase()}.</Txt></Card>)}
        {sum && d && !low.length && !done.length && <Card><Txt c={C.mute}>No alerts. You are on track.</Txt></Card>}
        {e ? <Err t={e} /> : null}
      </Body>
    </View>
  );
}

/* 12. Profile */
export function Profile() {
  const { sum, go, reset, setUser } = useApp();
  const logout = () => { setToken(null); setUser(null); reset('Login'); };
  return (
    <View style={{ flex: 1 }}>
      <Header title="Profile" back={false} />
      <Body>
        <Card><Txt s={20} b>{sum ? sum.name : ''}</Txt>{sum && <><Txt c={C.mute} style={{ marginTop: 4 }}>Reg. no. {sum.profile.reg_no}</Txt><Txt c={C.mute}>{sum.profile.email}</Txt></>}<View style={{ marginTop: 8 }}><Tag t="Student" k="Info" /></View></Card>
        <Btn v="info" t="Attendance history" onPress={() => go('History')} style={{ marginBottom: 10 }} />
        <Btn v="warn" t="Alerts" onPress={() => go('Alerts')} style={{ marginBottom: 10 }} />
        <Btn v="ghost" t="Settings" onPress={() => go('Settings')} style={{ marginBottom: 10 }} />
        <Btn v="danger" t="Log out" onPress={logout} />
      </Body>
    </View>
  );
}

/* 13. Settings (accessibility) */
export function Settings() {
  const { set, setSet } = useApp();
  const Row = ({ label, hint, k }) => (
    <Card style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <View style={{ flex: 1, paddingRight: 12 }}><Txt b>{label}</Txt><Txt s={13} c={C.mute}>{hint}</Txt></View>
      <Switch accessibilityLabel={label} value={set[k]} onValueChange={v => setSet({ ...set, [k]: v })} trackColor={{ true: C.pri }} />
    </Card>
  );
  return (
    <View style={{ flex: 1 }}>
      <Header title="Settings" sub="Make the app easier to read" />
      <Body>
        <Row label="Large text" hint="Increases the text size across the app" k="big" />
        <Row label="High contrast" hint="Uses pure black text for easier reading" k="hc" />
        <Card><Txt b>About</Txt><Txt c={C.mute} s={13}>FJWU AttendQR for students. Built for an HCI course project.</Txt></Card>
      </Body>
    </View>
  );
}

export const SCREENS = { Welcome, Login, Home, Courses, CourseDetail, Scan, ScanResult, History, Leave, LeaveNew, Alerts, Profile, Settings };
