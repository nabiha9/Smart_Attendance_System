import Constants from 'expo-constants';
// The Expo dev server runs on your computer, so its address tells us where the attendance server is.
const host = (Constants.expoConfig?.hostUri || 'localhost:8081').split(':')[0];
export const BASE = `http://${host}:3000/api`;
let token = null;
export const setToken = t => { token = t; };
export async function api(path, method = 'GET', body) {
  try {
    const r = await fetch(`${BASE}/${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const t = await r.text();
    let j;
    try { j = JSON.parse(t); } catch (e) { return { error: `The server answered with an error (${r.status}). Check the server window for details.` }; }
    return r.ok ? { data: j } : { error: j.error || 'Something went wrong. Please try again.' };
  } catch (e) {
    return { error: 'Cannot reach the server. Check that it is running and your phone is on the same Wi-Fi.' };
  }
}
