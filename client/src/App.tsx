import { useState, useEffect } from "react";
import confetti from "canvas-confetti";
import {COLORS, type Color} from './gameLogic'
import { startMusic, stopMusic } from "./music";
import './App.css'

const levels = [12, 15, 17]
type Phase = 'pass' | 'build' | 'guess' | 'remove' | 'miss' | 'won'

function Round({size}: {size: number}) {
  const [phase, setPhase] = useState<Phase>('pass')
  const [player, setPlayer] = useState(0)
  const [stacks, setStacks] = useState<Color[][]>([[], []])
  const [target, setTarget] = useState<Color | null>(null)
  const [guesses, setGuesses] = useState([0, 0]);
const [hits, setHits] = useState([0, 0]);
const [startTime, setStartTime] = useState(0);
const [duration, setDuration] = useState(0);
  const stack = stacks[player]
  const other = 1 - player
  const building = phase === 'build'
  const targetIndex =
  target !== null ? stack.lastIndexOf(target) : -1;

  function save(next: Color[]) {
    setStacks(stacks.map((s,i) => i === player ? next : s))
  }

 function pass(color: Color | null) {
  if (color !== null) {
    setGuesses(previous =>
      previous.map((count, i) =>
        i === player ? count + 1 : count
      )
    );
  }

  if (color === null && player === 1) {
    setStartTime(Date.now());
  }

  setTarget(color);
  setPlayer(other);
  setPhase("pass");
}

  function reveal() {
    if (!target) setPhase(stack.length ? 'guess' : 'build')
    else setPhase(stack.includes(target) ? 'remove' : 'miss')
  }
function playPop() {
  const audio = new AudioContext();
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();

  const now = audio.currentTime;

  oscillator.type = "sine";

  oscillator.frequency.setValueAtTime(500, now);

  oscillator.frequency.exponentialRampToValueAtTime(
    140,
    now + 0.3
  );

  gain.gain.setValueAtTime(0.001, now);

  gain.gain.exponentialRampToValueAtTime(
    0.2,
    now + 0.04
  );

  gain.gain.exponentialRampToValueAtTime(
    0.001,
    now + 0.35
  );

  oscillator.connect(gain);
  gain.connect(audio.destination);

  oscillator.start(now);
  oscillator.stop(now + 0.35);

  oscillator.onended = () => {
    void audio.close();
  };
}
  function pop() {
  if (phase !== "remove" || target === null) return;

  const index = stack.lastIndexOf(target);

  if (index === -1) {
    setPhase("miss");
    return;
  }

  const remaining = stack.slice(0, index);

  setHits(previous =>
    previous.map((count, i) =>
      i === other ? count + 1 : count
    )
  );

  playPop();
  save(remaining);

  if (remaining.length === 0) {
    setDuration(
      Math.floor((Date.now() - startTime) / 1000)
    );

    setPhase("won");
  } else {
    setPhase("guess");
  }
}
useEffect(() => {
  if (phase !== "won") return;

  const end = Date.now() + 3000;

  const interval = setInterval(() => {
    if (Date.now() >= end) {
      clearInterval(interval);
      return;
    }

    confetti({
      particleCount: 12,
      spread: 85,
      angle: 90,
      startVelocity: 35,
      gravity: 0.8,
      ticks: 100,
      origin: {
        x: Math.random(),
        y: 0.7,
      },
      colors: [
        "#dc4242",
        "#429dd5",
        "#78a83d",
        "#f7c432",
        "#ef8728",
        "#ad58ac",
      ],
      disableForReducedMotion: true,
    });
  }, 200);

  return () => clearInterval(interval);
}, [phase]);
  if (phase === "won") {
  return (
    <div className="victory">
      <h2>Player {other + 1} Wins!</h2>

      <p>Match complete</p>

      <table className="stats">
        <thead>
          <tr>
            <th>Statistics</th>
            <th>Player 1</th>
            <th>Player 2</th>
          </tr>
        </thead>

        <tbody>
          <tr>
            <td>Total guesses</td>
            <td>{guesses[0]}</td>
            <td>{guesses[1]}</td>
          </tr>

          <tr>
            <td>Successful guesses</td>
            <td>{hits[0]}</td>
            <td>{hits[1]}</td>
          </tr>

          <tr>
            <td>Missed guesses</td>
            <td>{guesses[0] - hits[0]}</td>
            <td>{guesses[1] - hits[1]}</td>
          </tr>

          <tr>
            <td>Candies eliminated</td>
            <td>{size - stacks[1].length}</td>
            <td>{size - stacks[0].length}</td>
          </tr>
        </tbody>
      </table>

      <p className="duration">
        Match duration: {Math.floor(duration / 60)}m{" "}
        {duration % 60}s
      </p>

      <button
        className="play-again"
        onClick={() => {
          setStacks([[], []]);
          setPlayer(0);
          setTarget(null);
          setGuesses([0, 0]);
          setHits([0, 0]);
          setStartTime(0);
          setDuration(0);
          setPhase("pass");
        }}
      >
        Play Again
      </button>
    </div>
  );
}
  if (phase === 'pass') return <>
    <h2>Pass to Player {player + 1}</h2>
    <p>Only Player {player + 1} should look at the screen.</p>
    <button onClick={reveal}>I'm ready</button>
  </>

  return <>
    <h2>Player {player + 1} · {building ? 'Build your stack' : phase === 'guess' ? 'Pick a colour' : 'Opponent picked ' + target}</h2>
    <p>{building ? 'Choose ' + size + ' candies. The last one you place comes off first.' :
      phase === 'guess' ? 'Guess a colour in the other stack.' :
      phase === 'miss' ? 'No match. Keep every candy. Your turn to guess!' :
      'Click the ' + target + ' candy to remove it and everything below it.'}</p>
    <div className="board"><section>
      <strong>Your stack · {stack.length}{building && ' / ' + size}</strong>
      
<div className="row">
  {stack.map((color, i) => (
    <button
      key={i}
      className={`piece ${color}`}
      disabled={phase !== "remove" || i !== targetIndex}
      onClick={pop}
      aria-label={`${color}, position ${i + 1}`}
      title={color}
    />
  ))}
</div>
      <small>Bottom first ↑</small>
    </section><aside>
    {(building || phase === 'guess') && <div className="choices">
      {COLORS.map(color => <button key={color}
        disabled={building && stack.length === size}
        onClick={() => building ? save([...stack,color]) : pass(color)}>
        <span className={'piece ' + color}/>{color}
      </button>)}
    </div>}
    {building && <>
      <button disabled={!stack.length} onClick={() => save(stack.slice(0,-1))}>Undo</button>
      <button disabled={stack.length !== size} onClick={() => pass(null)}>Lock stack</button>
    </>}
    {phase === 'miss' && <button onClick={() => setPhase('guess')}>Choose my guess</button>}
    </aside></div>
  </>
}

export default function App() {
  const [size, setSize] = useState<number | null>(null);
  const [musicOn, setMusicOn] = useState(true);

function toggleMusic() {
  if (musicOn) {
    stopMusic();
  } else {
    startMusic();
  }

  setMusicOn(!musicOn);
}


  return (
   <main>
 <button
  className="music-toggle"
  onClick={toggleMusic}
  aria-label="Toggle background music"
  aria-pressed={musicOn}
>
  {musicOn ? "Music on" : "Music off"}
</button>
  <h1>Colour Roulette</h1>

      {size === null ? (
        <>
          <h2>Pick your sweetness!</h2>
          <p>Two players. One sweet victory.</p>

        <div className="levels">
  {levels.map((count, i) => (
    <button
      key={count}
      className="level-option"
    onClick={() => {
  setSize(count);

  if (musicOn) {
    startMusic();
  }
}}
    >
      <span className="level-name">
        {["Easy", "Medium", "Hard"][i]}
      </span>

      <span className="level-count">
        {count} Candies
      </span>
    </button>
  ))}
</div>
        </>
      ) : (
        <>
          <Round size={size} />

          <footer>
            <button
              onClick={() => {
                if (confirm("Clear both stacks and choose a level?")) {
                  setSize(null);
                }
              }}
            >
              Restart / Change Level
            </button>
          </footer>
        </>
      )}
    </main>
  );
}