import { useCallback, useEffect, useRef, useState } from 'react';

const getRecognition = () => window.SpeechRecognition || window.webkitSpeechRecognition;

const ERRORS = {
  'not-allowed': 'Microphone access is blocked. Allow it from the icon in the address bar.',
  'service-not-allowed': 'Voice typing is not allowed in this browser.',
  'audio-capture': 'No microphone was found.',
  network: 'Voice typing needs an internet connection.',
  'language-not-supported': 'Voice typing does not support your browser language.',
};

/**
 * Speech-to-text using the browser's Web Speech API (Chrome and Edge).
 * onText receives each finished phrase; `interim` holds the words still being recognised.
 */
export default function useSpeechRecognition({ onText, onError }) {
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState('');
  const recognition = useRef(null);
  const wanted = useRef(false);
  const callbacks = useRef({ onText, onError });
  useEffect(() => { callbacks.current = { onText, onError }; });

  const stop = useCallback(() => {
    wanted.current = false;
    recognition.current?.stop();
    setListening(false);
    setInterim('');
  }, []);

  const start = useCallback(() => {
    const Recognition = getRecognition();
    if (!Recognition || wanted.current) return;
    recognition.current?.abort(); // a session that is still winding down would block the new one

    const session = new Recognition();
    session.lang = navigator.language || 'en-US';
    session.continuous = true;
    session.interimResults = true;

    session.onresult = (e) => {
      let pending = '';
      for (let i = e.resultIndex; i < e.results.length; i += 1) {
        const { transcript } = e.results[i][0];
        if (e.results[i].isFinal) callbacks.current.onText(transcript.trim());
        else pending += transcript;
      }
      if (wanted.current) setInterim(pending);
    };
    session.onerror = (e) => {
      if (e.error === 'no-speech' || e.error === 'aborted') return;
      callbacks.current.onError(ERRORS[e.error] || 'Voice typing stopped unexpectedly.');
      wanted.current = false;
    };
    // The browser ends a session after a pause, so carry on until the user presses stop.
    session.onend = () => {
      if (recognition.current !== session) return;
      if (wanted.current) {
        session.start();
        return;
      }
      setListening(false);
      setInterim('');
    };

    recognition.current = session;
    wanted.current = true;
    session.start();
    setListening(true);
  }, []);

  useEffect(() => () => {
    wanted.current = false;
    recognition.current?.abort();
  }, []);

  return { supported: Boolean(getRecognition()), listening, interim, start, stop };
}
