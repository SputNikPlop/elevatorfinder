import assert from "node:assert/strict";
import test from "node:test";
import { createSeoulElevatorClient, selectSeoulElevators, suggestStations } from "./seoulElevators.js";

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

test("distinguishes known gaps from invalid names and resolves aliases across languages", () => {
  for (const [input, station, englishName] of [
    ["삼각지", "삼각지역", "Samgakji Station"],
    ["Sangwolgok", "상월곡역", "Sangwolgok Station"],
    ["당고개", "불암산역", "Buramsan Station"],
    ["뚝섬유원지", "자양역", "Jayang Station"],
    ["Byeollae", "별내역", "Byeollae Station"],
    ["신논현", "신논현역", "Sinnonhyeon Station"],
    ["도림천", "도림천역", "Dorimcheon Station"],
  ]) {
    assert.deepEqual(suggestStations(sampleRows, input), [{ name: station, englishName, noData: true }]);
  }
  assert.deepEqual(suggestStations(sampleRows, "없는역이름"), []);
  assert.equal(suggestStations(null, "삼각지")[0].noData, undefined);
});

test("station subtitles in live records never turn a station with elevators into a data gap", () => {
  const reports = [
    { ELVTR_SE: "EV", STN_NM: "삼각지(전쟁기념관)(4)", ELVTR_NM: "4호선 내부" },
    { ELVTR_SE: "EV", STN_NM: "삼각지(전쟁기념관)(6)", ELVTR_NM: "6호선 내부" },
    { ELVTR_SE: "EV", STN_NM: "자양(뚝섬한강공원)", ELVTR_NM: "자양 내부" },
    { ELVTR_SE: "EV", STN_NM: "불암산", ELVTR_NM: "당고개 내부" },
  ];
  assert.deepEqual(selectSeoulElevators(reports, "삼각지역", "").map(r => r.line), ["4", "6"]);
  assert.deepEqual(suggestStations(reports, "Samgakji"), [{ name: "삼각지역", englishName: "Samgakji Station" }]);
  assert.equal(selectSeoulElevators(reports, "뚝섬유원지", "7").length, 1);
  assert.equal(selectSeoulElevators(reports, "당고개", "4")[0].line, "4");
  assert.equal(selectSeoulElevators(reports, "자양", "2").length, 0);
});

test("logs count, truncation and conflicting readings once per cached snapshot without a key", async ({ mock }) => {
  const logs = [];
  mock.method(console, "info", (...args) => logs.push(args));
  mock.method(console, "warn", (...args) => logs.push(args));
  let pages = 0;
  const client = createSeoulElevatorClient("unused-secret", async () => {
    const row = pages++ === 0 ? [{ ELVTR_SE: "EV", STN_NM: "신도림(2)", ELVTR_NM: "섬식 3-2 내부#1", INSTL_PSTN: "대림 방면4-4" }] : [];
    return Response.json({ SeoulMetroFaciInfo: { RESULT: { CODE: "INFO-000" }, list_total_count: 10001, row } });
  });
  await Promise.all([client.find("신도림", "2"), client.suggest("신도림")]);
  assert.equal(pages, 10);
  assert.equal(logs.filter(([message]) => message.includes("door mismatch")).length, 1);
  assert.ok(logs.some(([message]) => message.includes("truncated")));
  assert.ok(logs.some(([, meta]) => meta?.reported === 10001 && meta.requested === 10000));
  assert.ok(!JSON.stringify(logs).includes("unused-secret"));
});
