import { useEffect, useState } from 'react';
import { getApiVersion } from '@dunari/core/api/version';
import { webRelease } from '@dunari/core/lib/version';

export function Release() {
  const [api, setApi] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    getApiVersion().then(
      ({ version }) => alive && setApi(version),
      () => undefined,
    );
    return () => {
      alive = false;
    };
  }, []);

  return <p className="dunari-release">{webRelease(__WEB_VERSION__, api)}</p>;
}
