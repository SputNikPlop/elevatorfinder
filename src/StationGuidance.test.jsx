// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { LanguageProvider } from "./i18n/LanguageProvider.jsx";
import { LANGUAGE_STORAGE_KEY } from "./i18n/messages.js";
import { PlatformLocations } from "./StationGuidance.jsx";
import { TripGuide } from "./StationTrip.jsx";
import { getEmptyMessageKey } from "./StationSearch.jsx";
import TransferCard from "./TransferCard.jsx";
import StationMap from "./StationMap.jsx";
import { routeTransfers, stopKey } from "./routeModel.js";

afterEach(() => {
  cleanup();
  localStorage.removeItem(LANGUAGE_STORAGE_KEY);
});

function show(element, language = "en") {
  localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
  return render(<LanguageProvider>{element}</LanguageProvider>);
}

const record = (line, location, section, extra) => ({ line, location, section, operating: true, ...extra });
const report = (...facilities) => ({ facilities, status: facilities.length ? "available" : "missing" });
const leg = (route, ...stops) => ({
  mode: "SUBWAY", route, stops, sectionTime: 300,
  start: { name: stops[0] }, end: { name: stops.at(-1) },
});
const ddp = "동대문역사문화공원";
const seongsu = report(
  record("2", "건대입구 방면4-4", "2F-3F"),
  record("2", "뚝섬 방면7-1", "2F-3F"),
);
const ddp4 = report(record("4", "동대문 방면4-4,혜화 방면6-1", "B3-B1", { name: "섬식(상)4-4 내부#1" }));
const ddp5 = report(
  record("5", "대합실(6,7번 출입구 사이)", "B1-B4"),
  record("5", "청구방면 1-1,을지로4가 방면10-4", "B1-B5"),
);

describe("rider-facing instructions", () => {
  it("shows the destination elevator while telling the rider which train to take", () => {
    const trip = {
      from: "약수", to: "고려대", transferData: {}, groundData: {},
      route: { legs: [leg("6호선", "약수", "청구", "신당", "동묘앞", "창신", "보문", "안암", "고려대")] },
      elevatorData: {
        [stopKey("약수", "6")]: report(record("6", "청구 방면4-4", "B2-B3", {
          id: "y-2", name: "승강기)엘리베이터-약수(6) 내부2",
        })),
        [stopKey("고려대", "6")]: report(record("6", "월곡 방면3-2", "B1-B4", {
          id: "k-2", name: "승강기)엘리베이터-고려대 내부2",
        })),
      },
    };
    const { container } = show(<TripGuide trip={trip} />, "ko");
    const departure = container.querySelector(".trip-guide-list > li:first-child");
    const ride = container.querySelector(".trip-guide-list > li:nth-child(2)");
    const arrival = container.querySelector(".trip-guide-list > li:last-child");
    expect(departure.querySelector(".trip-boarding-position")).toBeNull();
    expect(ride.querySelector(".trip-boarding-position")).toHaveTextContent("내릴 역 고려대역 · 엘리베이터 위치3-2");
    expect(arrival.querySelector(".trip-platform")).toHaveTextContent("3-2");
    expect(departure.querySelector(".trip-platform")).toBeNull();
    expect(container).not.toHaveTextContent("4-4");
  });

  it("gives a single Seongsu exit instruction beside its 3D station and adjusts the street summary", () => {
    const trip = {
      from: "혜화", to: "성수", transferData: {},
      route: { legs: [leg("4호선", "혜화", "동대문", ddp), leg("2호선", ddp, "신당", "뚝섬", "성수")] },
      elevatorData: {
        [stopKey("혜화", "4")]: report(record("4", "동대문(4) 방면3-4", "B2-B1")),
        [stopKey(ddp, "4")]: ddp4,
        [stopKey(ddp, "2")]: report(record("2", "신당 방면3-2", "B2-B1")),
        [stopKey("성수", "2")]: seongsu,
      },
      groundData: { 혜화: report(record("4", "2번 출입구", "B1-1F")), 성수: report() },
    };
    const { container } = show(<TripGuide trip={trip} />);
    const arrival = container.querySelector(".trip-guide-list > li:last-child");
    const departure = container.querySelector(".trip-guide-list > li:first-child");
    expect(departure.querySelector(".trip-boarding-position")).toBeNull();
    expect(departure.querySelector(".trip-platform")).toBeNull();
    const firstRide = container.querySelector(".trip-guide-list > li:nth-child(2)");
    expect(firstRide.querySelector(".trip-boarding-position")).toHaveTextContent("Dongdaemun History & Culture Park Station");
    expect(firstRide.querySelector(".trip-boarding-position")).toHaveTextContent("6-1");
    const transfer = container.querySelector(".trip-guide-list > li:nth-child(3)");
    expect(transfer.querySelectorAll(".trip-platform")).toHaveLength(1);
    expect(transfer.querySelector(".trip-platform")).toHaveTextContent("6-1");
    expect(transfer.querySelector(".trip-boarding-position")).toBeNull();
    expect(transfer).not.toHaveTextContent("3-2");
    const secondRide = container.querySelector(".trip-guide-list > li:nth-child(4)");
    expect(secondRide.querySelector(".trip-boarding-position")).toHaveTextContent("Seongsu Station");
    expect(secondRide.querySelector(".trip-boarding-position")).toHaveTextContent("Elevator door records conflict");
    expect(arrival.querySelector(".trip-platform")).toHaveTextContent("Toward Konkuk Univ. · Get off at 4-4");
    expect(arrival.querySelector(".trip-platform")).not.toHaveTextContent("7-1");
    expect(arrival.querySelector(".trip-platform")).toHaveTextContent("2F-3F");
    const model = within(arrival).getByRole("button", { name: "Explore in 3D" });
    expect(model).toBeVisible();
    expect(model).toHaveAccessibleDescription("Car 4 · Door 4");
    expect(arrival.querySelector(".lift-picker")).toBeNull();
    expect(arrival.querySelector(".lift-meta")).toBeNull();
    expect(container.querySelector(".trip-summary")).toHaveTextContent("1 subway transfer · No street elevator information for Seongsu Station.");
    expect(screen.getByText("1 street-level elevator")).toBeVisible();
  });

  it("does not show a departure elevator when the arrival position is unknown", () => {
    const trip = {
      from: "사당", to: "신도림", groundData: {}, transferData: {},
      route: { legs: [leg("2호선", "사당", "낙성대", "대림", "신도림")] },
      elevatorData: {
        [stopKey("사당", "2")]: report(record("2", "방배 방면4-4", "B2-B1")),
        [stopKey("신도림", "2")]: report(),
      },
    };
    const { container } = show(<TripGuide trip={trip} />);
    const departure = container.querySelector(".trip-step");
    const ride = container.querySelector(".trip-guide-list > li:nth-child(2)");
    expect(departure.querySelector(".trip-boarding-position")).toBeNull();
    expect(ride.querySelector(".trip-boarding-position")).toHaveTextContent("Elevator position at the arrival station could not be verified");
    expect(departure).not.toHaveTextContent("4-4");
    expect(departure.querySelector(".lift-picker select")).toBeNull();
    expect(departure.querySelector(".trip-model-toggle")).toBeNull();
  });

  it("separates DDP boarding, alighting and concourse guidance in Directions", () => {
    const route = { legs: [leg("4호선", "성신여대입구", "동대문", ddp), leg("5호선", ddp, "을지로4가", "여의도")] };
    const { container } = show(<TransferCard transfer={routeTransfers(route)[0]}
      elevatorData={{ [stopKey(ddp, "4")]: ddp4, [stopKey(ddp, "5")]: ddp5 }} />, "ko");
    const [arriving, departing] = container.querySelectorAll(".trip-platform");
    expect(arriving).toHaveTextContent("충무로 방면 6-1에서 내리세요");
    expect(arriving).not.toHaveTextContent("4-4");
    expect(departing).toHaveTextContent("을지로4가 방면10-4");
    expect(departing).not.toHaveTextContent("에서 타세요");
    expect(departing).not.toHaveTextContent("청구 방면");
    expect(departing.querySelector(".group-concourse")).toHaveTextContent("6·7번 출입구 사이");
    expect(departing.querySelector(".group-concourse")).toHaveTextContent("B1-B4");
    expect(departing).toHaveTextContent("B1-B5");
  });

  it("keeps candidates visible with no command when a direction is uncertain", () => {
    const { container } = show(<PlatformLocations station="사당" line="2" nextStation="낙성대"
      result={report(record("2", "방배 방면4-4", "B2-B1"))} />);
    expect(screen.getByRole("status")).toHaveTextContent("Direction unverified");
    expect(container).toHaveTextContent("Toward Bangbae");
    expect(container).toHaveTextContent("4-4");
    expect(container).not.toHaveTextContent("Board at");
  });

  it("does not instruct a rider to use an out-of-service lift or a corridor sign", () => {
    const { container } = show(<PlatformLocations station="종로3가" line="5" nextStation="을지로4가"
      result={report(
        record("5", "을지로4가 방면1-1", "B4-B5", { operating: false }),
        record("5", "환승통로(광화문 방면8-4 을지로4가 방면1-1)", "B1-B4"),
      )} />);
    expect(container).not.toHaveTextContent("Board at");
    expect(container.querySelector(".group-corridor")).toHaveTextContent("Toward Gwanghwamun");
    expect(container.querySelector(".group-corridor")).toHaveTextContent("8-4");
    expect(container.querySelector(".group-corridor")).toHaveTextContent("1-1");
    expect(container.querySelector(".readable-status.outage")).toBeVisible();
  });

  it("keeps a disagreement in a single expandable item and retains the closed status", () => {
    const { container } = show(<PlatformLocations station="신도림" line="2" nextStation="대림"
      result={report(
        record("2", "대림 방면4-4", "B2-B1", { name: "섬식 3-2 내부#1" }),
        record("2", "대림 방면3-2", "B2-B1", { name: "섬식 4-4 내부#2", operating: false }),
      )} />);
    expect(container.querySelectorAll(".door-report")).toHaveLength(1);
    expect(container.querySelector("summary")).toHaveTextContent("4-4 (or 3-2, records differ)");
    expect(container.querySelector("summary .outage")).toBeVisible();
    expect(container).not.toHaveTextContent("Board at");
  });

  it("does not show a missing-data notice while the live request is pending", () => {
    const { container } = show(<PlatformLocations station="혜화" line="4" nextStation="동대문" />);
    expect(screen.getByRole("status")).toHaveTextContent("Checking elevators");
    expect(container).not.toHaveTextContent("no elevator data");
  });

  it("never attributes a different operator's record to a named line", () => {
    const { container } = show(<PlatformLocations station="강남" line="신분당선" nextStation="신논현"
      result={report(record("2", "교대 방면3-4", "B2-B1"))} />, "ko");
    expect(container).toHaveTextContent("강남역에서 신분당선 승강장으로 가는 엘리베이터");
    expect(container).toHaveTextContent("이 노선은 데이터 없음");
    expect(container).not.toHaveTextContent(/호선|3-4/);
  });

  it("keeps Line 5 inventory out of a Line 9 arrival at Gimpo Airport", () => {
    const trip = {
      from: "신논현", to: "김포공항", transferData: {},
      route: { legs: [leg("9호선", "신논현", "마곡나루", "김포공항")] },
      elevatorData: { [stopKey("신논현", "9")]: report(), [stopKey("김포공항", "9")]: report() },
      groundData: { 김포공항: report(record("5", "송정 방면3-1", "B2-B3")) },
    };
    const { container } = show(<TripGuide trip={trip} />, "ko");
    const arrival = container.querySelector(".trip-guide-list > li:last-child");
    expect(arrival).toHaveTextContent("9호선 · 내리는 승강장");
    expect(arrival).toHaveTextContent("이 노선은 데이터 없음");
    expect(arrival).not.toHaveTextContent(/송정|설치 기록|엘리베이터 2곳/);
    expect(arrival.querySelector(".metro-lift")).toBeNull();
    expect(arrival.querySelector(".trip-model-toggle")).toBeNull();
  });

  it("distinguishes a known gap from an invalid name and a failing provider", () => {
    expect(getEmptyMessageKey(report(), true)).toBe("station.noData");
    expect(getEmptyMessageKey(report(), false)).toBe("station.invalidName");
    expect(getEmptyMessageKey({ sources: { seoul: "rejected" } }, false)).toBe("station.sourceUnavailable");
    expect(getEmptyMessageKey({ status: "not_configured" })).toBe("station.notConfigured");
    const { container } = show(<PlatformLocations station="삼각지" line="4" result={report()} />, "ko");
    expect(container).toHaveTextContent("이 역은 서울교통공사 승강기 데이터에 없습니다");
  });

  it("offers the DDP Line 5 map on demand and explains absent maps", () => {
    const { container } = show(<><StationMap station={ddp} line="5" /><StationMap station="신논현" line="9" /></>);
    expect(screen.getByRole("button", { name: /Line 5 map/ })).toBeVisible();
    expect(container.querySelector("img")).toBeNull();
    expect(container).toHaveTextContent("No map is available for this station yet.");
  });
});
