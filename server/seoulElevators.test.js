import assert from "node:assert/strict";
import test from "node:test";
import { createSeoulElevatorClient, selectSeoulElevators } from "./seoulElevators.js";

const sampleRows = [
  { STN_CD: "0150", STN_NM: "서울역(1)", ELVTR_NM: "엘리베이터 1호기", OPR_SEC: "B2-B1", INSTL_PSTN: "승강장 시청 방면 2-4", USE_YN: "사용가능", ELVTR_SE: "EV" },
  { STN_CD: "0150", STN_NM: "서울역(1)", ELVTR_NM: "엘리베이터 2호기", OPR_SEC: "B1-1F", INSTL_PSTN: "4번 출입구", USE_YN: "사용불가", ELVTR_SE: "EV" },
  { STN_CD: "0150", STN_NM: "서울역(1)", ELVTR_NM: "엘리베이터 4호기", OPR_SEC: "B1-1F", INSTL_PSTN: "3번 출입구", USE_YN: "보수중", ELVTR_SE: "EV" },
  { STN_CD: "0150", STN_NM: "서울역(1)", ELVTR_NM: "에스컬레이터", INSTL_PSTN: "4번 출입구", USE_YN: "사용가능", ELVTR_SE: "ES" },
  { STN_CD: "0426", STN_NM: "서울역(4)", ELVTR_NM: "엘리베이터 3호기", INSTL_PSTN: "4호선 승강장", USE_YN: "사용가능", ELVTR_SE: "EV" },
];

test("shows only elevators for the requested station and line", () => {
  const facilities = selectSeoulElevators(sampleRows, "서울역", "1");
  assert.equal(facilities.length, 3);
  assert.equal(facilities[0].location, "승강장 시청 방면 2-4");
  assert.equal(facilities[0].line, "1");
  assert.equal(facilities[0].operating, true);
  assert.equal(facilities[1].operating, false);
  assert.equal(facilities[2].operating, false);
});

test("station search without a line keeps each line identifiable", () => {
  const facilities = selectSeoulElevators(sampleRows, "서울역", "");
  assert.deepEqual([...new Set(facilities.map((facility) => facility.line))], ["1", "4"]);
});

test("uses the known line for an unsuffixed single-line station", () => {
  const row = { STN_CD: "0420", STN_NM: "혜화", ELVTR_NM: "엘리베이터", INSTL_PSTN: "2번 출입구", ELVTR_SE: "EV" };
  assert.equal(selectSeoulElevators([row], "혜화역", "4")[0].line, "4");
  assert.equal(selectSeoulElevators([row], "혜화역", "2").length, 0);
});

test("fetches pages once and keeps the API key out of the result", async () => {
  const calls = [];
  const client = createSeoulElevatorClient("test-secret", async (url) => {
    calls.push(url);
    return { ok: true, json: async () => ({ SeoulMetroFaciInfo: { RESULT: { CODE: "INFO-000" }, list_total_count: sampleRows.length, row: sampleRows } }) };
  });
  const suggestions = [{ name: "서울역", englishName: "Seoul Station" }];
  assert.deepEqual(await client.suggest("서울"), suggestions);
  assert.deepEqual(await client.suggest("Seoul Station"), suggestions);
  assert.equal((await client.find("서울", "1")).length, 3);
  assert.equal(calls.length, 1);
  assert.ok(!JSON.stringify(await client.find("서울", "1")).includes("test-secret"));
});
