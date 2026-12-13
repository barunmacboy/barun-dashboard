// 🗂 주문 데이터 화면 — barun.db 표 찾아보기 + 바로 조치(2026-10-21 사장님: "디비도 현황판에서 접근하고 어떤 액션이든 바로",
//   "더이상 구글 스프레드시트를 사용하지 않을 수 있을 정도의 기능").
// 읽기: GET /api/db/tables · /api/db/rows?table=&q=&preset=&f=<필터 JSON>&sort=칸:asc,칸:desc&offset= · /api/db/values?col=&find= · /api/db/history?key=
//   (dashboard/dbview.py, 읽기 전용 — 정렬·필터·맞물린 개수는 서버에서, 주문 시트는 DB 원본이면 격자의 지금 값)
// 조치: POST /api/action {action:"db", kind, ...} → notify/actions.py → 주문 시트는 ops/orderedit.py(줄·먼저 고친 사람·회차 확인, 누른 사람 이름으로 일지)
// 주문 시트: 칸을 한 번 눌러 고치기(고치면 바로 저장 — 2026-10-24, 잇단 칸은 0.4초 모아 한 번에) · 줄 여러 개 골라 같은 값 넣기 · 할 일 묶음 · 줄 나누기·옮기기·지우기·문제 표시 · 재고 줄 추가
//   2026-10-23: 격자의 모든 열·열 숨김/고정 · 시트 색·칸 메모·선택 목록(grid_meta) · 여러 칸 붙여넣기·아래로 채우기(미리보기) · 바꾼 기록·되돌리기(/api/db/audit, sheet_undo)
(() => {
  const $ = (id) => document.getElementById(id);
  const E = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  // 그림은 SVG만(2026-10-25 사장님 "이모지 최소화") — 공용 IC(index.html) + 여기서만 쓰는 것
  const LIC = { copy: 'M9 9h11v11H9zM5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1', left: 'M15 18l-6-6 6-6' };
  const svg = (n) => { const d = (window.IC || {})[n] || LIC[n]; return d ? `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>` : ''; };
  const I = (n, cls) => { const e = E('span', 'dic' + (cls ? ' ' + cls : '')); e.innerHTML = svg(n); return e; };
  const IB = (b, n, label, after) => { b.textContent = ''; if (after) b.append(label, I(n)); else b.append(I(n), label); return b; };   // 글 + 그림 버튼
  const noE = (t) => (window.noEmoji ? window.noEmoji(t) : String(t ?? ''));
  // 2026-11-06: 503 같은 HTML 오류 페이지면 .json()이 'Unexpected token <'을 그대로 보여 줬음 → 상태 번호로(오류로 던져 저장은 '저장 안 됨'·다시 저장 길로)
  const readJ = async (r) => { try { return await r.json(); } catch (e) { throw new Error(`서버가 응답하지 않아요(${r.status})`); } };
  const fetchJ = async (p, opts) => readJ(await (window.barunFetch || fetch)(p, opts));
  // 오류 한 줄(2026-11-12 화면 글): 연결이 끊긴 것은 할 일까지, 서버가 준 한국어는 그대로, 영어 원문(Failed to fetch 등)은 쉬운 말로
  const errText = (e) => { const m = noE(String((e && e.message) || e || '')).trim(); return /failed to fetch|networkerror|load failed|network|aborted?/i.test(m) ? '인터넷 연결을 확인하고 다시 해 주세요.' : /[가-힣]/.test(m) ? m : '서버에서 오류가 났어요. 잠시 뒤 다시 해 주세요.'; };
  const won = (v) => (+v).toLocaleString('ko-KR') + '원';
  const COLNAME = { lead_id: '번호', title: '상품', quantity: '수량', state: '상태', profit: '수익', cost_krw: '도착원가', market_krw: '시장가', plan: '계획가',
    marks: '표시', reason: '판정 이유', waiting: '대기', updated: '고친 시각', source_key: '원천 번호', country: '나라', site: '사이트', currency: '통화', unit_price: '단가', fx_krw: '환율',
    checked_at: '확인 시각', status: '상태', notes: '메모', platform: '플랫폼', account: '판매 계정', listing_id: '상품 번호', name: '상품명', qty: '수량', price: '가격', seller_code: '판매자 코드',
    group_no: '그룹 번호', at: '시각', action: '한 일', applied: '적용', ok: '성공', summary: '요약', approved_by: '승인한 사람', tab: '탭', row: '행', receiver: '받는 분',
    option: '옵션', progress: '진행상태', intl_tracking: '해외송장', kr_invoice: '국내송장', fwd_request: '배대지 신청번호', memo: '메모', problem: '문제', key: '주문 키',
    ordered_at: '주문일', claim_status: '클레임', paid: '결제액', courier: '택배사', invoice: '송장', src: '출처', field: '칸', old: '전 값', new: '새 값',
    ordered: '주문일시', shop: '구매처', shop_price: '공홈가', shop_order: '공홈주문번호', ship_mode: '배송방식', intl_carrier: '해외운송사', fwd_center: '배대지센터',
    ship_cost: '배송비', margin: '수익률', send_qty: '보낼수량', order_no: '주문번호', due: '발송기한', settle: '입금액', cost: '원가', stock_note: '재고안내', point: '포인트',
    tax_rate: '세율', handling: '처리 방식', ref: '근거', claim: '클레임', claim_at: '클레임 시각', order_id: '주문번호', line_id: '줄 번호', product_id: '상품 번호',
    tel: '연락처', zip: '우편번호', addr: '주소', ship_memo: '배송메모', pccc: '통관부호', stock_note: '재고안내', nation: '국가',
    // 2026-11-12: 정렬·필터 칸 고르기에 'id'·'measured_krw' 같은 영어 칸 이름이 그대로 보이던 것
    id: '고유 번호', seq: '순서', profit_naver: '네이버 수익', profit_coupang: '쿠팡 수익', registered: '등록됨', item_key: '상품 키', vat_factor: '부가세 배수',
    local_shipping: '현지 배송비', freight_krw: '운송비', in_stock: '재고 있음', evidence: '증거', user_price: '직접 넣은 가격', user_currency: '직접 넣은 통화',
    user_at: '직접 넣은 시각', user_ref: '직접 넣은 근거', measured_krw: '실측 원가', measured_freight_krw: '실측 운송비', measured_at: '실측 시각', measured_ref: '실측 근거',
    measured_opt_qty: '실측 옵션 수량', measured_freight_qty: '실측 운송 수량', cost_origin: '원가 출처', cost_at: '원가 시각', product_no: '상품번호', origin_no: '원상품 번호',
    link_origin: '원상품 연결', link_at: '연결 시각', barcode: '바코드', ids: '등록 번호', dir: '기록 폴더', kind: '종류', source: '출처', role: '맡은 곳', body: '내용',
    priority: '우선순위', created: '만든 시각', parent: '상위 항목', data: '자료' };
  const STATES = ['후보', '정밀확인', '탈락', '외부대기', '끝'];
  // 표 이름은 화면에서만 쉬운 말로(2026-11-12 리뉴얼: '일 표'·'원천 상품'·'주문 변경 이력'이 내부 이름 그대로 보이던 것). 서버 이름표는 그대로
  const TABLE_KO = { sheet_rows: '주문 시트', orders: '쿠팡·네이버 주문', order_ledger: '주문 처리 방식', order_events: '주문 바뀐 기록', sourcing_leads: '소싱 후보',
    sources: '구매처 상품', listings: '판매 상품', registrations: '상품 등록 기록', items: '일 목록' };
  const tableName = (name, label) => TABLE_KO[name] || label || name;
  // 보기 상태 = 표·찾기·할 일 묶음·열 필터·정렬·페이지·숨긴 열·고정 열 — 주소(#data?…)에 남아 새로고침·공유해도 그대로, '보기 저장'은 이 브라우저(localStorage)에
  const DEF = (t) => ({ table: t, q: '', preset: t === 'sheet_rows' ? '진행 중' : t === 'order_ledger' ? '미정' : '', offset: 0, filters: [], sort: [], hide: [], show: [],
    pin: t === 'sheet_rows' ? ['tab', 'row', 'receiver'] : [] });   // 주문 시트는 탭·행·받는 분을 왼쪽에 고정(오른쪽으로 넘겨도 누구 줄인지 보이게, 10/23 사장님 "285mm 뒤 정보를 볼 수 없어")
  // 바꾼 기록에서 되돌릴 수 있는 일(ops/orderedit.undo와 같게)
  const UNDO_OPS = ['칸', '일괄', '붙여넣기', '채우기', '되돌리기', '설정', '메모', '색', '지우기', '줄옮기기', '줄복사'];   // 서버 orderedit.undo가 되돌리는 것
  let cur = DEF('sheet_rows'), last = null, sel = null, built = false;
  let cell2 = null, drag = false;   // 범위 고르기 끝 칸(Shift·끌기) — 합계·복사용
  let cell = null;       // 주문 시트에서 고른 칸 {k: 탭:행, c} — 위 '칸 내용' 줄에 전체 값(엑셀 수식 입력줄처럼, 10/23 사장님)
  let queued = {};                               // 회차 중 서버 대기열에 들어간 칸 {tab:row:col → {new, by, at}}(ops/orderedit.py, 2026-10-28) — 끝나면 서버가 저장
  let pending = {}, picked = new Set();          // 주문 시트: 아직 저장 안 한 칸 {tab:row:col → edit}(고치면 곧바로 저장 — autoSave), 고른 줄 {tab:row}
  const isSheet = () => cur.table === 'sheet_rows';
  const rid = (r) => `${r.tab}:${r.row}`;

  const fmt = (k, v) => {
    if (k === 'account') return window.acctLabel ? window.acctLabel(v) : (v || '바른청년');   // 쿠팡 판매 계정(비면 바른청년, 2026-11-13)
    if (v == null || v === '') return '';
    if (['profit', 'cost_krw', 'market_krw', 'price', 'paid', 'settle'].includes(k) && !isNaN(+v) && String(v).trim() !== '') return won(v);
    if (typeof v === 'string' && (v.startsWith('[') || v.startsWith('{'))) { try { const j = JSON.parse(v); return Array.isArray(j) ? j.join(', ') : Object.entries(j).map(([a, b]) => `${a === 'naver' ? '네이버' : a === 'coupang' ? '쿠팡' : a} ${typeof b === 'number' ? b.toLocaleString('ko-KR') : (typeof b === 'object' ? JSON.stringify(b) : b)}`).join(' · '); } catch (e) { /* 그대로 */ } }
    { const d = String(v).trim().match(/^(\d{4})-(\d\d)-(\d\d)[T ](\d\d:\d\d)(:\d\d(\.\d+)?)?(Z|[+-]\d\d:?\d\d)?$/); if (d) return `${+d[1] !== new Date().getFullYear() ? d[1] + '/' : ''}${d[2]}/${d[3]} ${d[4]}`; }   // 날짜·시각은 MM/DD HH:mm(올해가 아니면 연도까지)
    if (k === 'shop' && /^https?:\/\//i.test(String(v).trim())) { try { return new URL(String(v).trim()).hostname.replace(/^www\./, ''); } catch (e) { /* 그대로 */ } }   // 구매처 칸에 주소 전체가 든 줄은 사이트 이름만
    if (k === 'field') return COLNAME[v] || String(v);          // 주문 바뀐 기록의 칸 이름(progress·invoice…)도 화면 말로
    if (CODE_COLS.includes(k)) return ko(v);     // 플랫폼 상태 코드·플랫폼 이름은 사람 말로(값·필터는 원래 코드 그대로)
    return /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(String(v)) ? noE(v) : String(v);   // 보이는 값의 이모지만 걷음(값은 그대로)
  };
  const badgeCls = (v) => /탈락|반려|실패|SUSPENSION|PROHIBITION|판매중지|판매금지|CANCEL|취소|반품|미정/.test(v) ? 'bad' : /정밀확인|등록준비|대기|심사|OUTOFSTOCK|품절|요청중|필요/.test(v) ? 'warn' : /등록|승인완료|SALE|판매 ?중|ok|끝|발송완료|배송완료|구매확정|해외구매|재고발송/.test(v) ? 'ok' : '';
  // 상태 표시: '해외발송(신청대기)'처럼 괄호 덧말이 붙은 시트 값은 큰 말 + 작은 덧말(2026-11-12 휴대폰 점검)
  const badge = (v, cls) => {
    const s = String(v ?? ''), m = s.match(/^(.+?)\s*\((.+)\)\s*$/), b = E('span', cls == null ? 'badge ' + badgeCls(s) : cls);
    if (m) { b.append(m[1]); b.append(E('small', 'bsub', m[2])); b.title = s; } else b.textContent = s;
    return b;
  };

  // 2026-10-24 사장님 "사용성을 극한으로, 모바일까지": 위 머리글을 줄이고(표가 화면 위쪽부터) 찾기 옆 한 줄에 필터·보기·재고 줄·바꾼 기록,
  //   걸린 필터는 늘 보이게, 휴대폰은 줄마다 카드(누가·무엇·지금 단계·기한) — 표가 필요하면 [표로 보기]
  function build() {
    const root = $('p-data'); if (!root || built) return; built = true;
    skCss();
    root.innerHTML = '';
    const card = E('div', 'card dt-card');
    const tools = E('div', 'dt-tools');
    const fp = E('div', 'dt-fpanel'); fp.id = 'dt-fpanel'; fp.hidden = true;
    const au = E('div', 'dt-form dt-audit'); au.hidden = true;
    const sc = E('div', 'dt-scroll'); sc.append(E('div', 'dt-wrap', null));   // 넘김 끝 그림자를 표 밖(겉 상자)에 겹침 — 아래 CSS
    hNav(sc);
    card.append(E('div', 'dt-tables', null), tools, fp, au, E('div', 'dt-presets', null), E('div', 'dt-facets', null), E('div', 'dt-active', null),
      Object.assign(E('div', 'dt-fx'), { hidden: true }), sc, E('div', 'dt-more', null));
    root.append(card, Object.assign(E('div', 'dt-bar'), { id: 'dt-bar', hidden: true }), Object.assign(E('div', 'card dt-detail'), { id: 'dt-detail', hidden: true }));
    fitWatch(card);
    if (window.barunDrawer) {   // 공용 서랍(index.html): aria-modal·Tab 가두기·닫으면 연 자리로 — 필터·바꾼 기록은 넓은 화면에서만 서랍(휴대폰은 제자리)
      const wide = () => matchMedia('(min-width: 761px)').matches;
      window.barunDrawer($('dt-detail'), { label: '줄 자세히' }); window.barunDrawer(fp, { label: '필터·정렬', modal: wide }); window.barunDrawer(au, { label: '바꾼 기록', modal: wide });
    }
    const q = E('input', 'dt-q'); q.type = 'search'; q.placeholder = '받는 분·상품·주문번호·송장·전화'; q.setAttribute('aria-label', '찾기'); q.enterKeyHint = 'search';
    let t;
    const now = () => { clearTimeout(t); cur.q = q.value.trim(); cur.offset = 0; return load(); };
    q.oninput = () => { clearTimeout(t); t = setTimeout(now, 300); };
    q.onkeydown = (e) => {        // Enter = 바로 찾고 한 줄뿐이면 그 줄을 엶(송장·주문번호로 찾을 때) · Esc = 지움
      if (e.key === 'Enter') { e.preventDefault(); now().then(() => { if (last && last.rows.length === 1) openRow(last.rows[0]); else if (matchMedia('(pointer: coarse)').matches) q.blur(); }); }
      else if (e.key === 'Escape' && q.value) { e.stopPropagation(); q.value = ''; now(); }
    };
    const tb = (txt, cls, fn) => { const b = E('button', 'btn sm ghost dt-tb ' + cls, txt); b.type = 'button'; b.onclick = fn; return b; };
    const bs = E('div', 'dt-tbtns');
    const vw = E('div', 'segctl dt-view'); vw.setAttribute('role', 'group'); vw.setAttribute('aria-label', '보기 방식');   // 2026-11-12: '표로 보기'·'카드로 보기' 한 버튼이 화면마다 글이 달라 헷갈리던 것 → 늘 '카드 | 표'
    for (const [v, t] of [['cards', '카드'], ['grid', '표']]) { const b = E('button', null, t); b.type = 'button'; b.dataset.v = v; b.onclick = () => { if (viewMode() !== v) setView(v); }; vw.append(b); }
    bs.append(tb('필터·정렬', 'dt-fbtn', () => { fp.hidden = !fp.hidden; panel(); if (!fp.hidden) fp.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }),
      vw,
      IB(tb('', 'dt-sbtn', () => stockDialog()), 'plus', '재고 넣기'),
      tb('바꾼 기록', 'dt-abtn', () => auditPanel()));
    bs.querySelector('.dt-abtn').title = '바꾼 기록 보기·되돌리기';
    edgeFade(bs); edgeFade(card.querySelector('.dt-tables'));
    const sv = E('span', 'dt-save'); sv.hidden = true; sv.setAttribute('role', 'status'); sv.setAttribute('aria-live', 'polite');   // 바로 저장 상태(저장 중·저장됨·되돌리기)
    tools.append(q, bs, sv);
  }
  // 목록 모양: 표(엑셀처럼) · 카드(휴대폰) — 고르지 않았으면 화면 폭으로(760px 이하 = 카드)
  const NARROW = matchMedia('(max-width: 760px)');
  const TOUCHY = matchMedia('(max-width: 1023px), (pointer: coarse)');   // 휴대폰·태블릿(손가락) — 표 높이(fitH)
  const viewMode = () => { let v = ''; try { v = localStorage.getItem('barun.dt.view') || ''; } catch (e) { /* 없음 */ } return v === 'grid' || v === 'cards' ? v : (NARROW.matches ? 'cards' : 'grid'); };
  function setView(v) { try { localStorage.setItem('barun.dt.view', v === (NARROW.matches ? 'cards' : 'grid') ? '' : v); } catch (e) { /* 없음 */ } if (last) render(); }
  NARROW.addEventListener('change', () => { if (last && built) render(); });

  // ── 주소(#data?…)·저장한 보기 ──
  function saveHash() {
    const s = { t: cur.table, p: cur.preset };
    if (cur.q) s.q = cur.q; if (cur.offset) s.o = cur.offset; if (cur.filters.length) s.f = cur.filters; if (cur.sort.length) s.s = cur.sort;
    if (cur.hide.length) s.h = cur.hide; if (cur.show.length) s.sh = cur.show; if (cur.pin.join() !== DEF(cur.table).pin.join()) s.pin = cur.pin;
    const h = '#data?' + encodeURIComponent(JSON.stringify(s));
    if (location.hash !== h) history.replaceState(history.state, '', h);   // 자세히를 연 표시(뒤로 가기 = 닫기)는 그대로
  }
  function fromState(s) {
    if (!s || typeof s.t !== 'string') return false;
    const d = DEF(s.t);
    cur = Object.assign(d, { q: typeof s.q === 'string' ? s.q : '', preset: typeof s.p === 'string' ? s.p : d.preset, offset: Math.max(0, +s.o || 0),
      filters: Array.isArray(s.f) ? s.f.filter((f) => f && typeof f.c === 'string' && typeof f.op === 'string' && (f.op !== 'in' || Array.isArray(f.vs))) : [],
      sort: Array.isArray(s.s) ? s.s.filter((x) => typeof x === 'string') : [],
      hide: Array.isArray(s.h) ? s.h.filter((x) => typeof x === 'string') : [], show: Array.isArray(s.sh) ? s.sh.filter((x) => typeof x === 'string') : [], pin: Array.isArray(s.pin) ? s.pin.filter((x) => typeof x === 'string') : d.pin });
    const qi = document.querySelector('.dt-q'); if (qi) qi.value = cur.q;
    return true;
  }
  function readHash() {
    const m = location.hash.match(/^#data\?(.+)$/); if (!m) return false;
    try { return fromState(JSON.parse(decodeURIComponent(m[1]))); } catch (e) { return false; }
  }
  const VIEWS = 'barun.dataViews';
  const views = () => { try { return JSON.parse(localStorage.getItem(VIEWS) || '{}') || {}; } catch (e) { return {}; } };
  const putViews = (v) => { try { localStorage.setItem(VIEWS, JSON.stringify(v)); return true; } catch (e) { return false; } };

  // ── 필터·정렬 도우미 ──
  const isNum = (c) => ((last && last.numeric) || []).includes(c);
  const isDate = (c) => ((last && last.dates) || []).includes(c);
  const cname = (c) => COLNAME[c] || (last && last.heads && last.heads[c]) || c;
  // 화면에 그릴 칸 = 숨긴 칸 빼고, 고정한 칸을 앞으로(시트 열 구조는 그대로 — 보기만)
  // 휴대폰(760px 이하) 기본 고정은 탭·행만 — 받는 분까지 붙이면 넘겨 볼 칸이 화면의 30%뿐(10/24). 직접 고정을 바꿨으면 그대로
  const pinned = (c) => cur.pin.includes(c) && !(NARROW.matches && c === 'receiver' && cur.pin.join() === DEF(cur.table).pin.join());
  // 탭마다 기본으로 숨기는 칸(서버 dbview.tab_hide — 2026-11-09 사장님: 일본 탭 주문일시·국가, 국가는 기타유럽만). 열 보이기에서 켜면 cur.show로 보임
  const tabHide = () => { const t = isSheet() && last && tabPicked(); return (t && (last.tab_hide || {})[t]) || []; };
  const hidden = (c) => cur.hide.includes(c) || (tabHide().includes(c) && !cur.show.includes(c));
  const visCols = () => { const cs = last.cols.filter((c) => !hidden(c)); const p = cur.pin.filter((c) => cs.includes(c)); return [...p, ...cs.filter((c) => !p.includes(c))]; };
  const blankName = (c, v) => (c === 'account' ? fmt(c, v) : v == null || v === '' ? (c === 'platform' ? '재고·수동' : '빈칸') : CODE_COLS.includes(c) ? ko(v) : String(v));
  function setFilter(c, f) { cur.filters = cur.filters.filter((x) => x.c !== c); if (f) cur.filters.push(f); cur.offset = 0; }
  function toggleVal(c, v) {        // 칩: 같은 칸에서 여러 값 고르기(누르면 넣고, 다시 누르면 뺌)
    const f = cur.filters.find((x) => x.c === c && x.op === 'in');
    const vs = f ? f.vs.slice() : [];
    const i = vs.indexOf(v); if (i >= 0) vs.splice(i, 1); else vs.push(v);
    setFilter(c, vs.length ? { c, op: 'in', vs } : null);
  }
  function pickVal(c, v, multi) {   // 칩 누르기 = 그것만(독일 고른 채 프랑스 누르면 독일 풀림, 10/23 사장님) · 다시 누르면 전체 · ⌘/Ctrl/Shift+클릭 = 여러 개
    if (multi) return toggleVal(c, v);
    const f = cur.filters.find((x) => x.c === c && x.op === 'in');
    setFilter(c, f && f.vs.length === 1 && f.vs[0] === v ? null : { c, op: 'in', vs: [v] });
  }
  function fdesc(f) {
    const n = cname(f.c);
    if (f.op === 'has') return `${n}에 '${f.v || ''}' 포함`;
    if (f.op === 'eq') return `${n} = '${f.v || '빈칸'}'`;
    if (f.op === 'in') return `${n}: ${f.vs.slice(0, 3).map((v) => blankName(f.c, v)).join(', ')}${f.vs.length > 3 ? ` 외 ${f.vs.length - 3}개` : ''}`;
    if (f.op === 'blank') return `${n} 빈칸만`;
    if (f.op === 'notblank') return `${n} 빈칸 빼고`;
    if (f.op === 'range') return `${n} ${f.lo || '처음'} ~ ${f.hi || '끝'}`;
    return n;
  }
  const sortOf = (c) => { const i = cur.sort.findIndex((s) => s.split(':')[0] === c); return i < 0 ? null : { i, d: cur.sort[i].split(':')[1] === 'desc' ? 'desc' : 'asc' }; };
  function clickSort(c, multi) {      // 오름 → 내림 → 해제, Shift+클릭은 여러 열
    const now = sortOf(c), next = !now ? 'asc' : now.d === 'asc' ? 'desc' : null;
    if (multi) { if (now) cur.sort.splice(now.i, 1, ...(next ? [`${c}:${next}`] : [])); else cur.sort.push(`${c}:asc`); }
    else cur.sort = next ? [`${c}:${next}`] : [];
    cur.offset = 0; load();
  }
  function params() {
    const ps = new URLSearchParams({ table: cur.table, q: cur.q, preset: cur.preset || '' });
    if (cur.filters.length) ps.set('f', JSON.stringify(cur.filters));
    return ps;
  }

  // ── 필터·정렬 패널(접이식 — 휴대폰에서도) ──
  let fcol = '';
  // 걸린 필터·정렬 = 표 바로 위에 늘 보임(패널을 닫아도 — 숨은 필터 때문에 줄이 안 보이는 일 없게). 칩으로 이미 보이는 탭·플랫폼 고르기는 빼고
  function active() {
    const box = document.querySelector('.dt-active'); if (!box || !last) return; box.textContent = '';
    const chipShown = (f) => f.op === 'in' && (last.facets || {})[f.c] && f.vs.every((v) => last.facets[f.c].some((x) => (x[0] == null ? '' : x[0]) === v));
    for (const f of cur.filters) {
      if (chipShown(f)) continue;
      const b = IB(E('button', 'chipbtn on'), 'x', fdesc(f) + ' ', true); b.type = 'button'; b.title = '필터 풀기';
      b.onclick = () => { cur.filters = cur.filters.filter((x) => x !== f); cur.offset = 0; load(); }; box.append(b);
    }
    cur.sort.forEach((s, i) => {
      const [c, d] = s.split(':');
      const b = IB(E('button', 'chipbtn on sortp'), 'x', `${cur.sort.length > 1 ? i + 1 + '. ' : ''}${cname(c)} ${d === 'desc' ? '큰 순' : '작은 순'} `, true); b.type = 'button'; b.title = '정렬 풀기';
      b.onclick = () => { cur.sort.splice(i, 1); cur.offset = 0; load(); }; box.append(b);
    });
    if (cur.filters.length || cur.sort.length || cur.q) {
      const clr = E('button', 'btn xs ghost', '모두 풀기'); clr.type = 'button'; clr.title = '찾기·필터·정렬 모두 풀기';
      clr.onclick = () => { cur.filters = []; cur.sort = []; cur.q = ''; cur.preset = ''; cur.offset = 0; document.querySelector('.dt-q').value = ''; load(); };
      box.append(clr);
    }
    box.hidden = !box.childNodes.length;
  }
  function panel() {
    const p = $('dt-fpanel'); if (!p || !last) return;
    const n = cur.filters.length + cur.sort.length;
    const fb = document.querySelector('.dt-fbtn');
    if (fb) { fb.textContent = n ? `필터·정렬 ${n}` : '필터·정렬'; fb.classList.toggle('on', !!n); fb.setAttribute('aria-expanded', String(!p.hidden)); }
    active();
    p.textContent = ''; if (p.hidden) return;
    const body = E('div', 'dt-fp');
    const hd = E('div', 'dt-fp-h'); hd.append(E('b', null, '필터·정렬'), btn('닫기', 'ghost', () => { p.hidden = true; panel(); }));
    body.append(hd);
    // 열 필터 만들기
    const cols = last.allcols || last.cols;
    if (!cols.includes(fcol)) fcol = last.cols[0];
    const cs = select([], null); for (const c of cols) { const o = E('option', null, cname(c)); o.value = c; if (c === fcol) o.selected = true; cs.append(o); }
    cs.setAttribute('aria-label', '필터할 칸');
    const ex = cur.filters.find((x) => x.c === fcol) || {};
    const ops = [['in', '여러 값 고르기'], ['has', '글자 포함'], ['eq', '값이 같음'], ...((isNum(fcol) || isDate(fcol)) ? [['range', isNum(fcol) ? '숫자 범위' : '날짜 범위']] : []), ['blank', '빈칸만'], ['notblank', '빈칸 빼고']];
    const os = E('select'); os.setAttribute('aria-label', '조건');
    for (const [v, l] of ops) { const o = E('option', null, l); o.value = v; if (v === (ex.op || 'in')) o.selected = true; os.append(o); }
    const area = E('div', 'dt-fp-area');
    cs.onchange = () => { fcol = cs.value; panel(); };
    const draw = () => editor(area, fcol, os.value, ex);
    os.onchange = draw;
    const row = E('div', 'dt-fp-row'); row.append(field('칸', cs), field('조건', os));
    const box = E('div', 'dt-form'); box.append(E('div', 'od-t', '필터 걸기'), row, area); body.append(box);
    draw();
    // 정렬(휴대폰은 Shift+클릭이 없어서 여기서 여러 열)
    const ss = select([], null); for (const c of cols) { const o = E('option', null, cname(c)); o.value = c; ss.append(o); }
    ss.setAttribute('aria-label', '정렬할 칸');
    const add = (d) => () => { cur.sort = cur.sort.filter((x) => x.split(':')[0] !== ss.value).concat(`${ss.value}:${d}`); cur.offset = 0; load(); };
    const sb = E('div', 'dt-form'); const sr = E('div', 'dt-fp-row');
    sr.append(field('칸', ss), IB(btn('', 'weak', add('asc')), 'up', '작은 순'), IB(btn('', 'weak', add('desc')), 'down', '큰 순'));
    sb.append(E('div', 'od-t', '정렬 추가'), E('p', 'muted small', '표 머리글을 누를 때마다 작은 순, 큰 순, 해제로 바뀌어요. Shift를 누른 채 누르면 여러 칸으로 정렬해요.'), sr);
    body.append(sb);
    // 열 보이기·고정(보기만 바뀜 — 시트 열 구조는 그대로, 보기 저장에 함께 남음)
    const cb = E('div', 'dt-form'); const cl = E('div', 'dt-cols');
    for (const c of last.cols) {
      const l = E('div', 'dt-col');
      const vis = E('input'); vis.type = 'checkbox'; vis.checked = !hidden(c); vis.setAttribute('aria-label', `${cname(c)} 보이기`);
      vis.onchange = () => {
        cur.hide = vis.checked ? cur.hide.filter((x) => x !== c) : cur.hide.concat(c);
        cur.show = vis.checked && tabHide().includes(c) ? cur.show.concat(c) : cur.show.filter((x) => x !== c);
        saveHash(); render();
      };
      const pn = E('button', 'chipbtn' + (cur.pin.includes(c) ? ' on' : '')); pn.append(I('pin')); pn.type = 'button'; pn.title = '왼쪽에 고정'; pn.setAttribute('aria-pressed', String(cur.pin.includes(c)));
      pn.setAttribute('aria-label', `${cname(c)} 고정`);
      pn.onclick = () => { cur.pin = cur.pin.includes(c) ? cur.pin.filter((x) => x !== c) : cur.pin.concat(c); saveHash(); render(); panel(); };
      const lab = E('label', null); lab.append(vis, E('span', null, cname(c)));
      l.append(lab, pn); cl.append(l);
    }
    const cr = E('div', 'dt-fp-row');
    cr.append(btn('모두 보이기', 'ghost', () => { cur.hide = []; cur.show = [...new Set([...cur.show, ...tabHide()])]; saveHash(); render(); panel(); }), btn('고정 풀기', 'ghost', () => { cur.pin = []; saveHash(); render(); panel(); }));
    cb.append(E('div', 'od-t', `열 보이기·고정 · ${last.cols.filter((x) => !hidden(x)).length}/${last.cols.length}칸`),
      E('p', 'muted small', '체크를 끄면 숨기고, 핀을 누르면 왼쪽에 고정해요.'), cl, cr);
    body.append(cb);
    // 저장한 보기
    const vb = E('div', 'dt-form'); const vr = E('div', 'dt-fp-row');
    const vv = views(), names = Object.keys(vv);
    const vs = select(names.length ? names : ['저장한 보기 없음'], null); vs.setAttribute('aria-label', '저장한 보기');
    const nm = inp('예: 독일 매입대기'); nm.setAttribute('aria-label', '보기 이름');
    const out = E('span', 'muted small');
    vr.append(field('저장한 보기', vs),
      btn('불러오기', 'weak', () => { const s = views()[vs.value]; if (s && fromState(s)) { loadTables(); load(); } }),
      btn('지우기', 'ghost', () => { const v = views(); if (!(vs.value in v)) return; if (!confirm(`'${vs.value}' 보기를 지울까요?`)) return; delete v[vs.value]; putViews(v); panel(); }));
    const vr2 = E('div', 'dt-fp-row');
    vr2.append(field('이름', nm), btn('지금 보기 저장', 'primary', () => {
      const name = nm.value.trim(); if (!name) { out.textContent = '이름을 적어 주세요'; return; }
      const v = views(); v[name] = { t: cur.table, p: cur.preset, q: cur.q, f: cur.filters, s: cur.sort, h: cur.hide, sh: cur.show, pin: cur.pin };
      out.textContent = putViews(v) ? `'${name}' 보기를 저장했어요` : '브라우저가 저장을 막아서 저장하지 못했어요'; nm.value = ''; panel();
    }), out);
    vb.append(E('div', 'od-t', '보기 저장'), E('p', 'muted small', '찾기·필터·정렬·열 설정을 이름 붙여 남겨요. 이 브라우저에만 저장돼요.'), vr, vr2);
    body.append(vb);
    p.append(body);
  }

  function editor(area, c, op, ex) {
    area.textContent = '';
    const same = ex.op === op;
    const apply = (f) => { setFilter(c, f); load(); };
    if (op === 'has' || op === 'eq') {
      const i = inp(op === 'has' ? '포함할 글자' : '같은 값 · 비우면 빈칸만', same ? ex.v : ''); i.setAttribute('aria-label', '값');
      i.onkeydown = (e) => { if (e.key === 'Enter') apply({ c, op, v: i.value.trim() }); };
      area.append(field('값', i), btn('적용', 'primary', () => apply({ c, op, v: i.value.trim() })));
    } else if (op === 'range') {
      const lo = inp(isNum(c) ? '최솟값' : '예: 2026-10-01', same ? ex.lo : ''), hi = inp(isNum(c) ? '최댓값' : '예: 2026-10-23', same ? ex.hi : '');
      if (isNum(c)) { lo.inputMode = 'decimal'; hi.inputMode = 'decimal'; } else { lo.type = 'date'; hi.type = 'date'; }
      const r = E('div', 'dt-fp-row'); r.append(field('부터', lo), field('까지', hi));
      area.append(r, btn('적용', 'primary', () => apply(lo.value.trim() || hi.value.trim() ? { c, op, lo: lo.value.trim(), hi: hi.value.trim() } : null)));
    } else if (op === 'blank' || op === 'notblank') {
      area.append(btn(op === 'blank' ? '빈칸만 보기' : '빈칸 빼고 보기', 'primary', () => apply({ c, op })));
    } else {                     // 여러 값 고르기 — 다른 필터가 걸린 채 이 칸 값 목록(찾기 가능, 개수 제한 없이 찾아서)
      const chosen = new Set(same ? ex.vs : []);
      const find = inp('값 찾기'); find.type = 'search'; find.setAttribute('aria-label', '값 찾기');
      const list = E('div', 'dt-vals'); const note = E('div', 'muted small');
      let tm, fseq = 0;
      const fill = async () => {
        const ps = params(); ps.set('col', c); ps.set('find', find.value.trim()); ps.set('limit', '300');
        const my = ++fseq;      // 2026-11-06: 빨리 치면 늦게 온 옛 답이 새 목록을 덮던 것 — 마지막 요청만 그림
        let j; try { j = await fetchJ('/api/db/values?' + ps.toString()); } catch (e) { if (my === fseq) note.textContent = '값 목록을 불러오지 못했어요. ' + errText(e); return; }
        if (my !== fseq) return;
        if (j.error) { note.textContent = j.error; return; }
        list.textContent = '';
        for (const [v, cnt] of j.values) {
          const l = E('label', 'dt-val'); const cb = E('input'); cb.type = 'checkbox'; cb.checked = chosen.has(v);
          cb.onchange = () => { cb.checked ? chosen.add(v) : chosen.delete(v); cnt2(); };
          l.append(cb, E('span', null, blankName(c, v)), E('span', 'dt-n', String(cnt))); list.append(l);
        }
        note.textContent = j.distinct > j.values.length ? `값 ${j.distinct.toLocaleString('ko-KR')}개 중 많이 쓰인 ${j.values.length}개만 보여요. 찾기로 좁혀 주세요.` : `값 ${j.distinct.toLocaleString('ko-KR')}개`;
      };
      const go = btn('고른 값 적용', 'primary', () => apply(chosen.size ? { c, op: 'in', vs: [...chosen] } : null));
      const cnt2 = () => { go.textContent = chosen.size ? `고른 ${chosen.size}개 적용` : '필터 풀기'; };
      find.oninput = () => { clearTimeout(tm); tm = setTimeout(fill, 250); };
      area.append(field('찾기', find), note, list, go); cnt2(); fill();
    }
  }
  function openFilter(c) { fcol = c; const p = $('dt-fpanel'); if (p) { p.hidden = false; panel(); p.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } }

  async function loadTables() {
    const box = document.querySelector('.dt-tables'); if (!box) return;
    try {
      const ts = await fetchJ('/api/db/tables');
      box.textContent = '';
      for (const t of ts) {
        const b = E('button', 'tab', null); b.type = 'button'; b.dataset.table = t.name;   // 새 기능 알림(whatsnew.js)이 가리키는 이름
        b.setAttribute('aria-selected', String(t.name === cur.table));
        b.append(document.createTextNode(tableName(t.name, t.label)), E('span', 'dt-n', t.count.toLocaleString('ko-KR')));
        b.onclick = () => {
          const stuck = Object.keys(pending).length && ['wait', 'net'].includes(sv.k);      // 고친 칸은 바로 저장 — 못 보낸 칸이 남았을 때만 물음
          if (stuck && !confirm('저장하지 못한 칸이 있어요. 버리고 다른 표로 갈까요?')) return;
          if (stuck) { clearTimeout(retryT); pending = {}; sv = { k: '' }; } else flushNow();
          picked.clear();
          cur = DEF(t.name); fcol = '';
          document.querySelector('.dt-q').value = ''; closeDetail(); loadTables(); load();
        };
        box.append(b);
      }
      edgeFade(box);
    } catch (e) { box.textContent = '표 목록을 불러오지 못했어요. ' + errText(e); }
  }

  function chips(box, label, items, isOn, onPick, allOn, onAll, col) {
    const g = E('div', 'dt-facet'); g.append(E('span', 'muted small', label + ' '));
    const all = E('button', 'chipbtn' + (allOn ? ' on' : ''), '전체'); all.type = 'button'; all.setAttribute('aria-pressed', String(allOn)); all.onclick = onAll; g.append(all);
    for (const [v, n] of items) {
      const b = E('button', 'chipbtn' + (isOn(v) ? ' on' : '') + (!col && n && /문제|취소|반품/.test(v) ? ' hot' : '') + (!col && !n ? ' zero' : ''), `${col ? blankName(col, v) : v} ${n.toLocaleString('ko-KR')}`); b.type = 'button';
      b.setAttribute('aria-pressed', String(isOn(v))); b.onclick = (e) => onPick(v, e); if (col) b.title = '누르면 이것만 · ⌘를 누른 채 누르면 여러 개'; g.append(b);
    }
    if (col && items.length >= 15) { const m = E('button', 'chipbtn', '더 보기'); m.type = 'button'; m.onclick = () => openFilter(col); g.append(m); }
    box.append(g); edgeFade(g);
  }

  let seq = 0, jump = null, lastSig = '';      // jump = 다 불러온 뒤 열 줄 {tab, row}(같은 주문의 다른 줄로 갈 때) · lastSig = 지난 요청(같으면 보던 자리 그대로)
  let lastTab = null, tailEnd = null;           // lastTab = 지난번 고른 탭(바뀌면 아래부터) · tailEnd = 아래 묶음을 다시 부를 때 맞출 줄 위치
  function toTail(wrap, i) {     // i번째 줄(묶음 안)이 보이는 칸 맨 아래에 오게 — 표는 표 안에서, 카드는 화면을 넘겨서
    if (wrap.classList.contains('cards')) { const n = wrap.querySelectorAll('.dt-cards > .oc')[i]; if (n) n.scrollIntoView({ block: 'end' }); return; }
    const tb = wrap.querySelector('tbody'), tr = tb && tb.rows[Math.min(i, tb.rows.length - 1)]; if (!tr) return;
    wrap.scrollTop += tr.getBoundingClientRect().bottom - wrap.getBoundingClientRect().bottom;
  }
  async function load() {
    const wrap = document.querySelector('.dt-wrap'); if (!wrap) return;
    const ps = params(); ps.set('offset', cur.offset); ps.set('limit', isSheet() ? 500 : 50);   // 주문 시트는 한 번에 500줄(엑셀처럼 넘기며 보게)
    if (cur.sort.length) ps.set('sort', cur.sort.join(','));
    const my = ++seq;          // 빨리 여러 번 누르면 마지막 요청만 그림
    wrap.classList.add('loading'); wrap.setAttribute('aria-busy', 'true');
    let j; try { j = await fetchJ('/api/db/rows?' + ps.toString()); } catch (e) {
      if (my !== seq) return;
      wrap.classList.remove('loading'); wrap.removeAttribute('aria-busy'); wrap.textContent = '';
      wrap.append(stateBox('표를 불러오지 못했어요', errText(e), [['다시 불러오기', () => load()]], true)); return;
    }
    if (my !== seq) return;
    wrap.classList.remove('loading'); wrap.removeAttribute('aria-busy');
    saveHash();
    if (j.error) {
      wrap.textContent = '';
      wrap.append(stateBox(noE(j.error), '걸어 둔 필터·정렬을 풀고 다시 열어 보세요.', [['필터·정렬 풀기', () => { cur.filters = []; cur.sort = []; cur.offset = 0; load(); }]])); return;
    }
    // 2026-10-27 사장님 "정보가 적혀있는 하단부터": 시트 탭을 새로 열면(기본 순서·첫 묶음일 때만) 내용이 적힌 마지막 줄 + 빈 줄 2~3줄이 화면 아래에 오게 — 그 줄이 든 500줄 묶음부터
    const tabSig = isSheet() ? JSON.stringify((cur.filters.find((x) => x.c === 'tab') || {}).vs || []) : '';
    let tail = tailEnd; tailEnd = null;
    if (tail == null && tabSig && tabSig !== '[]' && tabSig !== lastTab && !cur.sort.length && cur.offset === 0 && j.last_filled >= 0) {
      tail = Math.min(j.total - 1, j.last_filled + 3);
      const off = Math.max(0, tail - 499);
      if (off !== cur.offset) { cur.offset = off; lastTab = tabSig; tailEnd = tail; return load(); }
    }
    lastTab = tabSig;
    last = j;
    queued = {};      // 서버 대기열(회차 중 고친 칸) — 새로 불러올 때마다 서버 것으로(다른 사람이 고친 대기 칸도 보임)
    if (isSheet()) {
      const ids = (last.cols || []).map((x) => (typeof x === 'string' ? x : x.c || x.id));
      for (const e of last.queued || []) { const c = ids.find((x) => sheetCol(x) === e.col); if (c) queued[`${e.tab}:${e.row}:${c}`] = e; }
      if (sv.k === 'queued' && !Object.keys(queued).length) sv = { k: 'ok', at: new Date().toTimeString().slice(0, 5) };   // 회차가 끝나 서버가 저장함
      if (Object.keys(queued).length) pollQueued();
    }
    for (const [c, on] of [['.dt-sbtn', isSheet()], ['.dt-abtn', isSheet()]]) { const b = document.querySelector(c); if (b) b.hidden = !on; }
    saveUI();
    if (!isSheet()) { const b = document.querySelector('.dt-audit'); if (b) b.hidden = true; }
    const pb = document.querySelector('.dt-presets'); pb.textContent = '';
    if ((last.presets || []).length) chips(pb, '할 일', last.presets, (v) => cur.preset === v, (v) => { cur.preset = cur.preset === v ? '' : v; cur.offset = 0; load(); }, !cur.preset, () => { cur.preset = ''; cur.offset = 0; load(); });
    const fb = document.querySelector('.dt-facets'); fb.textContent = '';
    for (const [f, vals] of Object.entries(last.facets || {})) {
      const fin = cur.filters.find((x) => x.c === f && x.op === 'in');
      const has = cur.filters.some((x) => x.c === f);
      // 화면 이름이 같은 값(쿠팡 FINAL_DELIVERY·네이버 DELIVERED → 둘 다 '배송완료')은 칩 하나로 — 누르면 둘 다 고름(2026-11-12)
      const grp = new Map();
      for (const [v, n] of vals) { const k = blankName(f, v); const g = grp.get(k) || { vs: [], n: 0 }; g.vs.push(v == null ? '' : v); g.n += n; grp.set(k, g); }
      const items = [...grp.values()].map((g) => [g.vs[0], g.n, g.vs]);
      const on = (v) => { const g = items.find((x) => x[0] === v); return !!fin && !!g && g[2].some((x) => fin.vs.includes(x)); };
      chips(fb, f === 'tab' ? '시트 탭' : cname(f), items, on, (v, e) => {
        const g = items.find((x) => x[0] === v), vs = g ? g[2] : [v == null ? '' : v], multi = e && (e.metaKey || e.ctrlKey || e.shiftKey);
        if (multi || vs.length === 1) vs.forEach((x, i) => (i ? toggleVal(f, x) : pickVal(f, x, multi)));
        else setFilter(f, on(v) && fin.vs.length === vs.length ? null : { c: f, op: 'in', vs: [...vs] });
        load();
      }, !has, () => { setFilter(f, null); load(); }, f);
    }
    facetSeps(fb);
    panel();
    if (sel && isSheet()) { const n = last.rows.find((x) => rid(x) === rid(sel)); if (n && n !== sel) { const st = ($('dt-detail') || {}).scrollTop; sel = n; detail(true); if (st) $('dt-detail').scrollTop = st; } }
    const sig = ps.toString(); if (sig !== lastSig) autoW = {};   // 칸 너비는 같은 줄 묶음 동안 그대로(고칠 때마다 표가 옆으로 움직이지 않게)
    render();
    if (sig !== lastSig) { wrap.scrollTop = 0; wrap.scrollLeft = 0; hSync(); } lastSig = sig;   // 다른 줄 묶음일 때만 맨 위로
    if (tail != null) toTail(wrap, tail - cur.offset);
    const more = document.querySelector('.dt-more'); more.textContent = '';
    const all = cur.offset === 0 && last.rows.length >= last.total;     // 2026-11-12: '23줄 중 1–23 · 격자(원본, 지금 값)' → '전체 23줄'(지금 값이면 출처는 숨김, 사본일 때만)
    more.append(E('span', 'muted small', (all ? `전체 ${last.total.toLocaleString('ko-KR')}줄` : `${last.total.toLocaleString('ko-KR')}줄 중 ${cur.offset + 1}–${cur.offset + last.rows.length}`)
      + (isSheet() && last.source && !/격자/.test(last.source) ? ` · ${last.source}` : '')));
    const step = isSheet() ? 500 : 50;
    if (isSheet() && viewMode() === 'cards') { const b = IB(E('button', 'btn sm weak'), 'plus', '재고 넣기'); b.type = 'button'; b.title = '이 탭 맨 아래에 재고 줄을 넣어요'; b.onclick = () => stockDialog(tabPicked()); more.append(b); }
    if (cur.offset > 0) { const b = IB(E('button', 'btn sm ghost'), 'left', '이전'); b.type = 'button'; b.onclick = () => { cur.offset = Math.max(0, cur.offset - step); load(); }; more.append(b); }
    if (cur.offset + last.rows.length < last.total) { const b = IB(E('button', 'btn sm ghost'), 'chevron', '다음', true); b.type = 'button'; b.onclick = () => { cur.offset += step; load(); }; more.append(b); }
    bar();
    if (jump) { const r = last.rows.find((x) => x.tab === jump.tab && +x.row === +jump.row); jump = null; if (r) openRow(r); else toast('그 줄이 목록에 없어요. 지웠거나 옮긴 줄인지 확인해 주세요'); }
    showFlash();
  }
  // 빈 화면·오류 = 무엇이 문제인지 + 바로 누를 버튼
  // 필터 묶음 사이 구분선 — 같은 줄에 나란히 있을 때만(줄이 바뀐 묶음 앞에는 선 없음)
  function facetSeps(box) {
    if (!box) return;
    const gs = [...box.children]; gs.forEach((g, i) => g.classList.toggle('sep', i > 0 && Math.abs(g.offsetTop - gs[i - 1].offsetTop) < 4));
    if (!box.dataset.fs && window.ResizeObserver) { box.dataset.fs = '1'; new ResizeObserver(() => facetSeps(box)).observe(box); }
  }
  function stateBox(title, sub, acts, bad) {
    const b = E('div', 'dt-state'); const h = E('b', null); if (bad) h.append(I('alert', 'bad'), ' '); h.append(title); b.append(h); if (sub) b.append(E('p', 'muted small', sub));
    if (acts && acts.length) { const r = E('div', 'btns'); for (const [t, fn] of acts) r.append(btn(t, 'weak', fn)); b.append(r); }
    return b;
  }
  function emptyBox() {
    const acts = [];
    if (cur.q) acts.push([`'${cur.q}' 찾기 지우기`, () => { cur.q = ''; document.querySelector('.dt-q').value = ''; cur.offset = 0; load(); }]);
    if (cur.preset) acts.push([`'${cur.preset}' 풀고 전체 보기`, () => { cur.preset = ''; cur.offset = 0; load(); }]);
    if (cur.filters.length) acts.push(['필터 풀기', () => { cur.filters = []; cur.offset = 0; load(); }]);
    return acts.length ? stateBox('조건에 맞는 줄이 없어요', '찾기나 필터를 풀면 다시 보여요.', acts)
      : stateBox('아직 줄이 없어요', isSheet() ? '재고 넣기로 줄을 더할 수 있어요.' : '기록이 쌓이면 여기에 보여요.', acts);
  }
  // 짧은 알림(복사됨·저장됨) — 화면 아래 가운데, 휴대폰은 탭 막대 위
  function toast(msg, bad, ms) {
    let t = $('dt-toast'); if (!t) { t = E('div', 'dt-toast'); t.id = 'dt-toast'; t.setAttribute('role', 'status'); t.setAttribute('aria-live', 'polite'); document.body.append(t); }
    t.textContent = ''; if (bad) t.append(I('alert'), ' '); t.append(noE(msg)); t.classList.toggle('bad', !!bad); t.hidden = false; t.classList.remove('show'); void t.offsetWidth; t.classList.add('show');
    clearTimeout(toast.tm); toast.tm = setTimeout(() => { t.classList.remove('show'); }, ms || (bad ? 4200 : 1800));
  }
  async function clip(v) {         // http 주소(테일스케일 IP)로 열면 navigator.clipboard가 없어서 옛 방식(execCommand)으로
    try {      // 권한 묻기 등으로 대답이 없으면 0.8초 뒤 옛 방식으로
      if (navigator.clipboard && window.isSecureContext && await Promise.race([navigator.clipboard.writeText(v).then(() => true), new Promise((ok) => setTimeout(() => ok(false), 800))])) return true;
    } catch (e) { /* 아래로 */ }
    const ta = E('textarea'); ta.value = v; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0;pointer-events:none';
    document.body.append(ta); ta.select(); ta.setSelectionRange(0, v.length);
    let ok = false; try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    ta.remove(); return ok;
  }
  async function copyText(v, what) {
    if (await clip(v)) { toast(`${what || '복사'}했어요 · ${v.length > 36 ? v.slice(0, 36).replace(/\n/g, ' ') + '…' : v.replace(/\n/g, ' ')}`); return true; }
    toast('브라우저가 막아서 복사하지 못했어요', true); return false;
  }

  // 옆으로 넘기는 줄(표 고르기 알약·도구 버튼·칩 줄)에 더 있으면 그쪽 끝을 흐리게(2026-11-12 휴대폰 점검: 잘린 칩 뒤에 더 있는 줄 몰랐음)
  function edgeFade(el) {
    if (!el) return;
    const upd = () => { const max = el.scrollWidth - el.clientWidth; el.classList.toggle('ef-l', max > 2 && el.scrollLeft > 2); el.classList.toggle('ef-r', max > 2 && el.scrollLeft < max - 2); };
    if (!el.dataset.ef) { el.dataset.ef = '1'; el.addEventListener('scroll', upd, { passive: true }); if (window.ResizeObserver) new ResizeObserver(upd).observe(el); }
    requestAnimationFrame(upd);
  }

  // ── 표 그리기(주문 시트는 칸 고치기·줄 고르기) ──
  const isStock = (r) => r && String(r.key || '').includes('#');      // 플랫폼 주문이 없는 줄(고치기·줄 이름 규칙) — 재고 수는 아래 heldStock
  // 아직 갖고 있는 재고 줄만 재고 색(서버 dbview '재고' 묶음과 같은 판단, 2026-10-25 감사) — 보낸 재고(배송중·발송됨…)·받는 분이 고객인 줄은 뺌
  const heldStock = (r) => { const pg = String((r && r.progress) || ''); return !!r && (isStock(r) || pg.startsWith('재고')) && !/^(발송|배송)/.test(pg) && (pg.startsWith('재고') || ['', '하진실'].includes(String(r.receiver || '').trim())); };
  function canEdit(c, r) {
    const ed = last && last.edit; if (!ed) return false;
    if (ed.editable.includes(c)) return true;
    return ed.stock_only.includes(c) && (r == null || isStock(r) || (c === 'name' && !!r._copy));   // _copy = 같은 주문의 두 번째 줄부터(dbview._mark_copies)
  }
  const sheetCol = (c) => (last.heads || {})[c] || (last.edit.cols || {})[c] || c;
  const rowName = (r) => (isStock(r) ? r.rkey : r.key) || '';      // 바꾼 기록·색·메모가 줄을 따라가는 이름
  const ident = (r) => ({ 상품명: r.name || '', 공홈주문번호: r.shop_order || '', 수령인: r.receiver || '' });

  const cellVal = (r, c) => { const k = `${rid(r)}:${c}`, p = pending[k], q = queued[k]; return p ? p.new : q ? String(q.new ?? '') : (r[c] == null ? '' : String(r[c])); };
  const noteOf = (r, c) => ((r._meta || {}).notes || {})[c];
  const rowColor = (r) => (r._meta || {}).ucolor || (r._meta || {}).color || '';

  function render() {
    const wrap = document.querySelector('.dt-wrap'); const sx = wrap.scrollLeft, sy = wrap.scrollTop; wrap.textContent = '';
    const cardsOn = viewMode() === 'cards';
    wrap.classList.toggle('cards', cardsOn);
    requestAnimationFrame(() => { fitH(); hSync(); });
    document.querySelectorAll('.dt-view button').forEach((b) => { const on = (b.dataset.v === 'cards') === cardsOn; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    if (cardsOn) return renderCards(wrap);
    const ed = isSheet() ? (last.edit || {}) : null;
    const cols = visCols();
    const tbl = E('table', 'dt' + (ed ? ' sheet' : '')); const thead = E('thead'); const tr = E('tr');
    if (ed) {
      const th = E('th', 'pick'); const all = E('input'); all.type = 'checkbox'; all.setAttribute('aria-label', '이 화면 줄 모두 고르기');
      all.checked = last.rows.length > 0 && last.rows.every((r) => picked.has(rid(r)));
      all.onchange = () => { for (const r of last.rows) all.checked ? picked.add(rid(r)) : picked.delete(rid(r)); render(); bar(); };
      th.append(all); tr.append(th);
    }
    for (const c of cols) {
      const th = E('th'); th.dataset.c = c; if (ed && canEdit(c, null)) th.classList.add('edh');
      if (pinned(c)) th.classList.add('pin');
      const so = sortOf(c);
      th.setAttribute('aria-sort', so ? (so.d === 'asc' ? 'ascending' : 'descending') : 'none');
      const sb = E('button', 'th-sort', cname(c)); sb.type = 'button';
      const edAll = ed && (ed.editable || []).includes(c), edStock = ed && !edAll && canEdit(c, null);   // 2026-11-12: 파란 머리글·회색 머리글이 뜻 없이 섞여 보이던 것 → 한 색 + 고칠 칸은 연필
      if (edAll) sb.prepend(I('edit', 'th-ed'));
      sb.title = (edAll ? '눌러서 바로 고치는 칸 · ' : edStock ? '재고 줄에서만 고치는 칸 · ' : '') + '머리글을 누르면 정렬 · Shift는 여러 칸';
      if (so) { const ar = E('span', 'th-ar'); ar.append(I(so.d === 'asc' ? 'up' : 'down')); if (cur.sort.length > 1) ar.append(String(so.i + 1)); sb.append(ar); }
      sb.onclick = (e) => clickSort(c, e.shiftKey);
      const fb = E('button', 'th-filt' + (cur.filters.some((x) => x.c === c) ? ' on' : '')); fb.append(I('filter')); fb.type = 'button';
      fb.setAttribute('aria-label', `${cname(c)} 필터`); fb.title = '필터';
      fb.onclick = () => openFilter(c);
      th.append(sb, fb);
      if (ed) {         // 칸 너비 끌어서 바꾸기(이 브라우저에 기억) · 두 번 누르면 원래대로
        if (colW[c]) th.style.width = th.style.minWidth = th.style.maxWidth = colW[c] + 'px';
        const rz = E('span', 'rz'); rz.title = '끌어서 너비 바꾸기 · 두 번 누르면 원래대로';
        rz.onmousedown = (e) => resizeStart(e, c, th); rz.ondblclick = (e) => { e.stopPropagation(); delete colW[c]; delete autoW[c]; saveW(); render(); };
        th.append(rz);
      }
      tr.append(th);
    }
    if (ed) { const th = E('th', 'del'); th.setAttribute('aria-label', '지우기'); tr.append(th); }
    thead.append(tr); tbl.append(thead);
    const tb = E('tbody');
    for (const r of last.rows) {
      const row = E('tr'); row.tabIndex = 0;
      if (ed && r.problem) row.classList.add('prob');
      if (ed && heldStock(r)) row.classList.add('stock');
      if (sel && ed && rid(sel) === rid(r)) row.classList.add('on');
      else if (ed && !r.problem && rowColor(r)) { row.classList.add('painted'); row.style.setProperty('--row-bg', rowColor(r)); }   // 시트 배경색(grid_meta)
      if (ed) {
        const td = E('td', 'pick'); const cb = E('input'); cb.type = 'checkbox'; cb.checked = picked.has(rid(r));
        cb.setAttribute('aria-label', `${r.tab} ${r.row}행 고르기`);
        cb.onclick = (e) => e.stopPropagation();
        cb.onchange = () => { cb.checked ? picked.add(rid(r)) : picked.delete(rid(r)); bar(); };
        td.append(cb); row.append(td);
      }
      for (const c of cols) {
        const td = E('td');
        if (pinned(c)) td.classList.add('pin');
        if (ed && colW[c]) td.style.maxWidth = td.style.minWidth = colW[c] + 'px';
        const pk = ed && pending[`${rid(r)}:${c}`], qk = ed && !pk && queued[`${rid(r)}:${c}`];
        const v = pk ? pk.new : qk ? String(qk.new ?? '') : fmt(c, c === 'due' && ed ? dueOf(r) : r[c]);
        if (['state', 'status', 'handling', 'progress'].includes(c) && v) td.append(badge(v));
        else if (c === 'name' && r._url && v && !pk) td.append(prodLink(r, v.length > 60 ? v.slice(0, 59) + '…' : v));
        else td.textContent = v.length > 60 ? v.slice(0, 59) + '…' : v;
        if (ed && c === 'due' && v && !pk) { const ds = dueState(r); if (ds) { td.classList.add('due-' + ds.k); td.title = '발송기한 ' + ds.t; } if (dueMoved(r)) td.title = (td.title ? td.title + ' · ' : '') + `시트 처음 기한 ${r.due}에서 늘어남`; }
        if (ed && NUMC.includes(c)) { td.classList.add('num'); if (/^\s*(약\s*)?-\d/.test(v)) td.classList.add('neg'); }
        const nt = ed && noteOf(r, c);
        if (nt) {           // 칸 메모(시트의 메모 대신) — 오른쪽 위 세모, 마우스를 올리면 내용
          td.classList.add('has-note'); td.title = `메모: ${nt.text}${nt.by ? ` · ${nt.by}` : ''}`;
          td.append(E('span', 'note-dot', '◥'));
        }
        if (ed && canEdit(c, r)) {
          td.classList.add('ed'); if (!nt) td.title = '눌러서 고치기 · 바로 저장돼요';
          if (pk) td.classList.add('dirty');
          else if (qk) {       // 고친 시각: 서버 대기(2026-11-12T14:30…)와 내가 막 넣은 것(T14:30) 모두 — 앞은 slice(11, 16)이라 내 것은 시각이 비었음
            td.classList.add('queued'); const who = `${(String(qk.at || '').match(/\d\d:\d\d/) || [''])[0]} ${qk.by || ''}`.trim();
            td.title = '회차가 끝나면 저장돼요' + (who ? ` · ${who} 고침` : '');
          }
          else if (justSaved.has(`${rid(r)}:${c}`)) td.classList.add('saved');
          td.ondblclick = (e) => { e.stopPropagation(); cellEdit(td, r, c); };
        }
        if (ed) {    // 시트처럼: 누르면 그 칸을 고르고 위 줄에 전체 내용 — 고칠 수 있는 칸은 뗄 때 바로 고치기(press). '행' 칸은 줄 자세히·조치
          if (c === 'row') { td.classList.add('rowh'); td.title = '눌러서 줄 자세히 보기'; }
          td.onmousedown = (e) => {
            if (e.button || e.target.closest('input,select,a')) return;
            e.preventDefault(); pickCell(r, c, e.shiftKey, true); drag = lastPtr !== 'touch';   // 손가락은 끌어 고르기 없음(밀면 넘김)
            press = e.shiftKey || e.metaKey || e.ctrlKey ? null : { k: rid(r), c };
          };
          td.onmouseenter = () => {   // 같은 칸이면 범위 아님 — 앞 칸 입력이 닫히며 표를 다시 그리면 누른 칸에 mouseenter가 또 와서 한 번 누르기가 범위 고르기로 바뀌던 것(2026-10-24 "더블클릭해야")
            if (drag && cell && (cell.k !== rid(r) || cell.c !== c)) { cell2 = { k: rid(r), c }; paintSel(); fx(); }
          };
          td.onclick = (e) => { e.stopPropagation(); if (c === 'row' && !e.shiftKey && !cell2) openRow(r); };
        }
        row.append(td);
      }
      if (ed) {          // 줄 끝 🗑 — 재고 줄은 한 번에(되살리기 버튼), 고객 주문 줄은 확인 한 번(나눈 줄일 수 있어서)
        const td = E('td', 'del'), b = E('button', 'row-del'); b.append(I('trash')); b.type = 'button';
        b.title = isStock(r) || !r.key ? '재고 줄 지우기 · 지워도 되살릴 수 있어요' : '주문 줄 지우기 · 지운 줄은 백업돼요'; b.setAttribute('aria-label', `${r.tab} ${r.row}행 지우기`);
        b.onmousedown = (e) => e.stopPropagation();
        b.onclick = (e) => { e.stopPropagation(); rowDel(r, b); };
        td.append(b); row.append(td);
      }
      const open = () => openRow(r);
      row.onclick = open; row.onkeydown = (e) => { if (e.key === 'Enter' && e.target === row) open(); };
      tb.append(row);
    }
    tbl.append(tb);
    if (ed && last.rows.length) {      // '45행 밑에 재고줄 플러스'(사장님) — 고른 줄(없으면 맨 아래 줄)의 상품명·옵션·구매처·배송방식만 복사
      const tf = E('tfoot'), ftr = E('tr'), ftd = E('td'); ftd.colSpan = cols.length + 2;
      const box = E('div', 'dt-add');
      const a = E('button', 'btn sm add'); a.type = 'button'; a.title = '고른 줄의 상품 정보로 맨 아래에 새 재고 줄을 넣어요';
      a.onclick = (e) => { e.stopPropagation(); stockCopy(addRef(), a); };
      // '다 적어서 넣기'(2026-10-30 사장님) = 고른 줄 모든 칸 복사 → 맨 아래 새 줄, 공홈가·공홈주문번호·해외송장·훗타운 신청번호·국내송장은 빈칸(orderedit.COPY_CLEAR)
      const more = E('button', 'btn sm ghost', '다 적어서 넣기'); more.type = 'button'; more.title = '고른 줄의 모든 칸을 복사해 맨 아래에 새 줄로 넣어요';
      more.onclick = (e) => { e.stopPropagation(); rowCopy(addRef(), more); };
      box.append(a, E('span', 'muted', '상품명·옵션·구매처·배송방식만 복사해요'), more, E('span', 'muted', '모든 칸을 복사하고 공홈가·공홈주문번호·해외송장·신청번호는 비워요'));
      ftd.append(box); ftr.append(ftd); tf.append(ftr); tbl.append(tf);
    }
    wrap.append(tbl);
    if (ed) snapCols(tbl);
    if (wrap.scrollTop !== sy || wrap.scrollLeft !== sx) { wrap.scrollTop = sy; wrap.scrollLeft = sx; }   // 다시 그려도 보던 자리 그대로(칸을 고친 뒤 표가 맨 위로 튀지 않게)
    if (!last.rows.length) wrap.append(emptyBox());
    pinLeft(tbl);
    if (ed) { tbl.onkeydown = gridKey; paintSel(); }
    fx();
  }
  // ── 카드 목록(휴대폰 기본) — 줄마다 누가·무엇·지금 단계·기한·문제, 누르면 자세히 ──
  function renderCards(wrap) {
    const fxb = document.querySelector('.dt-fx'); if (fxb) fxb.hidden = true;
    const list = E('div', 'dt-cards'); list.setAttribute('role', 'list');
    for (const r of last.rows) {
      const c = isSheet() ? sheetCard(r) : plainCard(r);
      c.setAttribute('role', 'listitem'); c.tabIndex = 0;
      if (sel && (sel === r || (isSheet() && rid(sel) === rid(r)))) c.classList.add('on');
      c.onclick = (e) => { if (e.target.closest('a')) return; openRow(r); };
      c.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openRow(r); } };
      list.append(c);
    }
    wrap.append(list);
    if (!last.rows.length) wrap.append(emptyBox());
  }
  // 2026-10-25 사장님 "상품명을 클릭하면 해당 판매처의 상품페이지로": 플랫폼 주문 줄의 상품명 = 쿠팡·네이버 구매자 화면 링크(새 창). 재고 줄은 글자 그대로(고치기)
  function prodLink(r, text) {
    const a = E('a', 'prod-link', text);
    if (/^https?:\/\//i.test(String(r._url || ''))) { a.href = r._url; a.target = '_blank'; a.rel = 'noopener noreferrer'; }   // 2026-11-06: javascript: 같은 주소는 링크로 안 씀 · 2026-11-12: 새 창 열기가 주석 뒤에 묻혀 현황판을 떠나던 것
    a.title = `${ko(r.platform || '') || '판매처'} 상품페이지 새 창으로 열기`;
    a.onclick = (e) => e.stopPropagation(); a.onmousedown = (e) => e.stopPropagation();
    return a;
  }
  function sheetCard(r) {
    const stock = isStock(r), pg = String(r.progress || ''), sg = stageOf(r);
    const c = E('div', 'oc' + (r.problem ? ' prob' : '') + (heldStock(r) ? ' stock' : '') + (sg.stop ? ' stop' : ''));
    const top = E('div', 'oc-top');
    top.append(E('b', 'oc-who', stock ? (r.name || '재고') : (r.receiver || '받는 분 없음')));
    if (pg) top.append(badge(pg));
    c.append(top);
    const what = stock ? [r.option, r.shop].filter(Boolean).join(' · ') : [r.name, r.option].filter(Boolean).join(' · ');
    if (what) c.append(E('div', 'oc-what', what));   // 카드 안 상품명은 글자만 — 링크면 카드 가운데를 누를 때 자세히 대신 쿠팡이 열림(2026-10-26 휴대폰 감사). 상품페이지는 자세히 머리에
    const meta = E('div', 'oc-meta');
    const bits = [`${r.tab} ${r.row}행`, stock ? '재고' : ko(r.platform || ''), r.ordered ? String(r.ordered).slice(5, 10).replace('-', '/') + ' 주문' : ''];
    for (const b of bits.filter(Boolean)) meta.append(E('span', null, b));
    const ds = !stock && dueState(r); if (ds) meta.append(E('span', 'oc-due ' + ds.k, '기한 ' + ds.t));
    if (sg.ost) meta.append(E('span', 'oc-ost ' + (sg.delivered ? 'ok' : ''), ko(r.platform || '') + ' ' + ko(sg.ost)));
    if (sg.mismatch) { const w = E('span', 'badge warn', '상태 다름'); w.title = `시트 진행상태 '${pg}' · ${ko(r.platform || '') || '플랫폼'} 상태 '${ko(sg.ost)}'. 시트를 확인해 주세요.`; meta.append(w); }
    c.append(meta);
    if (!stock && !sg.stop) {              // 7단계 가는 막대 + 지금 단계 이름
      const bar = E('div', 'oc-steps'); bar.setAttribute('aria-label', `7단계 중 ${sg.done}단계 끝`);
      sg.steps.forEach(([, ok], j) => bar.append(E('i', ok ? 'done' : j === sg.cur ? 'now' : '')));
      bar.append(E('span', null, sg.cur < 0 ? '배송완료' : sg.next));
      c.append(bar);
    }
    if (r.problem) { const pb = E('div', 'oc-prob'); pb.append(I('alert'), ' ', noE(String(r.problem).replace(/^\s*(🟥\s*)?문제\s*:\s*/, ''))); c.append(pb); }
    return c;
  }
  function plainCard(r) {
    const c = E('div', 'oc');
    const title = r.title || r.name || r.summary || r.receiver || r.key || r.lead_id || r.source_key || r.listing_id || '줄';
    const st = ['state', 'status', 'handling', 'progress'].map((k) => r[k]).find((v) => v != null && v !== '');
    const top = E('div', 'oc-top'); top.append(E('b', 'oc-who', fmt('', title)));
    if (st) top.append(badge(ko(st)));
    c.append(top);
    const skip = new Set(['title', 'name', 'summary', 'state', 'status', 'handling', 'progress', '_meta', '_ost']);
    const kv = last.cols.filter((k) => !skip.has(k) && r[k] != null && r[k] !== '' && fmt(k, r[k]) !== String(title)).slice(0, 5);
    const meta = E('div', 'oc-kvs');
    for (const k of kv) { const v = fmt(k, r[k]); meta.append(E('span', null, `${cname(k)} ${v.length > 40 ? v.slice(0, 39) + '…' : v}`)); }
    if (kv.length) c.append(meta);
    return c;
  }
  // 줄 열기 — 처음 열 때 주소 기록을 하나 쌓아 휴대폰 '뒤로'가 자세히만 닫게
  let pushedAt = null;     // 자세히를 열 때의 주소 — 닫을 때 주소가 그대로면 쌓은 기록을 되돌림(아니면 남겨 둠: 뒤로 가면 옛 필터로 돌아가는 일 없게)
  function openRow(r) {
    if (!sel) { try { history.pushState({ dt: 1 }, '', location.href); pushedAt = location.hash; } catch (e) { /* 없음 */ } }
    sel = r; detail();
    const i = last.rows.indexOf(r);
    document.querySelectorAll('.dt tbody tr').forEach((x, j) => x.classList.toggle('on', j === i));
    document.querySelectorAll('.dt-cards > .oc').forEach((x, j) => x.classList.toggle('on', j === i));
  }
  function closeDetail() {
    if (!sel) return;
    const i = last ? last.rows.indexOf(sel) : -1;
    sel = null; detail(); render();
    const n = document.querySelectorAll('.dt-cards > .oc')[i];
    if (n) { n.scrollIntoView({ block: 'nearest' }); n.focus({ preventScroll: true }); }      // 휴대폰: 보던 카드로 돌아옴
    else { const tr = i >= 0 && document.querySelectorAll('.dt tbody tr')[i]; if (tr && pageOn()) tr.focus({ preventScroll: true }); }   // 2026-11-06: 표 보기는 닫으면 초점이 문서 처음으로 사라졌음
    if (history.state && history.state.dt) {
      if (location.hash === pushedAt) { try { history.back(); } catch (e) { /* 없음 */ } } else history.replaceState(null, '', location.href);
    }
  }
  window.addEventListener('popstate', () => {        // 휴대폰 '뒤로' = 자세히 닫기(화면을 떠나지 않음)
    if (sel && !(history.state && history.state.dt)) { sel = null; detail(); render(); if (last) saveHash(); }
  });
  const cellTd = (r, c) => { const tr = document.querySelectorAll('.dt tbody tr')[last.rows.indexOf(r)]; return tr && tr.children[visCols().indexOf(c) + 1]; };
  // ── 시트처럼 고르기: 칸 하나(cell) 또는 범위(cell~cell2) — 복사(⌘C, 탭 구분이라 엑셀·사이트 입력칸에 그대로)·붙여넣기(⌘V)·합계 ──
  const NUMC = ['qty', 'send_qty', 'shop_price', 'ship_cost', 'profit', 'point', 'margin', 'settle', 'cost', 'tax_rate'];
  let autoW = {};   // 저절로 정한 칸 너비(snapCols) — 줄 묶음(lastSig)이 바뀔 때만 다시 잼
  let colW = {}; try { colW = JSON.parse(localStorage.getItem('barun.dt.w') || '{}') || {}; } catch (e) { colW = {}; }
  const saveW = () => { try { localStorage.setItem('barun.dt.w', JSON.stringify(colW)); } catch (e) { /* 저장소 없음 */ } };
  function resizeStart(e, c, th) {
    e.preventDefault(); e.stopPropagation();
    const x0 = e.clientX, w0 = th.offsetWidth, i = [...th.parentNode.children].indexOf(th), tbl = th.closest('table');
    const mv = (ev) => {
      const w = Math.max(36, Math.round(w0 + ev.clientX - x0)); colW[c] = w;
      th.style.width = th.style.minWidth = th.style.maxWidth = w + 'px';
      for (const tr of tbl.tBodies[0].rows) { const td = tr.children[i]; if (td) td.style.maxWidth = td.style.minWidth = w + 'px'; }
      const cs = [...tbl.querySelectorAll(':scope > colgroup > col')];   // 칸 너비를 고정해 둔 표(snapCols)는 col을 바꿔야 움직임
      if (cs[i]) { cs[i].style.width = w + 'px'; tbl.style.width = cs.reduce((a, x) => a + parseInt(x.style.width, 10), 0) + 'px'; }
    };
    const up = () => { document.removeEventListener('mousemove', mv); document.removeEventListener('mouseup', up); saveW(); pinLeft(tbl); };
    document.addEventListener('mousemove', mv); document.addEventListener('mouseup', up);
  }
  // 2026-10-24 사장님 "엑셀에 뭘 넣으려면 꼭 2번 혹은 3번을 눌러야 — 한 번만 클릭해도 넣거나 수정": 고칠 수 있는 칸은 한 번 누르면(끌지 않고 떼면)
  //   바로 입력칸(글자 전체 골라 둠 — 그대로 치거나 붙여넣으면 바뀜, 한 번 더 누르면 그 자리에 커서). 끌면 범위 고르기, Shift·⌘는 범위·고르기만
  let press = null, lastPtr = '';
  // 아이폰 사파리는 칸을 톡 누르면 바로 위 칸에 '마우스 들어옴'을 한 번 더 보내 두 칸 범위 고르기가 되어 입력칸이 안 열렸음(2026-10-26 WebKit 실측)
  document.addEventListener('pointerdown', (e) => { lastPtr = e.pointerType; }, true);
  document.addEventListener('mouseup', () => {
    drag = false;
    const p = press; press = null;
    if (cell2 && cell && cell2.k === cell.k && cell2.c === cell.c) cell2 = null;      // 끌다가 제자리로 돌아옴 = 한 칸
    if (!p || cell2 || !cell || cell.k !== p.k || cell.c !== p.c || !last || !isSheet()) return;
    const r = last.rows.find((x) => rid(x) === p.k);
    if (!r || !canEdit(p.c, r)) return;
    const td = cellTd(r, p.c); if (td) cellEdit(td, r, p.c, null, true);     // 앞 칸 입력이 닫히며 표를 다시 그렸어도 새 칸을 찾아서
  });
  const rowIdx = (k) => last.rows.findIndex((x) => rid(x) === k);
  function rangeOf() {
    if (!cell || !last) return null;
    const vc = visCols(), e = cell2 || cell;
    const a = rowIdx(cell.k), b = rowIdx(e.k), ac = vc.indexOf(cell.c), bc = vc.indexOf(e.c);
    if (a < 0 || b < 0 || ac < 0 || bc < 0) return null;
    return { r0: Math.min(a, b), r1: Math.max(a, b), c0: Math.min(ac, bc), c1: Math.max(ac, bc), vc };
  }
  function* rangeCells() { const g = rangeOf(); if (!g) return; for (let i = g.r0; i <= g.r1; i++) for (let j = g.c0; j <= g.c1; j++) yield [last.rows[i], g.vc[j], i, j]; }
  function paintSel() {
    document.querySelectorAll('.dt td.cur, .dt td.insel').forEach((x) => x.classList.remove('cur', 'insel'));
    const g = rangeOf(); if (!g) return;
    const trs = document.querySelectorAll('.dt tbody tr');
    for (let i = g.r0; i <= g.r1; i++) for (let j = g.c0; j <= g.c1; j++) { const td = trs[i] && trs[i].children[j + 1]; if (td) td.classList.add('insel'); }
    const td = cellTd(last.rows[rowIdx(cell.k)], cell.c); if (td) td.classList.add('cur');
  }
  function pickCell(r, c, extend, still) {   // still = 마우스로 누름 — 표를 넘기지 않음(2026-10-26 사장님 "오른쪽 보다 누르면 왼쪽으로 전체가 움직여")
    if (extend && cell) cell2 = { k: rid(r), c }; else { cell = { k: rid(r), c }; cell2 = null; }
    paintSel();
    const td = cellTd(r, c); if (td) { td.tabIndex = -1; td.focus({ preventScroll: true }); if (!still) reveal(td); }
    fx();
  }
  function reveal(td, M = 44) {   // M = 양 끝 화살표·흐림(hNav) 밑에 칸이 깔리지 않게 더 넘길 폭(마우스로 누른 칸은 0 — 잘린 만큼만)          // 키보드로 옮긴 칸이 화면 밖·고정 칸·머리글 밑이면 표 안에서만 보일 만큼 넘김(scrollIntoView는 바깥 화면까지 밀어서 안 씀)
    const wrap = td.closest('.dt-wrap'); if (!wrap) return;
    const b = td.getBoundingClientRect(), w = wrap.getBoundingClientRect();
    if (!td.classList.contains('pin') && !td.classList.contains('pick')) {
      const edge = [...td.parentNode.children].filter((x) => x.classList.contains('pin') || x.classList.contains('pick')).reduce((m, x) => Math.max(m, x.getBoundingClientRect().right), w.left);
      if (b.left < edge + (wrap.scrollLeft > 0 ? M : 0)) wrap.scrollLeft -= edge + M - b.left;
      else if (b.right > w.right - M && wrap.scrollLeft + wrap.clientWidth < wrap.scrollWidth - 2) wrap.scrollLeft += Math.min(b.right - w.right + M, b.left - edge - M);   // 넓은 칸이면 왼쪽 끝이 고정 칸 밑으로 숨지 않을 만큼만
    }
    const th = wrap.querySelector('thead'), top = th ? th.getBoundingClientRect().bottom : w.top;
    if (b.top < top) wrap.scrollTop -= top - b.top + 2;
    else if (b.bottom > w.bottom) wrap.scrollTop += Math.min(b.bottom - w.bottom + 2, b.top - top);
  }
  const rangeText = () => { const g = rangeOf(); if (!g) return ''; const out = []; for (let i = g.r0; i <= g.r1; i++) { const l = []; for (let j = g.c0; j <= g.c1; j++) l.push(cellVal(last.rows[i], g.vc[j]).replace(/[\t\n]/g, ' ')); out.push(l.join('\t')); } return out.join('\n'); };
  async function copySel() {
    const t = rangeText(); const ok = await clip(t);
    flash(ok ? `복사했어요 · ${t.length > 40 ? t.slice(0, 40) + '…' : t}` : '브라우저가 막아서 복사하지 못했어요');
  }
  function flash(msg) { const box = document.querySelector('.dt-fx'); if (!box) return; const m = E('span', 'fx-flash', msg); box.append(m); setTimeout(() => m.remove(), 1800); }
  // 고른 줄 색 칠하기·풀기(2026-11-09 사장님 "일본줄의 수작업 편의를 위해 행에다 특정색을 입혔다 풀었다") — 줄 자세히의 '줄 색'과 같은 저장(sheet_meta ucolor),
  //   고른 줄이 모두 그 색이면 같은 단추가 풀기 · 여러 줄은 한 묶음(바꾼 기록에서 한 번에 되돌림) · ⌘Z = 방금 칠한·푼 것 되돌리기
  const ucolorOf = (r) => (r._meta || {}).ucolor || '';
  const colorItem = (r, oldv, newv) => ({ tab: r.tab, row: r.row, key: isStock(r) ? '' : r.key, ident: ident(r), col: '', mkind: 'ucolor', old: oldv, new: newv });
  async function colorRows(rows, hex) {
    const to = hex && rows.length && rows.every((r) => ucolorOf(r) === hex) ? '' : hex;
    const items = rows.filter((r) => ucolorOf(r) !== to).map((r) => colorItem(r, ucolorOf(r), to));
    if (!items.length) { flash(rows.length ? '칠한 색이 없어요' : '줄을 먼저 골라 주세요'); return; }
    const j = await doAct({ kind: 'sheet_meta', items }, null, null);
    if (j && j.ok) { lastColor = items.map((x) => Object.assign({}, x, { old: x.new, new: x.old })); lastSaved = []; }
  }
  function colorChips(rowsOf) {
    const pal = (last && last.colors) || {}, now = rowsOf(), g = E('span', 'fx-colors');
    if (!Object.keys(pal).length || !now.length) return null;
    Object.entries(pal).forEach(([name, hex], i) => {     // ⌥1~7 단축키 순서 = 이 순서
      const on = now.every((r) => ucolorOf(r) === hex);
      const b = E('button', 'fx-chip' + (on ? ' on' : '')); b.type = 'button'; b.style.background = hex;
      b.title = (on ? `${name} 풀기` : `${name} 칠하기 · 다시 누르면 풀기`) + ` · ⌥${i + 1}`; b.setAttribute('aria-label', b.title);
      b.onclick = () => colorRows(rowsOf(), hex); g.append(b);
    });
    if (now.some(ucolorOf)) { const x = E('button', 'fx-chip fx-chip-x'); x.append(I('x')); x.type = 'button'; x.title = '줄 색 모두 풀기 · ⌥0'; x.setAttribute('aria-label', x.title); x.onclick = () => colorRows(rowsOf(), ''); g.append(x); }
    return g;
  }
  const selRows = () => { const g = rangeOf(); return g ? last.rows.slice(g.r0, g.r1 + 1) : []; };
  document.addEventListener('paste', (e) => {      // 칸을 고른 채 ⌘V — 엑셀·시트에서 복사한 여러 칸도 이 칸부터(미리보기)
    if (!cell || !isSheet() || !document.activeElement || !document.activeElement.closest('table.dt') || document.activeElement.closest('input,select')) return;
    const r = last.rows[rowIdx(cell.k)]; if (!r) return;
    const t = (e.clipboardData || window.clipboardData).getData('text'); e.preventDefault();
    if (/[\t\n]/.test(t.replace(/\n+$/, ''))) return pasteGrid(r, cell.c, t);
    if (!canEdit(cell.c, r)) return flash('자동으로 채우는 칸이라 고칠 수 없어요');
    stage(r, cell.c, t.trim()); render(); bar();
  });
  function gridKey(e) {          // 화살표 옮기기(Shift = 범위) · Enter/F2 고치기 · 글자 치면 바로 고치기 · Delete 비우기 · ⌘C 복사 · Esc 풀기(시트처럼)
    if (!cell || e.target.closest('input,select')) return;
    if (e.key === '/') e.stopPropagation();       // 칸을 고른 채 '/'(주소 치기)가 화면 전체 단축키(에이전트에게 맡기기)를 열지 않게
    const vc = visCols(), end = cell2 || cell, ri = rowIdx(end.k), ci = vc.indexOf(end.c), r0 = last.rows[rowIdx(cell.k)];
    if (ri < 0 || ci < 0 || !r0) return;
    const mv = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1], Tab: [0, e.shiftKey ? -1 : 1] }[e.key];
    if (mv) {
      e.preventDefault();
      const ext = e.shiftKey && e.key !== 'Tab';
      const base = ext ? [ri, ci] : [rowIdx(cell.k), vc.indexOf(cell.c)];
      const r2 = last.rows[Math.max(0, Math.min(last.rows.length - 1, base[0] + mv[0]))], c2 = vc[Math.max(0, Math.min(vc.length - 1, base[1] + mv[1]))];
      pickCell(r2, c2, ext);
    } else if ((e.metaKey || e.ctrlKey) && (e.key === 'c' || e.key === 'C')) { e.preventDefault(); copySel(); }
    else if ((e.metaKey || e.ctrlKey) && (e.key === 'a' || e.key === 'A')) { e.preventDefault(); cell = { k: rid(last.rows[0]), c: vc[0] }; cell2 = { k: rid(last.rows[last.rows.length - 1]), c: vc[vc.length - 1] }; paintSel(); fx(); }
    else if (e.key === 'Enter' || e.key === 'F2') { e.preventDefault(); if (canEdit(cell.c, r0)) { const td = cellTd(r0, cell.c); if (td) cellEdit(td, r0, cell.c); } else flash('자동으로 채우는 칸이라 고칠 수 없어요'); }
    else if ((e.metaKey || e.ctrlKey) && (e.key === 'z' || e.key === 'Z') && !e.shiftKey) { e.preventDefault(); undoLast(); }
    else if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault(); const plan = [];
      for (const [r, c] of rangeCells()) if (canEdit(c, r) && cellVal(r, c) !== '') plan.push({ r, c, v: '' });
      if (!plan.length) flash('비울 칸이 없어요. 이미 비었거나 자동으로 채우는 칸이에요');
      else if (plan.length === 1) { stage(plan[0].r, plan[0].c, '', '일괄'); render(); bar(); }
      else preview('칸 비우기', plan, [], '일괄');      // 여러 칸은 바로 저장되니 한 번 보여 주고
    } else if (e.key === 'Escape') { cell = cell2 = null; paintSel(); fx(); }
    else if ((e.key === 'Home' || e.key === 'End') && !e.shiftKey) {     // 엑셀처럼: Home = 맨 앞 칸, End = 맨 끝 칸(⌘/Ctrl이면 맨 위·맨 아래 줄까지)
      e.preventDefault();
      const r2 = e.metaKey || e.ctrlKey ? last.rows[e.key === 'Home' ? 0 : last.rows.length - 1] : r0;
      pickCell(r2, vc[e.key === 'Home' ? 0 : vc.length - 1]);
      if (e.key === 'Home') { const w = document.querySelector('.dt-wrap'); if (w) w.scrollLeft = 0; }
    }
    else if (e.key.length === 1 && !e.metaKey && !e.ctrlKey && !e.altKey && !e.isComposing && canEdit(cell.c, r0) && !dropOpts(r0, cell.c)) {
      e.preventDefault(); const td = cellTd(r0, cell.c); if (td) cellEdit(td, r0, cell.c, e.key);
    }
  }
  const numOf = (v) => { const m = String(v).replace(/,/g, '').match(/-?\d+(\.\d+)?/); return m && !/[A-Za-z]{2}/.test(String(v)) ? +m[0] : null; };
  const trackUrl = (v) => `https://t.17track.net/ko#nums=${encodeURIComponent(v)}`;
  // 칸 내용 줄(엑셀 위 수식 입력줄) — 고른 칸의 이름과 잘리지 않은 전체 값, 고칠 수 있는 칸은 여기서 바로 고침
  function fx() {
    syncAdd();
    const box = document.querySelector('.dt-fx'); if (!box) return;
    const r = cell && isSheet() && last && last.rows.find((x) => rid(x) === cell.k);
    box.hidden = !isSheet() || viewMode() === 'cards'; box.textContent = '';
    if (box.hidden) return;
    if (!r) { box.append(E('span', 'fx-name muted', '칸 내용'), E('span', 'fx-val muted', '칸을 고르면 전체 값이 여기에 보여요. 연필 표시 칸은 눌러서 바로 고쳐요.'), fxHelp()); return; }
    const g = rangeOf();
    if (g && (g.r1 > g.r0 || g.c1 > g.c0)) {      // 범위: 칸 수 · 숫자 합계·평균(엑셀 아래 상태줄처럼 — 수익·배송비 더해 보기)
      const nums = []; let n = 0; for (const [rr, cc] of rangeCells()) { n++; const x = numOf(cellVal(rr, cc)); if (x != null && NUMC.includes(cc)) nums.push(x); }
      const sum = nums.reduce((a, b) => a + b, 0);
      box.append(E('span', 'fx-name', `${g.r1 - g.r0 + 1}줄 × ${g.c1 - g.c0 + 1}칸`),
        E('span', 'fx-val', nums.length ? `합계 ${Math.round(sum).toLocaleString('ko-KR')} · 평균 ${Math.round(sum / nums.length).toLocaleString('ko-KR')} · 숫자 ${nums.length}칸 / ${n}칸` : `${n}칸 · 숫자 칸 없음`));
      const cp = E('button', 'btn sm ghost', '복사'); cp.type = 'button'; cp.title = '⌘C'; cp.onclick = copySel; box.append(cp);
      const cc = colorChips(selRows); if (cc) box.append(cc); box.append(fxHelp()); return;
    }
    const c = cell.c, v = cellVal(r, c);
    box.append(E('span', 'fx-name', `${r.tab} ${r.row}행 · ${cname(c)}`));
    if (canEdit(c, r)) {
      const opts = dropOpts(r, c); let el;
      if (opts) { el = choice(r, c, v); el.onchange = () => { stage(r, c, el.value.trim()); render(); bar(); }; }
      else {
        el = E('input'); el.value = v;
        el.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); stage(r, c, el.value.trim()); render(); bar(); } else if (e.key === 'Escape') { el.value = v; el.blur(); } };
        el.onblur = () => { if (el.value.trim() !== v) { stage(r, c, el.value.trim()); render(); bar(); } };
      }
      el.className = 'fx-val fx-in'; el.setAttribute('aria-label', `${cname(c)} 값`); box.append(el);
    } else box.append(E('span', 'fx-val', r[c] == null || r[c] === '' ? '빈칸' : fmt(c, r[c])), E('span', 'muted small fx-auto', '자동으로 채우는 칸'));
    if (v) { const cp = E('button', 'btn sm ghost', '복사'); cp.type = 'button'; cp.title = '⌘C'; cp.onclick = copySel; box.append(cp); }
    if (v && ['intl_tracking', 'kr_invoice'].includes(c)) { const a = IB(E('a', 'btn sm ghost'), 'external', '배송 조회', true); a.href = trackUrl(v.split(/[,\s]+/)[0]); a.target = '_blank'; a.rel = 'noopener'; box.append(a); }
    const cc = colorChips(selRows); if (cc) box.append(cc);
    const go = IB(E('button', 'btn sm ghost'), 'chevron', '줄 자세히', true); go.type = 'button'; go.onclick = () => openRow(r); box.append(go, fxHelp());
  }
  // 표 쓰는 법(2026-11-12: 칸 내용 줄의 '누르면 고치기 · 끌면 여러 칸 · ⌥1~7 줄 색(다시 누르면 풀기)'가 암호 같던 것 → '?'를 누르면 짧은 표)
  const FX_HELP = [['칸 누르기', '바로 고쳐요. Enter를 누르거나 다른 곳을 누르면 저장돼요.'], ['끌기 · Shift+누르기', '여러 칸을 골라 합계를 봐요.'], ['행 번호 누르기', '줄 자세히를 열어요.'],
    ['⌘C · ⌘V', '복사하고 붙여 넣어요. 엑셀에서 복사한 여러 칸도 돼요.'], ['⌘Z', '방금 저장한 칸을 되돌려요.'], ['⌥1~7', '고른 줄에 색을 칠해요. 같은 키를 한 번 더 누르면 풀려요.'], ['⌥0', '고른 줄의 색을 모두 풀어요.']];
  function fxHelp() {
    const d = E('details', 'fx-help'), s = E('summary', null, '?'); s.setAttribute('aria-label', '표 쓰는 법'); s.title = '표 쓰는 법';
    const p = E('div', 'fx-pop'), dl = E('dl'); p.append(E('b', null, '표 쓰는 법'));
    for (const [k, v] of FX_HELP) dl.append(E('dt', null, k), E('dd', null, v));
    p.append(dl); d.append(s, p);
    d.onkeydown = (e) => { if (e.key === 'Escape' && d.open) { e.stopPropagation(); d.open = false; s.focus(); } };
    return d;
  }
  document.addEventListener('pointerdown', (e) => { document.querySelectorAll('.fx-help[open]').forEach((d) => { if (!d.contains(e.target)) d.open = false; }); }, true);   // 바깥을 누르면 닫힘(칸 누르기는 퍼지지 않아서 잡는 단계에서)
  function pinLeft(tbl) {        // 고정 칸: 앞 칸 너비만큼 왼쪽에 붙임(sticky) — 실제 너비(소수 포함)로, offsetWidth(반올림)면 넘길 때 고정 칸이 1px씩 밀림
    const hs = [...tbl.querySelectorAll('thead th')]; let left = 0; const at = {};
    hs.forEach((th, i) => { if (th.classList.contains('pick') || th.classList.contains('pin')) { at[i] = left; left += th.getBoundingClientRect().width; } });
    for (const tr of tbl.querySelectorAll('tr')) [...tr.children].forEach((td, i) => { if (i in at && (td.classList.contains('pin'))) td.style.left = at[i] + 'px'; });
    const sc = tbl.closest('.dt-scroll'); if (sc) { sc.style.setProperty('--pin-w', left + 'px'); sc.style.setProperty('--head-h', (tbl.tHead ? tbl.tHead.offsetHeight : 0) + 'px'); }   // 그림자는 고정 칸 바로 오른쪽부터, 머리글 밑부터(칸 이름이 흐려져 '··매처'로 보이던 것)
  }

  // ── 옆으로 넘기기(2026-10-26 사장님 "오른쪽으로 한번 가면 왼쪽 열들이 안 보여", "입력하고 나면 왼쪽으로 가질 않아") ──
  //   스크롤바를 숨겨서(10/25) 가로 휠·트랙패드가 없는 마우스는 오른쪽으로 간 뒤 돌아올 길이 없었음 → 표 아래 얇은 가로 막대(끌기·누르기·
  //   휠) + 양 끝 화살표(누르면 한 화면씩, 두 번 누르면 맨 끝) + Home/End. 운영체제 막대가 아니라 이 화면 것이라 모양은 그대로 깔끔하게
  function hNav(sc) {
    const wrap = () => sc.querySelector('.dt-wrap');
    const mk = (d) => {
      const b = E('button', 'dt-nav ' + d); b.type = 'button'; b.innerHTML = svg(d === 'l' ? 'left' : 'chevron');
      b.setAttribute('aria-label', d === 'l' ? '왼쪽 칸 보기' : '오른쪽 칸 보기'); b.title = d === 'l' ? '왼쪽으로 · 두 번 누르면 맨 앞' : '오른쪽으로 · 두 번 누르면 맨 끝';
      b.onmousedown = (e) => e.preventDefault();    // 고른 칸·입력칸의 초점을 뺏지 않게
      b.onclick = () => { const w = wrap(), step = Math.max(160, (w.clientWidth - pinW(sc)) * 0.8); w.scrollBy({ left: d === 'l' ? -step : step, behavior: 'smooth' }); };
      b.ondblclick = () => { const w = wrap(); w.scrollTo({ left: d === 'l' ? 0 : w.scrollWidth, behavior: 'smooth' }); };
      return b;
    };
    const hb = E('div', 'dt-hbar'), th = E('div', 'dt-hthumb'); hb.append(th); hb.setAttribute('aria-hidden', 'true');
    sc.append(mk('l'), mk('r'), hb);
    th.onpointerdown = (e) => {
      e.preventDefault(); e.stopPropagation(); th.setPointerCapture(e.pointerId); th.classList.add('on');
      const g = hGeo(sc), x0 = e.clientX, s0 = g.w.scrollLeft;
      th.onpointermove = (ev) => { g.w.scrollLeft = s0 + (ev.clientX - x0) * g.max / Math.max(1, g.T - g.tw); };
      th.onpointerup = th.onpointercancel = () => { th.onpointermove = th.onpointerup = th.onpointercancel = null; th.classList.remove('on'); };
    };
    hb.onpointerdown = (e) => {     // 막대 빈 곳 = 그 자리로
      if (e.target === th) return; e.preventDefault();
      const g = hGeo(sc), x = e.clientX - hb.getBoundingClientRect().left;
      g.w.scrollTo({ left: Math.max(0, Math.min(1, (x - g.tw / 2) / Math.max(1, g.T - g.tw))) * g.max, behavior: 'smooth' });
    };
    hb.addEventListener('wheel', (e) => { const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY; if (!d) return; e.preventDefault(); wrap().scrollLeft += d; }, { passive: false });   // 막대 위 휠 = 옆으로
    wrap().addEventListener('scroll', hSync, { passive: true });
    window.addEventListener('resize', () => { fitH(); hSync(); });
  }
  const pinW = (sc) => parseFloat(sc.style.getPropertyValue('--pin-w')) || 0;
  const hGeo = (sc) => {         // 고정 칸은 넘어가지 않으니 막대 길이 = 넘어가는 부분 중 보이는 몫
    const w = sc.querySelector('.dt-wrap'), hb = sc.querySelector('.dt-hbar'), T = hb.clientWidth, p = pinW(sc);
    return { w, T, tw: Math.max(36, T * Math.min(1, (w.clientWidth - p) / Math.max(1, w.scrollWidth - p))), max: w.scrollWidth - w.clientWidth };
  };
  function hSync() {          // 끝 그림자·화살표·가로 막대를 지금 넘긴 자리에 맞춤
    const sc = document.querySelector('.dt-scroll'), w = sc && sc.querySelector('.dt-wrap'); if (!w) return;
    const on = !w.classList.contains('cards') && w.scrollWidth > w.clientWidth + 2;
    sc.classList.toggle('fade-l', on && w.scrollLeft > 2); sc.classList.toggle('fade-r', on && w.scrollLeft + w.clientWidth < w.scrollWidth - 2); sc.classList.toggle('has-x', on);
    const th = sc.querySelector('.dt-hthumb'); if (!th || !on) return;
    const g = hGeo(sc);
    th.style.width = g.tw + 'px'; th.style.transform = `translateX(${g.max > 0 ? (g.T - g.tw) * w.scrollLeft / g.max : 0}px)`;
  }
  // 틀 고정(2026-10-26 사장님 "엑셀 틀 고정처럼 시트를 내려도 위 할 일·플랫폼·탭은 계속 보이게"): 표 상자 높이를 화면 바닥까지로 맞춰
  //   화면 전체는 넘어가지 않고 표 안에서만 위아래로 넘김 — 위 찾기·할 일·플랫폼·탭 줄과 표 머리글이 늘 보임. 화면이 너무 낮으면(표 300px 아래) 전처럼 화면이 넘어감
  let fitT = 0;
  function fitH() {
    const w = document.querySelector('.dt-wrap'), p = $('p-data'); if (!w || !p || p.hidden) return;
    if (w.classList.contains('cards')) { w.style.maxHeight = w.style.minHeight = ''; return; }
    const b = w.getBoundingClientRect(), m = p.closest('main') || p, below = m.getBoundingClientRect().bottom - b.bottom;   // 화면(문서) 높이는 창보다 작아지지 않아 그걸로 재면 표가 줄기만 함
    // 휴대폰·터치(2026-11-13): 위 찾기·칩 줄이 화면 절반을 먹어 표가 300px로 눌리던 것 → 화면을 끝까지 내리면 표가 위 막대 바로 아래부터
    //   아래 줄(below)까지 꽉 차는 높이. 표 끝에서 더 밀면 화면이 넘어감(.dt-wrap overscroll-behavior-y)
    const bh = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--bar-h')) || 0;
    const h = TOUCHY.matches ? Math.max(320, Math.floor(innerHeight - bh - below - 8))
      : Math.max(300, Math.floor(innerHeight - (b.top + scrollY) - below));
    if (Math.abs((parseFloat(w.style.maxHeight) || 0) - h) > 1) { w.style.maxHeight = h + 'px'; w.style.minHeight = Math.min(h, 320) + 'px'; hSync(); }
  }
  function fitWatch(card) {      // 위 줄(필터 판·걸린 필터·칸 내용 줄)·아래 줄·고른 줄 막대의 높이가 바뀌면 다시 맞춤
    if (!window.ResizeObserver) return;
    const ro = new ResizeObserver(() => { cancelAnimationFrame(fitT); fitT = requestAnimationFrame(fitH); });
    for (const k of [...card.children, $('dt-bar')]) if (k && !k.classList.contains('dt-scroll')) ro.observe(k);
  }

  // 칸 너비를 정수 px로 고정(2026-10-24 사장님 "열마다 살짝씩 틀어지는데 픽셀 단위로") — 저절로 정한 너비는 54.48px처럼 소수라
  //   칸 경계·고정 칸 위치가 반 픽셀씩 어긋남. 저절로 정한 너비를 재서 경계를 반올림해 col에 박고 table-layout: fixed. 글꼴이 늦게 오면 다시 잼
  function snapCols(tbl) {
    const old = tbl.querySelector(':scope > colgroup'); if (old) old.remove();
    tbl.style.tableLayout = tbl.style.width = tbl.style.minWidth = '';
    const hs = tbl.tHead ? [...tbl.tHead.rows[0].cells] : []; if (!hs.length) return;
    // 너비는 올림 — 반올림하면 칸이 0.5px 좁아져 꼭 맞는 글자(탭 '오큐글로'·굵은 발송기한)가 '…'로 잘렸음(2026-10-26 감사).
    //   저절로 정한 너비보다 글자가 넓은 칸(진행상태 표시 등)은 칸 최대 너비 안에서 글자만큼 넓힘.
    //   처음 잰 너비는 같은 줄 묶음 동안 그대로(autoW) — 긴 값을 넣으면 칸이 넓어져 오른쪽 칸이 다 밀리던 것(2026-10-26 사장님 "입력하고 나면 왼쪽으로 가질 않아").
    //   모든 칸 너비를 이미 알면 재지 않고 바로 박음(325줄에서 고친 뒤 다시 그리기 0.2초 → 재는 단계 없음)
    const key = (th) => th.dataset.c || th.className.split(' ')[0];       // 고르기·지우기 칸은 클래스 이름으로
    const known = (th) => colW[key(th)] || autoW[key(th)];
    let need;
    if (hs.every(known)) need = hs.map(known);
    else {
      const fw = hs.map((th) => th.getBoundingClientRect().width); need = fw.map((w) => Math.max(1, Math.ceil(w - 0.01)));
      if (tbl.tBodies[0]) for (const tr of tbl.tBodies[0].rows) for (let i = 0; i < tr.cells.length && i < need.length; i++) {
        const td = tr.cells[i], over = td.scrollWidth - td.clientWidth;
        if (over > 0 && td.colSpan === 1) need[i] = Math.max(need[i], Math.min(Math.ceil(parseFloat(getComputedStyle(td).maxWidth) || 1e4) + 1, need[i] + over));
      }
      const room = (tbl.closest('.dt-wrap') || {}).clientWidth || 0, fsum = fw.reduce((a, b) => a + b, 0);
      if (room && fsum <= room + 0.5) { const ex = need.reduce((a, b) => a + b, 0) - room; if (ex > 0) need[need.length - 1] -= ex; }   // 표가 상자 안에 들어가던 것이면 올림 때문에 가로로 넘치지 않게
      hs.forEach((th, i) => { const k = key(th); if (colW[k]) need[i] = colW[k]; else if (autoW[k]) need[i] = autoW[k]; else autoW[k] = need[i]; });
    }
    const cg = E('colgroup'); let sum = 0;
    for (const w of need) { const col = E('col'); col.style.width = w + 'px'; cg.append(col); sum += w; }
    tbl.insertBefore(cg, tbl.firstChild); tbl.style.width = sum + 'px'; tbl.style.minWidth = '0'; tbl.style.tableLayout = 'fixed';
    if (document.fonts && document.fonts.status !== 'loaded') document.fonts.ready.then(() => { if (tbl.isConnected) { autoW = {}; snapCols(tbl); pinLeft(tbl); hSync(); } });   // 글꼴이 오기 전에 잰 너비는 버림
  }

  // 고친 칸 = 곧바로 저장(2026-10-24 사장님 "저장을 눌러야 저장돼? 그냥 입력하고 나가면 저장 안 되고?" — 시트처럼 넣으면 저장).
  //   잠깐(0.4초) 모아 한 번에 보내고, 보내는 사이 고친 칸은 다음 번에. 막대의 [시트에 저장]은 없앰 — 위 '저장됨'에서 [되돌리기](⌘Z)
  // 숫자 칸 화면 검사(서버 orderedit._bad_value와 같은 모양) — 공홈가에 주문번호를 넣으면 보내지 않고 그 자리에서 안내
  function badNum(c, val) {
    const col = sheetCol(c), kind = { 공홈가: '금액', 보낼수량: '수량', 주문수량: '수량' }[col], s = String(val).replace(/,|약/g, '').trim();
    if (!kind || !s) return '';
    if (kind === '수량') return /^\d+$/.test(s) ? '' : `${col}에는 개수(숫자)만 적어 주세요`;
    if (!/^(\d+(\.\d*)?|\.\d+)$/.test(s)) return `${col}에는 금액(숫자)만 적어 주세요 — 공홈 주문번호는 공홈주문번호 칸에`;
    return /^0\d/.test(s) ? `${col}이 0으로 시작해요 — 주문번호가 아닌지 확인하고 금액만 적어 주세요` : '';
  }
  function stage(r, c, val, op) {
    const bad = badNum(c, val); if (bad) { toast(bad, true, 5000); return false; }
    const k =`${rid(r)}:${c}`, f = flying[k], old = f ? f.new : (r[c] == null ? '' : String(r[c]));   // 보내는 중인 칸은 보낸 값이 지금 값
    const q = !f && queued[k];   // 서버 대기열에 든 칸: 대기 값 그대로면 할 일 없음, 시트 값으로 되돌리면 그 값을 보내 서버 대기를 지움
    if (q && val === String(q.new ?? '')) { delete pending[k]; queueSave(); return; }
    if (q && val === old) { pending[k] = { tab: r.tab, row: r.row, key: r.key, col: sheetCol(c), old, new: val, ident: ident(r), op: op || '칸', c }; queueSave(); return; }
    if (val === old) { if (f) pending[k] = f; else delete pending[k]; }
    else pending[k] = { tab: r.tab, row: r.row, key: r.key, col: sheetCol(c), old, new: val, ident: ident(r), op: op || '칸', c };
    queueSave();
  }
  let flying = {}, saving = false, again = false, saveT = 0, retryT = 0, lastSaved = [], editing = null, lastColor = null;
  const justSaved = new Set();
  let sv = { k: '' };            // 저장 상태: saving · ok(저장됨) · wait(회차 중 — 1분마다 다시) · net(못 보냄) · bad(일부 못 씀)
  const rowOfEdit = (e) => last && last.rows.find((x) => x.tab === e.tab && String(x.row) === String(e.row));
  function queueSave(ms) {
    clearTimeout(saveT);
    if (sv.k === 'wait' && retryT) { saveUI(); bar(); return; }   // 회차 중 — 새로 고친 칸도 1분 재시도가 모아 보냄(고칠 때마다 보내면 막힘이 쌓임)
    if (!saving && Object.keys(pending).length) { sv = { k: 'saving' }; saveUI(); }
    saveT = setTimeout(() => autoSave(false), ms == null ? 400 : ms);
  }
  async function autoSave(force, unload, retry) {
    clearTimeout(saveT); clearTimeout(retryT); retryT = 0;
    if (saving && !unload) { again = true; return; }
    const sent = Object.entries(pending).filter(([k, e]) => flying[k] !== e);
    if (!sent.length) { if (!saving && sv.k === 'saving') { sv = { k: '' }; saveUI(); } return; }
    saving = true; for (const [k, e] of sent) flying[k] = e;
    sv = { k: 'saving' }; saveUI(); bar();
    const ops = new Set(sent.map(([, e]) => e.op || '칸'));
    let j;
    try { j = await post({ kind: 'sheet_edit', edits: sent.map(([, { op, c, ...e }]) => e), op: ops.size === 1 ? [...ops][0] : '일괄', force: !!force, ...(retry ? { retry: true } : {}) }, true); }
    catch (err) {
      saving = false; for (const [k] of sent) delete flying[k];
      sv = { k: 'net', msg: `저장하지 못했어요. ${errText(err)} 주황 칸은 [다시 저장]을 눌러 주세요.` };
      saveUI(); bar(); return;
    }
    saving = false; for (const [k] of sent) delete flying[k];
    const msg = String(j.msg || j.error || '');
    if (/끝나자마자 저장할게요|기다리던 \d+칸을 지웠어요/.test(msg)) {   // 2026-10-28: 회차 중이면 서버 대기열(ops/orderedit) — 끝나면 서버가 저장, 화면은 다시 안 보냄
      const failed = new Set((msg.match(/• \S+ \d+행 [^:]+:/g) || []).map((s) => s.slice(2, -1)));
      const hh = new Date().toTimeString().slice(0, 5);
      for (const [k, e] of sent) {
        if (pending[k] === e) delete pending[k];
        if (failed.has(`${e.tab} ${e.row}행 ${e.col}`)) continue;
        const r = rowOfEdit(e), orig = r ? (r[e.c] == null ? '' : String(r[e.c])) : null;
        if (orig !== null && e.new === orig) delete queued[k]; else queued[k] = { new: e.new, by: '나', at: `T${hh}` };
        const td = r && cellTd(r, e.c); if (td) td.classList.remove('dirty');
      }
      sv = failed.size ? { k: 'bad', at: hh, msg: noE(msg) } : { k: 'queued', at: hh, msg: noE(msg) };
      saveUI(); bar(); render(); pollQueued();
      if (again || Object.keys(pending).some((k) => !flying[k])) { again = false; queueSave(0); }
      return;
    }
    if (/회차가 시트를 쓰는 중/.test(msg)) {        // 시트를 쓰는 회차가 끝나면 — 1분마다 다시(그동안 칸은 주황색 그대로)
      sv = { k: 'wait', msg: `${noE(msg).replace(/ — 끝난 뒤에.*$/, '')}. 끝나면 저절로 저장해요.` };
      saveUI(); bar(); retryT = setTimeout(() => autoSave(false, false, true), 60000); return;   // retry = 자동 재시도(오류 장부는 첫 번만 셈)
    }
    const failed = new Set((msg.match(/• \S+ \d+행 [^:]+:/g) || []).map((s) => s.slice(2, -1)));
    const failedRows = new Set((msg.match(/• \S+ \d+행:/g) || []).map((s) => s.slice(2, -1)));    // 줄 통째로 못 씀(쓰는 순간 줄이 바뀜)
    const unsure = /줄마다 확인하지 못했어요/.test(msg) || !/\d+칸 저장했어요|바뀐 값이 없어요/.test(msg);   // 칸마다 결과가 없는 오류 = 모두 못 쓴 것으로
    const ok = [];
    for (const [k, e] of sent) {
      const bad = unsure || failed.has(`${e.tab} ${e.row}행 ${e.col}`) || failedRows.has(`${e.tab} ${e.row}행`);
      const p = pending[k];
      if (p === e) delete pending[k];
      else if (p && !bad) p.old = e.new;         // 보내는 사이 같은 칸을 또 고침 — 다음 저장은 방금 쓴 값에서
      if (bad) continue;
      const r = rowOfEdit(e); if (r) r[e.c] = e.new;
      ok.push(e); justSaved.add(k); setTimeout(() => justSaved.delete(k), 1800);
      const td = r && !pending[k] && cellTd(r, e.c); if (td) { td.classList.remove('dirty'); td.classList.remove('saved'); void td.offsetWidth; td.classList.add('saved'); }
    }
    lastSaved = ok;           // 되돌리기 = 이번에 저장한 칸만(못 쓴 저장 뒤에 앞 저장을 되돌리지 않게)
    if (ok.length) lastColor = null;      // ⌘Z는 가장 나중에 한 것(칸 저장 또는 줄 색)만
    const hh = new Date().toTimeString().slice(0, 5);
    // 2026-11-09: 서버가 송장 칸 실수(같은 국내송장 두 받는 분·직배 한 칸만 고침)를 ⚠️ 줄로 돌려주면 저장 뒤 바로 빨간 알림(barun/invoice_check)
    const warn = msg.split('\n').filter((l) => l.startsWith('⚠️')).map((l) => noE(l).trim()).join(' · ');
    sv = (failed.size || failedRows.size || unsure || !j.ok) && !/바뀐 값이 없어요/.test(msg)
      ? { k: 'bad', at: hh, msg: `${noE(msg)}\n저장하지 못한 칸은 시트 값으로 되돌렸어요.` } : { k: 'ok', at: hh, ...(warn ? { msg: warn } : {}) };
    saveUI(); bar();
    if (warn) toast(warn.slice(0, 220), true, 12000);
    if (sv.k === 'bad') reloadWhenIdle(300);
    else if (sel && ok.some((e) => rid(sel) === `${e.tab}:${e.row}`) && !busyTyping()) detail(true);   // 열린 자세히도 새 값으로
    if (again || Object.keys(pending).some((k) => !flying[k])) { again = false; queueSave(0); }
  }
  const busyTyping = () => { const a = document.activeElement; return !!(editing || (a && a.closest && a.closest('#p-data') && a.closest('input,select,textarea'))); };
  let queuedT = 0;
  function pollQueued() {   // 대기 칸이 있으면 1분마다 다시 불러와 서버가 저장했는지 봄(회차 끝 → 대기 저장)
    clearTimeout(queuedT);
    if (Object.keys(queued).length) queuedT = setTimeout(() => reloadWhenIdle(0), 60000);
  }
  let reloadT = 0;
  function reloadWhenIdle(ms) {        // 고치는 중(입력칸·끌기·대화창)이면 기다렸다가 다시 불러옴 — 입력하던 칸이 사라지지 않게
    clearTimeout(reloadT);
    reloadT = setTimeout(async () => {
      if (!pageOn()) return;      // 2026-11-06: 다른 화면에 있으면 다시 읽지 않음(돌아오면 barunData가 새로 읽음)
      if (saving || Object.keys(pending).length || drag || busyTyping() || document.querySelector('dialog[open]')) return reloadWhenIdle(1500);
      const a = document.activeElement, had = !!(a && a.closest && a.closest('table.dt'));
      await load();
      const r = had && cell && last && last.rows.find((x) => rid(x) === cell.k), td = r && cellTd(r, cell.c);
      if (td) { td.tabIndex = -1; td.focus({ preventScroll: true }); }      // 화살표로 이어서 옮길 수 있게
    }, ms == null ? 1200 : ms);
  }
  function undoLast() {        // 방금 저장한 칸들을 전 값으로(그 뒤 또 고친 칸은 건드리지 않음) — 한 번 더 누르면 다시 앞 값으로
    if (lastColor) { const items = lastColor; lastColor = null; doAct({ kind: 'sheet_meta', items }, null, null); return; }   // 방금 칠한·푼 줄 색
    if (!lastSaved.length) { toast('되돌릴 게 없어요'); return; }
    const back = lastSaved; lastSaved = []; let n = 0;
    for (const e of back) { const r = rowOfEdit(e); if (r && cellVal(r, e.c) === e.new) { stage(r, e.c, e.old, '되돌리기'); n++; } }
    render(); bar(); saveUI();
    toast(n ? `${n}칸 되돌리는 중…` : '그사이 또 고친 칸이라 되돌리지 않았어요', !n);
  }
  function saveUI() {
    const s = document.querySelector('.dt-save'); if (!s) return;
    const n = Object.keys(pending).length;
    s.hidden = !isSheet(); s.className = 'dt-save ' + sv.k; s.textContent = ''; if (s.hidden) return;   // 늘 같은 자리·같은 폭 — 저장될 때마다 찾기 칸이 줄었다 늘던 것(2026-10-26 감사)
    // 2026-11-12: 할 일 없는 '바로 저장'이 꺼진 버튼처럼 흐렸던 것 → 초록 점 + '자동 저장'(누르는 것이 아니라 상태 표시)
    if (!sv.k) { s.append(E('i', 'dt-save-dot'), '자동 저장'); }
    else if (sv.k === 'saving') s.append(`${Math.max(n, 1)}칸 저장 중…`);
    else if (sv.k === 'ok' || sv.k === 'bad') {
      s.append(I(sv.k === 'ok' ? 'check' : 'alert'), sv.k === 'ok' ? ` ${sv.at} 저장됨` : ` ${sv.at} 일부 저장 못 함`);
      if (lastSaved.length) { const u = E('button', 'dt-undo', '되돌리기'); u.type = 'button'; u.title = `방금 ${lastSaved.length}칸 되돌리기 · ⌘Z`; u.onclick = undoLast; s.append(u); }
    } else if (sv.k === 'wait') s.append(I('clock'), ` ${n}칸 · 회차 끝나면 저장`);
    else if (sv.k === 'queued') s.append(I('clock'), ` ${Object.keys(queued).length}칸 대기 · 회차 끝나면 저장`);
    else if (sv.k === 'net') s.append(I('alert'), ` ${n}칸 저장 안 됨`);
    s.title = sv.msg || '고친 칸은 따로 누르지 않아도 바로 저장돼요';
  }
  // 창을 닫거나 다른 앱으로 갈 때: 고치던 칸을 넣고 바로 보냄(keepalive — 창이 닫혀도 끝까지 감)
  function flushNow() { if (editing) editing.el.blur(); if (Object.keys(pending).some((k) => !flying[k]) && sv.k !== 'wait') autoSave(false, true); }

  // ── 여러 칸 붙여넣기·아래로 채우기 — 저장 전 미리보기(확인하면 '저장 안 한 칸'에 들어가고, 저장은 아래 막대에서 같은 길) ──
  function pasteGrid(r0, c0, text) {
    const lines = text.replace(/\r/g, '').replace(/\n+$/, '').split('\n').map((l) => l.split('\t'));
    const cols = visCols(), ci = cols.indexOf(c0), ri = last.rows.indexOf(r0);
    const plan = [], skip = [];
    lines.forEach((vals, i) => {
      const r = last.rows[ri + i];
      if (!r) { skip.push(`${i + 1}번째 줄: 붙일 줄이 이 화면에 없어요`); return; }
      vals.forEach((v, j) => {
        const c = cols[ci + j];
        if (!c) { skip.push(`${r.tab} ${r.row}행 ${j + 1}번째 값: 오른쪽에 칸이 없어요`); return; }
        if (!canEdit(c, r)) { if (v.trim() !== cellVal(r, c)) skip.push(`${r.tab} ${r.row}행 ${cname(c)}: 자동으로 채우는 칸`); return; }
        const opts = dropOpts(r, c);
        if (opts && v.trim() && !opts.includes(v.trim()) && !FREE_COLS.includes(c)) skip.push(`${r.tab} ${r.row}행 ${cname(c)}: 목록에 없는 값 '${v.trim()}'`);
        if (v.trim() !== cellVal(r, c)) plan.push({ r, c, v: v.trim() });
      });
    });
    preview('붙여넣기', plan, skip, '붙여넣기');
  }
  function fillDown(c) {
    const rows = last.rows.filter((x) => picked.has(rid(x)));
    if (rows.length < 2) { alertBar('두 줄 이상 골라 주세요'); return; }
    const src = rows[0], v = cellVal(src, c);
    const plan = [], skip = [];
    for (const r of rows.slice(1)) { if (!canEdit(c, r)) skip.push(`${r.tab} ${r.row}행 ${cname(c)}: 자동으로 채우는 칸`); else if (cellVal(r, c) !== v) plan.push({ r, c, v }); }
    preview(`아래로 채우기 · ${src.tab} ${src.row}행 ${cname(c)} '${v || '빈칸'}'`, plan, skip, '채우기');
  }
  function preview(title, plan, skip, op) {
    let dlg = $('dt-prev'); if (dlg) dlg.remove();
    dlg = E('dialog', 'dt-prev'); dlg.id = 'dt-prev'; dlg.setAttribute('aria-label', title);
    const box = E('div', 'dt-prev-box');
    box.append(E('h3', null, `${title} · ${plan.length}칸`));
    const ul = E('ul', 'dt-ev');
    for (const p of plan.slice(0, 300)) ul.append(E('li', null, `${p.r.tab} ${p.r.row}행 ${p.r.receiver || p.r.name || ''} · ${cname(p.c)}: '${cellVal(p.r, p.c) || '빈칸'}' → '${p.v || '빈칸'}'`));
    if (plan.length > 300) ul.append(E('li', 'muted', `… 외 ${plan.length - 300}칸`));
    if (!plan.length) ul.append(E('li', 'muted', '바뀌는 칸이 없어요'));
    box.append(ul);
    if (skip.length) { const s = E('ul', 'dt-ev warn'); for (const x of skip.slice(0, 50)) { const li = E('li'); li.append(I('alert'), ' ', x); s.append(li); } box.append(E('p', 'small', `확인할 것 ${skip.length}개`), s); }
    box.append(E('p', 'muted small', '넣으면 바로 저장돼요. ⌘Z로 되돌릴 수 있어요.'));
    const bs = E('div', 'btns');
    const verb = plan.length && plan.every((p) => p.v === '') ? '비우기' : '넣기';
    const ok = btn(`${plan.length}칸 ${verb}`, 'primary', () => { for (const p of plan) stage(p.r, p.c, p.v, op); dlg.close(); render(); bar(); }); ok.disabled = !plan.length;   // 바뀌는 칸이 없으면 '0칸 넣기'를 누를 수 없게
    bs.append(btn('닫기', 'ghost', () => dlg.close()), ok);
    box.append(bs); dlg.append(box); document.body.append(dlg);
    dlg.addEventListener('close', () => dlg.remove());
    dlg.showModal();
  }
  const dropOpts = (r, c) => { const d = ((last.dropdowns || {})[r.tab] || {})[c]; return d || (c === 'ship_mode' ? last.edit.methods : null); };
  // 선택 목록 칸의 고르는 칸(표·칸 내용 줄·줄 자세히 공통). 목록 밖 지금 값도 그대로 고를 수 있게(시트도 경고만).
  // 구매처는 '빈칸' 대신 맨 위 '직접입력' — 고르면 그 자리가 글 칸이 돼 목록에 없는 구매처도 적음, 비워 두면 빈칸(2026-11-18 사장님 일본 구매처).
  // 적은 글은 고르는 칸의 값으로 옮겨 두고 그 칸의 Enter·blur·change를 그대로 불러 — 부르는 쪽은 select 하나만 다룸
  const FREE = '\u0001직접입력', FREE_COLS = ['shop'];
  function choice(r, c, now) {
    const opts = dropOpts(r, c), free = FREE_COLS.includes(c), s = E('select');
    for (const o of [...(free ? (now ? [] : ['']) : ['']), ...(free ? [FREE] : []), ...opts, ...(now && !opts.includes(now) ? [now] : [])]) {
      const x = E('option', null, o === FREE ? '직접입력' : o || '빈칸'); x.value = o; if (o === now) x.selected = true;
      if (free && o === '') { x.textContent = ''; x.hidden = x.disabled = true; }   // 지금 빈칸이면 아무것도 안 고른 모양(목록엔 안 보임)
      s.append(x);
    }
    if (free) s.addEventListener('change', (e) => {      // 부르는 쪽 onchange보다 먼저 — '직접입력'을 값으로 저장하지 않게 막음
      if (s.value !== FREE) return; e.stopImmediatePropagation();
      const i = E('input'), own = E('option'), blur = s.onblur, key = s.onkeydown;
      i.value = now; i.placeholder = cname(c) + ' 적기'; i.autocomplete = 'off'; i.className = s.className; i.setAttribute('aria-label', s.getAttribute('aria-label') || cname(c));
      const sync = () => { own.value = own.textContent = i.value; own.selected = true; };
      s.append(own); sync(); s.onblur = null;
      i.oninput = sync;
      i.onkeydown = (ev) => { sync(); if (key && ['Enter', 'Escape', 'Tab'].includes(ev.key)) key.call(s, ev); else if (ev.key === 'Enter') { ev.preventDefault(); s.dispatchEvent(new Event('change')); } };
      i.onblur = () => { sync(); if (blur) blur.call(s); else s.dispatchEvent(new Event('change')); };
      i.onclick = s.onclick;
      if (editing && editing.el === s) editing.el = i;     // 저장 버튼 등으로 넘어갈 때 적던 글도 저장되게(flushNow)
      s.replaceWith(i); i.focus(); i.select();
    });
    return s;
  }

  function cellEdit(td, r, c, init, click) {
    if (td.querySelector('input,select')) return;
    const k = `${rid(r)}:${c}`, now = pending[k] ? pending[k].new : (r[c] == null ? '' : String(r[c]));
    let el;
    const opts = dropOpts(r, c);          // 선택 목록 칸(시트 드롭다운 — grid_meta)
    if (opts) el = choice(r, c, now);
    else {
      el = E('input'); el.value = now; if (NUMC.includes(c)) el.inputMode = 'decimal';   // 휴대폰 표 보기: 숫자 칸은 숫자 자판
      el.onpaste = (e) => {     // 엑셀·시트에서 복사한 여러 칸(탭·줄바꿈) → 이 칸부터 미리보기
        const t = (e.clipboardData || window.clipboardData).getData('text');
        if (!/[\t\n]/.test(t.replace(/\n+$/, ''))) return;
        e.preventDefault(); finish(false, () => pasteGrid(r, c, t));
      };
    }
    el.className = 'cell-in'; el.setAttribute('aria-label', `${r.tab} ${r.row}행 ${cname(c)}`);
    if (click) reveal(td, 0);       // 끝에 걸쳐 잘린 칸을 누르면 다 보일 만큼만(치는 글자가 보이게) — 다 보이는 칸이면 그대로
    const wr = td.closest('.dt-wrap'), sx = wr ? wr.scrollLeft : 0, sy = wr ? wr.scrollTop : 0, wy = scrollY;
    const stay = () => { if (wr && (wr.scrollLeft !== sx || wr.scrollTop !== sy)) { wr.scrollLeft = sx; wr.scrollTop = sy; } if (scrollY !== wy) scrollTo(scrollX, wy); };
    const unguard = () => wr && wr.removeEventListener('scroll', stay);
    if (wr) { wr.addEventListener('scroll', stay); setTimeout(unguard, 500); }   // 사파리는 마우스를 뗀 뒤 한 박자 늦게(rAF 뒤) 고른 글자를 보이려 표를 600px 넘김 — 그 0.5초만 막음
    td.textContent = ''; td.append(el); el.focus({ preventScroll: true });   // 고치기 시작해도 표는 그대로(고를 때 이미 보이는 칸)
    if (init != null && !opts) el.value = init; else if (el.select) el.select();   // 글자를 치며 시작하면 그 글자로 바꿈(엑셀처럼) — 8d81d3b에서 이 줄이 주석에 묻혀 누른 칸에 치면 옛 값 뒤에 붙던 것(2026-10-26)
    stay(); requestAnimationFrame(stay);      // 사파리는 select()·focus가 끝에 걸친 칸을 보이려고 표를 600px씩 넘김(2026-10-26 WebKit 실측) — 누른 자리 그대로
    if (opts && click && el.showPicker) { try { el.showPicker(); } catch (e) { /* 목록 펼치기를 못 하는 브라우저 — 한 번 더 누르면 열림 */ } }
    let done = false;
    editing = { el, now };
    const finish = (save, then) => { if (done) return; done = true; editing = null; unguard(); if (save) stage(r, c, el.value.trim()); render(); bar(); if (then) then(); };
    const down = (d) => () => { const nx = last.rows[last.rows.indexOf(r) + d]; pickCell(nx || r, c); };
    el.onkeydown = (e) => {
      if (e.key === 'Enter') { e.preventDefault(); finish(true, down(1)); }   // 넣고(바로 저장) 아래 칸으로
      else if (e.key === 'Escape') finish(false, () => pickCell(r, c, false, true));   // 그 칸 그대로 — 끝에 걸친 칸이면 넘어가던 것
      else if (e.key === 'Tab') { e.preventDefault(); finish(true, () => nextCell(r, c, e.shiftKey ? -1 : 1)); }
      else if (!opts && (e.key === 'ArrowDown' || e.key === 'ArrowUp') && !e.isComposing) { e.preventDefault(); finish(true, down(e.key === 'ArrowDown' ? 1 : -1)); }   // 한 줄 칸이라 위아래 = 옆 줄로(엑셀처럼)
    };
    el.onblur = () => finish(true);
    if (opts) el.onchange = () => finish(true);
    el.onclick = (e) => e.stopPropagation();
  }
  function nextCell(r, c, dir) {      // Tab = 옆의 고칠 수 있는 칸으로(시트처럼)
    const vc = visCols(), cols = vc.filter((x) => canEdit(x, r)); const i = cols.indexOf(c) + dir;
    if (i < 0 || i >= cols.length) return;
    const tr = document.querySelectorAll('.dt tbody tr')[last.rows.indexOf(r)];
    const td = tr && tr.children[vc.indexOf(cols[i]) + 1];
    if (td) { reveal(td); cellEdit(td, r, cols[i]); }   // 화면 밖 칸에 보이지 않게 치지 않도록 표 안에서만 넘겨 보이게
  }

  // ── 아래 고정 막대: 고른 줄에 같은 값 · 저장이 막혔을 때(인터넷·회차·일부 못 씀)만 무엇이 왜 + 버튼 ──
  function bar() {
    const b = $('dt-bar'); if (!b) return;
    const m = picked.size, stuck = ['wait', 'net', 'bad'].includes(sv.k);
    b.hidden = !isSheet() || (!m && !stuck); b.textContent = ''; if (b.hidden) return;
    if (m) {
      const g = E('div', 'dt-bar-g');
      const s = E('select'); s.setAttribute('aria-label', '넣을 칸');
      for (const c of (last.edit.editable || [])) { const o = E('option', null, COLNAME[c] || c); o.value = c; s.append(o); }
      const v = E('input'); v.placeholder = '넣을 값'; v.setAttribute('aria-label', '넣을 값');
      const go = E('button', 'btn sm', `고른 ${m}줄에 넣기`); go.type = 'button'; go.title = '넣기 전에 바뀌는 칸을 먼저 보여 드려요';
      go.onclick = () => {
        const plan = [], skip = [], val = v.value.trim();
        for (const r of last.rows.filter((x) => picked.has(rid(x)))) { if (!canEdit(s.value, r)) skip.push(`${r.tab} ${r.row}행 ${cname(s.value)}: 자동으로 채우는 칸`); else if (cellVal(r, s.value) !== val) plan.push({ r, c: s.value, v: val }); }
        preview(`고른 ${m}줄에 넣기 · ${cname(s.value)} '${val || '빈칸'}'`, plan, skip, '일괄');
      };
      const fill = E('button', 'btn sm', '맨 위 줄 값으로 아래 채우기'); fill.type = 'button'; fill.title = '맨 위 줄 값을 고른 나머지 줄에 넣어요';
      fill.onclick = () => fillDown(s.value);
      const clr = E('button', 'btn sm ghost', '선택 풀기'); clr.type = 'button'; clr.onclick = () => { picked.clear(); render(); bar(); };
      g.append(E('b', null, `${m}줄 고름`), s, v, go, fill, clr);
      const cc = colorChips(() => last.rows.filter((x) => picked.has(rid(x)))); if (cc) g.insertBefore(cc, clr);
      if (m === 1) { const one = last.rows.find((x) => picked.has(rid(x))); const cp = IB(E('button', 'btn sm primary'), 'plus', '이 줄로 재고 추가'); cp.type = 'button'; cp.title = '이 줄 상품 정보로 새 재고 줄을 넣어요'; cp.onclick = () => stockCopy(one, cp); g.insertBefore(cp, clr); }
      b.append(g);
    }
    if (stuck) {
      const g = E('div', 'dt-bar-g dt-bar-err');
      g.append(E('span', 'dt-bar-t', sv.msg || ''));
      if (sv.k === 'wait') g.append(btn('그래도 저장', 'weak', () => autoSave(true)));
      if (sv.k === 'net') g.append(btn('다시 저장', 'primary', () => autoSave(false)));
      if (sv.k !== 'bad' && Object.keys(pending).length) g.append(btn('고친 칸 버리기', 'ghost', () => { clearTimeout(retryT); pending = {}; sv = { k: '' }; saveUI(); render(); bar(); }));
      if (sv.k === 'bad') g.append(btn('닫기', 'ghost', () => { sv = { k: 'ok', at: sv.at }; saveUI(); bar(); }));
      b.append(g);
    }
    const msg = E('div', 'dt-bar-msg'); msg.id = 'dt-bar-msg'; msg.setAttribute('role', 'status'); msg.hidden = true; b.append(msg);
  }
  function alertBar(t) {
    const b = $('dt-bar'); if (b) b.hidden = false;
    const m = $('dt-bar-msg'); if (!m) return; m.hidden = false; m.textContent = t;
  }

  async function post(payload, keep) {      // keep = 창이 닫혀도 끝까지 보냄(keepalive, 64KB 아래만)
    const body = JSON.stringify(Object.assign({ action: 'db' }, payload));
    const r = await (window.barunFetch || fetch)('/api/action', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: !!keep && new TextEncoder().encode(body).length < 60000 });
    return readJ(r);
  }
  // 줄 옮기기·나누기·순서·문제 표시가 회차 쓰기에 막히면 1분마다 30번까지 저절로 다시 보냄(재고 복사와 같은 대기) — 서버가 매번 key·ident로 같은 줄인지 다시 확인. 지우기는 늦게 실행되지 않게 넣지 않음
  const ROW_WAIT_OPS = ['move', 'split', 'reorder', 'problem', 'unproblem'], rowWait = {};
  async function doAct(payload, btn, out) {
    if (payload.confirm && !confirm(payload.confirm)) return;
    delete payload.confirm;
    const wk = payload.kind === 'sheet_row' && ROW_WAIT_OPS.includes(payload.op) ? `${payload.op}#${payload.tab}#${payload.row}`
      : payload.kind === 'sheet_undo' ? `undo#${payload.line || payload.batch || payload.id}` : '';   // 되돌리기·되살리기도 회차가 끝나면 저절로
    if (wk && payload.force) delete rowWait[wk];
    if (wk && payload.retry && !(wk in rowWait)) return;          // '그래도 하기'로 이미 끝낸 대기
    const label = btn ? [...btn.childNodes] : [];   // 그림 버튼(IB)이 끝난 뒤 그림을 잃지 않게 원래 내용 그대로(2026-11-12)
    if (btn) { btn.disabled = true; if (payload.kind.startsWith('sheet')) btn.textContent = '저장 중…'; }
    try {
      const j = await post(payload);
      const busy = /회차가 시트를 쓰는 중/.test(j.msg);
      if (wk && busy && !payload.force) {
        const left = payload.retry ? (rowWait[wk] || 0) - 1 : 30;
        if (left > 0) {
          rowWait[wk] = left;
          setTimeout(() => doAct(Object.assign({}, payload, { retry: true }), null, out), 60000);
          j.msg = `${noE(j.msg).replace(/ — 끝난 뒤에.*$/, '')}. 끝나면 저절로 할게요.`;
        } else delete rowWait[wk];
      } else if (wk) delete rowWait[wk];
      if (!(payload.retry && busy)) toast(String(j.msg || '').split('\n')[0].slice(0, 90), !j.ok);
      if (out && !(payload.retry && busy)) {
        out.textContent = ''; out.append(I(j.ok ? 'check' : 'alert'), ' ', noE(j.msg)); out.hidden = false;
        if (busy) { const b = E('button', 'btn sm weak', '그래도 하기'); b.type = 'button'; b.onclick = () => doAct(Object.assign({}, payload, { force: true, retry: undefined }), b, out); out.append(' ', b); }
      }
      if (j.ok && !payload.kind.endsWith('preview')) { load(); loadTables(); }
      return j;
    } catch (e) { toast(errText(e), true); if (out) { out.textContent = ''; out.append(I('alert'), ' ', errText(e)); out.hidden = false; } } finally { if (btn) { btn.disabled = false; btn.replaceChildren(...label); } }
  }

  const field = (lab, input) => { const l = E('label', 'dt-field'); l.append(E('span', null, lab), input); return l; };
  const inp = (ph, val) => { const i = E('input'); i.placeholder = ph || ''; if (val != null) i.value = val; return i; };
  const select = (opts, val) => { const s = E('select'); for (const o of opts) { const x = E('option', null, o); x.value = o; if (o === val) x.selected = true; s.append(x); } return s; };
  const form = (title, ...kids) => { const g = E('div', 'dt-form'); g.append(E('div', 'od-t', title), ...kids); return g; };
  const btn = (txt, cls, fn) => { const b = E('button', 'btn sm ' + (cls || 'weak'), txt); b.type = 'button'; b.onclick = () => fn(b); return b; };
  const tabsOf = () => ((last.tabs && last.tabs.length) ? last.tabs : ((last.facets || {}).tab || []).map((x) => x[0])).filter(Boolean);
  const tabPicked = () => { const f = cur.filters.find((x) => x.c === 'tab' && x.op === 'in' && x.vs.length === 1); return f ? f.vs[0] : undefined; };

  // ── 재고 넣기 창(2026-10-24 사장님 "DB에 손으로 재고를 넣어야 할 때 시트 화면에서 행 추가가 안 됨", "UIUX 근본적으로 갈아엎어, HCI 기반") ──
  //   꼭 필요한 것(탭·상품명·수량)만 먼저, 나머지는 '선택'으로 접음(점진적 공개) · 이 탭에서 쓰던 구매처·센터·상품명을 눌러 넣기(기억 대신 알아보기)
  //   · 쓰기 전에 서버 미리보기(재고줄 --시험)로 '몇 행에 들어가는지 · 같은 공홈주문번호가 이미 있는지'를 바로 보여 줌 · 넣은 뒤 그 줄로 가기 / 이어서 하나 더
  //   공홈가를 모르면 빈칸(0으로 채우지 않음 — 절대 규칙 11).
  // ── 줄 골라 재고 추가(2026-10-24 사장님: "특정 행을 누르고 재고추가 누르면 상품명·옵션·공홈주소·배송방식 이 4개만 행에 추가되고 나머지는 빈칸",
  //   "재고줄 플러스를 45행 밑에", "둘 다 살려") — 고른 줄(칸을 누른 줄 · 체크한 한 줄 · 없으면 맨 아래 줄)을 복사해 그 탭 맨 아래에 새 줄,
  //   나머지 칸은 표에서 바로 채운다. 다 적어 넣는 길은 위 '재고 넣기' 창.
  let newRow = null;     // 다 불러온 뒤 보여 줄 새 줄 {tab, row, tried}
  function addRef() {
    if (!last || !isSheet() || !last.rows.length) return null;
    const by = (k) => last.rows.find((x) => rid(x) === k);
    if (cell && by(cell.k)) return by(cell.k);
    if (picked.size === 1) { const r = by([...picked][0]); if (r) return r; }
    return last.rows[last.rows.length - 1];
  }
  function syncAdd() {
    const b = document.querySelector('.dt-add .add'); if (!b) return;
    const r = addRef();
    IB(b, 'plus', r ? `${r.tab} ${r.row}행 상품으로 재고 줄 추가` : '재고 줄 추가');
    b.disabled = !r;
  }
  const copyWait = {};          // 회차가 끝나길 기다리는 재고 복사(탭#행 → 남은 횟수) — 같은 줄을 여러 번 눌러도 한 번만 기다림
  async function stockCopy(r, b, force, retry) {
    if (!r) return;
    if (!String(r.name || '').trim()) { toast('상품명이 비어 있어 복사할 수 없어요. [재고 넣기]로 넣어 주세요', true); return; }
    const wk = `${r.tab}#${r.row}`;
    if (!retry && !force && copyWait[wk]) { toast(`${r.tab} ${r.row}행은 회차가 끝나면 자동으로 넣어요`, false, 3600); return; }
    const label = b ? [...b.childNodes] : []; if (b) { b.disabled = true; b.textContent = '넣는 중…'; }
    const payload = { kind: 'sheet_row', op: 'stock_copy', tab: r.tab, row: r.row, key: r.key || '', ident: ident(r) };   // 값은 서버가 지금 시트에서 다시 읽어 복사
    if (force) payload.force = true;
    if (retry) payload.retry = true;     // 자동 재시도 — 오류 장부는 첫 번만 셈
    let j; try { j = await post(payload); } catch (e) { j = { ok: false, msg: errText(e) }; }
    if (b) { b.disabled = false; b.replaceChildren(...label); }
    const m = String(j.msg || '');
    if (j.ok) {
      delete copyWait[wk];
      const pos = m.match(/(\S+) (\d+)행/);
      newRow = pos ? { tab: pos[1], row: +pos[2] } : null;
      toast(`${r.row}행 상품 정보로 ${pos ? `${pos[1]} ${pos[2]}행` : '맨 아래'}에 재고 줄을 넣었어요`, false, 3600);
      load(); loadTables(); return;
    }
    if (/회차가 시트를 쓰는 중/.test(m)) {
      if (!retry && confirm(m + '\n\n그래도 넣을까요?\n[취소]하면 회차가 끝난 뒤 자동으로 넣어요')) { stockCopy(r, b, true); return; }
      const left = retry ? (copyWait[wk] || 0) - 1 : 30;     // 1분마다 30번(30분)까지
      if (left > 0) {
        copyWait[wk] = left; setTimeout(() => stockCopy(r, null, false, true), 60000);
        if (!retry) toast(`${noE(m).replace(/ — 끝난 뒤에.*$/, '')}. 끝나면 ${r.row}행 재고 줄을 저절로 넣을게요`, false, 4800);
        return;
      }
      delete copyWait[wk];
    }
    toast(m, true);
  }
  async function rowCopy(r, b, force) {     // 줄 전체 복사 — 값은 서버가 지금 장부에서 다시 읽음, 원래 줄은 그대로
    if (!r) return;
    const label = b ? [...b.childNodes] : []; if (b) { b.disabled = true; b.textContent = '넣는 중…'; }
    const payload = { kind: 'sheet_row', op: 'copy', tab: r.tab, row: r.row, key: isStock(r) ? '' : r.key || '', ident: ident(r) };
    if (force) payload.force = true;
    let j; try { j = await post(payload); } catch (e) { j = { ok: false, msg: errText(e) }; }
    if (b) { b.disabled = false; b.replaceChildren(...label); }
    const m = String(j.msg || '');
    if (j.ok) {
      const pos = m.match(/(\S+) (\d+)행에/);
      newRow = pos ? { tab: pos[1], row: +pos[2] } : null;
      toast(`${r.row}행을 ${pos ? `${pos[1]} ${pos[2]}행` : '맨 아래'}에 복사했어요. 공홈가·공홈주문번호·해외송장·신청번호는 비워 뒀어요`, false, 4800);
      load(); loadTables(); return;
    }
    if (/회차가 시트를 쓰는 중/.test(m) && !force && confirm(m + '\n\n그래도 넣을까요?')) { rowCopy(r, b, true); return; }
    toast(m, true);
  }
  function showFlash() {        // load()가 그린 뒤 — 새 줄로 가서 반짝이고 빈 칸 하나를 골라 둠(바로 적기 시작하게). 지금 보기에 없으면 그 탭 전체로 한 번 바꿔 봄
    if (!newRow || !last) return;
    const f = newRow, i = last.rows.findIndex((x) => x.tab === f.tab && +x.row === +f.row);
    if (i < 0) {
      if (f.tried) { newRow = null; return; }
      f.tried = true; cur.preset = ''; cur.q = ''; cur.filters = [{ c: 'tab', op: 'in', vs: [f.tab] }]; cur.offset = 0;
      const qi = document.querySelector('.dt-q'); if (qi) qi.value = '';
      load(); return;
    }
    newRow = null;
    const r = last.rows[i];
    if (viewMode() === 'cards') { openRow(r); return; }
    const tr = document.querySelectorAll('.dt tbody tr')[i];
    if (tr) { tr.scrollIntoView({ block: 'center' }); tr.classList.add('new'); }
    const c = ['shop_order', 'shop_price', 'send_qty', 'fwd_center'].find((x) => visCols().includes(x) && canEdit(x, r));
    if (c) { pickCell(r, c); const td = cellTd(r, c); if (td) cellEdit(td, r, c, null, true); }     // 바로 입력 상태(사장님 "원클릭" — 넣은 뒤 칸을 또 누르지 않게)
  }

  const CUR = { 미국: '$', 미국애견: '$', 프로헬스: '$', 독일: '€', 프랑스: '€', 이태리: '€', 일본: '¥', 기타유럽: '€', 호주: 'A$' };
  // 일본 탭의 파미칼 줄은 공홈가가 원화 총액(sheet_book.is_famical, 2026-10-27) — 줄 단위로 ₩
  // 기타유럽(2026-10-30 옛 영국 탭)은 국가 칸으로 통화가 정해짐 — 영국 상품(압타밀, sheet_book.COUNTRY_RULES)만 £
  const curOf = (tab, name) => (/패미칼|파미칼|패미컬/.test(name || '') ? '₩' : tab === '기타유럽' && /압타밀|aptamil/i.test(name || '') ? '£' : CUR[tab]);
  const SK_KEEP = ['tab', 'shop', 'center'];      // '하나 더 넣기'에서 남겨 두는 칸(같은 상자에서 여러 개 넣을 때)
  let sk = null;
  function stockDialog(tab) {
    if (!sk) sk = buildStock();
    sk.open(tab);
  }
  function skCss() {
    if ($('sk-css')) return;
    const s = E('style'); s.id = 'sk-css';
    s.textContent = `
.dic { display: inline-flex; align-items: center; vertical-align: -0.14em; } .dic .ic { width: 1.05em; height: 1.05em; }
.chipbtn .dic, .btn .dic { margin: 0 1px; } .dic.bad { color: var(--red-ink); }
.row-del { color: var(--muted); } .row-del:hover { color: var(--red-ink); }
.th-filt .dic .ic { width: 12px; height: 12px; } .th-ar .dic .ic { width: 11px; height: 11px; }
.ov-ed .dic .ic { width: 14px; height: 14px; }
.sk-done .ok .dic .ic { width: 28px; height: 28px; stroke-width: 2.4; }
/* 2026-11-12 리뉴얼(화면 점검): 공용 칸이 없는 색 이름(--accent)·박은 색을 쓰던 것 → 토큰(어두운 화면에서도) */
.prod-link:hover { color: var(--blue-ink); }
.note-dot { color: var(--orange); }
.ov-link .dic, .prod-link .dic { margin-left: 2px; } .ov-link .dic .ic, .ov-chip .dic .ic, .btn .dic .ic { width: 14px; height: 14px; }
.ov-note { margin-left: 4px; color: var(--muted); font-size: 12px; font-weight: 500; }
/* 상태 표시 덧말('해외발송(신청대기)'의 '신청대기')은 작게 */
.badge .bsub { margin-left: 4px; font-size: .9em; font-weight: 500; opacity: .78; }
/* 긴 알림이 '…'로 잘려 뜻을 못 읽던 것 — 줄을 바꿔 다 보이게 */
.dt-toast { white-space: normal; overflow-wrap: anywhere; line-height: 1.45; }
/* 머리글: 한 색 + 바로 고칠 칸은 연필(파란 글자·회색 글자가 뜻 없이 섞여 보이던 것) */
table.dt.sheet th.edh { color: var(--muted); }
table.dt th .th-sort .th-ed { margin-right: 4px; color: var(--blue-ink); } table.dt th .th-sort .th-ed .ic { width: 12px; height: 12px; }
/* 시트 색을 칠한 줄: 어두운 화면에서 밝은 하늘색 줄 위 주황·분홍 글자(기한)가 안 읽히던 것 → 어두운 화면은 색을 옅게 섞고 글자는 화면 색 */
table.dt.sheet tbody tr.painted { background: color-mix(in srgb, var(--row-bg) 72%, var(--card)); }   /* 밝은 화면도 조금 옅게 — 진한 하늘색 줄이 '고른 줄'처럼 보이던 것 */
@media (prefers-color-scheme: dark) {
  table.dt.sheet tbody tr.painted { background: color-mix(in srgb, var(--row-bg) 22%, var(--card)); color: var(--ink); }
  table.dt.sheet tbody tr.painted td.rowh { color: var(--blue-ink); }
}
/* 보기 방식 '카드 | 표' — 도구 줄 버튼과 같은 34px 높이 */
.dt-view { flex: none; padding: 2px; border-radius: 10px; }
.dt-view button { min-height: 30px; padding: 0 12px; font-size: 13.5px; border-radius: 8px; transition: background-color .18s var(--ease), color .18s var(--ease); }
.dt-view button:not(.on):hover { color: var(--ink); background: var(--hover); }
/* 도구 줄의 파란 버튼(재고 넣기·걸린 필터)이 마우스를 올리면 회색으로 바뀌던 것 */
.dt-tb.dt-sbtn:hover, .dt-tb.on:hover { background: var(--blue-bg); filter: brightness(.96); }
/* 바로 저장 상태 — 할 일 없을 때도 꺼진 버튼처럼 흐리지 않게(초록 점 + 글) */
#p-data .dt-save:not(.saving):not(.ok):not(.wait):not(.net):not(.bad):not(.queued) { background: transparent; color: var(--sub); box-shadow: inset 0 0 0 1px var(--line); }
.dt-save-dot { width: 8px; height: 8px; border-radius: 50%; background: var(--st-good); flex: none; }
#p-data .dt-save.queued { display: inline-flex; background: var(--orange-bg); color: var(--orange-ink); }   /* 대기 칸 표시가 휴대폰에서 숨고 꺼진 색이던 것 */
/* 필터 묶음마다 이름·구분선 */
.dt-facet > .muted { font-weight: 600; color: var(--sub); }
@media (min-width: 761px) {
  .dt-facets { column-gap: 32px; }
  .dt-facets > .dt-facet { position: relative; }
  .dt-facets > .dt-facet.sep::before { content: ''; position: absolute; left: -16px; top: 4px; bottom: 12px; width: 1px; background: var(--line); }
}
/* 옆으로 넘기는 줄: 더 있는 쪽 끝을 흐리게(edgeFade) */
.ef-r { -webkit-mask-image: linear-gradient(to right, #000 calc(100% - 32px), transparent); mask-image: linear-gradient(to right, #000 calc(100% - 32px), transparent); }
.ef-l { -webkit-mask-image: linear-gradient(to left, #000 calc(100% - 32px), transparent); mask-image: linear-gradient(to left, #000 calc(100% - 32px), transparent); }
.ef-l.ef-r { -webkit-mask-image: linear-gradient(to right, transparent, #000 32px, #000 calc(100% - 32px), transparent); mask-image: linear-gradient(to right, transparent, #000 32px, #000 calc(100% - 32px), transparent); }
/* 표 쓰는 법 '?' */
.dt-fx { position: relative; }
.dt-form > p, .dt-tool > p { margin: 0; }   /* 서랍 안 설명 줄 위아래에 기본 문단 여백(13px)이 붙어 칸 사이가 벌어지던 것 */
.fx-help { position: relative; flex: none; }
.fx-help > summary { list-style: none; width: 24px; height: 24px; padding: 0; border-radius: 50%; display: grid; place-items: center; font-size: 13px; font-weight: 700; color: var(--sub); background: var(--card); box-shadow: inset 0 0 0 1px var(--line); cursor: pointer; }
.fx-help > summary::before { content: none; }
.fx-help > summary::-webkit-details-marker { display: none; }
.fx-help > summary:hover, .fx-help[open] > summary { color: var(--blue-ink); background: var(--blue-bg); box-shadow: none; }
.fx-pop { position: absolute; right: 0; top: calc(100% + 8px); z-index: 30; width: min(360px, calc(100vw - 32px)); background: var(--card); color: var(--ink); border-radius: var(--r-sm); box-shadow: var(--pop); padding: 12px 16px; font-size: 13px; }
.fx-pop > b { display: block; font-size: 14px; margin-bottom: 8px; }
.fx-pop dl { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 8px 12px; margin: 0; }
.fx-pop dt { color: var(--ink2); font-weight: 600; white-space: nowrap; } .fx-pop dd { margin: 0; color: var(--sub); }
.fx-chip-x { display: inline-grid; place-items: center; } .fx-chip-x .ic { width: 12px; height: 12px; }
.fx-auto { flex: none; }
/* 주문 장부 카드: 넓게 쓰되(10/24 사장님) 오른쪽 끝이 보이게 12px 띄우고 모서리를 둥글게(2026-11-12 점검: 화면 끝에 붙어 잘린 듯 보였음) */
@media (min-width: 1024px) {
  main.pages:has(> #p-data:not([hidden])) { padding-right: 12px; }
  #p-data > .dt-card { border-radius: var(--r); border-right: 1px solid var(--line); }
}
@media (min-width: 1024px) and (prefers-color-scheme: dark) { #p-data > .dt-card { border-right-color: transparent; } }
/* 스크롤바는 숨김 — 옆으로 더 있으면 그쪽 끝을 흐리게(2026-10-25). 넘기는 상자에 mask-image를 걸면 사파리가 고정 칸과 함께
   다시 왼쪽으로 돌아올 때 칸을 안 그려 빈칸이 됨(2026-10-26 사장님) → 겉 상자(.dt-scroll)에 그림자를 겹침(표는 그대로).
   2026-11-12 점검: 넓은 표(3,666px)에서 옆으로 더 있는 줄을 놓치던 것 → 끝에 옅은 그림자를 더하고 아래 막대를 진하게 */
.dt-scroll { position: relative; }
.dt-scroll::before, .dt-scroll::after { content: ''; position: absolute; top: 0; bottom: 0; width: 44px; pointer-events: none; z-index: 6; opacity: 0; transition: opacity .18s var(--ease); }
.dt-scroll::before { left: var(--pin-w, 0px); background: linear-gradient(to right, color-mix(in srgb, var(--ink) 10%, var(--card)), color-mix(in srgb, var(--card) 60%, transparent) 40%, transparent); }
.dt-scroll::after { right: 0; border-radius: 0 12px 12px 0; background: linear-gradient(to left, color-mix(in srgb, var(--ink) 10%, var(--card)), color-mix(in srgb, var(--card) 60%, transparent) 40%, transparent); }
.dt-scroll.fade-l::before, .dt-scroll.fade-r::after { opacity: 1; }
.dt-scroll::before, .dt-scroll::after { top: var(--head-h, 0px); bottom: 16px; }   /* 머리글·아래 가로 막대 칸은 빼고 */
/* 옆으로 넘기기: 표 아래 얇은 막대(끌기·누르기·휠) + 양 끝 화살표(2026-10-26) — 넘길 칸이 있을 때만 */
.dt-hbar { position: relative; height: 16px; margin-left: var(--pin-w, 0px); cursor: pointer; touch-action: none; visibility: hidden; }
.dt-scroll.has-x .dt-hbar { visibility: visible; }
.dt-wrap.cards ~ .dt-hbar, .dt-wrap.cards ~ .dt-nav { display: none !important; }
.dt-hbar::before { content: ''; position: absolute; left: 0; right: 0; top: 6px; height: 4px; border-radius: 2px; background: var(--fill); }
.dt-hthumb { position: absolute; left: 0; top: 4px; height: 8px; border-radius: 4px; background: color-mix(in srgb, var(--muted) 75%, transparent); cursor: grab; transition: background-color .18s var(--ease); }
.dt-hbar:hover .dt-hthumb, .dt-hthumb.on { background: var(--sub); } .dt-hthumb.on { cursor: grabbing; }
.dt-hbar:hover::before { background: var(--line); }
.dt-nav { position: absolute; top: calc(50% - 22px); z-index: 7; width: 28px; height: 44px; border: 0; padding: 0; border-radius: 10px; display: none; place-items: center;
  background: color-mix(in srgb, var(--card) 92%, transparent); color: var(--ink2); box-shadow: 0 1px 4px rgba(0, 0, 0, .14), inset 0 0 0 1px var(--line); cursor: pointer; opacity: .8;
  transition: opacity .18s var(--ease), background-color .18s var(--ease), color .18s var(--ease); }
.dt-nav .ic { width: 18px; height: 18px; }
.dt-nav.l { left: calc(var(--pin-w, 0px) + 8px); } .dt-nav.r { right: 8px; }
.dt-scroll.fade-l .dt-nav.l, .dt-scroll.fade-r .dt-nav.r { display: grid; }
.dt-scroll:not(:hover) .dt-nav:not(:focus-visible) { opacity: 0; pointer-events: none; }   /* 표 위에 마우스가 있을 때만(칸을 가리지 않게) — 아래 막대는 늘 보임 */
.dt-scroll:hover .dt-nav, .dt-nav:focus-visible { opacity: .95; } .dt-nav:hover { background: var(--card); color: var(--blue-ink); }
@media (pointer: coarse) { .dt-nav { display: none !important; } }   /* 손가락은 밀어서 넘김 */
/* 틀 고정: 표 높이를 화면 바닥까지로 맞추니(fitH) 아래 큰 여백은 줄임 — 화면 전체가 넘어가 위 줄이 사라지지 않게 */
@media (min-width: 1024px) { main.pages:has(> #p-data:not([hidden])) { padding-bottom: 16px; } }
.dt-wrap { overscroll-behavior: contain; }
@media (max-width: 1023px), (pointer: coarse) { .dt-wrap { overscroll-behavior-y: auto; } }   /* 표 끝에서 더 밀면 화면이 넘어감(갇히지 않게) */
.dt-save { min-width: 180px; justify-content: center; }
.ov-chip.ov-link { background: var(--blue-bg); color: var(--blue-ink); text-decoration: none; display: inline-flex; align-items: center; gap: 2px; } .ov-chip.ov-link:hover { text-decoration: underline; }
/* 휴대폰 줄 자세히(2026-10-26 감사): 붙어 있는 머리(이름·상품 두 줄·칩 세 줄)가 화면 1/3을 먹던 것 → 버튼은 오른쪽 위에 겹치고
   상품명 한 줄(누르면 모두)·칩은 한 줄로 밀어 보기. 손가락 화면: 복사·전화·문자·입력칸을 누르기 쉬운 크기로, 입력 글자 16px(아이폰이 확대하지 않게) */
@media (max-width: 560px) {
  #dt-detail .ov-head { display: block; }
  #dt-detail .ov-nav { position: absolute; top: 12px; right: calc(var(--dp, 14px) - 4px); }
  #dt-detail .ov-pos { display: none; }
  #dt-detail .ov-who { padding-right: 132px; }
  #dt-detail .ov-what:not(.open) { -webkit-line-clamp: 1; }
  #dt-detail .ov-chips { flex-wrap: nowrap; overflow-x: auto; scrollbar-width: none; margin-right: calc(-1 * var(--dp, 14px)); padding-right: var(--dp, 14px); }
  #dt-detail .ov-chips { align-items: center; } #dt-detail .ov-chips > * { flex: none; white-space: nowrap; display: inline-flex; align-items: center; min-height: 28px; }
}
@media (pointer: coarse) {
  #dt-detail .ov-ed { min-width: 40px; min-height: 40px; margin: -8px -4px -8px 0; display: inline-grid; place-items: center; }
  #dt-detail .ov-link { min-height: 36px; display: inline-flex; align-items: center; padding: 0 8px; }
  #dt-detail .ov-hbtn { min-height: 36px; }
  #p-data input:not([type=checkbox]):not([type=radio]), #p-data select, #p-data textarea, dialog input:not([type=checkbox]), dialog select, dialog textarea { font-size: 16px; }
  #p-data input:not([type=checkbox]):not([type=radio]):not(.cell-in) { min-height: 40px; } #p-data select:not(.cell-in) { height: 44px; }   /* 옆 입력칸과 같은 높이 — 라벨 줄이 어긋나던 것. 표 칸 안 입력은 줄 높이 그대로 */
  #p-data .dt-facet .chipbtn { min-height: 36px; }
}
@media (max-width: 760px) { .dt-save { min-width: 0; } .dt-save:not(.saving):not(.ok):not(.wait):not(.net):not(.bad) { display: none; } }
@media (min-width: 761px) { .dt-tools { flex-wrap: nowrap; } .dt-tools .dt-q { flex: 1 1 160px; min-width: 140px; } }   /* 저장 표시가 다음 줄로 떨어져 한 줄을 먹던 것(1024 폭) — 찾기 칸이 줄어듦 */
/* 필터·정렬·바꾼 기록 = 오른쪽 서랍(표가 아래로 밀려 안 보이던 것, 2026-10-26 감사) — 휴대폰은 전처럼 제자리 */
@media (min-width: 761px) {
  #dt-fpanel:not([hidden]), .dt-audit:not([hidden]) { position: fixed; top: 0; right: 0; bottom: 0; width: min(640px, 100%); z-index: 61; margin: 0; overflow-y: auto; overscroll-behavior: contain;
    border-radius: 20px 0 0 20px; box-shadow: -8px 0 32px rgba(0, 0, 0, .18); padding: 8px 20px 40px; }
  #dt-fpanel:not([hidden]) { background: var(--fill2); } .dt-audit:not([hidden]) { background: var(--card); }
  #dt-fpanel .dt-fp-h, .dt-audit .dt-fp-h { position: sticky; top: -8px; z-index: 2; background: var(--fill2); padding: 12px 0; } .dt-audit .dt-fp-h { background: var(--card); }
}
.dt-audit .dt-fp-h { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.dt-fp-h > b, .dt-audit .dt-fp-h > b { font-size: 16.5px; letter-spacing: -.02em; }
/* 낮은 화면(노트북 1280×720·1024×768): 표 위 줄을 촘촘하게 — 틀 고정으로 위 줄이 늘 보이니 표에 줄을 더(2026-10-26, 720 높이에서 표 10줄 → 13줄) */
@media (min-width: 761px) and (max-height: 820px) {
  #p-data > .dt-card { padding-top: 12px; padding-bottom: 12px; }
  #p-data .dt-tables { margin-bottom: 8px; } #p-data .dt-tables .tab { min-height: 30px; padding: 4px 12px; font-size: 13px; }
  #p-data .dt-q { min-height: 36px; padding: 8px 12px; }
  #p-data .dt-tools { margin-bottom: 8px; } #p-data .dt-tools .btn { min-height: 34px; }
  #p-data .dt-facet { margin-bottom: 4px; } #p-data .dt-facet .chipbtn { min-height: 28px; padding: 2px 8px; font-size: 12.5px; }
  #p-data .dt-fx { min-height: 32px; padding: 4px 8px; margin-bottom: 4px; }
  #p-data .dt-more { margin-top: 4px; }
}
@media (min-width: 761px) { .dt-facets { display: flex; flex-wrap: wrap; } .dt-facets > .dt-facet { flex: 0 1 auto; min-width: 0; } }
.dt-tb.dt-sbtn { background: var(--blue-bg); color: var(--blue-ink); box-shadow: none; }
table.dt.sheet tr.new > td { animation: dt-new 2.6s var(--ease-out); }
@keyframes dt-new { from { background: var(--green-bg); } }
table.dt tfoot td { padding: 8px 0 4px; background: var(--card); border: 0; overflow: visible; max-width: none; }
.dt-add { position: sticky; left: 8px; z-index: 8; display: inline-flex; gap: 8px; align-items: center; flex-wrap: wrap; max-width: calc(100vw - 40px); }
.dt-add .add { border: 1.5px dashed color-mix(in srgb, var(--blue) 55%, transparent); background: var(--blue-bg); color: var(--blue-ink); }
.dt-add .add:hover { border-style: solid; }
.dt-add .muted { font-size: 12.5px; }
@media (prefers-reduced-motion: reduce) { table.dt.sheet tr.new > td { animation: none; } }
/* 재고 넣기 창 — 모서리는 다른 창과 같은 20px, 안쪽 칸 10px, 간격 4의 배수 */
dialog.sk { border: 0; padding: 0; border-radius: 20px; width: min(600px, calc(100vw - 24px)); max-height: min(880px, calc(100dvh - 32px)); background: var(--card); color: var(--ink); box-shadow: var(--pop); overflow: hidden; }
dialog.sk[open] { display: flex; flex-direction: column; animation: sk-in .24s var(--ease-out); }
dialog.sk::backdrop { background: rgba(0, 0, 0, .42); }
.sk-f { display: flex; flex-direction: column; min-height: 0; flex: 1; margin: 0; }
.sk-grab { display: none; }
.sk-h { display: flex; align-items: flex-start; gap: 12px; padding: 20px 20px 12px; }
.sk-h h2 { margin: 0; font-size: 22px; font-weight: 700; letter-spacing: -.025em; line-height: 1.35; }
.sk-h p { margin: 4px 0 0; color: var(--muted); font-size: 13.5px; line-height: 1.5; }
.sk-x { margin-left: auto; flex: none; width: 40px; height: 40px; border: 0; border-radius: 10px; background: var(--fill); color: var(--sub); cursor: pointer; display: grid; place-items: center; transition: background-color .18s var(--ease), color .18s var(--ease); }
.sk-x:hover { background: var(--hover); color: var(--ink); }
.sk-body { overflow: auto; overscroll-behavior: contain; padding: 4px 20px 20px; display: grid; gap: 20px; }
.sk-sec { display: grid; gap: 16px; min-width: 0; }
.sk-sec.tabs { gap: 8px; }
.sk-lab { font-size: 13px; font-weight: 700; color: var(--sub); display: flex; gap: 8px; align-items: baseline; }
.sk-req { color: var(--blue-ink); font-weight: 600; font-size: 12px; }
.sk-opt { color: var(--muted); font-weight: 500; font-size: 12px; }
.sk-chips { display: flex; gap: 8px; flex-wrap: wrap; }
.sk-chip { border: 0; border-radius: 999px; padding: 0 16px; min-height: 40px; font: inherit; font-size: 14px; font-weight: 600; background: var(--fill); color: var(--ink2); cursor: pointer; transition: background-color .18s var(--ease), color .18s var(--ease); }
.sk-chip:hover { background: var(--hover); }
.sk-chip[aria-pressed="true"] { background: var(--ink); color: var(--card); }
.sk-chip.s { max-width: 220px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-height: 32px; padding: 0 12px; font-size: 13px; font-weight: 500; background: var(--fill2); box-shadow: inset 0 0 0 1px var(--line); color: var(--sub); }
.sk-chip.s:hover { color: var(--ink); background: var(--hover); }
.sk-chip:focus-visible, .sk-x:focus-visible, .sk-step button:focus-visible { outline: 2px solid var(--blue); outline-offset: 2px; }
.sk-in { display: grid; gap: 8px; min-width: 0; }
.sk-in > span { font-size: 13px; color: var(--sub); font-weight: 600; display: flex; gap: 8px; align-items: baseline; }
.sk-in input { font: inherit; font-size: 16px; color: var(--ink); background: var(--fill2); border: 1.5px solid transparent; border-radius: var(--r-sm); padding: 0 16px; height: 48px; width: 100%; min-width: 0;
  transition: border-color .18s var(--ease), background-color .18s var(--ease), box-shadow .18s var(--ease); }
.sk-in input::placeholder { color: var(--muted); }
.sk-in input:hover { background: var(--fill); }
.sk-in input:focus { outline: none; background: var(--card); border-color: var(--blue); box-shadow: 0 0 0 3px var(--blue-bg); }
.sk-in input[aria-invalid="true"] { border-color: var(--red); box-shadow: 0 0 0 3px var(--red-bg); }
.sk-msg { font-size: 12.5px; color: var(--muted); min-height: 0; }
.sk-msg:empty { display: none; }
.sk-msg.bad { color: var(--red-ink); }
.sk-row { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 12px; align-items: start; }
.sk-step { display: flex; align-items: center; background: var(--fill2); border-radius: var(--r-sm); min-height: 48px; }
.sk-step button { width: 44px; height: 48px; border: 0; background: transparent; color: var(--ink2); cursor: pointer; border-radius: var(--r-sm); display: grid; place-items: center; transition: background-color .18s var(--ease); }
.sk-step button .ic { width: 18px; height: 18px; }
.sk-step button:hover:not(:disabled) { background: var(--fill); }
.sk-step button:disabled { color: var(--axis); cursor: default; }
.sk-in .sk-step input { width: 44px; text-align: center; border: 0; background: transparent; font-size: 16.5px; font-weight: 700; padding: 0; box-shadow: none; }
.sk-money { position: relative; display: block; }
.sk-money b { position: absolute; left: 16px; top: 50%; transform: translateY(-50%); color: var(--muted); font-weight: 600; font-size: 15px; pointer-events: none; }
.sk-in .sk-money input { padding-left: 40px; }
.sk-grid2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px 12px; align-items: start; }
.sk-grid2 > .full { grid-column: 1 / -1; }
details.sk-more { border-top: 1px solid var(--line); padding-top: 4px; }
details.sk-more > summary { display: flex; align-items: center; gap: 8px; min-height: 48px; color: var(--ink2); font-size: 15px; font-weight: 700; cursor: pointer; list-style: none; padding: 0; }
details.sk-more > summary::-webkit-details-marker { display: none; }
details.sk-more > summary::before { content: none; }
details.sk-more > summary::after { content: '›'; margin-left: auto; color: var(--muted); font-size: 20px; transform: rotate(90deg); transition: transform .18s var(--ease); }
details.sk-more[open] > summary::after { transform: rotate(-90deg); }
.sk-sumv { color: var(--muted); font-weight: 500; font-size: 13px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; }
details.sk-more > .sk-grid2 { padding: 4px 0 8px; }
.sk-prev { margin: 0 20px 12px; padding: 12px 16px; border-radius: var(--r-sm); background: var(--fill2); color: var(--sub); font-size: 14px; display: flex; gap: 8px; align-items: center; min-height: 48px; line-height: 1.45; }
.sk-prev .pi { flex: none; width: 24px; display: grid; place-items: center; }
.sk-prev .pi .ic { width: 18px; height: 18px; }
.sk-prev .tx { flex: 1; min-width: 0; }
.sk-prev .tx .btn { margin-left: 4px; }
.sk-prev b { color: inherit; }
.sk-prev.ok { background: var(--blue-bg); color: var(--blue-ink); }
.sk-prev.bad { background: var(--red-bg); color: var(--red-ink); }
.sk-prev.warn { background: var(--orange-bg); color: var(--orange-ink); }
.sk-foot { display: flex; gap: 8px; align-items: center; padding: 12px 20px calc(16px + env(safe-area-inset-bottom)); border-top: 1px solid var(--line); background: var(--card); }
.sk-why { flex: 1; color: var(--muted); font-size: 13px; min-width: 0; }
.sk-kbd { color: var(--muted); font-size: 12px; }
.sk-foot .btn { min-height: 48px; padding: 0 20px; font-size: 15px; border-radius: 10px; }
.sk-foot .btn.primary:disabled { opacity: 1; background: var(--fill); color: var(--muted); cursor: not-allowed; box-shadow: none; }
.sk-body[hidden], .sk-prev[hidden], .sk-chips[hidden] { display: none; }
.sk-done { display: grid; justify-items: center; text-align: center; gap: 12px; padding: 24px 20px 20px; overflow: auto; }
.sk-done .ok { width: 56px; height: 56px; border-radius: 50%; background: var(--green-bg); color: var(--green-ink); display: grid; place-items: center; animation: sk-pop .3s var(--ease-out); }
.sk-done h3 { margin: 0; font-size: 16.5px; font-weight: 700; letter-spacing: -.02em; }
.sk-done p { margin: 0; color: var(--muted); font-size: 14px; }
.sk-kv { width: 100%; display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 8px 16px; text-align: left; background: var(--fill2); border-radius: var(--r-sm); padding: 12px 16px; font-size: 14px; margin: 4px 0 0; }
.sk-kv dt { color: var(--muted); } .sk-kv dd { margin: 0; font-weight: 600; overflow-wrap: anywhere; }
@keyframes sk-in { from { opacity: 0; transform: translateY(8px) scale(.985); } }
@keyframes sk-up { from { transform: translateY(100%); } }
@keyframes sk-pop { 0% { transform: scale(.6); opacity: 0; } 70% { transform: scale(1.06); } }
@media (max-width: 760px) {
  dialog.sk { width: 100vw; max-width: 100vw; margin: auto 0 0; border-radius: 20px 20px 0 0; max-height: 94dvh; }
  dialog.sk[open] { animation: sk-up .28s var(--ease-out); }
  .sk-grab { display: block; width: 40px; height: 4px; border-radius: 2px; background: var(--line); margin: 8px auto 0; }
  .sk-h { padding: 12px 16px 12px; }
  .sk-body { padding: 4px 16px 20px; }
  .sk-prev { margin: 0 16px 12px; }
  .sk-foot { padding: 12px 16px calc(16px + env(safe-area-inset-bottom)); }
  .sk-grid2 { grid-template-columns: minmax(0, 1fr); }
  .sk-kbd { display: none; }
  .sk-foot .btn.primary { flex: 1; }
  .sk-why { display: none; }
}
@media (prefers-reduced-motion: reduce) { dialog.sk[open], .sk-done .ok { animation: none; } }
`;
    document.head.append(s);
  }

  function buildStock() {
    skCss();
    const d = E('dialog', 'sk'); d.setAttribute('aria-labelledby', 'sk-t'); d.setAttribute('aria-describedby', 'sk-d');
    const f = E('form', 'sk-f'); f.noValidate = true; f.autocomplete = 'off';
    const head = E('div', 'sk-h'); const ht = E('div');
    const h2 = E('h2', null, '재고 넣기'); h2.id = 'sk-t';
    const hp = E('p', null, '고객 주문 없이 들어온 물건을 넣어요. 상품명과 수량만 적어도 돼요.'); hp.id = 'sk-d';
    ht.append(h2, hp);
    const x = E('button', 'sk-x'); x.append(I('x')); x.type = 'button'; x.setAttribute('aria-label', '닫기'); x.onclick = () => tryClose();
    head.append(ht, x);
    const body = E('div', 'sk-body'), prev = E('div', 'sk-prev'), foot = E('div', 'sk-foot');
    prev.setAttribute('role', 'status'); prev.setAttribute('aria-live', 'polite');
    f.append(E('div', 'sk-grab'), head, body, prev, foot);
    d.append(f); document.body.append(d);

    // 칸 만들기 — 라벨·입력·아래 한 줄 안내(오류도 여기)
    const fld = {}, msg = {};
    const mk = (k, label, o = {}) => {
      const l = E('label', 'sk-in'); const t = E('span', null, label);
      if (o.req) t.append(E('span', 'sk-req', '필수'));
      const i = E('input'); i.name = k; i.placeholder = o.ph || ''; i.spellcheck = false;
      if (o.mode) i.inputMode = o.mode;
      if (o.list) i.setAttribute('list', o.list);
      const m = E('div', 'sk-msg', o.hint || ''); m.id = 'sk-m-' + k; i.setAttribute('aria-describedby', m.id); m.dataset.hint = o.hint || '';
      fld[k] = i; msg[k] = m;
      l.append(t, o.wrap ? o.wrap(i) : i, m);
      return l;
    };
    const dl = (id) => { const x = E('datalist'); x.id = id; d.append(x); return x; };
    const dlName = dl('sk-l-name'), dlShop = dl('sk-l-shop'), dlCenter = dl('sk-l-center'), dlCar = dl('sk-l-car');

    // 1) 어느 탭
    const tabSec = E('div', 'sk-sec tabs'); const tabLab = E('div', 'sk-lab', '넣을 시트 탭'); tabLab.append(E('span', 'sk-req', '필수'));
    const tabBox = E('div', 'sk-chips'); tabBox.setAttribute('role', 'group'); tabBox.setAttribute('aria-label', '넣을 시트 탭');
    tabSec.append(tabLab, tabBox);

    // 2) 무엇을 몇 개
    const what = E('div', 'sk-sec');
    const nameF = mk('name', '상품명', { req: true, ph: '예: 유세린 우레아 10% 로션 400ml', list: 'sk-l-name', hint: '이 탭에서 쓰던 이름은 몇 글자만 적으면 목록에서 골라요.' });
    const step = (i) => {
      const w = E('div', 'sk-step');
      const minus = E('button'); minus.append(I('minus')); minus.type = 'button'; minus.setAttribute('aria-label', '수량 하나 줄이기');
      const plus = E('button'); plus.append(I('plus')); plus.type = 'button'; plus.setAttribute('aria-label', '수량 하나 늘리기');
      const set = (n) => { i.value = String(Math.max(1, n)); changed('qty'); };
      minus.onclick = () => set((parseInt(i.value, 10) || 1) - 1); plus.onclick = () => set((parseInt(i.value, 10) || 0) + 1);
      i.addEventListener('input', () => { minus.disabled = !((parseInt(i.value, 10) || 0) > 1); });
      w.append(minus, i, plus); w.sync = () => { minus.disabled = !((parseInt(i.value, 10) || 0) > 1); }; step.w = w;
      return w;
    };
    const qtyF = mk('qty', '보낼수량', { req: true, mode: 'numeric', wrap: step });
    const r1 = E('div', 'sk-row'); r1.append(mk('option', '옵션', { ph: '예: 3개입 · 무향' }), qtyF);
    what.append(nameF, r1);

    // 3) 어디서 샀나요(선택) · 4) 배송 정보(선택)
    const chipsFor = (k) => { const c = E('div', 'sk-chips'); c.dataset.for = k; return c; };
    const shopChips = chipsFor('shop'), centerChips = chipsFor('center');
    const money = (i) => { const w = E('span', 'sk-money'); const b = E('b', null, '$'); w.append(b, i); money.b = b; return w; };
    const buy = E('details', 'sk-more'); const bs = E('summary'); const bsv = E('span', 'sk-sumv');
    bs.append(document.createTextNode('구매 정보'), E('span', 'sk-opt', '선택'), bsv); buy.append(bs);
    const bg = E('div', 'sk-grid2');
    const shopF = mk('shop', '구매처', { ph: '예: 아마존 · 츄위 · 공홈', list: 'sk-l-shop' }); shopF.insertBefore(shopChips, shopF.lastChild); shopF.classList.add('full');
    bg.append(shopF, mk('order_no', '공홈주문번호', { ph: '있으면 적어 주세요', hint: '같은 번호는 두 번 들어가지 않아요' }),
      mk('price', '공홈가', { ph: '예: 24.99', mode: 'decimal', wrap: money, hint: '모르면 비워 두세요. 0을 넣지 않아요.' }));
    buy.append(bg);
    const ship = E('details', 'sk-more'); const ss = E('summary'); const ssv = E('span', 'sk-sumv');
    ss.append(document.createTextNode('배송 정보'), E('span', 'sk-opt', '선택'), ssv); ship.append(ss);
    const sg = E('div', 'sk-grid2');
    const centerF = mk('center', '배대지센터', { ph: '예: 미국 NJ', list: 'sk-l-center' }); centerF.insertBefore(centerChips, centerF.lastChild); centerF.classList.add('full');
    sg.append(centerF, mk('tracking', '해외송장', { ph: '있으면 적어 주세요' }), mk('carrier', '해외운송사', { ph: '예: UPS · ONTRAC', list: 'sk-l-car' }), Object.assign(mk('memo', '메모', { ph: '예: 오토쉽 남은 것 · 반품 재입고' }), { className: 'sk-in full' }));
    ship.append(sg);
    body.append(tabSec, what, buy, ship);

    // 아래 막대 — 왜 못 넣는지(있으면) · 단축키 · 취소 · 넣기
    const why = E('span', 'sk-why'); const kbd = E('span', 'sk-kbd', (/Mac|iP/.test(navigator.platform) ? '⌘' : 'Ctrl') + '+Enter');
    const cancel = E('button', 'btn ghost', '닫기'); cancel.type = 'button'; cancel.onclick = () => tryClose();
    const go = E('button', 'btn primary', '넣기'); go.type = 'submit';
    foot.append(why, kbd, cancel, go);

    let tab = '', dup = null, busyTry = false, sending = false, done = null, pv = 0, pvT = 0;
    let wait = null;       // 회차가 끝나길 기다리는 넣기 {p: 보낼 값, left: 남은 횟수, t: 타이머} — 기다리는 동안 새로 넣기는 막음(같은 줄 두 번 방지)
    const sug = {};        // 탭별 쓰던 값 {tab: {shop, center, name, car}}
    const val = (k) => (fld[k].value || '').trim();
    const dirty = () => ['name', 'option', 'shop', 'order_no', 'price', 'tracking', 'carrier', 'memo'].some((k) => val(k)) && !done && !wait;
    const priceBad = () => { const p = val('price').replace(/,/g, ''); return !!p && !/^\d+(\.\d+)?$/.test(p); };
    const qtyBad = () => !/^\d+$/.test(val('qty')) || +val('qty') < 1;
    function setMsg(k, t, bad) { msg[k].textContent = t == null ? msg[k].dataset.hint : t; msg[k].classList.toggle('bad', !!bad); fld[k].setAttribute('aria-invalid', bad ? 'true' : 'false'); }
    function blocker() {
      if (!tab) return '탭을 골라 주세요';
      if (!val('name')) return '상품명을 적어 주세요';
      if (qtyBad()) return '보낼수량은 1 이상 숫자로 적어 주세요';
      if (priceBad()) return '공홈가는 숫자만 적어 주세요';
      if (dup) return '같은 공홈주문번호가 이미 있어요';
      return '';
    }
    function sync() {
      const b = blocker();
      go.disabled = !!b || sending || !!wait; why.textContent = b;
      go.textContent = sending ? '넣는 중…' : wait ? '회차가 끝나면 넣어요' : tab ? `${tab} 탭에 넣기` : '넣기';
      setMsg('price', priceBad() ? '숫자만 적어 주세요. 예: 24.99' : null, priceBad());
      setMsg('qty', qtyBad() && val('qty') ? '1 이상 숫자로 적어 주세요' : '', qtyBad() && !!val('qty'));
      money.b.textContent = curOf(tab, val('name')) || '¤';
      bsv.textContent = buy.open ? '' : [val('shop'), val('order_no'), val('price') && (curOf(tab, val('name')) || '') + val('price')].filter(Boolean).join(' · ');
      ssv.textContent = ship.open ? '' : [val('center'), val('tracking'), val('carrier'), val('memo')].filter(Boolean).join(' · ');
      if (step.w) step.w.sync();
    }
    buy.ontoggle = sync; ship.ontoggle = sync;

    function showPrev(kind, ic, html) { prev.className = 'sk-prev' + (kind ? ' ' + kind : ''); prev.textContent = ''; prev.append(I(ic, 'pi')); const t = E('span', 'tx'); if (typeof html === 'string') t.textContent = html; else t.append(...html); prev.append(t); }
    // 서버 미리보기 — 탭·주문번호가 바뀌면(적는 동안은 0.4초 기다렸다가). 다른 칸은 화면에서만 확인
    function preview(now) {
      clearTimeout(pvT);
      if (!tab) { showPrev('', 'info', '탭을 고르면 몇 행에 들어갈지 보여 드려요'); return; }
      pvT = setTimeout(async () => {
        const my = ++pv;
        showPrev('', 'refresh', '확인하는 중…');
        let j; try { j = await post({ kind: 'sheet_row', op: 'stock', dry: true, tab, name: val('name') || '확인', qty: '1', order_no: val('order_no') }); } catch (e) { j = { ok: false, msg: errText(e) }; }
        if (my !== pv) return;
        dup = null;
        const m = String(j.msg || '');
        if (j.ok) {
          const [t, r] = m.split(' ');
          showPrev('ok', 'check', [E('b', null, `${t} 탭 ${r}`), document.createTextNode('에 새 줄로 들어가요' + (val('order_no') ? '. 같은 주문번호는 없어요.' : '.'))]);
          setMsg('order_no', val('order_no') ? '같은 번호 없음' : null);
        } else if (/이미 있음/.test(m)) {
          const at = (m.split('→')[1] || '').trim(); dup = at;
          const b = E('button', 'btn sm weak', '그 줄 보기'); b.type = 'button';
          const pos = at.split(',')[0].trim().match(/^(\S+) (\d+)행$/);
          b.onclick = () => { if (pos) goRow(pos[1], pos[2], val('order_no')); };
          showPrev('bad', 'alert', [document.createTextNode('같은 공홈주문번호가 이미 '), E('b', null, at), document.createTextNode('에 있어요. '), ...(pos ? [b] : [])]);
          setMsg('order_no', `이미 ${at}에 있어요. 다른 물건이면 비워 주세요.`, true);
        } else {
          showPrev('warn', 'alert', noE(m));
        }
        sync();
      }, now ? 0 : 400);
    }

    function changed(k) {
      if (k === 'order_no') { dup = null; setMsg('order_no', null); preview(); }
      sync();
    }
    for (const k of Object.keys(fld)) fld[k].addEventListener('input', () => changed(k));
    fld.qty.addEventListener('blur', () => { if (!val('qty')) { fld.qty.value = '1'; sync(); } });
    fld.price.addEventListener('blur', () => { const p = val('price').replace(/,/g, ''); if (p !== val('price')) { fld.price.value = p; sync(); } });

    // 이 탭에서 쓰던 값(구매처·센터·상품명·운송사) — 눌러 넣는 칩 + 적을 때 고르기 목록
    async function suggest(t) {
      if (!sug[t]) {
        const one = async (col, n) => {
          const ps = new URLSearchParams({ table: 'sheet_rows', col, preset: '', limit: String(n), f: JSON.stringify([{ c: 'tab', op: 'in', vs: [t] }]) });
          try { const j = await fetchJ('/api/db/values?' + ps.toString()); return (j.values || []).map((v) => String(v[0] || '').trim()).filter(Boolean); } catch (e) { return []; }
        };
        const [shop, center, name, car] = await Promise.all([one('shop', 30), one('fwd_center', 20), one('name', 400), one('intl_carrier', 15)]);
        sug[t] = { shop, center, name, car };
      }
      if (t !== tab) return;
      const fixed = (((last && last.dropdowns) || {})[t] || {}).shop;   // 구매처가 선택 목록인 탭(일본 2026-11-10)은 그 목록만
      const s = fixed ? { ...sug[t], shop: fixed } : sug[t];
      const fillDl = (el, vs) => { el.textContent = ''; for (const v of vs) { const o = E('option'); o.value = v; el.append(o); } };
      fillDl(dlName, s.name); fillDl(dlShop, s.shop); fillDl(dlCenter, s.center); fillDl(dlCar, s.car);
      const chipRow = (box, k, vs) => {
        box.textContent = '';
        for (const v of vs.slice(0, 4)) {
          const c = E('button', 'sk-chip s', v); c.type = 'button'; c.title = v; c.setAttribute('aria-label', `${v} 넣기`);
          c.onclick = () => { fld[k].value = v; changed(k); fld[k].focus(); };
          box.append(c);
        }
        box.hidden = !box.childElementCount;
      };
      chipRow(shopChips, 'shop', s.shop); chipRow(centerChips, 'center', s.center);
    }

    function pickTab(t, focus) {
      tab = t || '';
      for (const c of tabBox.children) c.setAttribute('aria-pressed', c.dataset.t === tab ? 'true' : 'false');
      try { localStorage.setItem('barun.sk.tab', tab); } catch (e) { /* 없음 */ }
      sync(); preview(true);
      if (tab) suggest(tab);
      if (focus) fld.name.focus();
    }
    function drawTabs() {
      tabBox.textContent = '';
      for (const t of tabsOf()) {
        const c = E('button', 'sk-chip', t); c.type = 'button'; c.dataset.t = t;
        c.onclick = () => pickTab(t, !val('name'));
        tabBox.append(c);
      }
    }

    // 넣기
    async function submit(retry) {
      if (sending) return;
      if (wait && !retry && !busyTry) { showPrev('warn', 'clock', `회차가 끝나면 앞서 적은 '${wait.p.name}'부터 넣어요`); return; }
      if (!wait) { const b = blocker(); if (b) { why.textContent = b; (b.includes('상품명') ? fld.name : b.includes('수량') ? fld.qty : b.includes('공홈가') ? fld.price : b.includes('주문번호') ? fld.order_no : tabBox.firstChild || go).focus(); return; } }
      const forced = busyTry;
      if (wait) clearTimeout(wait.t);
      sending = true; sync();
      const base = wait ? wait.p : { kind: 'sheet_row', op: 'stock', tab, name: val('name'), 옵션: val('option'), qty: val('qty'), shop: val('shop'), order_no: val('order_no'),
        price: val('price').replace(/,/g, ''), center: val('center'), 해외송장: val('tracking'), 해외운송사: val('carrier'), 메모: val('memo') };
      const payload = { ...base };
      if (forced) payload.force = true;
      if (retry) payload.retry = true;     // 자동 재시도 — 오류 장부는 첫 번만 셈
      let j; try { j = await post(payload); } catch (e) { j = { ok: false, msg: errText(e) }; }
      sending = false; busyTry = false;
      const m = String(j.msg || '');
      if (j.ok) {
        wait = null;
        const pos = m.match(/(\S+) (\d+)행/);
        if (d.open) { done = { tab: pos ? pos[1] : base.tab, row: pos ? pos[2] : '', p: base }; showDone(); }
        else toast(`${pos ? `${pos[1]} ${pos[2]}행` : base.tab + ' 탭'}에 재고 '${base.name}' 넣었어요`, false, 4800);
        load(); loadTables();
        return;
      }
      if (/회차가 시트를 쓰는 중/.test(m) && !forced) {
        const left = wait ? wait.left - 1 : 30;     // 1분마다 30번(30분)까지 — 재고 복사와 같은 길
        if (left > 0) {
          wait = { p: base, left, t: setTimeout(() => submit(true), 60000) };
          sync();
          const fb = E('button', 'btn sm weak', '그래도 넣기'); fb.type = 'button'; fb.onclick = () => { busyTry = true; submit(); };
          showPrev('warn', 'clock', [document.createTextNode(noE(m).replace(/ — 끝난 뒤에.*$/, '') + '. 끝나면 저절로 넣어요. 창을 닫아도 돼요. '), fb]);
          return;
        }
      }
      wait = null; sync();
      if (!d.open) toast(noE(m) || '재고 줄을 넣지 못했어요', true);
      else if (/회차가 시트를 쓰는 중/.test(m)) {
        const fb = E('button', 'btn sm weak', '그래도 넣기'); fb.type = 'button'; fb.onclick = () => { busyTry = true; submit(); };
        showPrev('warn', 'clock', [document.createTextNode(noE(m) + ' '), fb]);
      } else showPrev('bad', 'alert', noE(m) || '넣지 못했어요');
    }
    f.addEventListener('submit', (e) => { e.preventDefault(); submit(); });
    f.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); if (done) again(); else submit(); return; }
      // Enter = 다음 칸(고르기 목록에서 Enter로 고를 때 바로 넣어지지 않게) — 넣기는 버튼이나 ⌘/Ctrl+Enter
      if (e.key === 'Enter' && e.target.tagName === 'INPUT' && !e.isComposing) {
        e.preventDefault();
        const ins = [...f.querySelectorAll('input')].filter((i) => i.offsetParent !== null);
        const n = ins[ins.indexOf(e.target) + 1];
        if (n) n.focus(); else go.focus();
      }
    });

    // 넣은 뒤 — 무엇이 들어갔는지 + 그 줄 보기 / 하나 더
    function showDone() {
      const p = done.p;
      body.hidden = true; prev.hidden = true;
      const box = E('div', 'sk-done'); box.id = 'sk-done';
      const kv = E('dl', 'sk-kv');
      const rows = [['상품', p.name + (p.옵션 ? ` · ${p.옵션}` : '')], ['수량', p.qty + '개'], ['구매처', p.shop], ['공홈주문번호', p.order_no], ['공홈가', p.price && (curOf(done.tab, p.name) || '') + p.price],
        ['배대지센터', p.center], ['해외송장', [p.해외송장, p.해외운송사].filter(Boolean).join(' · ')], ['메모', p.메모]];
      for (const [k, v] of rows) if (v) kv.append(E('dt', null, k), E('dd', null, v));
      const okI = E('div', 'ok'); okI.append(I('check')); box.append(okI, E('h3', null, `${done.tab} 탭 ${done.row ? done.row + '행' : ''}에 넣었어요`), E('p', null, '표에서 바로 고칠 수 있어요.'), kv);
      f.insertBefore(box, prev);
      foot.textContent = '';
      const look = E('button', 'btn ghost', '그 줄 보기'); look.type = 'button'; look.onclick = () => goRow(done.tab, done.row, p.name);
      const more = E('button', 'btn primary', '하나 더 넣기'); more.type = 'button'; more.onclick = again;
      const sp = E('span', 'sk-why', `하나 더 넣을 때 ${done.tab} 탭·구매처·센터는 그대로 둬요`);
      foot.append(sp, look, more);
      more.focus();
    }
    function resetForm(keep) {
      for (const k of Object.keys(fld)) if (!(keep && SK_KEEP.includes(k))) fld[k].value = '';
      fld.qty.value = '1'; dup = null;
      for (const k of Object.keys(msg)) setMsg(k, null, false);
    }
    function again() {
      const box = $('sk-done'); if (box) box.remove();
      body.hidden = false; prev.hidden = false; done = null;
      foot.textContent = ''; foot.append(why, kbd, cancel, go);
      resetForm(true); sync(); preview(true); fld.name.focus();
    }
    function goRow(t, row, q) {
      d.close();
      cur.q = q || ''; cur.preset = ''; cur.filters = [{ c: 'tab', op: 'in', vs: [t] }]; cur.sort = []; cur.offset = 0;
      const qi = document.querySelector('.dt-q'); if (qi) qi.value = cur.q;
      jump = row ? { tab: t, row: +row } : null; load();
    }
    function tryClose() {
      if (dirty() && !confirm('적은 내용을 버리고 닫을까요?')) return;
      d.close();
    }
    d.addEventListener('cancel', (e) => { e.preventDefault(); tryClose(); });       // Esc
    d.addEventListener('click', (e) => { if (e.target === d) tryClose(); });         // 바깥(어두운 곳) 누르기
    d.addEventListener('close', () => { if (done) again(); });

    return {
      open(t) {
        drawTabs();
        if (!$('sk-done')) resetForm(false);
        let rem = ''; try { rem = localStorage.getItem('barun.sk.tab') || ''; } catch (e) { /* 없음 */ }
        const tabs = tabsOf();
        const want = [t, tabPicked(), tab, rem].find((x) => x && tabs.includes(x)) || '';
        d.showModal();
        pickTab(want, false);
        fld.name.focus();
      },
    };
  }

  // ── 줄 자세히 + 조치 ──
  function detail(keep) {
    const box = $('dt-detail'); if (!box) return;
    box.hidden = !sel; box.textContent = ''; box.classList.toggle('od-sheet', !!sel && isSheet());
    document.documentElement.classList.toggle('dt-open', !!sel);      // 휴대폰: 자세히가 열린 동안 뒤 목록이 같이 밀리지 않게(CSS)
    if (!sel) return;
    const r = sel;
    if (isSheet()) return orderView(box, r, keep);
    const head = E('div', 'od-head ov-head'); const tt = E('div', 'od-title');
    const ttl = fmt('', r.title || r.name || r.summary || r.receiver || r.key || r.lead_id || r.source_key || '줄');
    const st = ['state', 'status', 'handling'].map((k) => r[k]).find((v) => v != null && v !== '');
    const chips = E('div', 'ov-chips'); chips.append(E('span', 'ov-chip', tableName(cur.table, last.label))); if (st) chips.append(badge(ko(st)));
    tt.append(E('div', 'ov-who', ttl), chips);
    const i = last.rows.indexOf(r), nav = E('div', 'ov-nav');
    const pv = btn('', 'ghost', () => { if (i > 0) openRow(last.rows[i - 1]); }), nx = btn('', 'ghost', () => { if (i < last.rows.length - 1) openRow(last.rows[i + 1]); }); pv.append(I('up')); nx.append(I('down'));
    pv.setAttribute('aria-label', '위 줄'); nx.setAttribute('aria-label', '아래 줄'); pv.disabled = i <= 0; nx.disabled = i < 0 || i >= last.rows.length - 1;
    const x = E('button', 'icon-btn ov-x'); x.append(I('x')); x.type = 'button'; x.setAttribute('aria-label', '닫기'); x.title = '닫기 · Esc'; x.onclick = closeDetail;
    nav.append(E('span', 'ov-pos', i >= 0 ? `${i + 1}/${last.rows.length}` : ''), pv, nx, x);
    head.append(tt, nav); box.append(head);
    const dl = E('dl', 'kv');
    for (const [k, v] of Object.entries(r)) { if (v == null || v === '' || k.startsWith('_')) continue; dl.append(E('dt', null, cname(k))); const dd = E('dd'); const pre = E('pre', 'copy', fmt(k, v)); pre.title = '눌러서 복사'; pre.onclick = () => copyText(String(v), cname(k) + ' 복사'); dd.append(pre); dl.append(dd); }
    const out = E('div', 'what'); out.hidden = true; out.setAttribute('role', 'status');
    const acts = E('div', 'dt-acts');
    const A = last.actions || [];
    if (A.includes('sheet_edit')) sheetActs(r, acts, out);
    if (A.includes('order_mark') && r.key) {
      const h = select(['해외구매', '재고발송', '취소', '반품환불', '예외', '옛 주문', '미정'], r.handling), m = inp('예: 재고로 보냄, 호주 12행');
      acts.append(form('처리 방식', E('p', 'muted small', '남겨 두면 감시가 이 주문을 다시 묻지 않아요.'), field('처리 방식', h), field('메모', m),
        btn('장부에 남기기', 'weak', (b) => doAct({ kind: 'order_mark', key: r.key, handling: h.value, memo: m.value.trim() }, b, out))));
    }
    if (A.includes('state')) {
      const s = select(STATES, r.state), m = inp('바꾸는 이유 · 일지에 남아요');
      acts.append(form('상태', field('새 상태', s), field('메모', m), btn('상태 바꾸기', 'weak', (b) => doAct({ kind: 'sourcing_state', lead_id: r.lead_id, state: s.value, memo: m.value }, b, out))));
    }
    if (A.includes('recheck')) {
      const c = inp('원 단위', r.cost_krw), n = inp('원 단위 · 없으면 -'), cp = inp('원 단위 · 없으면 -'), m = inp('어디서 언제 봤는지 한 줄');
      acts.append(form('원가·시장가 다시 확인', field('도착원가', c), field('네이버 최저', n), field('쿠팡 최저', cp), field('근거', m),
        btn('다시 판정', 'weak', (b) => doAct({ kind: 'recheck', lead_id: r.lead_id, cost: c.value, naver: n.value, coupang: cp.value, memo: m.value }, b, out))));
    }
    if (A.includes('register')) {
      let plan = {}; try { plan = JSON.parse(r.plan || '{}') || {}; } catch (e) { /* 없음 */ }
      const how = select(['네이버옵션', '쿠팡옵션']), id = inp('네이버 그룹 번호 또는 쿠팡 상품 번호'), q = inp('수량', r.quantity), p = inp('원 단위', plan.naver || ''), base = inp('선택');
      how.onchange = () => { p.value = (how.value === '네이버옵션' ? plan.naver : plan.coupang) || ''; };
      const args = () => {
        const a = [how.value, r.lead_id, how.value === '네이버옵션' ? '--그룹' : '--상품', id.value.trim(), '--수량', q.value.trim(), '--가격', p.value.trim()];
        if (base.value.trim()) a.push(how.value === '네이버옵션' ? '--기준수량' : '--기준순번', base.value.trim());
        return a;
      };
      const bs = E('div', 'btns');
      bs.append(btn('미리보기', '', (b) => doAct({ kind: 'register_preview', args: args() }, b, out)),
        btn('등록하기', 'primary', (b) => doAct({ kind: 'register', args: args(), confirm: `${how.value === '네이버옵션' ? '네이버' : '쿠팡'}에 ${q.value}개 ${(+p.value).toLocaleString('ko-KR')}원으로 실제 등록할까요?` }, b, out)));
      acts.append(form('상품 등록', field('방식', how), field('그룹·상품 번호', id), field('수량', q), field('판매가', p), field('기준 수량·순번', base), bs));
    }
    const kvc = E('section', 'ov-card wide'); kvc.append(E('h3', null, '모든 칸'), dl); box.append(kvc);     // 보기만 하는 표는 칸이 본문(접지 않음)
    if (acts.childNodes.length) box.append(out, acts); else box.append(E('p', 'muted small', '이 표는 보기만 해요.'));
    if (r.key && !isStock(r) && ['orders', 'order_ledger'].includes(cur.table)) { const f = E('section', 'ov-card wide'); f.append(E('h3', null, '이 주문 기록')); box.append(f); historyBox(f, r, true); }
    if (!keep) { box.scrollTop = 0; box.tabIndex = -1; box.focus({ preventScroll: true }); }
  }

  // ── 주문 한 줄 보기(주문 시트) — 2026-10-23 사장님 "한 행을 눌렀을 때 그 주문 정보가 보기 좋게, 지금 상세보기는 최악이라 갈아엎자" ──
  // 위: 누구·무엇·지금 어디(진행 단계) → 가운데: 일의 순서대로 묶은 카드(고객·배송 / 주문 / 구매 / 배대지 / 돈) — 값 누르면 복사, ✎로 바로 고침
  // 아래: 플랫폼 기록·조치·바꾼 기록·모든 칸은 접어 둠
  const DONE_RE = /배송완료|거래완료|구매확정/, SENT_RE = /발송완료|발송됨|배송중|배송완료|거래완료|구매확정/, STOP_RE = /취소|반품|교환|출고중지/, REBUY_RE = /^(?:재구매 필요|구매취소)/;   // REBUY = 구매처가 매입을 환불해 다시 살 줄('재구매 필요(구매처 환불)', 옛 '구매취소' — 2026-12-08)
  // 진행상태 → 몇 단계까지 끝났는지(시트 진행상태 말 — ops가 쓰는 것). 칸이 먼저 채워졌으면 그것도 끝으로(자동이 진행상태를 아직 안 바꾼 때)
  const STAGE = [[/매입대기/, 1], [REBUY_RE, 1], [/매입완료/, 2], [/해외발송|신청 필요|신청대기/, 3], [/신청완료/, 4], [/국내송장/, 5], [SENT_RE, 6], [DONE_RE, 7]];
  const P_SENT = ['DEPARTURE', 'DELIVERING', 'NONE_TRACKING', 'DISPATCHED'], P_DONE = ['DELIVERED', 'FINAL_DELIVERY', 'PURCHASE_DECIDED', 'PURCHASE_DECIDE'];
  const STEP_NEXT = ['결제 기다림', '구매할 차례', '해외송장 기다림', '배대지 신청할 차례', '국내송장 기다림', '발송 처리 차례', '배송 중'];
  function stageOf(r) {
    const pg = String(r.progress || ''), ost = (r._ost || [])[0] || '', claim = (r._ost || [])[1] || '';
    let n = 0; for (const [re, k] of STAGE) if (re.test(pg)) n = Math.max(n, k);
    if (REBUY_RE.test(pg)) n = 1;                    // 구매처가 취소함 → 다시 구매할 차례
    const sheetN = n;                                // 시트 진행상태만으로 본 단계(플랫폼 상태와 다른지 보려고)
    if (P_SENT.includes(ost)) n = Math.max(n, 6);
    const delivered = P_DONE.includes(ost); if (delivered) n = 7;
    const field = [!!(r.order_no || r.ordered), !!r.shop_order, !!r.intl_tracking, !!r.fwd_request, !!r.kr_invoice, false, false];
    const names = ['결제', '구매', '해외송장', '배대지 신청', '국내송장', '발송', '배송완료'];
    const steps = names.map((nm, j) => [nm, j < n || (!REBUY_RE.test(pg) && field[j])]);
    const curI = steps.findIndex((s) => !s[1]);
    const stop = !REBUY_RE.test(pg) && (STOP_RE.test(pg) || /CANCEL|RETURN|EXCHANGE/.test(ost) || /^(CANCEL|RETURN|EXCHANGE)(?!_REJECT)/.test(claim));
    // 2026-11-06 UX 검토: 시트는 '매입완료(해외송장대기)'인데 플랫폼은 배송완료 — 막대만 배송완료로 올라가 둘이 말없이 어긋나 보였음 → '상태 다름'
    const mismatch = !!pg && !stop && (P_SENT.includes(ost) || delivered) && sheetN > 0 && sheetN < 6;
    return { steps, cur: curI, next: curI < 0 ? '배송완료' : STEP_NEXT[curI], done: steps.filter((s) => s[1]).length, stop, rebuy: REBUY_RE.test(pg), delivered, mismatch,
      ost: ost && !['PAYED', 'ACCEPT', 'INSTRUCT', 'PLACE'].includes(ost) ? ost : '', claim };
  }
  function dday(v) {
    const m = String(v || '').match(/(\d{4})-(\d\d)-(\d\d)/); if (!m) return '';
    const d = Math.round((new Date(+m[1], m[2] - 1, +m[3]) - new Date(new Date().toDateString())) / 864e5);
    return d === 0 ? ' (오늘)' : d > 0 ? ` (D-${d})` : ` (${-d}일 지남)`;
  }
  // 발송기한 상태 — 아직 안 보낸 주문만(보냈거나 취소·재고면 없음): late 지남 · today 오늘 · soon 내일·모레
  // 2026-10-25 감사: 발송지연으로 늘린 기한은 barun.db 주문(orders.due → 서버가 _due로)에만 — 시트 '발송기한' 칸은 처음 값 그대로라 그것부터 봄
  const dueOf = (r) => r._due || r.due || '';
  const dueMoved = (r) => !!(r._due && r.due && String(r.due).slice(0, 10) !== r._due);      // 시트 칸(처음 기한)과 지금 기한이 다름
  function dueState(r) {
    const due = dueOf(r);
    if (!due || isStock(r)) return null;
    const sg = stageOf(r); if (sg.stop || sg.steps[5][1]) return null;
    const m = String(due).match(/(\d{4})-(\d\d)-(\d\d)/); if (!m) return null;
    const d = Math.round((new Date(+m[1], m[2] - 1, +m[3]) - new Date(new Date().toDateString())) / 864e5);
    return d < 0 ? { k: 'late', t: `${-d}일 지남` } : d === 0 ? { k: 'today', t: '오늘' } : d <= 2 ? { k: 'soon', t: `D-${d}` } : { k: 'ok', t: `D-${d}` };
  }
  // 줄마다 '할 일' — 지금 단계에서 채울 칸을 바로 넣게(자동이 하는 단계는 무엇이 언제 하는지만)
  const NEXT = {
    1: ['구매처에서 산 뒤 아래 칸을 채워 주세요.', ['shop', 'shop_order', 'shop_price']],
    2: ['⑤ 메일이 구매처 메일·주문내역과 맞춰 보고 채워요. 먼저 알았으면 넣어 주세요.', ['intl_carrier', 'intl_tracking']],
    3: ['훗타운 건은 ② 배대지 신청이 알아서 신청해요. 직접 신청했으면 신청번호를 넣어 주세요.', ['ship_mode', 'fwd_center', 'fwd_request']],
    4: ['배대지가 국내 택배로 넘기면 저절로 채워져요. 먼저 알았으면 넣어 주세요.', ['kr_invoice']],
    5: ['국내송장이 들어오면 ① 주문·발송이 플랫폼에 발송 처리해요.', []],
  };
  const PH = { shop: '예: amazon.com', shop_order: '구매처 주문번호', shop_price: '외화 금액, 예: 39.99', intl_carrier: 'DHL·UPS·FedEx…', intl_tracking: '해외 송장번호',
    fwd_center: '예: 독일', fwd_request: '배대지 신청번호', kr_invoice: '국내 송장번호' };
  function orderView(box, r, keep) {
    const stock = isStock(r), pg = String(r.progress || ''), sg = stageOf(r), ds = dueState(r);
    const out = E('div', 'what'); out.hidden = true; out.setAttribute('role', 'status');
    // 머리: 받는 분 · 상품 · 칩(탭·플랫폼·배송방식·진행상태·플랫폼 상태·기한) · 몇 번째 줄 ‹ › ✕
    const head = E('div', 'od-head ov-head'); const tt = E('div', 'od-title');
    const chips = E('div', 'ov-chips');
    const chip = (t, cls) => { if (t) chips.append(E('span', cls || 'ov-chip', t)); };
    chip(r.tab); chip(stock ? '재고' : ko(r.platform || '')); chip(r.ship_mode); if (pg) chips.append(badge(pg));
    if (sg.ost) chip(`${ko(r.platform || '') || '플랫폼'} ${ko(sg.ost)}`, 'badge ' + (sg.delivered ? 'ok' : sg.stop ? 'bad' : 'run'));
    if (sg.mismatch) chip('상태 다름 · 시트 확인', 'badge warn');
    if (ds && ds.k !== 'ok') chip('발송기한 ' + ds.t, 'badge ' + (ds.k === 'late' ? 'bad' : 'warn'));
    if (!stock && r._url) { const a = prodLink(r, `${ko(r.platform || '') || '판매처'} 상품페이지`); a.append(I('external')); a.className = 'ov-chip ov-link'; chips.append(a); }
    edgeFade(chips);
    const what = E('div', 'ov-what', stock ? ['재고 줄', r.option, r.shop].filter(Boolean).join(' · ') : [r.name, r.option].filter(Boolean).join(' · '));
    what.title = '눌러서 모두 보기'; what.onclick = () => what.classList.toggle('open');     // 긴 상품명은 두 줄까지, 누르면 모두
    tt.append(E('div', 'ov-who' + (stock ? ' long' : ''), stock ? (r.name || '재고') : (r.receiver || '받는 분 없음')), what, chips);
    const nav = E('div', 'ov-nav');
    const i = last.rows.indexOf(r);
    const pv = btn('', 'ghost', () => { if (i > 0) openRow(last.rows[i - 1]); }), nx = btn('', 'ghost', () => { if (i < last.rows.length - 1) openRow(last.rows[i + 1]); }); pv.append(I('up')); nx.append(I('down'));
    pv.title = '위 줄 · ['; nx.title = '아래 줄 · ]'; pv.setAttribute('aria-label', '위 줄'); nx.setAttribute('aria-label', '아래 줄'); pv.disabled = i <= 0; nx.disabled = i < 0 || i >= last.rows.length - 1;
    const x = E('button', 'icon-btn ov-x'); x.append(I('x')); x.type = 'button'; x.setAttribute('aria-label', '닫기'); x.title = '닫기 · Esc'; x.onclick = closeDetail;
    nav.append(E('span', 'ov-pos', `${r.row}행` + (i >= 0 ? ` · ${i + 1}/${last.rows.length}` : '')), pv, nx, x);
    head.append(tt, nav); box.append(head);
    // 알림: 문제(바로 풀기) · 다시 구매 · 취소·반품 흐름
    if (r.problem) {
      const a = E('div', 'ov-alert bad'); const at = E('span'); at.append(I('alert'), ' 문제: ' + noE(String(r.problem).replace(/^\s*(🟥\s*)?문제\s*:\s*/, ''))); a.append(at);
      a.append(btn('문제 풀기', 'weak', (b) => doAct({ kind: 'sheet_row', op: 'unproblem', tab: r.tab, row: r.row }, b, out)));
      box.append(a);
    }
    if (sg.rebuy) box.append(Object.assign(E('div', 'ov-alert warn'), { textContent: '구매처가 주문을 취소했어요. 다시 산 뒤 구매처·공홈주문번호·공홈가를 새로 넣어 주세요.' }));
    else if (sg.stop) box.append(Object.assign(E('div', 'ov-alert warn'), { textContent: `취소·반품 진행 중 · ${[pg, sg.ost && '플랫폼 ' + ko(sg.ost), sg.claim && '클레임 ' + ko(sg.claim)].filter(Boolean).join(' · ')}\n승인·거절은 디스코드 #할-일 카드에서 해 주세요.` }));
    // 진행 단계(7) + 지금
    if (!stock) {
      const ol = E('ol', 'ov-steps' + (sg.stop ? ' stopped' : '')); ol.setAttribute('aria-label', `7단계 중 ${sg.done}단계 끝`);
      sg.steps.forEach(([n, ok], j) => ol.append(E('li', ok ? 'done' : j === sg.cur && !sg.stop ? 'now' : '', n)));
      box.append(ol);
      if (!sg.stop) box.append(E('p', 'ov-next' + (sg.cur < 0 ? ' fin' : ''), sg.cur < 0 ? '배송완료' : `지금: ${sg.next}` + (ds ? ` · 발송기한 ${String(dueOf(r)).slice(5, 10).replace('-', '/')} (${ds.t})` : '')));
    }
    box.append(out);
    // 할 일 카드 — 지금 단계에서 채울 칸
    const nxt = !stock && !sg.stop && NEXT[sg.cur];
    const need = new Set(nxt ? nxt[1].filter((c) => !r[c]) : []);
    if (nxt) {
      const sec = E('section', 'ov-todo'); sec.append(E('h3', null, '할 일 · ' + sg.next), E('p', 'small', nxt[0]));
      const ins = [];
      for (const c of nxt[1].filter((k) => canEdit(k, r))) {
        const raw = r[c] == null ? '' : String(r[c]), opts = dropOpts(r, c);
        const el = opts ? choice(r, c, raw) : inp(PH[c] || '', raw);
        if (!opts) { el.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); save.click(); } }; if (c === 'shop_price') el.inputMode = 'decimal'; el.autocomplete = 'off'; }
        ins.push([c, el, raw]);
      }
      const save = btn('저장', 'primary', (b) => {
        const edits = ins.filter(([, el, raw]) => el.value.trim() !== raw).map(([c, el, raw]) => ({ tab: r.tab, row: r.row, key: r.key, col: sheetCol(c), old: raw, new: el.value.trim(), ident: ident(r) }));
        if (!edits.length) { toast('바뀐 칸이 없어요'); return; }
        doAct({ kind: 'sheet_edit', edits }, b, out);
      });
      if (ins.length) { const g = E('div', 'ov-todo-f'); for (const [c, el] of ins) g.append(field(cname(c), el)); g.append(save); sec.append(g); }
      box.append(sec);
    }
    // 칸 카드: 값 누르면 복사, 고칠 수 있는 칸은 ✎, 지금 단계에서 비어 있는 칸은 '채울 칸'
    const kv = (c, opt = {}) => {
      const pk = pending[`${rid(r)}:${c}`], raw = pk ? pk.new : opt.raw != null ? opt.raw : r[c] == null ? '' : String(r[c]); if (!raw && !opt.always && !canEdit(c, r)) return null;   // 저장 중인 칸은 보낸 값으로
      const row = E('div', 'ov-kv' + (need.has(c) ? ' need' : '')); row.append(E('span', 'ov-k', opt.label || cname(c)));
      const val = E('span', 'ov-v' + (opt.cls ? ' ' + opt.cls : '')); const shown = (opt.fmt ? opt.fmt(raw) : fmt(c, raw)) || (need.has(c) ? '채울 칸' : '—');
      val.textContent = shown + (c === 'due' && raw && dueState(r) ? dday(raw) : '');
      if (opt.note) val.append(E('span', 'ov-note', opt.note));
      const editable = canEdit(c, r);
      if (raw && !editable) { val.classList.add('copy'); val.title = '눌러서 복사'; val.tabIndex = 0; val.setAttribute('role', 'button'); const cp = () => copyText(raw, cname(c) + ' 복사'); val.onclick = cp; val.onkeydown = (e) => { if (e.key === 'Enter') cp(); }; }
      if (raw && /^-|^약\s*-/.test(raw) && NUMC.includes(c)) val.classList.add('neg');
      row.append(val);
      for (const [t, href, cls] of (opt.links || []).filter(() => raw)) { const a = E('a', 'ov-link' + (cls ? ' ' + cls : ''), t); a.href = href(raw); if (/^https?:/.test(a.href)) { a.target = '_blank'; a.rel = 'noopener'; a.title = t + ' · 새 창'; a.append(I('external')); } row.append(a); }
      if (editable) {      // 2026-10-24 사장님 "원클릭만으로 수정": 값을 한 번 누르면 그 자리 입력칸 — 벗어나거나 Enter면 바로 저장(표와 같은 자동 저장 길), Esc는 그대로
        val.classList.add('ov-edv'); val.title = '눌러서 고치기 · 다른 곳을 누르면 저장돼요'; val.tabIndex = 0; val.setAttribute('role', 'button');
        const go = () => {
          const opts = dropOpts(r, c); let el;
          if (opts) { el = choice(r, c, raw); } else { el = inp(PH[c] || '', raw); el.autocomplete = 'off'; if (NUMC.includes(c)) el.inputMode = 'decimal'; }
          el.className = 'ov-in';
          let done = false;
          const finish = (save) => {
            if (done) return; done = true; editing = null;
            if (save && el.value.trim() !== raw) { if (stage(r, c, el.value.trim()) !== false) toast(`${cname(c)} 저장 중…`); }
            detail(true);
          };
          el.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); finish(true); } else if (e.key === 'Escape') { e.stopPropagation(); finish(false); } };
          el.onblur = () => finish(true);
          if (opts) el.onchange = () => finish(true);
          row.textContent = ''; row.classList.add('editing'); row.append(E('span', 'ov-k', opt.label || cname(c)), el);
          editing = { el, now: raw }; el.focus(); if (el.select) el.select();
          if (opts && el.showPicker) { try { el.showPicker(); } catch (e) { /* 목록을 못 펼치는 브라우저 — 한 번 더 누르면 열림 */ } }
        };
        val.onclick = go; val.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); go(); } };
        if (raw) { const cp = E('button', 'ov-ed'); cp.append(I('copy')); cp.type = 'button'; cp.title = '복사'; cp.setAttribute('aria-label', cname(c) + ' 복사'); cp.onclick = () => copyText(raw, cname(c) + ' 복사'); row.append(cp); }
      }
      return row;
    };
    const grid = E('div', 'ov-grid'); box.append(grid);
    const card = (title, items, wide, tool) => {
      const ks = items.filter(Boolean); if (!ks.length) return;
      const g = E('section', 'ov-card' + (wide ? ' wide' : '')); const h = E('h3', null, title); if (tool) h.append(tool); g.append(h, ...ks); grid.append(g);
    };
    const domain = (v) => /^https?:\/\//.test(v) ? v : /^[\w.-]+\.[a-z]{2,}(\/.*)?$/i.test(v) ? 'https://' + v : '';
    const track = ['조회', trackUrl];
    const digits = (v) => String(v).replace(/[^\d+]/g, '');
    if (!stock) {           // 받는 분 정보 한 번에 복사(배대지 신청서·문의에 붙여 넣기)
      const lines = [['수령인', r.receiver], ['연락처', r.tel], ['통관부호', r.pccc], ['우편번호', r.zip], ['주소', r.addr], ['배송메모', r.ship_memo]].filter(([, v]) => v);
      const cb = E('button', 'ov-hbtn', '받는 분 정보 복사'); cb.type = 'button'; cb.title = '수령인·연락처·통관부호·주소를 줄마다 나눠 복사해요';
      cb.onclick = () => copyText(lines.map(([k, v]) => `${k}: ${v}`).join('\n'), '받는 분 정보 복사');
      card('고객·배송지', [kv('receiver', { always: true }), kv('tel', { links: [['전화', (v) => 'tel:' + digits(v), 'tap'], ['문자', (v) => 'sms:' + digits(v), 'tap']] }),
        kv('pccc'), kv('zip'), kv('addr'), kv('ship_memo')], true, lines.length ? cb : null);
      card('주문', [kv('platform'), kv('order_no'), kv('ordered'), kv('due', { raw: dueOf(r), note: dueMoved(r) ? `처음 ${String(r.due).slice(5, 10).replace('-', '/')}에서 늘어남` : '' }), kv('qty'), kv('send_qty')]);
    }
    card('해외 구매', [kv('shop', { links: domain(String(r.shop || '')) ? [['열기', domain]] : [] }), kv('shop_price'), kv('shop_order'), kv('intl_carrier'), kv('intl_tracking', { links: [track] }), stock ? kv('send_qty') : null]);
    card('배대지·국내', [kv('ship_mode'), kv('fwd_center'), kv('fwd_request'), kv('kr_invoice', { links: [track] })]);
    if (!stock) card('금액', [kv('settle'), kv('cost'), kv('ship_cost'), kv('profit', { cls: 'big' }), kv('margin'), kv('point'), kv('tax_rate')]);
    card('메모', [kv('memo', { always: true }), kv('stock_note'), kv('problem')], true);
    // 같은 주문의 다른 줄(나눈 줄) — 플랫폼 기록을 한 번만 불러와 같이 씀
    const hp = r.key && !stock ? fetchJ('/api/db/history?key=' + encodeURIComponent(r.key)).catch((e) => ({ error: e.message })) : null;
    if (hp) {
      const same = E('div', 'ov-same'); same.hidden = true; grid.before(same);
      hp.then((j) => {
        const others = ((j && j.rows) || []).filter((x) => !(x.tab === r.tab && +x.row === +r.row));
        if (!others.length || sel !== r) return;
        same.hidden = false; same.append(E('span', 'muted small', `같은 주문 ${others.length + 1}줄`));
        for (const o of others) same.append(btn(`${o.tab} ${o.row}행${o.progress ? ' · ' + o.progress : ''}`, 'ghost', () => jumpTo(o, r)));
      });
    }
    // 접어 둔 것: 플랫폼 기록 · 조치 · 바꾼 기록 · 모든 칸
    const fold = (title, fill, open, eager) => { const d = E('details', 'ov-fold'); d.append(E('summary', null, title)); let done = false; const go = () => { if (!done) { done = true; fill(d); } }; d.ontoggle = () => { if (d.open) go(); }; if (open) d.open = true; if (open || eager) go(); box.append(d); };
    if (hp) fold('플랫폼 주문·처리 기록', (d) => historyBox(d, r, true, hp), true);
    fold('줄 관리', (d) => { const acts = E('div', 'dt-acts'); sheetActs(r, acts, out, true); d.append(acts); }, false, true);
    if (rowName(r)) fold('이 줄 바꾼 기록', (d) => auditList(d, { tab: r.tab, key: rowName(r), limit: 50 }));
    fold('모든 칸 보기', (d) => { const dl = E('dl', 'kv'); for (const [k, v] of Object.entries(r)) { if (v == null || v === '' || k.startsWith('_')) continue; dl.append(E('dt', null, cname(k))); const dd = E('dd'); dd.append(E('pre', null, fmt(k, v))); dl.append(dd); } d.append(dl); }, false, true);
    if (!keep) { box.scrollTop = 0; box.tabIndex = -1; box.focus({ preventScroll: true }); }   // ✕에 포커스를 주면 파란 테두리가 크게 떠서(10/24 감사) 서랍 자체에
  }
  // 같은 주문의 다른 줄로 — 지금 목록에 있으면 바로, 없으면 그 주문번호로 찾아서
  function jumpTo(o, r) {
    const hit = last.rows.find((x) => x.tab === o.tab && +x.row === +o.row);
    if (hit) return openRow(hit);
    cur.q = r.order_no || r.key; cur.preset = ''; cur.filters = []; cur.offset = 0; document.querySelector('.dt-q').value = cur.q;
    jump = { tab: o.tab, row: o.row }; toast('같은 주문의 다른 줄을 찾는 중…'); load();
  }
  document.addEventListener('keydown', (e) => {      // 자세히가 열려 있으면 [ ] 로 위·아래 줄
    if (!sel || !last || typing(e) || !pageOn() || (e.key !== '[' && e.key !== ']')) return;
    const i = last.rows.includes(sel) ? last.rows.indexOf(sel) : last.rows.findIndex((x) => isSheet() && rid(x) === rid(sel)), j = i + (e.key === ']' ? 1 : -1);
    if (j >= 0 && j < last.rows.length) { e.preventDefault(); openRow(last.rows[j]); }
  });

  // ── 바꾼 기록(grid_audit) · 되돌리기 · 지운 줄 되살리기 ──
  async function auditList(box, q) {
    const list = E('div', 'dt-audit-list'); box.append(list);
    const out = E('div', 'what'); out.hidden = true; out.setAttribute('role', 'status'); box.append(out);
    const draw = async () => {
      list.textContent = '불러오는 중…';
      let j; try { j = await fetchJ('/api/db/audit?' + new URLSearchParams(q).toString()); } catch (e) { list.textContent = '기록을 불러오지 못했어요. ' + errText(e); return; }
      list.textContent = '';
      if (j.error) { list.textContent = j.error; return; }
      if (!j.batches.length) { list.append(E('p', 'muted small', '아직 바꾼 기록이 없어요. 칸을 고치면 여기에 쌓여요.')); return; }
      for (const b of j.batches) {
        const g = E('div', 'dt-batch');
        const h = E('div', 'dt-batch-h');
        h.append(E('b', null, `${fmt('at', b.at)} · ${b.by} · ${opName(b.op)}`), E('span', 'muted small', ` ${b.items.length}건`));
        const can = b.items.some((x) => UNDO_OPS.includes(x.op));
        if (can) h.append(btn(b.items.length > 1 ? '이 묶음 되돌리기' : '되돌리기', 'weak', (bt) => undo({ batch: b.batch }, bt, out, `${opName(b.op)} ${b.items.length}건을 되돌릴까요?\n그사이 또 바뀐 칸은 그대로 둬요.`)));
        g.append(h);
        const ul = E('ul', 'dt-ev');
        for (const it of b.items.slice(0, 40)) {
          const li = E('li');
          const where = it.op === '일지실패' ? '' : `${it.tab} ${it.row ? it.row + '행 ' : ''}${it.col ? (COLNAME[it.col] || it.col) + ' ' : ''}`;
          li.append(document.createTextNode(it.op === '지우기' ? `${where}줄 지움: ${it.old}` : it.op === '되살리기' ? `${where}줄 되살림: ${it.new}`
            : it.op === '줄옮기기' ? `${it.tab} ${it.old}행을 ${it.new}행으로 옮김` : it.op === '줄복사' ? `${it.tab} ${it.old}행을 ${it.new}행에 복사 · 되돌리면 새 줄을 지워요`
            : `${where}'${it.old || '빈칸'}' → '${it.new || '빈칸'}'`));
          if (b.items.length > 1 && UNDO_OPS.includes(it.op)) { const u = btn(it.op === '지우기' ? '되살리기' : '이것만 되돌리기', 'ghost', (bt) => undo({ id: it.id }, bt, out)); li.append(' ', u); }
          ul.append(li);
        }
        if (b.items.length > 40) ul.append(E('li', 'muted', `… 외 ${b.items.length - 40}건`));
        g.append(ul); list.append(g);
      }
    };
    const undo = async (p, bt, o, ask) => {
      if (ask && !confirm(ask)) return;
      const j = await doAct(Object.assign({ kind: 'sheet_undo' }, p), bt, o);
      if (j && /회차가 시트를 쓰는 중/.test(j.msg || '')) return;
      if (j) draw();
    };
    draw();
    return draw;
  }
  async function deletedList(box) {
    const out = E('div', 'what'); out.hidden = true; out.setAttribute('role', 'status');
    const ul = E('ul', 'dt-ev'); box.append(ul, out);
    let j; try { j = await fetchJ('/api/db/deleted?limit=30'); } catch (e) { ul.append(E('li', 'muted', '지운 줄 목록을 불러오지 못했어요. ' + errText(e))); return; }
    if (!j.rows.length) ul.append(E('li', 'muted', '지운 줄 백업이 없어요'));
    for (const d of j.rows) {
      const li = E('li', null, `${fmt('at', d.at)} · ${d.by} · ${d.tab} ${d.row || ''}행 ${d.receiver || '재고'} · ${d.name || ''} ${d.option || ''} `);
      li.append(btn('되살리기', 'ghost', (bt) => doAct({ kind: 'sheet_undo', line: d.line, confirm: `${d.receiver || '재고 ' + (d.name || '')} 줄을 ${d.tab} 탭 맨 아래에 되살릴까요?` }, bt, out)));
      ul.append(li);
    }
  }
  function auditPanel() {
    const box = document.querySelector('.dt-audit'); if (!box) return;
    box.hidden = !box.hidden; box.textContent = ''; if (box.hidden) return;
    const hd = E('div', 'dt-fp-h'); hd.append(E('b', null, '바꾼 기록'), btn('닫기', 'ghost', () => { box.hidden = true; box.textContent = ''; }));
    box.append(hd,
      E('p', 'muted small', '묶음이나 한 칸씩 되돌려요. 그사이 또 바뀐 칸은 건너뛰어요.'));
    auditList(box, { limit: 100 });
    const dd = E('details', 'dt-all'); dd.append(E('summary', null, '지운 줄 백업 모두 보기'));
    let done = false; dd.ontoggle = () => { if (dd.open && !done) { done = true; deletedList(dd); } };
    box.append(dd);
  }

  // 줄 조치는 접어 두고 '언제 쓰는지' 한 줄만(10/23 사장님 "이것이 어떤 이유 때문에 존재하는지 모르겠어") — 누르면 펼침. 시트에서 하던 일(메모·색·나누기·옮기기)을 시트 없이 하는 곳
  const tool = (title, why, ...kids) => {
    const d = E('details', 'dt-form dt-tool'); const sm = E('summary');
    sm.append(E('b', null, title), E('span', 'muted small', why)); d.append(sm, ...kids); d.open = title === '문제 줄'; return d;
  };
  function sheetActs(r, acts, out, noEdit) {
    const ordered = r.key && !isStock(r);
    acts.append(tool('재고 줄 추가', '이 줄 상품 정보로 새 재고 줄을 넣어요', btn('이 줄로 재고 추가', 'primary', (b) => stockCopy(r, b))));
    // 칸 고치기(표에서 누르기 어려운 휴대폰용 — 같은 저장 길)
    const cols = (last.edit.editable || []).concat(isStock(r) ? last.edit.stock_only : r._copy ? ['name'] : []);
    const c = select(cols.map((x) => COLNAME[x] || x)), v = inp('새 값');
    const syncV = () => { const k = cols[c.selectedIndex]; v.value = r[k] == null ? '' : r[k]; }; c.onchange = syncV; syncV();
    if (!noEdit) acts.append(tool('칸 고치기', '표에서 누르기 어려울 때', field('칸', c), field('값', v), btn('저장', 'primary', (b) => {
      const k = cols[c.selectedIndex];
      doAct({ kind: 'sheet_edit', edits: [{ tab: r.tab, row: r.row, key: r.key, col: sheetCol(k), old: r[k] == null ? '' : String(r[k]), new: v.value.trim(), ident: ident(r) }] }, b, out);
    })));
    if (r.problem) acts.append(tool('문제 줄', '해결했으면 풀어 주세요', E('p', 'small', noE(r.problem)), btn('문제 풀기', 'weak', (b) => doAct({ kind: 'sheet_row', op: 'unproblem', tab: r.tab, row: r.row }, b, out))));
    else {
      const pc = select(['해외송장', '국내송장', '공홈주문번호', '공홈가', '구매처', '훗타운신청번호', '배송방식', '수령인', '메모']), why = inp('무엇이 문제인지, 근거와 함께'), todo = inp('누가 무엇을 하면 되는지');
      acts.append(tool('문제 표시', '빨간 줄로 표시하고 #할-일 카드를 올려요', field('칸', pc), field('문제', why), field('할 일', todo),
        btn('문제로 표시', 'weak', (b) => doAct({ kind: 'sheet_row', op: 'problem', tab: r.tab, row: r.row, key: rowName(r), col: pc.value, why: why.value.trim(), todo: todo.value.trim() }, b, out))));
    }
    // 칸 메모·줄 색(시트의 메모·배경색 대신 — barun.db grid_meta, 줄이 밀려도 그 줄을 따라감)
    const mcols = visCols().filter((x) => !['tab', 'row'].includes(x));
    const mc = select(mcols.map(cname)), mt = inp('비우면 메모를 지워요');
    const syncM = () => { const n = noteOf(r, mcols[mc.selectedIndex]); mt.value = n ? n.text : ''; }; mc.onchange = syncM; syncM();
    const metaPost = (b, kind, col, oldv, newv) => doAct({ kind: 'sheet_meta', tab: r.tab, row: r.row, key: isStock(r) ? '' : r.key, ident: ident(r), col, mkind: kind, old: oldv, new: newv }, b, out);
    acts.append(tool('칸 메모', '칸에 설명을 붙여요', field('칸', mc), field('메모', mt), btn('메모 남기기', 'weak', (b) => {
      const k = mcols[mc.selectedIndex], n = noteOf(r, k);
      metaPost(b, 'note', sheetCol(k), n ? n.text : '', mt.value.trim());
    })));
    const pal = last.colors || {};
    const cs = select(['색 없음', ...Object.keys(pal)]); const nowC = (r._meta || {}).ucolor || '';
    cs.value = Object.keys(pal).find((k) => pal[k] === nowC) || '색 없음';
    acts.append(tool('줄 색', '눈에 띄게 칠해요', E('p', 'muted small', (r._meta || {}).color ? '자동으로 칠한 색보다 위에 보여요.' : '자동 칠하기가 이 색을 지우지 않아요.'),
      field('색', cs), btn('색 바꾸기', 'weak', (b) => metaPost(b, 'ucolor', '', nowC, pal[cs.value] || ''))));
    if (!ordered) { stockActs(r, acts, out); return; }
    const tot = +(r.send_qty || r.qty || 0) || 2;
    const keep = inp('이 줄 수량', String(Math.max(1, tot - 1))), mv = inp('새 줄 수량', '1');
    acts.append(tool('줄 나누기', '두 상자로 나눠 보낼 때', E('p', 'muted small', '새 줄은 탭 맨 아래에 생기고, 송장·신청번호는 비워 둬요.'), field('이 줄 보낼수량', keep), field('새 줄 보낼수량', mv),
      btn('두 줄로 나누기', 'weak', (b) => doAct({ kind: 'sheet_row', op: 'split', tab: r.tab, row: r.row, key: r.key, keep: keep.value.trim(), move: mv.value.trim(),
        confirm: `${r.receiver} 주문을 ${keep.value}개와 ${mv.value}개, 두 줄로 나눌까요?` }, b, out))));
    const to = select(tabsOf().filter((t) => t !== r.tab));
    acts.append(tool('다른 탭으로 옮기기', '탭이 잘못 들어갔을 때', E('p', 'muted small', '다음부터 이 상품은 그 탭으로 들어가요.'), field('옮길 탭', to),
      btn('옮기기', 'weak', (b) => doAct({ kind: 'sheet_row', op: 'move', tab: r.tab, row: r.row, key: r.key, to: to.value, confirm: `${r.receiver} 줄을 ${r.tab} 탭에서 ${to.value} 탭으로 옮길까요?` }, b, out))));
    reorderTool(r, acts, out);
    acts.append(tool('줄 지우기', '잘못 들어온 줄', E('p', 'muted small', '지우면 자동으로 다시 들어오지 않아요. 같은 주문을 나눈 줄인지 먼저 확인해 주세요.'),
      btn('이 줄 지우기', 'danger', (b) => {
        const t = prompt(`지우려면 받는 분 이름을 똑같이 적어 주세요: ${r.receiver}`);
        if (t == null) return;
        if (t.trim() !== String(r.receiver || '').trim()) { out.hidden = false; out.textContent = '이름이 달라 지우지 않았어요'; return; }
        doAct({ kind: 'sheet_row', op: 'delete', tab: r.tab, row: r.row, key: r.key }, b, out);
      })));
  }

  // 표 줄 끝 🗑(2026-10-24 사장님 "원클릭만으로 삭제") — 서버 확인(줄 번호 + 상품명·공홈주문번호·수령인)·백업은 조치 칸 지우기와 같은 길
  async function rowDel(r, b, force) {
    const stock = isStock(r) || !r.key, name = r.name || r.shop_order || '재고';
    if (!stock && !force && !confirm(`${r.receiver || '받는 분 없음'} 주문 줄을 지울까요?\n${r.tab} ${r.row}행 · ${name}\n같은 주문을 나눈 줄인지 먼저 확인해 주세요. 지운 줄은 백업돼요.`)) return;
    if (b) b.disabled = true;
    const payload = { kind: 'sheet_row', op: 'delete', tab: r.tab, row: r.row, key: stock ? '' : r.key, ident: ident(r) };
    if (force) payload.force = true;
    let j; try { j = await post(payload); } catch (e) { j = { ok: false, msg: errText(e) }; }
    if (b) b.disabled = false;
    const m = String(j.msg || j.error || '');
    if (!j.ok) {
      if (/회차가 시트를 쓰는 중/.test(m) && confirm(m + '\n\n그래도 지울까요?')) { rowDel(r, b, true); return; }
      toast(m.split('\n')[0].slice(0, 120), true); return;
    }
    if (sel && rid(sel) === rid(r)) { sel = null; detail(); }
    load(); loadTables();
    let line = 0;          // 방금 지운 줄 백업 번호 → 되살리기 버튼
    try { const d = await fetchJ('/api/db/deleted?limit=5'); const x = (d.rows || []).find((y) => y.tab === r.tab && String(y.row) === String(r.row) && (y.name || '') === (r.name || '')); if (x) line = x.line; } catch (e) { /* 버튼 없이 */ }
    undoToast(`지웠어요 · ${r.tab} ${r.row}행 ${stock ? '재고 ' + name : r.receiver || ''}`.trim(), line ? () => doAct({ kind: 'sheet_undo', line }, null, null) : null);
  }
  function undoToast(msg, fn) {
    toast(msg, false, fn ? 8000 : 2400);
    const t = $('dt-toast'); if (!t || !fn) return;
    const u = E('button', 'dt-undo', '되살리기'); u.type = 'button'; u.title = '탭 맨 아래에 되살리기';
    u.onclick = () => { t.classList.remove('show'); fn(); };
    t.append(' ', u);
  }

  // 같은 탭 안 줄 순서(2026-10-30 사장님 "일본 17행을 맨 아래에 넣고 싶어, 내가 하는 방법") — 맨 아래·맨 위·고른 줄 바로 아래.
  //   서버가 옮길 줄과 기준 줄을 key(재고 줄은 상품명·공홈주문번호·수령인)로 다시 확인, 칸 값은 그대로 · 바꾼 기록에서 되돌리기
  function reorderTool(r, acts, out) {
    const others = ((last && last.rows) || []).filter((x) => x.tab === r.tab && +x.row !== +r.row).sort((a, b) => a.row - b.row);
    const label = (x) => `${x.row}행 ${(isStock(x) || !x.key ? '재고 ' + (x.name || x.shop_order || '') : x.receiver || '')}`.trim().slice(0, 40) + ' 아래로';
    const dest = select(['맨 아래로', '맨 위로', ...others.map(label)]);
    const who = isStock(r) || !r.key ? `재고 '${r.name || r.shop_order || ''}'` : r.receiver || '';
    acts.append(tool('같은 탭에서 옮기기', '줄 순서 바꾸기', E('p', 'muted small', '칸 값은 그대로 두고, 사이 줄은 한 칸씩 당겨지거나 밀려요. 바꾼 기록에서 되돌릴 수 있어요.'), field('옮길 자리', dest),
      btn('옮기기', 'weak', (b) => {
        const i = dest.selectedIndex, a = i >= 2 ? others[i - 2] : null;
        const p = { kind: 'sheet_row', op: 'reorder', tab: r.tab, row: r.row, key: isStock(r) ? '' : r.key, ident: ident(r), after: i === 1 ? 1 : a ? a.row : '',
          confirm: `${r.tab} ${r.row}행 ${who} 줄을 ${dest.value.replace(/ 아래로$/, ' 바로 아래로').replace(/로$/, '')}로 옮길까요?` };
        if (a) { if (isStock(a) || !a.key) p.after_ident = ident(a); else p.after_key = a.key; }
        doAct(p, b, out);
      })));
  }
  function stockActs(r, acts, out) {     // 재고 줄(key 없음): 옮기기·지우기 — 줄 번호 + 상품명·공홈주문번호·수령인이 화면과 같을 때만
    const name = r.name || r.shop_order || '재고';
    const to = select(tabsOf().filter((t) => t !== r.tab));
    acts.append(tool('다른 탭으로 옮기기', '재고를 다른 탭으로', E('p', 'muted small', '옮길 탭 맨 아래에 들어가요.'), field('옮길 탭', to),
      btn('옮기기', 'weak', (b) => doAct({ kind: 'sheet_row', op: 'move', tab: r.tab, row: r.row, key: '', ident: ident(r), to: to.value, confirm: `재고 '${name}' 줄을 ${r.tab} 탭에서 ${to.value} 탭으로 옮길까요?` }, b, out))));
    reorderTool(r, acts, out);
    acts.append(tool('줄 지우기', '다 쓴 재고나 잘못 넣은 줄', E('p', 'muted small', '지운 줄은 백업돼요. 아직 남은 재고인지 먼저 확인해 주세요.'),
      btn('이 재고 줄 지우기', 'danger', (b) => doAct({ kind: 'sheet_row', op: 'delete', tab: r.tab, row: r.row, key: '', ident: ident(r), confirm: `재고 '${name}'(${r.tab} ${r.row}행) 줄을 지울까요?` }, b, out))));
  }

  // 플랫폼 상태 코드를 사람 말로(10/24 감사: 'CANCELED · 클레임 CANCEL'·'RETURNS_COMPLETED'가 그대로 보임)
  const CODE_COLS = ['status', 'claim', 'claim_status', 'platform', 'type', 'courier', 'old', 'new'];   // courier = 플랫폼 택배사 코드(HANJIN → 한진택배)
  const ST_KO = { coupang: '쿠팡', naver: '네이버', CANCELED_BY_NOPAYMENT: '미입금 취소', PURCHASE_DECIDE: '구매확정', PAYED: '결제완료', ACCEPT: '결제완료', INSTRUCT: '상품준비중', PLACE: '발주확인', DEPARTURE: '출고', DELIVERING: '배송중', DELIVERED: '배송완료',
    FINAL_DELIVERY: '배송완료', NONE_TRACKING: '송장 없이 배송', PURCHASE_DECIDED: '구매확정', CANCELED: '취소됨', CANCEL: '취소', CANCEL_REQUEST: '취소요청',
    RETURN: '반품', RETURNED: '반품됨', RETURNS_COMPLETED: '반품완료', RETURN_REQUEST: '반품요청', EXCHANGE: '교환', EXCHANGE_REQUEST: '교환요청', DISPATCHED: '발송',
    CANCEL_DONE: '취소완료', CANCEL_REJECT: '취소거부', RETURN_DONE: '반품완료', RETURN_REJECT: '반품거부', EXCHANGE_DONE: '교환완료', EXCHANGE_REJECT: '교환거부',
    ADMIN_CANCEL: '직권취소', ADMIN_CANCEL_DONE: '직권취소', COLLECT_DONE: '수거완료', PURCHASE_DECISION_REQUEST: '구매확정 요청',
    SALE: '판매 중', SUSPENSION: '판매중지', OUTOFSTOCK: '품절', PROHIBITION: '판매금지', PAYMENT_WAITING: '입금 대기', EXCHANGED: '교환됨' };
  // 화면 말은 공용 koLabel(index.html) 먼저 — 그 표에 없는 것(판매 상태 등)만 여기 표로(2026-11-12)
  const ko = (t) => { const v = String(t == null ? '' : t), s = window.koLabel ? window.koLabel(v) : v; return ST_KO[s] || s.replace(/\b[A-Z][A-Z_]{3,}\b/g, (m) => ST_KO[m] || m); };
  // 바꾼 기록의 일 이름(서버 op 이름 → 화면 말 — 되돌리기 판단은 원래 이름으로)
  const OP_KO = { 칸: '칸 고침', 일괄: '여러 칸 고침', 붙여넣기: '붙여넣기', 채우기: '아래로 채우기', 되돌리기: '되돌리기', 설정: '설정', 메모: '칸 메모', 색: '줄 색', 지우기: '줄 지움', 되살리기: '줄 되살림',
    줄옮기기: '줄 순서 옮김', 줄복사: '줄 복사', 옮기기: '탭 옮김', 줄나누기: '줄 나눔', 문제해제: '문제 풀기', 재고아래로: '재고 아래로', 아래로: '아래로 옮김', 나눠다시보냄: '나눠 다시 보냄', 재고풀기: '재고 풀기', 탭이름: '탭 이름', 일지실패: '일지 못 남김' };
  const opName = (op) => OP_KO[op] || op;
  async function historyBox(box, r, bare, pre) {
    const h = E('div', 'dt-hist'); if (!bare) h.append(E('div', 'od-t', '이 주문 기록')); box.append(h);
    try {
      const j = await (pre || fetchJ('/api/db/history?key=' + encodeURIComponent(r.key)));
      if (j.error) throw new Error(j.error);
      const o = j.order, l = j.ledger;
      const p = E('p', 'small'); p.style.whiteSpace = 'pre-wrap';
      p.textContent = [o ? `${o.platform === 'naver' ? '네이버' : '쿠팡'} · ${ko(o.status)}${o.claim_status ? ' · 클레임 ' + ko(o.claim_status) : ''} · 결제 ${o.paid ? won(o.paid) : '-'} · 송장 ${o.invoice || '없음'}` : '플랫폼 주문 기록 없음',
        l ? `처리 방식 ${l.handling}${l.memo ? ' · ' + l.memo : ''}` : '', j.rows.length > 1 ? `시트 ${j.rows.length}줄: ` + j.rows.map((x) => `${x.tab} ${x.row}행`).join(', ') : ''].filter(Boolean).join('\n');
      h.append(p);
      const ul = E('ul', 'dt-ev');
      for (const e of j.events.slice(0, 30)) ul.append(E('li', null, `${fmt('at', e.at)} · ${e.src} · ${COLNAME[e.field] || e.field}: ${ko(e.old) || '빈칸'} → ${ko(e.new) || '빈칸'}`));
      if (!j.events.length) ul.append(E('li', 'muted', '바뀐 기록이 아직 없어요'));
      h.append(ul);
    } catch (e) { h.append(E('p', 'muted small', '기록을 불러오지 못했어요. ' + errText(e))); }
  }

  const typing = (e) => !!(e.target && e.target.closest && e.target.closest('input,select,textarea'));
  function pageOn() { const p = $('p-data'); return !!p && !p.hidden; }   // 2026-11-06: 주문 장부 화면이 보일 때만 단축키
  document.addEventListener('keydown', (e) => {      // Esc = 위에 열린 서랍부터 닫기(필터·정렬 → 바꾼 기록 → 줄 자세히)
    if (e.key !== 'Escape' || typing(e) || !pageOn() || document.querySelector('dialog[open]')) return;
    const fp = $('dt-fpanel'), au = document.querySelector('.dt-audit');
    if (fp && !fp.hidden) { fp.hidden = true; panel(); } else if (au && !au.hidden) { au.hidden = true; au.textContent = ''; } else if (sel) closeDetail();
  });
  // ⌥1~7 = 고른 줄 색 칠하기(같은 키 다시 = 풀기) · ⌥0 = 모두 풀기(2026-11-09 사장님 "줄색으로 가는 경로가 너무 길어 … 단축키가 제일 좋을 것 같아").
  //   칠한 뒤 표를 다시 그려 칸에서 초점이 빠져도 이어서 누르게 문서에서 받음 · e.code(맥 ⌥는 글자가 바뀌어 e.key로는 못 받음)
  //   표 칸을 한 번 눌러 입력칸이 열려 있어도 받음 — 입력칸을 닫고(다른 칸을 누른 것과 같음) 그 줄을 칠함(2026-11-09 사장님 "안돼": 고칠 수 있는 칸은 누르면 바로 입력칸이라 무시되던 것)
  document.addEventListener('keydown', (e) => {
    const gridIn = !!(e.target && e.target.classList && e.target.classList.contains('cell-in') && e.target.closest('table.dt'));
    if (!e.altKey || e.metaKey || e.ctrlKey || !/^Digit[0-7]$/.test(e.code) || (typing(e) && !gridIn) || !pageOn() || !isSheet() || !last) return;
    if (gridIn) { e.preventDefault(); e.target.blur(); }
    const rows = cell ? selRows() : last.rows.filter((x) => picked.has(rid(x))), pal = Object.values(last.colors || {}), n = +e.code.slice(5);
    if (!rows.length || (n && !pal[n - 1])) return;
    e.preventDefault(); colorRows(rows, n ? pal[n - 1] : '');
  });
  // 닫기·새로고침: 고치던 칸까지 바로 보내고(keepalive), 회차 때문에 못 보낸 칸이나 인터넷 오류로 남은 칸이 있을 때만 붙잡음
  window.addEventListener('beforeunload', (e) => { flushNow(); if (Object.keys(pending).length && ['wait', 'net'].includes(sv.k)) { e.preventDefault(); e.returnValue = ''; } });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushNow(); });   // 휴대폰에서 다른 앱으로
  window.barunData = () => { build(); readHash(); loadTables(); load(); };     // 주소에 보기 상태(#data?…)가 있으면 그대로
  const pd = document.getElementById('p-data');      // 주소가 #data로 열렸으면 이 파일이 늦게 읽혀도 바로 그림
  if (pd && !pd.hidden) window.barunData();
})();
