let audio: AudioContext | null = null;
let interval: ReturnType<typeof setInterval> | null = null;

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

let index = 0;

function playNote(frequency: number) {
  if (!audio || frequency === 0) return;

  const now = audio.currentTime;
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();

  oscillator.type = "sine";
  oscillator.frequency.value = frequency;

  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(0.035, now + 0.03);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);

  oscillator.connect(gain);
  gain.connect(audio.destination);

  oscillator.start(now);
  oscillator.stop(now + 0.65);
}

export async function startMusic() {
  if (!audio || audio.state === "closed") {
    audio = new AudioContext();
  }

  if (audio.state !== "running") {
    await audio.resume();
  }

  if (interval !== null) return;

  playNote(melody[index]);
  index = (index + 1) % melody.length;

  interval = setInterval(() => {
    playNote(melody[index]);
    index = (index + 1) % melody.length;
  }, 450);
}
export function stopMusic() {
  if (interval !== null) {
    clearInterval(interval);
    interval = null;
  }

  if (audio) {
    void audio.suspend();
  }
}