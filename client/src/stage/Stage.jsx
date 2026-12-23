import { useEffect, useRef } from 'react';
import { plural, surname } from '../utils/match.js';
import { kit, UMPIRE } from './figure.js';
import { paintFrame, paintGround } from './paint.js';
import { idleFrame } from './scene.js';

const DISSOLVE = 260;

/** Runs the drawing loop outside React: one canvas, one animation frame at a time. */
function useStage(canvasRef, controller, colours) {
  const { bat, field } = colours;
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const kits = { bat: kit(bat), field: kit(field), umpire: UMPIRE };
    const before = document.createElement('canvas');
    let ground;
    let frame;
    let timer;
    let seen = false;
    let cuts = controller.view.cuts;
    let cutAt = -Infinity;
    let wasPlaying = false;
    let broken = false;
    let load = 0; // average time to draw a frame, in ms
    let sharp = Math.min(devicePixelRatio, 2);

    const size = () => {
      const width = Math.round(canvas.clientWidth * sharp);
      if (width && canvas.width !== width) { canvas.width = width; canvas.height = Math.round(width * 0.625); }
    };
    function draw(now) {
      frame = 0;
      if (!seen || broken) return;
      const began = performance.now();
      try {
        size();
        const shot = controller.tick();
        const { view } = controller;
        // Dissolve between shots, as television does, so nothing ever jumps.
        if (view.cuts !== cuts || wasPlaying !== view.playing) {
          cuts = view.cuts;
          wasPlaying = view.playing;
          before.width = canvas.width;
          before.height = canvas.height;
          before.getContext('2d').drawImage(canvas, 0, 0);
          cutAt = view.still ? -Infinity : now;
        }
        const still = controller.still;
        const next = shot ?? idleFrame(still ? 0 : now / 1000);
        next.people.forEach((p) => { p.colours = kits[p.team]; });
        paintFrame(ctx, ground, next, { width: canvas.width, colours: { bat, field }, time: now / 1000 });
        const k = (now - cutAt) / DISSOLVE;
        if (k < 1) {
          ctx.setTransform(1, 0, 0, 1, 0, 0);
          ctx.globalAlpha = 1 - k;
          ctx.drawImage(before, 0, 0);
          ctx.globalAlpha = 1;
        }
        // A device that can't keep up gets a smaller picture, then a steady half rate.
        if (view.playing) load += (performance.now() - began - load) * 0.05;
        if (load > 11 && sharp > 1) { sharp = Math.max(1, sharp - 0.5); load = 0; }
        // Between balls almost nothing moves, so draw less and save the battery.
        if (still && !controller.scene) timer = setTimeout(queue, 400);
        else if (!shot && k >= 1) timer = setTimeout(queue, 45);
        else if (load > 11) timer = setTimeout(queue, 18);
        else queue();
      } catch {
        broken = true; // the page carries on without the pictures
        controller.setWatching(false);
      }
    }
    const queue = () => { clearTimeout(timer); frame ||= requestAnimationFrame(draw); };
    const watch = () => {
      const on = seen && !document.hidden && !broken;
      controller.setWatching(on);
      if (on) queue();
    };
    // Someone reading the chat further down gets the score at once, with nothing held back.
    const visible = new IntersectionObserver(([e]) => { seen = e.isIntersecting; watch(); }, { threshold: 0.25 });
    let gone = false;
    const begin = () => { if (gone) return; ground = paintGround(bat); visible.observe(canvas); };
    // The boards use the score typeface, so wait for it, but not for long.
    Promise.race([document.fonts?.load("700 12px 'Sofia Sans Extra Condensed Variable'"), new Promise((r) => { setTimeout(r, 800); })]).then(begin, begin);
    document.addEventListener('visibilitychange', watch);
    return () => {
      gone = true;
      visible.disconnect();
      document.removeEventListener('visibilitychange', watch);
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      controller.setWatching(false);
      before.width = 0;
      if (ground) ground.width = 0;
    };
  }, [canvasRef, controller, bat, field]);
}

const Icon = ({ d }) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>;
const ICONS = {
  replay: 'M4 12a8 8 0 1 0 2.600-5.900M4 4v4.500h4.500',
  skip: 'M6 5l9 7-9 7zM18 5v14',
  loud: 'M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM15.500 9a4 4 0 0 1 0 6M18 6.500a7.500 7.500 0 0 1 0 11',
  mute: 'M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM16 9.500l5 5M21 9.500l-5 5',
  moving: 'M8 5.500v13M16 5.500v13',
  calm: 'M8 5l11 7-11 7z',
};

/** The live scene, with the call on top of it and its controls in the corner. */
export function Stage({ match, balls, p }) {
  const canvas = useRef(null);
  const { view, controller } = p;
  const batting = match.teams.find((t) => t.id === match.score.teamId);
  const fielding = match.teams.find((t) => t.id !== match.score.teamId);
  useStage(canvas, controller, { bat: batting.color, field: fielding.color });

  const last = balls.at(-1);
  const now = view.playing && !view.replay ? controller.playing : last;
  const overEnded = !view.playing && !view.call && last?.overComplete;
  return (
    <div className="stage">
      <canvas ref={canvas} role="img" aria-label="Animated view of the match. Each result is also written in the ball by ball list." />
      <div className="notes" aria-hidden="true">{view.notes.map((n) => <span key={n.text}>{n.text}</span>)}{view.replay && <span>Replay</span>}</div>
      {view.call && (
        <p className={`call ${view.call.kind}`} key={view.cuts} aria-hidden="true"><b>{view.call.big}</b><span>{view.call.small}</span></p>
      )}
      {overEnded && (
        <p className="over-card" key={last.seq} aria-hidden="true"><b>End of over {last.over}</b><span>{plural(last.overRuns, 'run')}{last.overWickets > 0 && `, ${plural(last.overWickets, 'wicket')}`}</span></p>
      )}
      {now && <p className="who-to" aria-hidden="true"><b>{now.label}</b> {surname(now.bowler.name)} to {surname(now.batter.name)}</p>}
      <div className="stage-tools" role="group" aria-label="Animation">
        {view.playing
          ? <button type="button" onClick={() => controller.skip()} aria-label="Skip this animation" title="Skip"><Icon d={ICONS.skip} /></button>
          : <button type="button" onClick={() => controller.replay(last)} disabled={!last} aria-label="Replay the last ball" title="Replay the last ball"><Icon d={ICONS.replay} /></button>}
        <button type="button" onClick={p.toggleSound} aria-pressed={p.sound} aria-label="Sound" title={p.sound ? 'Turn sound off' : 'Turn sound on'}><Icon d={p.sound ? ICONS.loud : ICONS.mute} /></button>
        <button type="button" onClick={p.toggleCalm} aria-pressed={!p.calm} aria-label="Motion" title={p.calm ? 'Turn motion on' : 'Turn motion off'}><Icon d={p.calm ? ICONS.calm : ICONS.moving} /></button>
      </div>
    </div>
  );
}
