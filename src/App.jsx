import { useState } from 'react';
import IntroCircus from './components/IntroCircus.jsx';
import Party from './components/Party.jsx';

export default function App() {
  const [entered, setEntered] = useState(false);
  return entered
    ? <Party onReplayIntro={() => { window.scrollTo(0, 0); setEntered(false); }} />
    : <IntroCircus onEnter={() => setEntered(true)} />;
}
