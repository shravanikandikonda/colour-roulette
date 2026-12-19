import { useState, useEffect } from "react";
import { COLORS, type Color } from "./gameLogic";
import { socket } from "./socket";
import confetti from "canvas-confetti";
import { playPop } from "./sound";
export type RestoredSession = {
  roomCode: string;
  playerNumber: number;
  size: number;
  stack: Color[];
  locked: boolean;
  turn: number;
  status: string;
  paused: boolean;
  target: Color | null;
};
type OnlineGameProps = {
  size: number;
  playerNumber: number;
  roomCode: string;
  restoredSession: RestoredSession | null;
};
type MatchStats = {
  winner: number;
  guesses: number[];
  hits: number[];
  misses: number[];
  eliminated: number[];
  duration: number;
};
export default function OnlineGame({
  size,
  playerNumber,
  roomCode,
  restoredSession,
}: OnlineGameProps) {

  const [stack, setStack] = useState<Color[]>([]);
  const [locked, setLocked] = useState(false);
  const [pending, setPending] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [turn, setTurn] = useState(0);

  const [target, setTarget] = useState<Color | null>(null);
  const [waiting, setWaiting] = useState(false);
  const [message, setMessage] = useState("");
  const [winner, setWinner] = useState<number | null>(null);
  const [disconnected, setDisconnected] = useState(false);

  const targetIndex =
    target !== null ? stack.lastIndexOf(target) : -1;
    const [stats, setStats] = useState<MatchStats | null>(null);
    const [rematchWaiting, setRematchWaiting] = useState(false);
const [rematchRequested, setRematchRequested] = useState(false);
const [paused, setPaused] = useState(false);
const [countdown, setCountdown] = useState(30);
const [connectionLost, setConnectionLost] = useState(false);
  useEffect(() => {

    function handleLocked() {
      setLocked(true);
      setPending(false);
    }

    function handleStart(data: { turn: number }) {
      setPlaying(true);
      setTurn(data.turn);
      setMessage("");
    }

    function handleError() {
      setPending(false);
      setWaiting(false);
    }

    function handleRemoval(data: { color: Color }) {
      setTarget(data.color);
      setMessage(
        `Opponent guessed ${data.color}. Click the matching candy.`
      );
    }

    function handleWaiting() {
      setWaiting(true);
      setMessage("Waiting for your opponent...");
    }

   function handleStackUpdate(remaining: Color[]) {
  setStack(remaining);
  setTarget(null);
  setPending(false);
  setMessage("");
  playPop();
}

    function handleTurnChange(data: { turn: number }) {
      setTurn(data.turn);
      setWaiting(false);
      setPending(false);
      setTarget(null);
      if (data.turn !== playerNumber) {
        setMessage("");
      }
    }

    function handleMiss(color: Color) {
      setMessage(
        `Opponent guessed ${color}. No matching candy!`
      );
    }

function handleGameOver(data: MatchStats) {
  setWinner(data.winner);
  setStats(data);
  setPlaying(false);
  setWaiting(false);
  setPending(false);
  setTarget(null);
  setMessage("");
}  

    

    socket.on("stack_locked", handleLocked);
    socket.on("start_playing", handleStart);
    socket.on("room_error", handleError);
    socket.on("remove_candies", handleRemoval);
    socket.on("waiting_for_removal", handleWaiting);
    socket.on("stack_updated", handleStackUpdate);
    socket.on("turn_changed", handleTurnChange);
    socket.on("guess_missed", handleMiss);
    socket.on("game_over", handleGameOver);
  

    return () => {
      socket.off("stack_locked", handleLocked);
      socket.off("start_playing", handleStart);
      socket.off("room_error", handleError);
      socket.off("remove_candies", handleRemoval);
      socket.off("waiting_for_removal", handleWaiting);
      socket.off("stack_updated", handleStackUpdate);
      socket.off("turn_changed", handleTurnChange);
      socket.off("guess_missed", handleMiss);
      socket.off("game_over", handleGameOver);

    };
  }, [playerNumber]);
useEffect(() => {
  if (winner !== playerNumber) return;

  const end = Date.now() + 3000;

  const interval = setInterval(() => {
    if (Date.now() >= end) {
      clearInterval(interval);
      return;
    }

    confetti({
      particleCount: 15,
      spread: 90,
      startVelocity: 40,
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
}, [winner, playerNumber]);
useEffect(() => {
  function handleWaiting() {
    setRematchWaiting(true);
    setRematchRequested(false);
  }

  function handleRequest() {
    setRematchRequested(true);
  }

  function handleRestart() {
    setStack([]);
    setLocked(false);
    setPending(false);
    setPlaying(false);
    setTurn(0);
    setTarget(null);
    setWaiting(false);
    setMessage("");
    setWinner(null);
    setStats(null);
    setRematchWaiting(false);
    setRematchRequested(false);
  }

  socket.on("rematch_waiting", handleWaiting);
  socket.on("rematch_requested", handleRequest);
  socket.on("rematch_started", handleRestart);

  return () => {
    socket.off("rematch_waiting", handleWaiting);
    socket.off("rematch_requested", handleRequest);
    socket.off("rematch_started", handleRestart);
  };
}, []);
useEffect(() => {
  let timer: ReturnType<typeof setInterval> | undefined;

  function handlePause(data: { deadline: number }) {
    setPaused(true);

    clearInterval(timer);

    function updateCountdown() {
      const remaining = Math.max(
        0,
        Math.ceil((data.deadline - Date.now()) / 1000)
      );

      setCountdown(remaining);

      if (remaining === 0) {
        clearInterval(timer);
      }
    }

    updateCountdown();

    timer = setInterval(updateCountdown, 1000);
  }

  function handleResume() {
    clearInterval(timer);
    setPaused(false);
    setConnectionLost(false);
    setPending(false);
    setCountdown(30);
  }

  function handleConnectionLost() {
    setConnectionLost(true);
  }

  socket.on("opponent_reconnecting", handlePause);
  socket.on("player_reconnected", handleResume);
  socket.on("disconnect", handleConnectionLost);

  return () => {
    clearInterval(timer);

    socket.off("opponent_reconnecting", handlePause);
    socket.off("player_reconnected", handleResume);
    socket.off("disconnect", handleConnectionLost);
  };
}, []);
useEffect(() => {
  if (!restoredSession) return;

  const data = restoredSession;

  if (data.locked) {
    setStack(data.stack);
  }

  setLocked(data.locked);
  setTurn(data.turn);
  setTarget(data.target);
  setPaused(data.paused);
  setConnectionLost(false);
  setDisconnected(false);
  setPending(false);

  setPlaying(
    data.status === "playing" ||
    data.status === "removing"
  );

  setWaiting(
    data.status === "removing" &&
    data.turn === data.playerNumber
  );

  if (data.target) {
    setMessage(
      `Opponent guessed ${data.target}. Click the matching candy.`
    );
  } else {
    setMessage("");
  }
}, [restoredSession]);
  function addCandy(color: Color) {
    if (stack.length < size && !locked && !pending) {
      setStack([...stack, color]);
    }
  }

  function undoCandy() {
    if (!locked && !pending) {
      setStack(stack.slice(0, -1));
    }
  }

  function lockStack() {
    if (stack.length !== size || locked || pending) return;

    setPending(true);
    socket.emit("lock_stack", stack);
  }

  function guessColor(color: Color) {
    if (
      !playing ||
      turn !== playerNumber ||
      waiting ||
      pending ||
      target !== null
    ) {
      return;
    }

    setPending(true);
    setMessage("");

    socket.emit("guess_color", color);
  }

  function confirmRemoval() {
    if (target === null || pending) return;

    setPending(true);
    socket.emit("confirm_removal");
  }
function returnHome() {
  socket.emit("leave_room");
}
if (winner !== null && stats) {
  return (
    <div className="victory">
      <h2>
        {winner === playerNumber
          ? "You Win!"
          : "Better luck next time!"}
      </h2>

      <p>Player {winner} wins the match!</p>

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
            <td>{stats.guesses[0]}</td>
            <td>{stats.guesses[1]}</td>
          </tr>

          <tr>
            <td>Successful guesses</td>
            <td>{stats.hits[0]}</td>
            <td>{stats.hits[1]}</td>
          </tr>

          <tr>
            <td>Missed guesses</td>
            <td>{stats.misses[0]}</td>
            <td>{stats.misses[1]}</td>
          </tr>

          <tr>
            <td>Candies eliminated</td>
            <td>{stats.eliminated[0]}</td>
            <td>{stats.eliminated[1]}</td>
          </tr>
        </tbody>
      </table>

      <p className="duration">
        Match duration: {Math.floor(stats.duration / 60)}m{" "}
        {stats.duration % 60}s
      </p>

     {disconnected ? (
  <p>Your opponent has left the room.</p>
) : (
  <>
    {rematchRequested && (
      <p>Your opponent wants a rematch!</p>
    )}

    {rematchWaiting ? (
      <p>Waiting for your opponent...</p>
    ) : (
      <button
        className="play-again"
        onClick={() => socket.emit("request_rematch")}
      >
        {rematchRequested ? "Accept Rematch" : "Play Again"}
      </button>
    )}
  </>
)}

<footer>
  <button onClick={returnHome}>
    Back to Home
  </button>
</footer>
    </div>
  );
}
if (paused || connectionLost) {
  return (
    <div className="reconnection">
      <h2>
        {connectionLost
          ? "Connection lost"
          : "Opponent disconnected"}
      </h2>

      <p>
        {connectionLost
          ? "Trying to reconnect..."
          : "Waiting for your opponent..."}
      </p>

      {!connectionLost && (
        <div className="countdown">
          {countdown}s
        </div>
      )}

      <p>Game paused</p>
    </div>
  );
}
  if (disconnected) {
    return (
      <>
        <h2>Connection lost</h2>

        <p>A player disconnected from the game.</p>

        <button onClick={returnHome}>
          Back to Home
        </button>
      </>
    );
  }

  return (
    <>
      <h2>Player {playerNumber}</h2>

      <p>Room: {roomCode}</p>

      {!locked && (
        <h2>Build your stack</h2>
      )}

      {locked && !playing && (
        <p>Waiting for your opponent...</p>
      )}

      {playing && (
        <h2>
          {target !== null
            ? `Opponent picked ${target}`
            : waiting
            ? "Waiting for opponent"
            : turn === playerNumber
            ? "Your turn!"
            : "Opponent's turn"}
        </h2>
      )}

      {message && (
        <p>{message}</p>
      )}

      <div className="board">

        <section>
          <strong>
            Your stack · {stack.length}
            {!locked && ` / ${size}`}
          </strong>

          <div className="row">
            {stack.map((color, i) => (
              <button
                key={i}
                className={`piece ${color}`}
                disabled={
                  target === null ||
                  i !== targetIndex ||
                  pending
                }
                onClick={confirmRemoval}
                aria-label={`${color}, position ${i + 1}`}
                title={color}
              />
            ))}
          </div>

          <small>Bottom first ↑</small>
        </section>

        <aside>

          {!locked && (
            <>
              <div className="choices">
                {COLORS.map((color) => (
                  <button
                    key={color}
                    disabled={
                      stack.length === size || pending
                    }
                    onClick={() => addCandy(color)}
                  >
                    <span className={`piece ${color}`} />
                    {color}
                  </button>
                ))}
              </div>

              <button
                disabled={stack.length === 0 || pending}
                onClick={undoCandy}
              >
                Undo
              </button>

              <button
                disabled={stack.length !== size || pending}
                onClick={lockStack}
              >
                {pending ? "Locking..." : "Lock Stack"}
              </button>
            </>
          )}

          {playing &&
            turn === playerNumber &&
            !waiting &&
            target === null && (
              <>
                <p>Guess a colour</p>

                <div className="choices">
                  {COLORS.map((color) => (
                    <button
                      key={color}
                      disabled={pending}
                      onClick={() => guessColor(color)}
                    >
                      <span className={`piece ${color}`} />
                      {color}
                    </button>
                  ))}
                </div>
              </>
            )}

        </aside>
      </div>
    </>
  );
}