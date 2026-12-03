import { useEffect, useRef, useState } from "react";

const SpeechRecognition =
  typeof window !== "undefined" &&
  (window.SpeechRecognition || window.webkitSpeechRecognition);

export default function useSpeechRecognition({ onText }) {
  const supported = Boolean(SpeechRecognition);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState("");
  const recognitionRef = useRef(null);
  const onTextRef = useRef(onText);

  useEffect(() => {
    onTextRef.current = onText;
  }, [onText]);

  // Start listening. baseText is whatever is already typed in the box.
  const start = (baseText = "") => {
    if (!supported) return;
    setError("");

    const rec = new SpeechRecognition();
    rec.lang = "en-IN";
    rec.continuous = true;
    rec.interimResults = true;

    let finalText = baseText.trim() ? baseText.trim() + " " : "";

    rec.onresult = (event) => {
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const piece = event.results[i][0].transcript;
        if (event.results[i].isFinal) finalText += piece.trim() + " ";
        else interim += piece;
      }
      onTextRef.current(finalText + interim);
    };

    rec.onerror = (e) => {
      if (e.error === "not-allowed") {
        setError("Microphone is blocked. Click the lock icon in the address bar and allow it.");
      } else if (e.error === "network") {
        setError("Voice input needs an internet connection in this browser.");
      } else if (e.error !== "no-speech" && e.error !== "aborted") {
        setError(`Mic error: ${e.error}`);
      }
      setListening(false);
    };

    rec.onend = () => setListening(false);

    recognitionRef.current = rec;
    rec.start();
    setListening(true);
  };

  const stop = () => recognitionRef.current?.stop(); // finishes the last words
  const abort = () => recognitionRef.current?.abort(); // throws away pending words

  // Turn the mic off when you leave the page
  useEffect(() => {
    return () => recognitionRef.current?.abort();
  }, []);

  return { supported, listening, error, start, stop, abort };
}