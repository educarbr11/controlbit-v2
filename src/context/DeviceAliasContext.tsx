import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { DeviceAliases, DeviceAliasStorage } from '../services/deviceAliasStorage';

interface DeviceAliasContextData {
  aliases: DeviceAliases;
  setAlias: (id: string, alias: string) => Promise<void>;
  /** Apelido do dispositivo ou, se não houver, o nome original. */
  displayName: (id: string | undefined, name: string) => string;
}

const DeviceAliasContext = createContext<DeviceAliasContextData>({
  aliases: {},
  setAlias: async () => {},
  displayName: (_id, name) => name,
});

export const DeviceAliasProvider = ({ children }: { children: React.ReactNode }) => {
  const [aliases, setAliases] = useState<DeviceAliases>({});

  useEffect(() => {
    DeviceAliasStorage.getAliases().then(setAliases);
  }, []);

  const setAlias = useCallback(async (id: string, alias: string) => {
    setAliases(await DeviceAliasStorage.setAlias(id, alias));
  }, []);

  const displayName = useCallback(
    (id: string | undefined, name: string) => (id && aliases[id]) || name,
    [aliases],
  );

  const value = useMemo(() => ({ aliases, setAlias, displayName }), [aliases, setAlias, displayName]);

  return <DeviceAliasContext.Provider value={value}>{children}</DeviceAliasContext.Provider>;
};

export const useDeviceAlias = () => useContext(DeviceAliasContext);
