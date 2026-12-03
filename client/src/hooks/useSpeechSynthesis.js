import { useCallback, useEffect, useRef, useState } from "react";

export default function useSpeechSynthesis() {
  const supported = typeof window !== "undefined" && "speechSynthesis" in window;
  const [speaking, setSpeaking] = useState(false);
  const tokenRef = useRef(0); // lets us ignore callbacks from cancelled speech

  const speak = useCallback(
    (text, onEnd) => {
      if (!supported || !text) {
        onEnd?.();
        return;
      }
      const token = ++tokenRef.current;
      window.speechSynthesis.cancel();

      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = "en-US";
      utterance.rate = 0.95;
      utterance.onstart = () => {
        if (token === tokenRef.current) setSpeaking(true);
      };
      utterance.onend = () => {
        if (token !== tokenRef.current) return;
        setSpeaking(false);
        onEnd?.();
      };
      utterance.onerror = (e) => {
        if (token !== tokenRef.current) return;
        setSpeaking(false);
        if (e.error !== "interrupted" && e.error !== "canceled") onEnd?.();
      };
      window.speechSynthesis.speak(utterance);
    },
    [supported]
  );

  const stop = useCallback(() => {
    tokenRef.current++;
    if (supported) window.speechSynthesis.cancel();
    setSpeaking(false);
  }, [supported]);

  // Stop talking when you leave the page
  useEffect(() => {
    return () => {
      if (supported) window.speechSynthesis.cancel();
    };
  }, [supported]);

  return { supported, speaking, speak, stop };
}