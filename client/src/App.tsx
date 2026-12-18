import { useState, useEffect } from "react";
import { socket } from "./socket";
import confetti from "canvas-confetti";
import {COLORS, type Color} from './gameLogic'
import { startMusic, stopMusic } from "./music";
import './App.css'
import OnlineGame from "./OnlineGame";
import { playPop } from "./sound";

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
 const [mode, setMode] = useState<
  "home" | "offline" | "create" | "join" | "waiting" | "online"
>("home");

const [roomCode, setRoomCode] = useState("");
const [inputCode, setInputCode] = useState("");
const [error, setError] = useState("");
const [playerNumber, setPlayerNumber] = useState(0);
useEffect(() => {
  function handleCreated(code: string) {
    setRoomCode(code);
    setError("");
    setMode("waiting");
  }
function handleStart(data: {
  roomCode: string;
  size: number;
  playerNumber: number;
}) {
  setRoomCode(data.roomCode);
  setSize(data.size);
  setPlayerNumber(data.playerNumber);
  setError("");
  setMode("online");
}
  function handleError(message: string) {
    setError(message);
  }

  socket.on("room_created", handleCreated);
  socket.on("game_start", handleStart);
  socket.on("room_error", handleError);

  socket.connect();

  return () => {
    socket.off("room_created", handleCreated);
    socket.off("game_start", handleStart);
    socket.off("room_error", handleError);
    socket.disconnect();
  };
}, []);

function toggleMusic() {
  if (musicOn) {
    stopMusic();
  } else {
    startMusic();
  }

  setMusicOn(!musicOn);
}
function createRoom(count: number) {
  setError("");
  socket.emit("create_room", count);
}

function joinRoom() {
  console.log("Join button clicked");
  console.log("Room code:", inputCode);
  console.log("Socket connected:", socket.connected);

  if (!socket.connected) {
    setError("Server is disconnected");
    return;
  }

  if (inputCode.trim().length !== 6) {
    setError("Enter a valid six-character room code");
    return;
  }

  setError("");
  socket.emit("join_room", inputCode);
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

      {mode === "home" && (
        <>
          <h2>Let's play!</h2>
          <p>Choose how you want to play.</p>

          <div className="levels">
            <button
              className="level-option"
              onClick={() => setMode("offline")}
            >
              <span className="level-name">Play Offline</span>
            </button>

            <button
              className="level-option"
              onClick={() => setMode("create")}
            >
              <span className="level-name">Create Room</span>
            </button>

            <button
              className="level-option"
              onClick={() => setMode("join")}
            >
              <span className="level-name">Join Room</span>
            </button>
          </div>
        </>
      )}

      {(mode === "offline" || mode === "create") &&
        size === null && (
          <>
            <h2>Pick your sweetness!</h2>
            <p>Two players. One sweet victory.</p>

            <div className="levels">
              {levels.map((count, i) => (
                <button
                  key={count}
                  className="level-option"
                  onClick={() => {
                    if (musicOn) startMusic();

                    if (mode === "offline") {
                      setSize(count);
                    } else {
                      createRoom(count);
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

            <footer>
              <button
                onClick={() => {
                  setError("");
                  setMode("home");
                }}
              >
                Back
              </button>
            </footer>
          </>
        )}

      {mode === "offline" && size !== null && (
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

      {mode === "waiting" && (
        <>
          <h2>Room Created!</h2>

          <p>Share this code with your friend.</p>

          <div className="room-code">
            {roomCode}
          </div>

          <p>Waiting for another player...</p>
        </>
      )}

      {mode === "join" && (
        <>
          <h2>Join a Room</h2>

          <p>Enter your friend's room code.</p>

          <input
            className="room-input"
            type="text"
            placeholder="ABC123"
            maxLength={6}
            value={inputCode}
            onChange={(e) =>
              setInputCode(e.target.value.toUpperCase())
            }
          />

          <button
            onClick={() => {
              if (musicOn) startMusic();
              joinRoom();
            }}
          >
            Join Room
          </button>

          <footer>
            <button
              onClick={() => {
                setError("");
                setInputCode("");
                setMode("home");
              }}
            >
              Back
            </button>
          </footer>
        </>
      )}

 {mode === "online" && size !== null && (
  <OnlineGame
    size={size}
    playerNumber={playerNumber}
    roomCode={roomCode}
  />
)}
    </main>
  );
}