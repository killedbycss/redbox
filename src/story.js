import { MathUtils } from '../vendor/three.module.js';

export const unfoldDuration = 6200;
export const finaleDuration = 4300;
export const smooth = value => {
  const t = MathUtils.clamp(value,0,1);
  return t*t*t*(t*(t*6-15)+10);
};

// Scroll starts the timed reveal. Only the following orbit follows scroll distance.
export function createStory() {
  let phase = 'waiting';
  let unfoldStart = 0;
  let finaleStart = 0;
  let orbit = 0;
  let target = 0;
  let previous = 0;
  let unfolding = 0;
  let finale = 0;
  return {
    complete(now){phase="complete";unfolding=orbit=target=finale=1;previous=now;},
    reset(now) {
      phase = 'waiting';
      unfolding = finale = orbit = target = 0;
      previous = now;
    },
    scroll(delta, now) {
      if (phase === 'waiting' && delta > 0) {
        phase = 'unfolding';
        unfoldStart = now;
      } else if (phase === 'orbit') {
        target = MathUtils.clamp(target+delta/3600,0,1);
      }
    },
    step(now, reduced) {
      const elapsed = Math.max(0,now-previous);
      previous = now;
      if (phase === 'unfolding') {
        unfolding = MathUtils.clamp((now-unfoldStart)/unfoldDuration,0,1);
        if (unfolding === 1) phase = 'orbit';
      }
      if (phase === 'orbit') {
        orbit += (target-orbit)*(reduced ? 1 : 1-Math.exp(-elapsed/180));
        if (Math.abs(target-orbit)<.00015) orbit = target;
        if (orbit === 1) {
          phase = 'finale';
          finaleStart = now;
        }
      }
      if (phase === 'finale') {
        finale = MathUtils.clamp((now-finaleStart)/finaleDuration,0,1);
        if (finale === 1) phase = 'complete';
      }
      const state = {phase, unfolding, orbit, finale};
      return state;
    },
  };
}
