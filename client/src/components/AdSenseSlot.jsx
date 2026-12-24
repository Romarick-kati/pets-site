import { useEffect, useRef } from 'react';

// AdSense requires an approved publisher account AND an ad-unit slot ID.
// The component stays completely absent until both values are configured.
export default function AdSenseSlot({ slot, label = 'Advertisement' }) {
  const ref = useRef(null);
  const client = import.meta.env.VITE_GOOGLE_ADSENSE_CLIENT_ID;
  const slotId = slot || import.meta.env.VITE_GOOGLE_ADSENSE_SLOT_HOME;

  useEffect(() => {
    if (!client || !/^ca-pub-[0-9]+$/.test(client) || !slotId || !ref.current) return;
    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch (error) {
      // Ad blockers and unapproved accounts can prevent ad delivery.
    }
  }, [client, slotId]);

  if (!client || !/^ca-pub-[0-9]+$/.test(client) || !slotId) return null;
  return (
    <aside className="ad-placement" aria-label={label}>
      <small>{label}</small>
      <ins ref={ref} className="adsbygoogle" style={{ display: 'block', minHeight: 90 }}
        data-ad-client={client} data-ad-slot={slotId} data-ad-format="auto" data-full-width-responsive="true" />
    </aside>
  );
}
