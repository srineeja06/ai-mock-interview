import { useCallback, useEffect, useRef, useState } from "react";

const SR =
  typeof window !== "undefined" &&
  (window.SpeechRecognition || window.webkitSpeechRecognition);

export default function useSpeechRecognition({ onText, onSilence, silenceMs = 4000 }) {
  const supported = Boolean(SR);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState("");

  const recRef = useRef(null);
  const wantRef = useRef(false); // do we WANT the mic on? (Chrome may stop on its own)
  const baseRef = useRef(""); // text already committed
  const timerRef = useRef(null);
  const firstAtRef = useRef(0); // when the first words of this answer arrived
  const lastAtRef = useRef(0); // when the latest words arrived
  const cbRef = useRef({ onText, onSilence });

  // Always call the latest versions of the callbacks
  useEffect(() => {
    cbRef.current = { onText, onSilence };
  });

  const clearTimer = useCallback(() => {
    clearTimeout(timerRef.current);
    timerRef.current = null;
  }, []);

  // Stop listening but still deliver the last words
  const stop = useCallback(() => {
    wantRef.current = false;
    clearTimer();
    try {
      recRef.current?.stop();
    } catch {
      /* not running */
    }
  }, [clearTimer]);

  // Stop immediately and throw away pending words
  const abort = useCallback(() => {
    wantRef.current = false;
    clearTimer();
    try {
      recRef.current?.abort();
    } catch {
      /* not running */
    }
    recRef.current = null;
    setListening(false);
  }, [clearTimer]);

  const begin = useCallback(() => {
    const rec = new SR();
    rec.lang = "en-IN";
    rec.continuous = true;
    rec.interimResults = true;

    rec.onresult = (event) => {
      if (recRef.current !== rec) return;

      const now = Date.now();
      if (!firstAtRef.current) firstAtRef.current = now;
      lastAtRef.current = now;

      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const piece = event.results[i][0].transcript;
        if (event.results[i].isFinal) baseRef.current += piece.trim() + " ";
        else interim += piece;
      }
      const full = (baseRef.current + interim).trim();
      cbRef.current.onText(full);

      // Every time we hear something, restart the silence countdown
      clearTimer();
      if (wantRef.current && full) {
        timerRef.current = setTimeout(() => {
          stop();
          cbRef.current.onSilence?.();
        }, silenceMs);
      }
    };

    rec.onerror = (e) => {
      if (recRef.current !== rec) return;
      if (e.error === "not-allowed" || e.error === "service-not-allowed") {
        wantRef.current = false;
        setError(
          "Microphone is blocked. Click the lock icon in the address bar, allow the microphone, then refresh."
        );
      } else if (e.error === "network") {
        wantRef.current = false;
        setError("Voice input needs an internet connection in this browser. You can still type.");
      } else if (e.error === "audio-capture") {
        wantRef.current = false;
        setError("No microphone found. Check that one is connected, or type your answer.");
      }
      // "no-speech" and "aborted" are normal; onend handles them
    };

    rec.onend = () => {
      if (recRef.current !== rec) return;
      if (wantRef.current) {
        // Chrome stops after a while on its own, so keep going
        setTimeout(() => {
          if (wantRef.current && recRef.current === rec) {
            try {
              begin();
            } catch {
              setListening(false);
            }
          }
        }, 250);
      } else {
        setListening(false);
      }
    };

    recRef.current = rec;
    rec.start();
  }, [clearTimer, stop, silenceMs]);

  // baseText = whatever is already in the answer box
  const start = useCallback(
    (baseText = "") => {
      if (!SR || wantRef.current) return;
      setError("");
      baseRef.current = baseText.trim() ? baseText.trim() + " " : "";
      if (!baseText.trim()) {
        // A fresh answer: reset the speaking timer
        firstAtRef.current = 0;
        lastAtRef.current = 0;
      }
      wantRef.current = true;
      setListening(true);
      try {
        begin();
      } catch {
        wantRef.current = false;
        setListening(false);
      }
    },
    [begin]
  );

  const getTiming = useCallback(
    () => ({ start: firstAtRef.current, end: lastAtRef.current }),
    []
  );

  const resetTiming = useCallback(() => {
    firstAtRef.current = 0;
    lastAtRef.current = 0;
  }, []);

  // Turn the mic off when you leave the page
  useEffect(() => {
    return () => {
      wantRef.current = false;
      clearTimeout(timerRef.current);
      try {
        recRef.current?.abort();
      } catch {
        /* not running */
      }
    };
  }, []);

  return { supported, listening, error, start, stop, abort, getTiming, resetTiming };
}