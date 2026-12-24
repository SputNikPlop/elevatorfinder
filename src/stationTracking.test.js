import assert from "node:assert/strict";
import test from "node:test";
import { hyehwaCenter, maxAge, stationReading, watchStation } from "./stationTracking.js";

const fix = (change = {}, age = 0) => ({
  coords: { ...hyehwaCenter, accuracy: 12, ...change }, timestamp: Date.now() - age,
});

test("distance updates at station, street and city scales without inferring a floor", () => {
  assert.deepEqual(stationReading(fix()), { state:"near", distance:0, accuracy:12 });
  assert.equal(stationReading(fix({latitude:37.58312})).distance, 110);
  assert.equal(stationReading(fix({latitude:37.68212})).distance, 11.1);
});

test("inaccurate and expired fixes do not expose distances", () => {
  assert.deepEqual(stationReading(fix({accuracy:200})), {state:"weak"});
  assert.deepEqual(stationReading(fix({},maxAge)), {state:"stale"});
  assert.deepEqual(stationReading(fix({latitude:NaN})), {state:"weak"});
});

test("watch recovers from weak signals and rejects callbacks after denial", () => {
  let success, error;
  const cleared = [], states = [];
  const geo = {watchPosition(ok, fail){success=ok;error=fail;return 0;},clearWatch(id){cleared.push(id);}};
  const stop = watchStation(geo, r => states.push(r.state));
  error({code:2});
  success(fix());
  error({code:1});
  success(fix());
  stop();
  assert.deepEqual(states, ["waiting","weak","near","denied"]);
  assert.deepEqual(cleared,[0]);
});
