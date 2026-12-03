"use client";

import { useEffect } from "react";

import type { AmbientKind } from "@/lib/focus/timer";

/**
 * Background sound made in the browser (no audio files): white noise, deep (brown) noise, and rain
 * (filtered noise that swells slowly). One shared player, so it keeps playing across pages.
 */
type Player = { ctx: AudioContext; gain: GainNode; stop: () => void; kind: AmbientKind };
let player: Player | null = null;

function noiseBuffer(ctx: AudioContext, kind: "white" | "brown"): AudioBuffer {
  const len = ctx.sampleRate * 4;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    const w = Math.random() * 2 - 1;
    if (kind === "white") data[i] = w * 0.5;
    else {
      last = (last + 0.02 * w) / 1.02;
      data[i] = last * 3.5;
    }
  }
  return buf;
}

function build(kind: Exclude<AmbientKind, "off">, volume: number): Player | null {
  const Ctx = typeof window !== "undefined" ? window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext : undefined;
  if (!Ctx) return null;
  const ctx = new Ctx();
  const gain = ctx.createGain();
  gain.gain.value = 0;
  gain.connect(ctx.destination);
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(ctx, kind === "white" ? "white" : "brown");
  src.loop = true;
  const nodes: AudioNode[] = [];
  let lfo: OscillatorNode | null = null;
  if (kind === "rain") {
    // Rain: white noise through a band, slowly swelling.
    src.buffer = noiseBuffer(ctx, "white");
    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 500;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 2800;
    const swell = ctx.createGain();
    swell.gain.value = 0.8;
    lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const depth = ctx.createGain();
    depth.gain.value = 0.2;
    lfo.connect(depth).connect(swell.gain);
    src.connect(hp).connect(lp).connect(swell).connect(gain);
    nodes.push(hp, lp, swell, depth);
    lfo.start();
  } else {
    src.connect(gain);
  }
  src.start();
  gain.gain.setTargetAtTime(volume, ctx.currentTime, 0.8);
  return {
    ctx,
    gain,
    kind,
    stop: () => {
      gain.gain.setTargetAtTime(0, ctx.currentTime, 0.3);
      window.setTimeout(() => {
        src.stop();
        lfo?.stop();
        void ctx.close();
      }, 1200);
    },
  };
}

/** Plays `kind` at `volume` while `on`; stops otherwise. */
export function useAmbientSound(kind: AmbientKind, volume: number, on: boolean) {
  useEffect(() => {
    const want = on && kind !== "off" ? kind : null;
    if (!want) {
      player?.stop();
      player = null;
      return;
    }
    if (player && player.kind === want) {
      player.gain.gain.setTargetAtTime(volume, player.ctx.currentTime, 0.3);
      if (player.ctx.state === "suspended") void player.ctx.resume();
      return;
    }
    player?.stop();
    player = build(want, volume);
  }, [kind, volume, on]);
  useEffect(
    () => () => {
      player?.stop();
      player = null;
    },
    [],
  );
}
