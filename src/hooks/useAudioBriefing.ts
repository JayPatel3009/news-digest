import { useState, useEffect, useCallback, useRef } from 'react';

export interface SpeechVoiceOption {
  /** Name shown in the voice menu. */
  name: string;
  /** Value passed back to Web Speech. */
  voiceURI: string;
}

export interface AudioPlaybackOptions {
  /** Playback rate. 1 is normal speed. */
  rate?: number;
  /** Voice URI from `speechSynthesis.getVoices()`. */
  voiceURI?: string;
}

export interface AudioBriefingState {
  isSupported: boolean;
  isPlaying: boolean;
  isPaused: boolean;
  voices: SpeechVoiceOption[];
  play: (text: string, options?: AudioPlaybackOptions) => void;
  pause: () => void;
  resume: () => void;
  stop: () => void;
}

/**
 * Hook for playing audio briefings using the browser's native Web Speech API.
 * 
 * Provides playback controls (play, pause, resume, stop) and tracks audio state.
 */
export function useAudioBriefing(): AudioBriefingState {
  const isSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;
  const [isPlaying, setIsPlaying] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [voices, setVoices] = useState<SpeechVoiceOption[]>([]);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  useEffect(() => {
    if (!isSupported) {
      return;
    }
    const load = () => {
      setVoices(window.speechSynthesis.getVoices().map((voice) => ({
        name: voice.name,
        voiceURI: voice.voiceURI,
      })));
    };
    load();
    window.speechSynthesis.onvoiceschanged = load;
    return () => {
      window.speechSynthesis.onvoiceschanged = null;
    };
  }, [isSupported]);

  const stop = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsPlaying(false);
    setIsPaused(false);
    utteranceRef.current = null;
  }, []);

  const pause = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.pause();
      setIsPaused(true);
      setIsPlaying(false);
    }
  }, []);

  const resume = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.resume();
      setIsPaused(false);
      setIsPlaying(true);
    }
  }, []);

  const play = useCallback((text: string, options?: AudioPlaybackOptions) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return;
    }

    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = options?.rate ?? 1;
    utterance.pitch = 1.0;
    if (options?.voiceURI) {
      const voice = window.speechSynthesis.getVoices().find((item) => item.voiceURI === options.voiceURI);
      if (voice) {
        utterance.voice = voice;
      }
    }

    utterance.onend = () => {
      setIsPlaying(false);
      setIsPaused(false);
      utteranceRef.current = null;
    };

    utterance.onerror = () => {
      setIsPlaying(false);
      setIsPaused(false);
      utteranceRef.current = null;
    };

    utteranceRef.current = utterance;
    setIsPlaying(true);
    setIsPaused(false);
    window.speechSynthesis.speak(utterance);
  }, []);

  return {
    isSupported,
    isPlaying,
    isPaused,
    voices,
    play,
    pause,
    resume,
    stop,
  };
}
