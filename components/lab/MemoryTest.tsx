'use client';
import { useEffect, useRef, useState } from 'react';
import { track } from '@/lib/analytics';
import { WORD_COUNT, WORD_MS, describePattern, pickWords, scoreRecall, summarise } from '@/lib/memory-test';

type Phase = 'intro' | 'showing' | 'recall' | 'results';

export default function MemoryTest() {
  const [phase, setPhase] = useState<Phase>('intro');
  const [words, setWords] = useState<string[]>([]);
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState('');
  const [recalled, setRecalled] = useState<boolean[]>([]);
  const [replaying, setReplaying] = useState(false);
  const recallRef = useRef<HTMLTextAreaElement>(null);

  // Advance through the words, one every WORD_MS, then move on.
  useEffect(() => {
    if (phase !== 'showing' && !replaying) return;
    const t = setTimeout(() => {
      if (index < words.length - 1) {
        setIndex(i => i + 1);
      } else if (replaying) {
        setReplaying(false);
        setPhase('results');
      } else {
        setPhase('recall');
      }
    }, WORD_MS);
    return () => clearTimeout(t);
  }, [phase, replaying, index, words.length]);

  useEffect(() => {
    if (phase === 'recall') recallRef.current?.focus();
  }, [phase]);

  const start = () => {
    setWords(pickWords());
    setIndex(0);
    setAnswer('');
    setPhase('showing');
    track('lab_memory_test_start');
  };

  const submit = () => {
    setRecalled(scoreRecall(words, answer));
    setPhase('results');
    track('lab_memory_test_complete');
  };

  const replay = () => {
    setIndex(0);
    setReplaying(true);
    track('lab_memory_test_replay');
  };

  const summary = summarise(recalled);
  const showingWords = phase === 'showing' || replaying;

  return (
    <div className="lab-card" aria-live="polite">
      {phase === 'intro' && (
        <div className="mt-center">
          <h2 className="lab-card__title">Memory Test</h2>
          <p className="lab-card__text">
            You&apos;ll see {WORD_COUNT} words, one at a time. Each appears for about {WORD_MS / 1000} seconds.
            Try to remember as many as you can.
          </p>
          <button type="button" className="btn btn--primary" onClick={start}>Show the Words</button>
        </div>
      )}

      {showingWords && (
        <div className="mt-center">
          <p className="mt-word" key={index}>{words[index]}</p>
          <div className="mt-dots" aria-hidden="true">
            {words.map((_, i) => <span key={i} className={i <= index ? 'on' : undefined} />)}
          </div>
          <p className="mt-count">{index + 1} of {words.length}</p>
        </div>
      )}

      {phase === 'recall' && !replaying && (
        <form className="mt-recall" onSubmit={e => { e.preventDefault(); submit(); }}>
          <h2 className="lab-card__title">What do you remember?</h2>
          <p className="lab-card__text">
            Type every word you can recall, in any order. Separate them with spaces, commas or new lines.
          </p>
          <textarea
            ref={recallRef}
            className="mt-input"
            rows={5}
            value={answer}
            onChange={e => setAnswer(e.target.value)}
            aria-label="Words you remember"
            placeholder="bridge, candle, ..."
          />
          <button type="submit" className="btn btn--primary">See my result</button>
        </form>
      )}

      {phase === 'results' && !replaying && (
        <div className="mt-results">
          <h2 className="mt-score">You recalled <span>{summary.total}</span> of {words.length}</h2>

          <ul className="mt-chips" aria-label="Words in the order shown">
            {words.map((w, i) => (
              <li key={w} className={recalled[i] ? 'hit' : 'miss'}>
                <span className="mt-chips__n">{i + 1}</span> {w}
                <span className="sr-only">{recalled[i] ? ' (recalled)' : ' (missed)'}</span>
              </li>
            ))}
          </ul>

          <figure className="mt-chart">
            <figcaption>Serial position: your recall pattern</figcaption>
            <div className="mt-bars" role="img" aria-label={`Recall by position. ${describePattern(summary)}`}>
              {recalled.map((hit, i) => (
                <div key={i} className="mt-bar">
                  <span className={`mt-bar__fill${hit ? ' hit' : ''}`} />
                  <span className="mt-bar__n">{i + 1}</span>
                </div>
              ))}
            </div>
            <div className="mt-scale" aria-hidden="true">
              <span className="mt-scale__bar" />
              <span>Most likely</span><span>Least likely</span><span>Most likely</span>
            </div>
          </figure>

          <div className="mt-insight">
            <p className="mt-insight__you">{describePattern(summary)}</p>
            <p>
              The words you remember cluster at the <strong>beginning</strong> and <strong>end</strong> of
              the list. The middle gets lost. This is the <strong>primacy-recency effect</strong>, and LLMs
              show the same bias.
            </p>
            <p>
              Instructions at the start and end of a context window get followed. The middle gets buried.
              That is why more context does not always mean better results. &quot;Lost in the Middle&quot;
              (Liu et al., 2023) found accuracy drops of 30%+ when key facts land in the centre of long
              contexts.
            </p>
            <p className="mt-insight__tip">
              <strong>Try this:</strong> put your key instruction at the start of a prompt and repeat it
              at the end. Keep reference material in the middle.
            </p>
          </div>

          <div className="mt-actions">
            <button type="button" className="btn btn--primary" onClick={start}>Try again with new words</button>
            <button type="button" className="mt-replay" onClick={replay}>Replay words (defeats the exercise)</button>
          </div>
        </div>
      )}
    </div>
  );
}
