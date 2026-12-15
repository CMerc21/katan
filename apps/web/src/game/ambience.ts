"use client";

/**
 * The ambience bed (docs/phase15.md §4): the sea washing on the shore, wind
 * rising and falling, and birdsong now and then, all synthesised with
 * WebAudio like the cues in `sound.ts`, so nothing is fetched. It plays under
 * a game while sound is on, fades in over a few seconds and out when stopped.
 */

import { audio } from "./sound";

/** The bed's overall level: well under the cues, so it is felt more than heard. */
export const AMBIENCE_LEVEL = 0.45;
const FADE_IN = 4;
const FADE_OUT = 1.2;

function noiseBuffer(c: AudioContext, seconds: number, brown: boolean): AudioBuffer {
  const len = Math.floor(c.sampleRate * seconds);
  const buffer = c.createBuffer(2, len, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      if (brown) {
        last = (last + 0.02 * white) / 1.02;
        data[i] = last * 3.5;
      } else data[i] = white * 0.5;
    }
    // Cross-fade the loop point so the seam does not click.
    const fade = Math.floor(c.sampleRate * 0.25);
    for (let i = 0; i < fade; i++) {
      const k = i / fade;
      data[i] = data[i]! * k + data[len - fade + i]! * (1 - k);
    }
  }
  return buffer;
}

/** A slow oscillator added onto `param`: it swings ±`depth` around the param's own value at `hz`. */
function lfo(c: AudioContext, param: AudioParam, hz: number, depth: number, stops: (() => void)[]): void {
  const o = c.createOscillator();
  const g = c.createGain();
  o.frequency.value = hz;
  g.gain.value = depth;
  o.connect(g).connect(param);
  o.start();
  stops.push(() => o.stop());
}

function chirp(c: AudioContext, out: AudioNode, at: number, from: number, to: number, dur: number, gain: number): void {
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = "sine";
  o.frequency.setValueAtTime(from, at);
  o.frequency.exponentialRampToValueAtTime(to, at + dur);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(gain, at + dur * 0.2);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g).connect(out);
  o.start(at);
  o.stop(at + dur + 0.02);
}

/** One bird's phrase: a few quick notes, panned somewhere round the table. */
function birdsong(c: AudioContext, out: AudioNode): void {
  const pan = c.createStereoPanner();
  pan.pan.value = Math.random() * 1.6 - 0.8;
  pan.connect(out);
  const t = c.currentTime + 0.05;
  const base = 2200 + Math.random() * 1800;
  const notes = 2 + Math.floor(Math.random() * 4);
  const trill = Math.random() < 0.35;
  for (let i = 0; i < notes; i++) {
    const at = t + i * (trill ? 0.07 : 0.14 + Math.random() * 0.08);
    const up = Math.random() < 0.6;
    chirp(c, pan, at, base * (up ? 0.85 : 1.2), base * (up ? 1.25 : 0.8), trill ? 0.05 : 0.09, 0.05);
  }
  window.setTimeout(() => pan.disconnect(), 2000);
}

/**
 * Starts the bed and returns its stop. Calling stop fades it out and frees
 * every node; it is safe to call twice.
 */
export function startAmbience(): () => void {
  const c = audio();
  if (!c || typeof window === "undefined") return () => undefined;
  const stops: (() => void)[] = [];
  const master = c.createGain();
  master.gain.setValueAtTime(0.0001, c.currentTime);
  master.gain.exponentialRampToValueAtTime(AMBIENCE_LEVEL, c.currentTime + FADE_IN);
  master.connect(c.destination);

  // The sea: brown noise under a low-pass, its level swelling on two slow, unrelated rates so the waves never quite repeat.
  const sea = c.createBufferSource();
  sea.buffer = noiseBuffer(c, 9, true);
  sea.loop = true;
  const seaFilter = c.createBiquadFilter();
  seaFilter.type = "lowpass";
  seaFilter.frequency.value = 520;
  const seaGain = c.createGain();
  seaGain.gain.value = 0.32;
  sea.connect(seaFilter).connect(seaGain).connect(master);
  lfo(c, seaGain.gain, 0.09, 0.14, stops);
  lfo(c, seaGain.gain, 0.153, 0.08, stops);
  lfo(c, seaFilter.frequency, 0.09, 160, stops);
  sea.start();
  stops.push(() => sea.stop());

  // The wind: a band of white noise whose centre wanders, rising and falling.
  const wind = c.createBufferSource();
  wind.buffer = noiseBuffer(c, 7, false);
  wind.loop = true;
  const windFilter = c.createBiquadFilter();
  windFilter.type = "bandpass";
  windFilter.frequency.value = 650;
  windFilter.Q.value = 0.9;
  const windGain = c.createGain();
  windGain.gain.value = 0.05;
  wind.connect(windFilter).connect(windGain).connect(master);
  lfo(c, windFilter.frequency, 0.047, 260, stops);
  lfo(c, windGain.gain, 0.071, 0.035, stops);
  wind.start();
  stops.push(() => wind.stop());

  // Birds, every few seconds.
  let timer = 0;
  const schedule = () => {
    timer = window.setTimeout(
      () => {
        if (c.state === "running") birdsong(c, master);
        schedule();
      },
      3000 + Math.random() * 7000,
    );
  };
  schedule();

  let stopped = false;
  return () => {
    if (stopped) return;
    stopped = true;
    window.clearTimeout(timer);
    const now = c.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(Math.max(0.0001, master.gain.value), now);
    master.gain.exponentialRampToValueAtTime(0.0001, now + FADE_OUT);
    window.setTimeout(() => {
      for (const s of stops) {
        try {
          s();
        } catch {
          /* already stopped */
        }
      }
      master.disconnect();
    }, FADE_OUT * 1000 + 100);
  };
}
