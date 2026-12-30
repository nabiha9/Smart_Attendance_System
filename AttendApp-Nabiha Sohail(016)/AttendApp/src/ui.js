import React, { createContext, useContext, useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, ActivityIndicator } from 'react-native';
import { api } from './api';

export const Ctx = createContext();
export const useApp = () => useContext(Ctx);
export const C = { bg: '#F5F6F3', card: '#FFFFFF', ink: '#27332F', mute: '#5F6D68', line: '#E1E6E2', pri: '#4F7F70', priD: '#3F6A5C', blue: '#4C7E96', lav: '#7A6FA8' };
const TAG = { Present: ['#E3EEE9', '#2F5A4D'], Late: ['#F5ECD8', '#7D5F1E'], Absent: ['#F4E1E1', '#8F4444'], Pending: ['#F5ECD8', '#7D5F1E'], Approved: ['#E3EEE9', '#2F5A4D'], Rejected: ['#F4E1E1', '#8F4444'], Info: ['#E1EBF3', '#3A5F80'], Lav: ['#E9E7F3', '#554E80'] };
const BTN = { pri: [C.pri, '#fff'], info: ['#E1EBF3', '#3A5F80'], warn: ['#F5ECD8', '#7D5F1E'], danger: ['#F4E1E1', '#8F4444'], ghost: ['#fff', C.ink], light: ['#fff', C.priD] };

// Text that respects the "large text" and "high contrast" settings
export function Txt({ s = 15, b, c, style, ...p }) {
  const { set } = useApp();
  return <Text {...p} style={[{ fontSize: s * (set.big ? 1.25 : 1), color: set.hc ? '#000' : c || C.ink, fontWeight: b ? '700' : '400' }, style]} />;
}
export function Btn({ t, onPress, v = 'pri', style, disabled }) {
  const [bg, fg] = BTN[v];
  return (
    <TouchableOpacity accessibilityRole="button" accessibilityLabel={t} disabled={disabled} onPress={onPress} activeOpacity={0.8}
      style={[{ backgroundColor: bg, paddingVertical: 14, paddingHorizontal: 18, borderRadius: 12, alignItems: 'center', opacity: disabled ? 0.5 : 1, borderWidth: v === 'ghost' ? 1 : 0, borderColor: C.line }, style]}>
      <Txt b c={fg}>{t}</Txt>
    </TouchableOpacity>
  );
}
export const Card = ({ children, style, onPress }) => {
  const S = [{ backgroundColor: C.card, borderRadius: 14, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: C.line }, style];
  return onPress ? <TouchableOpacity activeOpacity={0.85} onPress={onPress} style={S}>{children}</TouchableOpacity> : <View style={S}>{children}</View>;
};
export const Tag = ({ t, k }) => {
  const [bg, fg] = TAG[k || t] || TAG.Info;
  return <View style={{ backgroundColor: bg, paddingHorizontal: 10, paddingVertical: 3, borderRadius: 99, alignSelf: 'flex-start' }}><Txt s={12} b c={fg}>{t}</Txt></View>;
};
export const Bar = ({ pct, min }) => (
  <View style={{ height: 10, borderRadius: 5, backgroundColor: '#E3EEE9', marginTop: 8 }}>
    <View style={{ width: `${Math.min(pct, 100)}%`, height: 10, borderRadius: 5, backgroundColor: pct < min ? '#C47A7A' : C.pri }} />
  </View>
);
export function Header({ title, sub, back = true }) {
  const { back: goBack } = useApp();
  return (
    <View style={{ backgroundColor: C.priD, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 18, borderBottomLeftRadius: 20, borderBottomRightRadius: 20 }}>
      {back && <TouchableOpacity accessibilityLabel="Go back" onPress={goBack} style={{ paddingVertical: 4, alignSelf: 'flex-start' }}><Txt c="#fff" b>{'‹ Back'}</Txt></TouchableOpacity>}
      <Txt s={22} b c="#fff" style={{ marginTop: 2 }}>{title}</Txt>
      {sub ? <Txt s={13} c="#DCEBE4">{sub}</Txt> : null}
    </View>
  );
}
export function useLoad(path, deps = []) {
  const [d, setD] = useState(null), [e, setE] = useState('');
  useEffect(() => { let m = true; setD(null); setE(''); api(path).then(r => { if (m) r.error ? setE(r.error) : setD(r.data); }); return () => { m = false; }; }, deps);
  return [d, e];
}
export const Load = ({ d, e, children }) => e ? <Card><Txt c="#8F4444">{e}</Txt></Card> : d ? children(d) : <ActivityIndicator color={C.pri} style={{ marginTop: 40 }} />;
