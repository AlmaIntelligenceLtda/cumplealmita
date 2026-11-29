import { useEffect, useMemo, useState } from 'react';
import IntroCircus from './components/IntroCircus.jsx';
import InvitationCard from './components/InvitationCard.jsx';
import Party from './components/Party.jsx';
import { api, forgetInviteCode, readInviteCode, useApi } from './lib/api.jsx';

// Flujo: intro 3D → tarjeta de invitación personal (si viene con /i/<código>) → fiesta
export default function App() {
  const code = useMemo(readInviteCode, []);
  const site = useApi('event', { refreshMs: 60000 });
  const [stage, setStage] = useState('intro');
  const [invite, setInvite] = useState(null);
  const [inviteError, setInviteError] = useState('');

  useEffect(() => {
    if (!code) return;
    api(`invite?code=${encodeURIComponent(code)}`)
      .then((d) => setInvite(d.invitation))
      .catch((e) => {
        setInviteError(e.message);
        if (e.status === 404) forgetInviteCode();
      });
  }, [code]);

  const goParty = () => {
    window.scrollTo(0, 0);
    setStage('party');
  };

  if (stage === 'intro') {
    return <IntroCircus onEnter={() => setStage(code ? 'card' : 'party')} />;
  }
  if (stage === 'card') {
    return (
      <InvitationCard
        site={site.data}
        invite={invite}
        error={inviteError}
        onUpdated={setInvite}
        onEnterParty={goParty}
      />
    );
  }
  return (
    <Party
      site={site}
      invite={invite}
      onOpenInvite={() => { window.scrollTo(0, 0); setStage('card'); }}
      onReplayIntro={() => { window.scrollTo(0, 0); setStage('intro'); }}
    />
  );
}
