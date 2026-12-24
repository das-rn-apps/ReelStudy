import { useEffect, useState } from 'react';
import NetInfo, { NetInfoState } from '@react-native-community/netinfo';

function computeIsOffline(state: NetInfoState): boolean {
  if (state.isConnected === false) return true;
  if (state.isInternetReachable === false) return true;
  return false;
}

export function useNetworkStatus(): { isOffline: boolean } {
  const [isOffline, setIsOffline] = useState(false);

  useEffect(() => {
    let active = true;

    NetInfo.fetch()
      .then((state) => {
        if (active) setIsOffline(computeIsOffline(state));
      })
      .catch(() => {
        // Do not show a false offline warning if NetInfo fetch fails
      });

    const unsubscribe = NetInfo.addEventListener((state) => {
      if (active) setIsOffline(computeIsOffline(state));
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  return { isOffline };
}
