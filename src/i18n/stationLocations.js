import names from "../../server/seoulStationNames.js";

// Some signs use a shortened station name or refer to a connecting line
// outside the station search index. These are display labels, not aliases.
const directionNames = {
  서빙고: "Seobinggo", 남영: "Namyeong", 신답: "Sindap", 용두: "Yongdu", 용답: "Yongdap",
  뚝섬유원지: "Ttukseom Resort", 서울대: "Seoul Nat’l Univ.", 도림천: "Dorimcheon",
  신정네거리: "Sinjeongnegeori", 양천구청: "Yangcheon-gu Office", 삼송: "Samsong",
  별내별가람: "Byeollae Byeolgaram", 효창공원: "Hyochang Park", 석남: "Seongnam", 까치울: "Kkachiul",
};

export function englishDirection(station, line) {
  const labels = names[station];
  const unique = new Set(Object.values(labels || {}));
  return labels?.[line] || (unique.size === 1 && [...unique][0]) || directionNames[station];
}

// Preserve multi-landmark signs as a single location. In particular, "between"
// codes are not a recommended boarding door or two separate elevators.
const locations = {
  "대합실(F계단 측, 3~5번 출구 방향)": "Stairs F · Toward exits 3–5",
  "1번 출구(대합실 내)": "Exit 1 · Inside the concourse",
  "2번 출구(대합실 내)": "Exit 2 · Inside the concourse",
  "대합실(1,2,3,4번 출구 화장실 방향)": "Toward the restrooms at exits 1–4",
  "고색안전실 측": "By the station office",
  "환승통로(경사형)": "Transfer corridor · Inclined lift",
  "대합실(경사형)": "Concourse · Inclined lift",
  "대합실(1번 출구 세븐일레븐 옆)": "Exit 1 · By 7-Eleven",
  "2번 출구(역사 화장실 앞)": "Exit 2 · By the restroom",
  "장암 임시정거장": "Jangam temporary stop",
  "대합실(B1, 4번 출구 화장실 앞)": "B1 · Restroom near exit 4",
  "E/S 11호기 옆": "By escalator 11",
  "대합실(1번 출구)": "Concourse · Exit 1",
  "환승통로": "Transfer passage",
  "환승통로(1,3호선)": "Lines 1 & 3 transfer",
  "환승통로(2호선 시청방향)": "Line 2 transfer toward City Hall",
  "환승통로(2,4호선)": "Lines 2 & 4 transfer",
  "환승통로(1호선)": "Line 1 transfer",
  "환승통로(6호선)": "Line 6 transfer",
  "환승통로(모란방면)": "Transfer toward Moran",
  "환승통로(암사방면)": "Transfer toward Amsa",
  "환승통로(방화 방면)": "Transfer toward Banghwa",
  "환승통로(마천 방면)": "Transfer toward Macheon",
  "8,9번(지하상가) 출구 사이": "Exits 8–9 · Underground shops",
  "신설동 방면4-8": "Toward Sinseoldong · 4-8",
  "4번 출구(육교) 측": "Exit 4 · Footbridge",
  "구의 방면7-3, 6번 출구 측": "Toward Guui · 7-3 · Exit 6",
  "강변 방면7-2, 2번 출구 측": "Toward Gangbyeon · 7-2 · Exit 2",
  "3,4번 출구 측": "Exits 3 and 4",
  "6,7번 출구 사이(공영주차장입구)": "Exits 6–7 · Public parking",
  "4,5번 출구 측": "Exits 4 and 5",
  "쌍문 방면6-1(1호선 소요산방면)": "Ssangmun 6-1 · Line 1 to Soyosan",
  "쌍문 방면6-1(1호선 인천방면)": "Ssangmun 6-1 · Line 1 to Incheon",
  "3,4,5번 출구 중심": "Between exits 3, 4 and 5",
  "1,2번 출구 측": "Exits 1 and 2",
  "5,6번 출구 측": "Exits 5 and 6",
  "1번 출구 측(대합실 내)": "Exit 1 · Concourse",
  "2번 출구 측(대합실 내)": "Exit 2 · Concourse",
  "고객안전실 측": "By the station office",
  "내부 상선측": "Inside · Upbound",
  "내부 하선측": "Inside · Downbound",
  "고개안전실 측(지하2층)": "B2 · By the station office",
  "명일 방면3-2, 3-3 사이": "Toward Myeongil · Between 3-2 and 3-3",
  "고덕 방면4-3, 4-4 사이": "Toward Godeok · Between 4-3 and 4-4",
  "2번 출구 측(역사 화장실 앞)": "Exit 2 · By the restroom",
  "2번 출구 측, 합정 방면4-4": "Exit 2 · Toward Hapjeong 4-4",
  "신내, 봉화산 방면8-3": "Toward Sinnae and Bonghwasan · 8-3",
  "모란방면(하선)": "Toward Moran · Downbound",
  "별내방면(상선)": "Toward Byeollae · Upbound",
  "몽촌토성 방면 3-2,3-3 사이": "Toward Mongchontoseong · Between 3-2 and 3-3",
  "가락시장 방면 3-4,4-1 사이": "Toward Garak Market · Between 3-4 and 4-1",
  "대합실": "Concourse",
  "대합실(6,7번 출구 사이)": "Concourse · Between exits 6 and 7",
  "대합실(1,2번 출구 사이)": "Concourse · Between exits 1 and 2",
  "대합실(F계단 측)": "Concourse · Stairs F",
  "대합실(B3)": "B3 concourse",
  "대합실(B2)": "B2 concourse",
  "대합실(지하2층)": "B2 concourse",
  "대합실(지하3층)": "B3 concourse",
  "대합실(B2-B1)": "B2–B1 concourse",
  "대합실(지하4층 화장실)": "B4 concourse · Restroom",
  "대합실(고객상담실 앞)": "Concourse · In front of customer service",
  "대합실(고객상담실 옆)": "Concourse · By customer service",
  "대합실(B1, 4번 출구 측 화장실 앞)": "B1 · Restroom near exit 4",
  "대합실(1번출구)": "Concourse · Exit 1",
  "여자화장실 인접": "By the women’s restroom",
  "고객안전실 인접": "Near the station office",
  "고객안전실 옆": "By the station office",
  "(나)고객안전실 인접": "Near station office B (나)",
  "고객안전실 앞": "In front of the station office",
  "고객안전실 내부": "Inside the station office",
  "1번출구방면 게이트 안쪽": "Inside the gates toward exit 1",
  "2번출구방면 게이트 안쪽": "Inside the gates toward exit 2",
  "8호선 연결통로방면 게이트 옆": "By the gates toward Line 8",
  "아이센터 옆": "By the i-Center",
  "고객안전실 방면 게이트 옆": "By the gates toward the station office",
  "고객안전실방면 게이트 옆": "By the gates toward the station office",
  "9호선 환승게이트 옆": "By the Line 9 transfer gates",
  "③,④방면 출구 옆": "By exits 3 and 4",
  "승강지원단 옆": "By the boarding assistance team",
  "대합실중앙 안내센터 내부": "Inside the central concourse info desk",
  "대합실 러너스테이션 인접": "Concourse · Near Runner Station",
  "게이트 옆": "By the gates",
  "화장실 옆": "By the restroom",
  "2층 게이트 옆": "2F · By the gates",
  "①,④출구방면 게이트 안쪽": "Inside the gates toward exits 1 and 4",
};

export function locationLabel(place, language) {
  if (language !== "en") return place;
  const level = place.match(/^(B\d+|\d+F) /)?.[1];
  const text = level ? place.slice(level.length+1) : place;
  if (!Object.hasOwn(locations,text)) return place;
  return level ? level+" · "+locations[text] : locations[text];
}
