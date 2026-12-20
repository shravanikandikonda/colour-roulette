let audio: AudioContext | null = null;
let masterGain: GainNode | null = null;
let interval: ReturnType<typeof setInterval> | null = null;

let index = 0;
let musicEnabled = false;

const melody = [
  523.25, 659.25, 783.99, 659.25,
  587.33, 698.46, 783.99, 0,

  659.25, 783.99, 880.00, 783.99,
  698.46, 659.25, 587.33, 0,

  523.25, 659.25, 783.99, 880.00,
  783.99, 659.25, 587.33, 0,

  698.46, 659.25, 587.33, 523.25,
  392.00, 440.00, 523.25, 0,
];

function playNote(frequency: number) {
  if (!audio || !masterGain || frequency === 0) return;

  const now = audio.currentTime;
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();

  oscillator.type = "sine";
  oscillator.frequency.value = frequency;

  gain.gain.setValueAtTime(0, now);
  gain.gain.linearRampToValueAtTime(0.035, now + 0.03);
  gain.gain.exponentialRampToValueAtTime(
    0.0001,
    now + 0.6
  );

  gain.gain.linearRampToValueAtTime(0, now + 0.65);

  oscillator.connect(gain);
  gain.connect(masterGain);

  oscillator.start(now);
  oscillator.stop(now + 0.65);

  oscillator.onended = () => {
    oscillator.disconnect();
    gain.disconnect();
  };
}

export async function startMusic() {
  musicEnabled = true;

  if (!audio || audio.state === "closed") {
    audio = new AudioContext();

    masterGain = audio.createGain();
    masterGain.gain.value = 0;
    masterGain.connect(audio.destination);
  }

  if (audio.state !== "running") {
    await audio.resume();
  }

  if (!musicEnabled || !masterGain) return;

  masterGain.gain.setTargetAtTime(
    1,
    audio.currentTime,
    0.08
  );

  if (interval !== null) return;

  playNote(melody[index]);
  index = (index + 1) % melody.length;

  interval = setInterval(() => {
    playNote(melody[index]);
    index = (index + 1) % melody.length;
  }, 450);
}

export function stopMusic() {
  musicEnabled = false;

  if (interval !== null) {
    clearInterval(interval);
    interval = null;
  }

  if (audio && masterGain) {
    masterGain.gain.setTargetAtTime(
      0,
      audio.currentTime,
      0.04
    );
  }
}