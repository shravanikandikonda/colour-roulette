export function playPop() {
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