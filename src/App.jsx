import { useState } from 'react';
import IntroCircus from './components/IntroCircus.jsx';
import Onboarding from './components/Onboarding.jsx';
import Party from './components/Party.jsx';
import { getGuest, saveGuest, useApi } from './lib/api.jsx';

// Flujo: intro 3D → onboarding (si aún no confirma en este teléfono) → invitación
export default function App() {
  const site = useApi('event', { refreshMs: 60000 });
  const [stage, setStage] = useState('intro');
  const [guest, setGuest] = useState(getGuest);

  const updateGuest = (g) => {
    if (g) saveGuest(g);
    setGuest(g);
  };

  if (stage === 'intro') {
    return <IntroCircus onEnter={() => setStage(guest ? 'party' : 'onboarding')} />;
  }
  if (stage === 'onboarding') {
    return (
      <Onboarding
        site={site.data}
        existing={guest}
        onDone={(g) => {
          if (g) updateGuest(g);
          window.scrollTo(0, 0);
          setStage('party');
        }}
      />
    );
  }
  return (
    <Party
      site={site}
      guest={guest}
      onGuestChange={updateGuest}
      onEditRsvp={() => { window.scrollTo(0, 0); setStage('onboarding'); }}
      onReplayIntro={() => { window.scrollTo(0, 0); setStage('intro'); }}
    />
  );
}
