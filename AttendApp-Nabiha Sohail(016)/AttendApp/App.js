import React, { useEffect, useState } from 'react';
import { View, SafeAreaView, TouchableOpacity, BackHandler, Platform, StatusBar as RNStatusBar } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { api } from './src/api';
import { Ctx, C, Txt } from './src/ui';
import { SCREENS } from './src/screens';

const TABS = [['Home', '🏠'], ['Courses', '📚'], ['Scan', '📷'], ['Leave', '📝'], ['Profile', '👤']];

export default function App() {
  const [stack, setStack] = useState([{ n: 'Welcome', p: {} }]);
  const [user, setUser] = useState(null), [sum, setSum] = useState(null), [set, setSet] = useState({ big: false, hc: false });
  const go = (n, p = {}) => setStack(s => [...s, { n, p }]);
  const back = () => setStack(s => (s.length > 1 ? s.slice(0, -1) : s));
  const reset = (n, p = {}) => setStack([{ n, p }]);
  const replace = (n, p = {}) => setStack(s => [...s.slice(0, -1), { n, p }]);
  const load = async () => { const r = await api('me/summary'); if (r.data) setSum(r.data); return r; };

  useEffect(() => {
    const h = BackHandler.addEventListener('hardwareBackPress', () => { if (stack.length > 1) { back(); return true; } return false; });
    return () => h.remove();
  }, [stack.length]);

  const cur = stack[stack.length - 1], Scr = SCREENS[cur.n], showTabs = TABS.some(t => t[0] === cur.n);
  const ctx = { user, setUser, sum, load, set, setSet, go, back, reset, replace, tab: n => reset(n) };
  return (
    <Ctx.Provider value={ctx}>
      <SafeAreaView style={{ flex: 1, backgroundColor: C.bg, paddingTop: Platform.OS === 'android' ? RNStatusBar.currentHeight : 0 }}>
        <StatusBar style="dark" />
        <View style={{ flex: 1 }}><Scr key={stack.length + cur.n} {...cur.p} /></View>
        {showTabs && (
          <View style={{ flexDirection: 'row', backgroundColor: '#fff', borderTopWidth: 1, borderColor: C.line, paddingVertical: 6 }}>
            {TABS.map(([n, ic]) => (
              <TouchableOpacity key={n} accessibilityRole="tab" accessibilityLabel={n} onPress={() => reset(n)} style={{ flex: 1, alignItems: 'center', paddingVertical: 4 }}>
                <Txt s={n === 'Scan' ? 26 : 20}>{ic}</Txt>
                <Txt s={11} b={cur.n === n} c={cur.n === n ? C.priD : C.mute}>{n}</Txt>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </SafeAreaView>
    </Ctx.Provider>
  );
}
