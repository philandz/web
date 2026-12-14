/** End-of-session signals: a short chime (Web Audio, no file) and a system notification. */

let ctx: AudioContext | null = null;

/** Must be called once from a click so browsers allow sound later. */
export function unlockAudio() {
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    ctx ??= new AC();
    if (ctx.state === "suspended") void ctx.resume();
  } catch {
    ctx = null;
  }
}

/** Three soft rising notes. */
export function playChime() {
  if (!ctx) return;
  const start = ctx.currentTime + 0.05;
  [660, 880, 1320].forEach((freq, i) => {
    const osc = ctx!.createOscillator();
    const gain = ctx!.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    const t = start + i * 0.22;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.25, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
    osc.connect(gain).connect(ctx!.destination);
    osc.start(t);
    osc.stop(t + 0.65);
  });
}

export function canNotify(): boolean {
  return typeof window !== "undefined" && "Notification" in window;
}

export async function askNotifyPermission(): Promise<NotificationPermission | "unsupported"> {
  if (!canNotify()) return "unsupported";
  if (Notification.permission !== "default") return Notification.permission;
  return Notification.requestPermission();
}

/** Shown only when the tab is in the background: in front, the page itself says it. */
export function notify(title: string, body: string) {
  if (!canNotify() || Notification.permission !== "granted" || document.visibilityState === "visible") return;
  try {
    new Notification(title, { body, tag: "philandz-focus", icon: "/philand.png" });
  } catch {
    // Some mobile browsers only allow notifications from a service worker.
  }
}
