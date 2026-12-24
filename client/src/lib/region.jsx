import { createContext, useContext, useState } from 'react';
const Ctx = createContext({ region: '', setRegion: () => {} });
export const useRegion = () => useContext(Ctx);

export function RegionProvider({ children }) {
  const [region, setR] = useState(() => { try { return localStorage.getItem('kp-region') || ''; } catch { return ''; } });
  const setRegion = (c) => { setR(c); try { localStorage.setItem('kp-region', c); } catch { /* storage blocked */ } };
  return <Ctx.Provider value={{ region, setRegion }}>{children}</Ctx.Provider>;
}
