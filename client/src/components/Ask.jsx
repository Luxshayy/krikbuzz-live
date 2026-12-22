import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/auth.jsx';
import { api } from '../services/api.js';

const IDEAS = ['Who is the top scorer?', 'Who has the most wickets?', 'What happened last ball?', 'How big is this partnership?', 'Which was the most expensive over?'];
const Recognition = window.SpeechRecognition ?? window.webkitSpeechRecognition;

function speak(text) {
  if (!window.speechSynthesis) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'en-IN';
  speechSynthesis.speak(u);
}

export function Ask({ match }) {
  const { user, askToLogin } = useAuth();
  const [thread, setThread] = useState([]);
  const [question, setQuestion] = useState('');
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [micError, setMicError] = useState('');
  const mic = useRef(null);
  useEffect(() => () => { mic.current?.abort(); window.speechSynthesis?.cancel(); }, []);

  async function ask(q, aloud = false) {
    const text = q.trim();
    if (!text || busy) return;
    if (!user) { askToLogin('Create an account to ask the match.'); return; }
    setBusy(true);
    setQuestion('');
    const id = Date.now();
    setThread((t) => [{ id, q: text }, ...t].slice(0, 20));
    let patch;
    try {
      patch = await api(`/matches/${match.id}/ask`, { method: 'POST', body: { question: text } });
      if (aloud) speak(patch.answer);
    } catch (e) { patch = { error: e.message }; }
    setThread((t) => t.map((x) => (x.id === id ? { ...x, ...patch } : x)));
    setBusy(false);
  }

  function listen() {
    if (listening) { mic.current.stop(); return; }
    if (!user) { askToLogin('Create an account to ask the match.'); return; }
    setMicError('');
    const r = new Recognition();
    mic.current = r;
    r.lang = 'en-IN';
    r.interimResults = true;
    r.onresult = (e) => {
      const said = [...e.results].map((x) => x[0].transcript).join('');
      setQuestion(said);
      if (e.results[e.results.length - 1].isFinal) ask(said, true);
    };
    r.onerror = (e) => e.error !== 'aborted' && setMicError(e.error === 'not-allowed' ? 'Allow the microphone in your browser to ask by voice.' : "Didn't catch that. Try again, or type it.");
    r.onend = () => setListening(false);
    r.start();
    setListening(true);
  }

  return (
    <section className="ask" aria-labelledby="ask-title">
      <h2 id="ask-title">Ask the match</h2>
      <p className="muted">Answers come from this match's stored balls. If the data doesn't say, neither will we.</p>
      <form onSubmit={(e) => { e.preventDefault(); ask(question); }}>
        <label className="sr" htmlFor="ask-text">Your question</label>
        <input id="ask-text" value={question} maxLength={300} onChange={(e) => setQuestion(e.target.value)} placeholder={listening ? 'Listening…' : 'Who is the top scorer?'} autoComplete="off" />
        {Recognition && (
          <button type="button" className={`mic${listening ? ' on' : ''}`} aria-pressed={listening} aria-label="Ask by voice" onClick={listen}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>
          </button>
        )}
        <button className="primary" disabled={busy}>Ask</button>
      </form>
      {micError && <p className="error" role="alert">{micError}</p>}
      <div className="ideas" role="group" aria-label="Suggested questions">{IDEAS.map((q) => <button type="button" key={q} disabled={busy} onClick={() => ask(q)}>{q}</button>)}</div>
      <ol className="answers" aria-live="polite">
        {thread.map((x) => (
          <li key={x.id}>
            <p className="q">{x.q}</p>
            {x.answer ? (
              <div className={x.answered ? 'a' : 'a refused'}>
                <p>{x.answer}</p>
                {window.speechSynthesis && <button type="button" className="quiet" onClick={() => speak(x.answer)}>Read aloud</button>}
              </div>
            ) : x.error ? <p className="error">{x.error}</p> : <p className="muted">Checking the scorebook…</p>}
          </li>
        ))}
      </ol>
    </section>
  );
}
