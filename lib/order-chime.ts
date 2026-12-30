let unlocked = false;
let context: AudioContext | null = null;

export function unlockOrderChime() {
  if (typeof window === "undefined") return;
  const Ctor = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return;
  context = context || new Ctor();
  void context.resume();
  unlocked = true;
}

export function playOrderChime() {
  if (!unlocked || !context) return;
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = "sine";
  oscillator.frequency.value = 880;
  gain.gain.value = 0.05;
  oscillator.connect(gain);
  gain.connect(context.destination);
  oscillator.start();
  oscillator.stop(context.currentTime + 0.18);
}
