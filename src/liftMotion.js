// One clock drives the doors, passenger and car. Phase always advances from
// zero to one, including on the way down. Only cabin height changes direction.
export const walkMs = 4000;
export const rideMs = 7600;
export const landingDistance = 1.95;

function ease(t, start, end) {
  const u = Math.max(0, Math.min(1, (t-start)/(end-start)));
  return u*u*(3-2*u);
}

export function liftMotion(t, descending = false) {
  const enter = ease(t, .10, .275);
  const turn = ease(t, .275, .37);
  const travel = ease(t, .38, .66);
  const leave = ease(t, .76, .94);
  return {
    door: ease(t, 0, .09) - ease(t, .28, .37) + ease(t, .67, .75),
    rise: descending ? 1-travel : travel,
    distance: landingDistance * (1-enter+leave),
    turn,
    stride: Math.sin(4*Math.PI*(enter+leave)),
  };
}
