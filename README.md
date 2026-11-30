# 파밍노트 — 로스트아크 · 메이플랜드 정보 허브

로스트아크 **거래소 시세·아이템 획득처**와 메이플랜드 **레벨별 사냥터·몬스터·맵·NPC·제보 시세**를 한 화면에서 찾는 단일 HTML 웹앱입니다. 메이플스토리(정식)는 보조 탭으로 남겨 두었습니다.

- **주력 탭**: 로스트아크 / 메이플랜드
- **보조 탭**: 메이플스토리 (샘플 시세·보스 드랍)
- **비공식 팬 정보 사이트**: 스마일게이트·넥슨·위젯 및 각 게임 운영진과 무관합니다.

---

## 1. 파일

| 파일 | 설명 |
| --- | --- |
| `index.html` | 사이트 본체. CSS·JS·SVG 아이콘 인라인. `file://`에서도 동작. |
| `data/maplestory-land.json` | 메이플랜드 시드 원본(아이템·몬스터·맵·NPC·레벨 가이드). **여기를 고치는 것이 데이터 수정의 시작** |
| `tools/embed-mapland.py` | JSON 검증 + `index.html` 내장 스냅샷 갱신. `--check`는 검증만. |
| `proxy/worker.js` | Cloudflare Worker 중계 서버. 로스트아크 Open API·Nexon Open API·메이플랜드 제보 KV. |
| `proxy/wrangler.toml` | Worker 배포 설정 예시. KV 바인딩은 주석 처리되어 있음. |
| `verify/test_logic.py` | 로직·데이터 정합성 검증 (24케이스) |
| `verify/test_worker.py` | Worker 계약·CORS·제보 검증 (17케이스) |
| `verify/test_browser.py` | 브라우저·반응형·폴백·접근성 검증 (131케이스) |
| `og-cover.png` | SNS 공유 미리보기(1200×630). `og:image`가 이 파일을 가리킴. |
| `preview-desktop.png` | 1440px 로스트아크 전체 화면 |
| `preview-mobile.png` | 390px 로스트아크 전체 화면 |
| `preview-mapland-desktop.png` | 1440px 메이플랜드(제보 이력 포함) 전체 화면 |
| `preview-mapland-mobile.png` | 390px 메이플랜드 전체 화면 |
| `README.md` | 이 문서 |

---

## 2. 바로 쓰기

`index.html`을 더블클릭하면 끝입니다. 로컬 서버가 필요 없습니다.

> `file://`에서는 브라우저 보안 정책상 `data/maplestory-land.json`을 fetch하지 못하므로 `index.html`에 내장된 스냅샷을 사용합니다. JSON 수정을 바로 반영하려면 `python3 -m http.server`로 열거나 아래 4번의 build를 실행하세요.

---

## 3. 현재 데이터 범위와 출처

### 로스트아크 (주력)
- **26종** 아이템: 재련 재료·각인서·상자·카드·전투 소비·생활 재료
- 각 아이템에 **군단장 레이드 / 어비스 던전 / 카오스 던전 / 필드 보스 / 생활 / 제작** 획득처와 입장 레벨·인원 조건
- 가격은 **골드**, 26종 모두 샘플 기준값. 전일 대비·거래량은 샘플입니다.
- 실제 Open API 연동 구조는 있으나 **키가 없어 현재는 기준값 시드**로 동작합니다. 화면에 항상 `샘플 데이터` 배지가 표시됩니다.

### 메이플랜드 (주력)
빅뱅 전(프리 빅뱅) 콘텐츠 기준입니다. **메이플랜드 2.0(2026-07-14 본서버 전환)** 이후 미니던전(개인 인스턴스)이 기본 사냥 동선이라는 안내를 화면에 넣었습니다.

| 데이터 | 수량 | 출처·기준 |
| --- | --- | --- |
| 아이템 | **54종** (이 중 시세 확인 16종) | 16종은 템차트(itemchart.net) **2026-11-30 13:31** 24시간 거래 건수·시세를 1회 정적 시드로 반영. 나머지는 시세 `자료 없음` |
| 몬스터 | **40종** | 메이플랜드 커뮤니티 공개 자료 정리 |
| 맵 | **42개** (마을·사냥터·미니던전·파티퀘스트·보스) | 커뮤니티 자료 기준 |
| NPC | **34명** | 커뮤니티 자료 기준 |
| 레벨 가이드 | **11구간** (8~15 ~ 160~200) | 커뮤니티 자료 기준, 스펙·패치에 따라 달라짐 |
| 미니던전 | **6개** | 버섯이 자라는 굴, 북치는 토끼의 은신처, 켄타우로스의 원탁, 부활하는 기억, 뉴트 보호구역, 기억이 닿지 않는 곳 |
| 몬스터 드랍 연결 | **68건** | 모든 아이템은 최소 1개 획득처(드랍 또는 파티퀘스트 보상)와 연결 |

**템차트는 원문 링크만 표시하고, 스크래핑·주기적 수집은 하지 않습니다.** 시세는 방문자 제보로만 갱신됩니다.
- 초기 기준값: `템차트 2026-11-30 13:31`
- 이후: 아이템 상세의 **시세 제보** 폼 → localStorage 또는 공유 KV
- 화면에는 항상 `초기 기준값` / `제보` / `자료 없음`을 구분해 표시합니다.

### 메이플스토리 (보조)
- **16종** 샘플 시세·보스/사냥터 드랍. Nexon Open API는 **경매장 시세 API를 제공하지 않으므로** 이 탭은 샘플 전용입니다.
- 로스트아크·메이플랜드의 완성도를 위해 보조 수준으로만 유지했습니다.

---

## 4. 메이플랜드 데이터 수정 방법

### 4.1 파일 구조

`data/maplestory-land.json`

```jsonc
{
  "meta": { "label": "메이플랜드", "updated": "2026-11-30", "priceSource": {...} },
  "items": [
    {
      "id": "ml-time-piece",          // 영문 소문자·숫자·하이픈, 고유
      "name": "시간 조각",
      "grade": "일반",                 // 일반/레어/에픽/유니크/레전더리 (사이트 분류용)
      "category": "재료",
      "price": 8979886,               // 메소, 모르면 null
      "volume": 4920,                 // 24시간 거래 건수, 모르면 null
      "source": "템차트",              // price가 있을 때만 source/asOf 함께
      "asOf": "2026-11-30 13:31",
      "note": "설명",
      "acquisition": "파티퀘스트 보상"  // 드랍 몬스터가 없을 때만 사용
    }
  ],
  "monsters": [
    {
      "id": "ml-wild-boar", "name": "와일드보어",
      "level": 28, "hp": 1200, "exp": 110, "kind": "일반",
      "note": "설명",
      "drops": [
        { "itemId": "ml-wild-boar-tusk", "feel": "보통", "rate": "확률 미공개" }
      ]
    }
  ],
  "maps": [
    {
      "id": "wild-boar-land-2", "name": "와일드보어의 땅 2",
      "region": "페리온", "type": "사냥터", "levelRange": "25~35",
      "miniDungeon": false, "party": "솔로",
      "route": "페리온 마을 → 오른쪽 포탈 → 와일드보어의 땅 2",
      "routeFrom": "페리온",
      "monsters": ["ml-wild-boar", "ml-ribbon-pig"],
      "note": "설명"
    }
  ],
  "npcs": [
    {
      "id": "npc-henesys-maya", "name": "마야", "role": "퀘스트",
      "mapId": "henesys-town",
      "services": ["초반 퀘스트"],
      "note": "설명"
    }
  ],
  "levelGuides": [
    { "min": 8, "max": 15, "mapIds": ["henesys-hunt-1", "slime-cave"], "note": "설명" }
  ]
}
```

### 4.2 추가·수정 절차

1. JSON을 고칩니다.
   - 새 아이템: `items`에 추가 → 그 아이템을 주는 몬스터의 `drops`에 `itemId`를 연결합니다. 드랍 몬스터가 없으면 `acquisition`을 적습니다.
   - 새 몬스터: `monsters`에 추가 → `maps[].monsters`에서 참조합니다. **모든 몬스터는 최소 1개 맵에 연결되어야 합니다.**
   - 새 맵: `maps`에 추가 → 몬스터 ID, NPC는 `npcs[].mapId`로 연결합니다.
   - 새 NPC: `npcs`에 추가하고 `mapId`를 실제 맵 ID로 넣습니다.
   - 새 레벨 구간: `levelGuides`에 추가하고 `mapIds`를 실제 맵 ID로 넣습니다.
2. 검증만: `python3 tools/embed-mapland.py --check`
3. 내장 스냅샷 갱신: `python3 tools/embed-mapland.py`
   - 검증 실패(끊어진 참조·가격 오류·드랍률 숫자 등)면 파일을 쓰지 않고 종료합니다.
4. HTTP로 열면 `data/maplestory-land.json`을 자동으로 읽습니다. `file://`로 열어도 되게 하려면 3번을 실행하세요.

### 4.3 자동 검사 항목

`tools/embed-mapland.py`가 전수 검사합니다.
- 모든 ID 고유·형식(`^[a-z0-9-]{1,64}$`)
- 모든 아이템: 가격은 null 또는 양의 정수, `source/asOf` 동시 존재
- **모든 아이템이 최소 1개 획득처와 연결**
- **모든 몬스터가 최소 1개 맵과 연결**
- 모든 맵의 몬스터 참조, 모든 NPC의 맵 참조, 모든 레벨 가이드의 맵 참조
- 드랍률은 확인 전까지 `"확률 미공개"`만 허용 (임의 숫자 금지)

---

## 5. 실시간 연동 구조 (API 키 보호)

### 5.1 원칙

**API 키를 브라우저 JS·공개 저장소에 절대 넣지 않습니다.**

```
[방문자 브라우저]  →  [Cloudflare Worker 중계]  →  [로스트아크 Open API / Nexon Open API]
   키 없음                키는 환경변수(secret)               공식 API
                              ↕
                    Cloudflare KV (메이플랜드 제보 시세)
```

`index.html`에는 **중계 서버 주소 하나**만 있습니다.

```js
window.FARMNOTE_CONFIG = {
  API_PROXY_URL: "",          // 예: "https://farmnote-proxy.<계정>.workers.dev"
  REQUEST_TIMEOUT_MS: 6000
};
```

- `API_PROXY_URL`이 비어 있으면 → 로스트아크는 기준값 시드, 메이플랜드는 localStorage 제보로 **정상 동작**합니다.
- 값이 있으면 → 로스트아크 `GET /api/lostark/market`, 메이플랜드 `GET /mapl-prices`를 시도하고, 실패하면 자동으로 시드/로컬로 폴백합니다.
- 폴백 시 배지가 `샘플 · 연결 실패` / `제보 · 서버 오류`로 바뀝니다. 실시간인 척하지 않습니다.

### 5.2 Worker 배포 절차 (운영자 계정 작업)

```bash
cd proxy
npm i -g wrangler
wrangler login

# 1) KV 생성 → 나온 id를 wrangler.toml의 [[kv_namespaces]] 주석 해제 후 입력
wrangler kv namespace create MAPL_KV

# 2) 키 등록 — 저장소·코드·wrangler.toml에 쓰지 말 것
wrangler secret put LOSTARK_API_KEY
wrangler secret put NEXON_API_KEY

# 3) 배포
wrangler deploy
```

- 로스트아크 키: **운영자(유현님) 명의**로 [로스트아크 Open API 개발자센터](https://developer-lostark.game.onstove.com/)에서 발급합니다. JWT를 `LOSTARK_API_KEY`에 넣습니다. 분당 요청 제한(기본 100회)이 있으므로 Worker가 5분 캐시를 둡니다.
- Nexon 키: [Nexon Open API](https://openapi.nexon.com/)에서 Nexon 계정으로 애플리케이션 등록 후 발급합니다. `NEXON_API_KEY`에 넣습니다.
- **키는 절대 GitHub에 커밋하지 않습니다.** `proxy/.gitignore`에 `.dev.vars`·`.env`·`.wrangler/`를 제외해 두었습니다.
- CORS는 `ALLOWED_ORIGIN`(기본 `https://monpick.github.io`)만 허용합니다. 로컬 개발 시에만 `http://localhost:8787` 등으로 바꿉니다.
- 배포 후 `wrangler tail`로 401/429/503을 확인하고, 사이트의 `API_PROXY_URL`에 Worker 주소를 넣습니다.

### 5.3 엔드포인트 계약

| 메서드 | 경로 | 설명 |
| --- | --- | --- |
| GET | `/health` | 키·KV 설정 여부 확인 |
| GET | `/api/lostark/market` | 로스트아크 거래소 → `{ok, updated, unit:"gold", items:[...]}`. 거래량은 API 미제공으로 `null` |
| GET | `/api/maple/character?name=` | Nexon Open API 캐릭터 기본 정보(키 사용 예시) |
| GET | `/mapl-prices` | 메이플랜드 아이템별 최신 제보·최근 5건 |
| POST | `/mapl-price` | 제보 저장 |

**POST `/mapl-price` 요청**
```json
{ "itemId": "ml-time-piece", "price": 9100000, "server": "스카니아", "channel": "1", "memo": "오전 거래" }
```
**응답**
```json
{ "ok": true, "item": { "price": 9100000, "at": "2026-11-30T04:55:00.000Z", "count": 3, "reports": [ ... ] } }
```

**GET `/mapl-prices` 응답**
```json
{ "ok": true, "updated": "2026-11-30T04:55:00.000Z",
  "items": { "ml-time-piece": { "price": 9100000, "at": "...", "count": 3, "reports": [ ... ] } } }
```

### 5.4 악용 방지 최소선

- 1회 1아이템, 가격은 **0보다 큰 정수**, 최대 999,999,999,999
- 서버 20자·채널 10자·메모 80자, 제어 문자 금지, 본문 2KB 제한
- **IP당 분당 5회**, **동일 IP·아이템 20초 쿨다운**
- IP는 KV 키에 SHA-256 해시 앞 8바이트로만 저장(원문 IP 저장 안 함)
- 인증(회원가입)은 넣지 않았습니다. 제보는 검증되지 않으며, **신고·숨김은 운영자가 수동 처리**합니다.
- KV는 최종 일관성(eventually consistent)이라 짧은 순간 제한이 새는 것을 완벽히 막지는 못합니다. 엄격한 제한이 필요하면 Durable Objects로 옮기세요.

### 5.5 메이플랜드 시세의 한계

- 메이플랜드는 **공식 API가 없습니다.** 자동 수집·스크래핑을 하지 않습니다.
- 초기 16종은 템차트 1회 집계를 정적으로 옮긴 값입니다.
- 이후 값은 **방문자 제보**이며, 조작·오타·장난이 섞일 수 있습니다. 참고용으로만 보세요.
- 공유 모드(`API_PROXY_URL` 설정)에서는 **중계 서버(KV)의 최신 제보가 이 브라우저의 제보보다 우선**합니다.
- 나머지 아이템은 시세 자료가 없어 `자료 없음`으로 표시합니다.

---

## 6. 광고 슬롯

| 위치 | ID | 설명 |
| --- | --- | --- |
| 로스트아크/메이플 상단 인피드 | `#adTopStd` | 히어로 아래 1개 |
| 메이플랜드 상단 인피드 | `#adTopMapland` | 레벨 추천 아래 1개 |
| 목록 하단 네이티브 1 | `#adNative1` | 공통 하단 |
| 목록 하단 네이티브 2 | `#adNative2` | 공통 하단 |

- 각 지면은 `AD` 라벨과 `광고 예시 지면` 문구를 유지합니다.
- 금융상품 비교·추천·중개·모집으로 읽힐 문구는 넣지 않았습니다. 교체 시에도 같은 기준을 지키세요.
- AdSense 코드로 교체할 때는 `AD` 라벨과 개인정보처리방침의 제3자 쿠키 고지를 함께 유지합니다.

---

## 7. 배포

기본 주소는 **`https://monpick.github.io/game-info-hub/`** 입니다. (2026-11-30 배포 완료 — 저장소 `monpick/game-info-hub`, GitHub Pages 소스 브랜치 `gh-pages`)

1. 저장소 루트에 `index.html`, `og-cover.png`, `data/`, `proxy/`, `robots.txt`, `sitemap.xml`, `README.md`를 둡니다.
   - `tools/`, `verify/`, `preview-*.png`는 배포본에 넣지 않습니다(개발·검증용).
2. `main`에 커밋한 뒤 `git push origin main:gh-pages`로 배포합니다.
3. 저장소 이름·경로가 다르면 다음을 같은 주소로 바꿉니다.
   - `index.html`: `canonical`, `og:url`, `og:image`, `twitter:image`, JSON-LD `url`
   - `robots.txt`의 `Sitemap` 줄, `sitemap.xml`의 `<loc>`·`<image:loc>`
4. Worker를 배포했다면 `index.html`의 `API_PROXY_URL`을 Worker 주소로 채웁니다.
5. 배포 후 확인:
   - 해시 주소는 `#/lostark`, `#/mapland`, `#/maple`입니다.
   - `file://` 샘플 모드, HTTP 샘플 모드, 프록시 연결 모드의 배지가 각각 맞는지
   - 모바일 320px에서 가로 스크롤이 없는지

---

## 8. 검증 결과 (2026-11-30)

| 구분 | 결과 |
| --- | --- |
| 데이터 정합성 | 메이플랜드 **54 아이템 / 40 몬스터 / 42 맵 / 34 NPC / 11 가이드 / 68 드랍 연결**, 끊어진 참조 **0건**, 획득처 없는 아이템 **0건**, 맵 없는 몬스터 **0건** |
| 로직 테스트 | **24/24 통과** (`verify/test_logic.py`) — 검색·등급·정렬 3종·빈 결과·특수문자·XSS 이스케이프·탭 상태·해시·제보 검증 10종·손상 데이터·서버 우선·레벨 추천·정합성 |
| Worker 테스트 | **17/17 통과** (`verify/test_worker.py`) — CORS 허용/차단, OPTIONS, 로아 정규화, 넥슨 조회, 제보 검증 8종, 쿨다운, 분당 제한, KV 조회, 키/KV 누락 |
| 브라우저 테스트 | **131/131 통과** (`verify/test_browser.py`) — 로아·메랜 기능, 제보 저장/새로고침 유지/손상 복구, 해시·뒤로가기, 탭 상태, 1920~320px, file://·로컬 HTTP·JS 끔·프록시 성공/실패 |
| 콘솔·페이지 에러 | 정상 컨텍스트 **0건** (프록시 차단 시나리오의 의도된 네트워크 오류 3건 제외) |
| 가로 오버플로우 | 1920/1440/1024/768/390/360/320px **모두 0** (로아·메랜 각각) |
| 이미지 | 페이지 내 `<img>` 없음, 깨진 이미지 **0건** |
| 접근성 기본 | 이름 없는 버튼/링크 **0건**, 모달 포커스 트랩·Escape, 탭 화살표/Home/End 이동 확인 |

### 검증 재현

```bash
export LD_LIBRARY_PATH=/workspace/tmp/local-libs/usr/lib/x86_64-linux-gnu
python3 verify/test_logic.py
python3 verify/test_worker.py
python3 verify/test_browser.py
```

브라우저 테스트는 `file://`, 로컬 HTTP 서버, JS 끔, 목 프록시(성공·실패)를 모두 실행하고 `preview-*.png`를 다시 저장합니다.

### 눈으로 확인한 것 / 자동 검사만 한 것

- **눈으로 확인**: 데스크톱·모바일 로스트아크 첫 화면과 표, 메이플랜드 첫 화면·레벨 추천·TOP 목록·통합 검색·아이템 상세·제보 폼/이력 (`preview-*.png` 및 확대 캡처)
- **자동 검사만**: 320~1920px 전 구간 오버플로우, 콘솔/페이지 에러, 깨진 이미지, 접근성 이름, localStorage 손상 복구, 프록시 목 응답, 해시 뒤로/앞으로

---

## 9. 알려진 한계

- **로스트아크 실시간 연동은 실제 키로 검증하지 못했습니다.** 키 발급·Worker 배포는 운영자 계정 작업이라 이번 범위에서 제외했습니다. 구조·검증·폴백만 완성했습니다.
- 로스트아크 Open API는 **거래량을 제공하지 않습니다.** 실시간 모드에서 거래량은 `—`입니다.
- 로스트아크 아이템 획득처는 API가 아니라 **시드 데이터**입니다. 실제 게임과 다를 수 있습니다.
- 메이플랜드는 공식 API가 없어 **커뮤니티 자료 + 방문자 제보**입니다. 시세 16종 외에는 `자료 없음`입니다.
- 드랍 확률은 확정 자료가 없어 숫자로 만들지 않고 **`확률 미공개`**로 표시합니다. 몬스터 HP·EXP·레벨도 커뮤니티 기준이라 패치에 따라 다를 수 있습니다.
- 일부 사냥터·보스 맵은 **등록된 NPC가 없습니다.** 화면에는 `등록된 NPC 없음`으로 표시됩니다.
- 메이플랜드 맵 42개 중 마을·일부 사냥터만 수록했습니다. 모든 지역을 채운 것은 아닙니다.
- 제보 시세는 **조작될 수 있습니다.** 신고·숨김은 운영자 메일로 받아 수동 처리합니다.
- 브라우저 검증은 Chromium 기준입니다. Safari·Firefox는 별도 확인이 필요합니다.
- KV 기반 제한은 최종 일관성 때문에 순간적으로 새는 것을 완전히 막지 못합니다.

---

## 10. 개인정보·면책

- **개인정보처리방침**: 바닥글 → 모달. 회원가입·서버 개인정보 수집 없음, 입력값은 브라우저에서만 처리, 최근 본 아이템·제보는 localStorage, 공유 모드에서는 KV, 제보 시 중계 서버(Cloudflare) 접속 기록에 IP가 남을 수 있음, Google AdSense 쿠키 고지.
- **면책**: 비공식 팬 사이트, 게임사(스마일게이트·넥슨·위젯) 무관, 상표는 각 권리자 소유, 시세는 참고용·조작 가능, 현금거래·계정거래·중개 알선 아님.
- **문의·제보 삭제·오류 신고**: monpick.contact@gmail.com
- 시행일: 2026-11-30

---

## 11. 남은 교체·작업

- [ ] 로스트아크 Open API 키 발급(운영자 명의) → Worker `LOSTARK_API_KEY`
- [ ] Nexon Open API 키 발급 → Worker `NEXON_API_KEY`
- [ ] Cloudflare KV `MAPL_KV` 생성 → `wrangler.toml` 바인딩
- [ ] Worker 배포 → `index.html`의 `API_PROXY_URL` 한 줄 채우기
- [ ] 실제 키로 로스트아크 응답·CORS·429 동작 확인
- [ ] 메이플랜드 시세 16종 이외 자료 수집(템차트 외 출처는 링크·표기 방식 확인)
- [ ] 맵·NPC·몬스터 추가 수집(현재 42맵·34NPC)
- [ ] 광고 지면을 실제 AdSense 코드로 교체(금융 문구 금지 유지)
- [ ] Safari/Firefox 교차 브라우저 확인
