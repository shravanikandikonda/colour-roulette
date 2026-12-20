import { useState, useEffect, useRef } from "react";
import { socket } from "./socket";
import confetti from "canvas-confetti";
import {COLORS, type Color} from './gameLogic'
import { startMusic, stopMusic } from "./music";
import './App.css'
import OnlineGame, {
  type RestoredSession
} from "./OnlineGame";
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
const rulesRef = useRef<HTMLDialogElement>(null);
const [roomCode, setRoomCode] = useState("");
const [inputCode, setInputCode] = useState("");
const [error, setError] = useState("");
const [playerNumber, setPlayerNumber] = useState(0);
const [copyMessage, setCopyMessage] = useState("");
const [notice, setNotice] = useState("");
const [restoredSession, setRestoredSession] =
  useState<RestoredSession | null>(null);
  const [started, setStarted] = useState(false);
useEffect(() => {
  if (!musicOn) {
    stopMusic();
    return;
  }

  function unlockAudio() {
    void startMusic();
  }

  void startMusic();

  window.addEventListener("pointerdown", unlockAudio);
  window.addEventListener("touchend", unlockAudio);
  window.addEventListener("keydown", unlockAudio);

  return () => {
    window.removeEventListener("pointerdown", unlockAudio);
    window.removeEventListener("touchend", unlockAudio);
    window.removeEventListener("keydown", unlockAudio);
    stopMusic();
  };
}, [musicOn]);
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
  sessionStorage.setItem("activeRoom", data.roomCode);
  setRoomCode(data.roomCode);
  setSize(data.size);
  setPlayerNumber(data.playerNumber);
  setError("");
  setMode("online");
  setRestoredSession(null);
}
  function handleError(message: string) {
     console.log("Room error:", message);
    setError(message);
  }
function handleRestore(data: RestoredSession) {
  sessionStorage.setItem("activeRoom", data.roomCode);
  setRoomCode(data.roomCode);
  setPlayerNumber(data.playerNumber);
  setRestoredSession(data);
  setError("");
  setNotice("");

  if (data.status === "waiting") {
    setSize(null);
    setMode("waiting");
  } else {
    setSize(data.size);
    setMode("online");
  }
}

socket.on("session_restored", handleRestore);
  socket.on("room_created", handleCreated);
  socket.on("game_start", handleStart);
  socket.on("room_error", handleError);
  socket.connect();

  return () => {
    socket.off("session_restored", handleRestore);
    socket.off("room_created", handleCreated);
    socket.off("game_start", handleStart);
    socket.off("room_error", handleError);
    socket.disconnect();
  };
}, []);
useEffect(() => {
  const params = new URLSearchParams(
    window.location.search
  );

  const code = params.get("room");

  if (code && /^[A-Z0-9]{6}$/i.test(code)) {
    setInputCode(code.toUpperCase());
    setMode("join");
  }
}, []);
useEffect(() => {
  function resetRoom() {
    sessionStorage.removeItem("activeRoom");

    setMode("home");
    setSize(null);
    setRoomCode("");
    setInputCode("");
    setPlayerNumber(0);
    setError("");
    setCopyMessage("");
setRestoredSession(null);
    window.history.replaceState(
      {},
      "",
      window.location.pathname
    );
  }

  function handleRoomLeft() {
    resetRoom();
    setNotice("");
  }

  function handleOpponentLeft() {
    resetRoom();
    setNotice("Your opponent left the room.");

    setTimeout(() => {
      setNotice("");
    }, 4000);
  }

  socket.on("room_left", handleRoomLeft);
  socket.on("opponent_left", handleOpponentLeft);

  return () => {
    socket.off("room_left", handleRoomLeft);
    socket.off("opponent_left", handleOpponentLeft);
  };
}, []);

function toggleMusic() {
  if (musicOn) {
    stopMusic();
  } else {
    void startMusic();
  }

  setMusicOn(previous => !previous);
}
function startGame() {
  if (musicOn) {
    void startMusic();
  }

  setStarted(true);
}
async function copyRoomCode() {
  try {
    await navigator.clipboard.writeText(roomCode);

    setCopyMessage("Room code copied!");

    setTimeout(() => {
      setCopyMessage("");
    }, 2000);
  } catch {
    setCopyMessage("Couldn't copy. Please copy manually.");
  }
}

async function copyInviteLink() {
  const link = `${window.location.origin}/?room=${roomCode}`;

  try {
    await navigator.clipboard.writeText(link);

    setCopyMessage("Invite link copied!");

    setTimeout(() => {
      setCopyMessage("");
    }, 2000);
  } catch {
    setCopyMessage("Couldn't copy the invite link.");
  }
}
function leaveRoom() {
  const confirmed = window.confirm(
    "Are you sure you want to leave this room?"
  );

  if (confirmed) {
    socket.emit("leave_room");
  }
}
function reconnectGame() {
  setError("");

  if (!socket.connected) {
    socket.connect();
    return;
  }

  socket.emit("resume_game");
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
if (!started && mode !== "online" && mode !== "waiting") {
  return (
    <button
      type="button"
      className="opening-screen"
      onClick={startGame}
    >
      <span className="opening-title">
        Colour Roulette
      </span>

      <span className="opening-candies" aria-hidden="true">
        <span className="intro-candy red" />
        <span className="intro-candy yellow" />
        <span className="intro-candy blue" />
      </span>

      <span className="tap-text">
        Tap to Play
      </span>
    </button>
  );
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
  <button
    className="rules-button"
    onClick={() => rulesRef.current?.showModal()}
  >
    How to Play
  </button>
)}

<dialog ref={rulesRef} className="rules-dialog">
  <h2>How to Play</h2>

  <ol>
    <li>Choose a difficulty and invite a friend.</li>

    <li>Build your secret candy stack in any order.</li>

    <li>Lock your stack when you're ready.</li>

    <li>Take turns guessing a colour in your opponent's stack.</li>

    <li>
      When your opponent guesses correctly, remove candies
      from the bottom up to and including the first matching candy.
    </li>

    <li>If the colour is missing, the guessing player loses their turn.</li>

    <li>Empty your opponent's stack first to win!</li>
  </ol>

  <button
    className="play-again"
    onClick={() => rulesRef.current?.close()}
  >
    Got it!
  </button>
</dialog>
      {(mode === "home" || mode === "join") &&
  sessionStorage.getItem("activeRoom") && (
    <div className="resume-game">
      <p>You have an unfinished game.</p>

      <button
        className="play-again"
        onClick={reconnectGame}
      >
        Reconnect to Game
      </button>
    </div>
  )}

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

    <p>Invite a friend to play.</p>

    <div className="room-code">
      {roomCode}
    </div>

    <div className="invite-actions">
      <button onClick={copyRoomCode}>
        Copy Code
      </button>

      <button onClick={copyInviteLink}>
        Copy Invite Link
      </button>
    </div>

    <p className="copy-message">
      {copyMessage}
    </p>

    <p className="waiting-text">
      Waiting for your opponent...
    </p>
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
{error && (
  <p className="room-error" role="alert">
    {error}
  </p>
)}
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
  restoredSession={restoredSession}
/>
)}
{(mode === "waiting" || mode === "online") && (
  <button
    className="leave-room"
    onClick={leaveRoom}
  >
    Leave Room
  </button>
)}

{notice && mode === "home" && (
  <p className="room-notice">
    {notice}
  </p>
)}
{error && mode !== "join" && (
  <p className="room-error" role="alert">
    {error}
  </p>
)}
    </main>
  );
}