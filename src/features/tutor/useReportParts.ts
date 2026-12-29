// Hook: parti facoltative del resoconto (risposte ai contenuti e nota). La nota del giorno resta sul dispositivo finché non si copia.
import { useMemo, useState } from 'react';
import type { ReportParts } from '../../app/dailyReportText';

const KEY = 'hanzi-studio.notaTutor';

function readNote(day: string): string {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as {
      day?: string;
      text?: string;
    } | null;
    return saved?.day === day && typeof saved.text === 'string' ? saved.text : '';
  } catch {
    return '';
  }
}

export interface PartsState {
  answers: boolean;
  setAnswers: (v: boolean) => void;
  withNote: boolean;
  setWithNote: (v: boolean) => void;
  note: string;
  setNote: (v: string) => void;
  /** Ciò che entra davvero nel resoconto. */
  include: ReportParts;
}

export function useReportParts(date: string): PartsState {
  const [answers, setAnswers] = useState(true);
  const [withNote, setWithNote] = useState(true);
  const [written, setWritten] = useState<{ day: string; text: string } | null>(null);
  const note = written?.day === date ? written.text : readNote(date);
  const include = useMemo(
    () => ({ answers, note: withNote ? note : '' }),
    [answers, withNote, note],
  );
  return {
    answers,
    setAnswers,
    withNote,
    setWithNote,
    note,
    setNote: (text) => {
      setWritten({ day: date, text });
      try {
        localStorage.setItem(KEY, JSON.stringify({ day: date, text }));
      } catch {
        // Senza localStorage la nota vale finché la pagina resta aperta.
      }
    },
    include,
  };
}
