// 결제 화면 — 카드 목록·적립 혜택·구매처별 카드·AI가 쓴 현황·추천 카드(2026-11-06 사장님: "현황판에 결제 섹션… 각 카드별 AI가 사용한 현황…
// 적립 혜택(얼마 이상 얼마까지 몇%)… 어떤 카드로 결제할지 선택… 구매처별로도 카드를 지정").
// 읽기: GET /api/pay(barun/payment_cards.snapshot) · 바꾸기: POST /api/action {action:'pay', op, …}. 카드번호는 받지 않는다 — 끝 4자리만.
// 자리: index.html에 미리 있는 화면(#p-pay)을 채운다(보임·숨김은 'barun:page' 이벤트).
// 2026-11-14: 카드·적립 혜택·구매처 결제수단 편집은 dashboard/payedit.js 한 부품(설정 > 결제·비용과 같이 씀) — 여기는 숫자·미리 보기·최근 결제.
// 2026-11-12 리뉴얼: 화면 글 해요체, 카드 추가·적립 혜택은 이름 붙은 칸, 구매처 이름은 window.koLabel, 결제 상태는 한국어 배지, 휴대폰에서 최근 결제는 카드 모양.
(() => {
  const $ = (id) => document.getElementById(id);
  const E = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const won = (x) => `${Math.round(Number(x) || 0).toLocaleString('ko-KR')}원`;
  const say = (t) => { if (window.toast) window.toast(t); };
  const host = (s) => String(s || '').trim().replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/\/.*$/, '');
  // 구매처 이름: 'prohealth.com' → koLabel('prohealth') = 프로헬스. 모르는 곳은 도메인 그대로
  const shopName = (s) => { const h = host(s); const base = h.replace(/\.(co\.kr|co\.uk|com|net|de|fr|it|eu|jp|kr)$/i, ''); const ko = window.koLabel ? window.koLabel(base) : base; return ko && ko !== base ? ko : h; };
  const PST = { paid: ['결제됨', 'ok'], ready: ['확인 중', 'run'], blocked: ['멈춤', 'bad'], failed: ['실패', 'bad'] };   // 결제 관문 상태(pricing/paygate)
  const when = (at) => String(at || '').slice(5, 16).replace('T', ' ').replace('-', '/');
  let D = null, timer = 0, busy = false;

  function install() {
    const sec = $('p-pay'); if (!sec || sec.dataset.ready) return !!sec; sec.dataset.ready = '1';
    const css = E('style'); css.textContent = `
      #p-pay .card { scroll-margin-top: calc(var(--bar-h) + 12px); }
      #p-pay div.stat { cursor: default; }
      @media (hover: hover) { #p-pay div.stat:hover { transform: none; background-color: var(--fill2); box-shadow: inset 0 0 0 1px var(--line); } }
      @media (hover: hover) and (prefers-color-scheme: dark) { #p-pay div.stat:hover { box-shadow: none; } }
      .py-budget { display:grid; gap:10px; padding:14px 0; border-top:1px solid var(--line); }
      .py-budget progress { width:100%; height:8px; accent-color:var(--blue); }
      #py-limits .py-f { flex:1 1 115px; }
      #py-clobe textarea { box-sizing:border-box; border:1px solid var(--line); border-radius:var(--r-sm); width:100%; padding:10px; font:inherit; color:var(--ink); background:var(--card); margin:8px 0; }
      .py-budget summary, #py-clobe summary { cursor:pointer; font-weight:600; }
      #py-preview { white-space:pre-line; }
      .py-cta { margin-top: 4px; } #py-stats[hidden], #py-cta[hidden] { display: none; }
      .py-f { display: grid; gap: 4px; font-size: 12.5px; font-weight: 600; color: var(--sub); min-width: 0; }
      .py-f input, .py-f select, .py-sel { box-sizing: border-box; font: inherit; font-size: 14px; font-weight: 400; min-height: 34px; padding: 0 12px; border-radius: var(--r-sm);
        border: 1px solid var(--line); background-color: var(--card); color: var(--ink); min-width: 0; width: 100%; }
      .py-f input:hover, .py-f select:hover, .py-sel:hover { border-color: var(--axis); }
      .py-inline { display: flex; gap: 12px; align-items: end; flex-wrap: wrap; } .py-inline .py-f { flex: 0 1 140px; } .py-inline .py-f.grow { flex: 1 1 180px; }
      .py-inline + .py-inline, .py-shops + .py-inline { margin-top: 12px; }
      .py-cols { display: grid; grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr); gap: 14px; align-items: start; }
      .py-pick { margin-top: 12px; font-size: 14px; } .py-pick:empty { display: none; }
      .py-pick .py-box { padding: 12px 16px; border-radius: var(--r-sm); background: var(--fill2); }
      .py-pick-top { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; } .py-pick-top b { font-size: 15px; }
      .py-others { margin: 8px 0 0; padding: 8px 0 0; list-style: none; border-top: 1px solid var(--line); font-size: 13px; color: var(--sub); display: grid; gap: 4px; }
      .py-tbl-wrap { overflow-x: auto; }
      .py-tbl { width: 100%; border-collapse: collapse; font-size: 13.5px; }
      .py-tbl th, .py-tbl td { padding: 8px 16px 8px 0; border-top: 1px solid var(--line); text-align: left; vertical-align: middle; }
      .py-tbl th:last-child, .py-tbl td:last-child { padding-right: 0; }
      .py-tbl thead th { border-top: 0; padding-top: 0; color: var(--muted); font-weight: 600; font-size: 12.5px; white-space: nowrap; }
      .py-tbl .r { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
      .py-tbl .py-when { white-space: nowrap; font-variant-numeric: tabular-nums; color: var(--sub); } .py-tbl td.py-shop { font-weight: 600; }
      .py-tbl .dash { color: var(--muted); }
      .py-tbl td.py-what { color: var(--sub); font-size: 13px; min-width: 200px; overflow-wrap: anywhere; } .py-tbl td.py-what small { display: block; color: var(--muted); font-size: 12px; margin-top: 2px; }
      @media (max-width: 1100px) { .py-cols { grid-template-columns: minmax(0, 1fr); } }
      @media (max-width: 640px) {
        .py-tbl thead { display: none; }
        .py-tbl, .py-tbl tbody { display: block; }
        .py-tbl tr { display: grid; grid-template-columns: minmax(0, 1fr) auto; grid-template-areas: "shop amt" "what what" "when st" "card rw"; gap: 4px 12px; padding: 12px 0; border-top: 1px solid var(--line); }
        .py-tbl tbody tr:first-child { border-top: 0; padding-top: 0; }
        .py-tbl td { padding: 0; border: 0; min-width: 0; }
        .py-tbl td.py-what { grid-area: what; min-width: 0; font-size: 12.5px; }
        .py-tbl td.py-shop { grid-area: shop; overflow-wrap: anywhere; } .py-tbl td.py-amt { grid-area: amt; font-weight: 700; }
        .py-tbl td.py-when { grid-area: when; font-size: 12.5px; } .py-tbl td.py-st { grid-area: st; text-align: right; }
        .py-tbl td.py-cd { grid-area: card; font-size: 12.5px; color: var(--sub); overflow-wrap: anywhere; } .py-tbl td.py-rw { grid-area: rw; font-size: 12.5px; }
        .py-tbl td.py-rw::before { content: '적립 '; color: var(--muted); } .py-tbl td.py-rw.dash { display: none; }
      }
      @media (max-width: 600px) { .py-f input, .py-f select, .py-sel { font-size: 16px; } }`;
    document.head.append(css);
    sec.innerHTML = `
      <div class="card hero"><h2 id="py-title">불러오는 중</h2><p class="lead" id="py-lead"></p><div class="stats" id="py-stats"></div><div class="py-cta" id="py-cta" hidden></div></div>
      <div class="card" id="py-budget"><div class="card-h"><h2>카드별 월 한도</h2></div>
        <p class="py-m">자동 구매 예산은 이번 달 장부에서 계산해요. 다른 곳에서 쓴 금액까지 관리하려면 카드 전체 누계를 선택하세요.</p>
        <p id="py-german" class="py-m"></p><div id="py-limits"></div><p role="status" id="py-budget-msg"></p>
        <details id="py-clobe"><summary>클로브AI로 사용액 대조하기</summary>
        <p class="py-m">클로브AI는 선택 사항이에요. 연결한 앱에 아래 질문을 보내고 카드별 합계를 확인해 반영하세요. 이후 자동 결제액은 장부에서 더해요.</p>
        <div class="py-inline"><button type="button" class="btn sm" id="py-auth">서버의 연결 상태 확인</button>
          <span id="py-auth-state" role="status"></span></div>
        <p class="py-m">서버에서 처음 연결할 때는 터미널에서 아래 명령을 실행하세요. 로그인 후 같은 명령의 마지막 단어를 ‘조회’로 바꾸면 돼요.</p>
        <code id="py-clobe-cmd" style="overflow-wrap:anywhere"></code>
        <textarea id="py-prompt" aria-label="클로브AI에 보낼 질문" readonly rows="4"></textarea>
        <button type="button" class="btn sm" id="py-copy">질문 복사</button>
        <textarea id="py-totals" aria-label="카드별 누계" maxlength="6000" rows="3" placeholder="카드코드,원화 누계,기준시각(한국 시간)"></textarea>
        <div class="py-inline"><button type="button" class="btn sm" id="py-review">합계 확인</button>
        <button type="button" class="btn sm primary" id="py-import" disabled>사용액 반영</button></div>
        <p id="py-preview" role="status"></p></details></div>
      <div class="card" id="py-add"><div class="card-h"><h2>결제 수단</h2><span class="desc">카드와 구매처마다 쓸 카드예요. 설정 > 결제·비용에서도 같은 것을 고쳐요.</span></div><div id="py-edit"></div></div>
      <div class="card"><div class="card-h"><h2>결제 카드 미리 보기</h2><span class="desc">구매처와 금액을 넣으면 AI가 고를 카드를 보여 줘요.</span></div>
          <div class="py-inline"><label class="py-f grow">구매처<input id="py-q-shop" list="py-shop-list" placeholder="예: prohealth.com" autocomplete="off"></label>
            <label class="py-f">금액(원)<input id="py-q-krw" placeholder="예: 120000" inputmode="numeric" autocomplete="off"></label>
            <button class="btn sm primary" type="button" id="py-q-b">카드 보기</button></div>
          <datalist id="py-shop-list"></datalist>
          <div class="py-pick" id="py-q-out" aria-live="polite"></div></div>
      <div class="card"><div class="card-h"><h2 id="py-recent-h">최근 AI 결제</h2><span class="desc">상품·주문번호·사용 카드 · 디스코드 #자동-결제에도 기록돼요.</span></div><div id="py-recent"></div></div>`;
    if (window.barunPayEdit) window.barunPayEdit.mount($('py-edit'));
    document.addEventListener('barun:pay', () => { if (!$('p-pay').hidden) load(); });   // 편집 부품에서 바꾸면 숫자도 다시
    wireClobe();
    $('py-q-b').onclick = pickNow;
    for (const id of ['py-q-shop', 'py-q-krw']) $(id).addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); pickNow(); } });
    document.addEventListener('barun:page', (e) => { if (e.detail === 'pay') { load(); start(); } else stop(); });
    if (!sec.hidden) start();
    return true;
  }

  const start = () => { stop(); load(); timer = setInterval(() => { if (!document.hidden && !$('p-pay').hidden) load(); }, 60000); };
  const stop = () => { if (timer) clearInterval(timer); timer = 0; };
  const stat = (k, v, d, cls) => { const s = E('div', 'stat' + (cls ? ' ' + cls : '')); s.append(E('div', 'k', k), E('div', 'v', v), E('div', 'd', d || '')); return s; };

  function renderBudgets(d) {
    const panel = $('py-limits');
    if (panel.contains?.(document.activeElement) || panel.dataset.dirty) return;
    panel.innerHTML = '';
    const input = (label, v) => {
      const el = E('input'); el.value = v ?? ''; el.inputMode = 'numeric'; el.autocomplete = 'off';
      el.oninput = () => { panel.dataset.dirty = '1'; };
      const wrap = E('label', 'py-f', label); wrap.append(el);
      return [wrap, el];
    };
    const submit = async (btn, op, fields) => {
      btn.disabled = true;
      try {
        const reply = await window.barunFetch('/api/action', {method:'POST', headers:{'Content-Type':'application/json'},
          body: JSON.stringify({action:'pay', op, month:d.month, ...fields})});
        const result = await reply.json();
        if (result.ok) {
          delete panel.dataset.dirty;
          btn.blur?.(); await load();
        }
        $('py-budget-msg').textContent = result.msg;
      } catch { $('py-budget-msg').textContent = '저장 여부를 확인하지 못했어요. 새로고침해서 확인해 주세요.'; }
      finally { btn.disabled = false; }
    };
    const number = (v) => /^\d{1,11}$/.test(v.trim()) ? Number(v) : null;
    for (const c of d.cards) {
      const b = c.budget || {};
      const row = E('div','py-budget');
      const bar = E('div','py-pick-top');
      bar.append(E('b','', c.name), E('span','py-m',c.id),
        E('span', 'badge ' + (b.left ? 'ok' : 'warn'), !c.active ? '사용 중지' : !b.ceiling ? '한도 미설정' :
          b.unknown_amount ? '결제 금액 확인 필요' : b.left == null ? '사용액 갱신 필요' : '남은 한도 ' + won(b.left)));
      row.append(bar);
      const details = ['이번 달 자동 결제 ' + won(b.ledger ?? c.month.krw), '결과 대기 ' + won(b.pending)];
      if (b.goal) details.push('목표까지 ' + won(Math.max(0, b.goal - b.used)));
      row.append(E('div', 'py-m', details.join(' · ')));
      if (b.unassigned_count) {
        row.append(E('div', 'py-m', '카드 미확인 ' + b.unassigned_count + '건 · ' +
          (b.unknown_amount ? '결제 금액을 확인할 때까지 구매를 보류해요.' :
          won(b.unassigned) + '은 사용 실적에 넣지 않고 각 카드의 남은 예산에서 빼요.')));
      }
      if (b.ceiling && b.left != null) {
        const progress = E('progress'); progress.max = b.ceiling; progress.value = b.ceiling - b.left;
        progress.setAttribute('aria-label', c.name + ' 월 한도 사용률'); row.append(progress);
      }
      if (b.as_of) row.append(E('div','py-m', b.source + ' · ' + b.as_of.replace('T',' ') + ' 기준 ' + won(b.spent) +
        ' · 집계 후 결제 ' + won(b.later) + (b.fresh ? '' : ' · 24시간 경과')));
      const controls = E('div','py-inline');
      const mode = E('label', 'py-f grow', '한도 기준');
      const which = E('select');
      for (const [value, label] of [['ledger','자동 구매 예산'],['verified','카드 전체 누계']]) {
        const option = E('option', '', label); option.value = value; which.append(option);
      }
      which.value = b.basis || (b.ceiling ? 'verified' : 'ledger');
      const hint = E('div','py-m');
      const show = () => { hint.textContent = which.value === 'ledger' ?
        '자동 구매에 배정할 금액을 정하세요. 직접 입력하거나 클로브AI로 확인한 누계가 있으면 함께 반영해요.' :
        '24시간 이내에 확인한 카드 전체 누계가 필요해요. 직접 입력하거나 클로브AI로 가져올 수 있어요.'; };
      which.onchange = () => { panel.dataset.dirty = '1'; show(); };
      show(); mode.append(which);
      const [l, limit] = input('매월 한도(원)', b.ceiling);
      const [g, goal] = input('목표(선택)', b.goal || '');
      const save = E('button','btn sm','한도 저장'); save.type = 'button';
      save.onclick = () => submit(save, 'budget', {card:c.id, basis:which.value, ceiling:number(limit.value), goal:number(goal.value || '0')});
      const [u, used] = input('현재 월 누계(원)', '');
      const update = E('button','btn sm','사용액 갱신'); update.type='button';
      update.onclick = () => submit(update, 'monthly', {rows:[{card:c.id, spent:number(used.value), as_of:'now'}]});
      controls.append(mode,l,g,save); row.append(controls,hint);
      const manual = E('details');
      manual.append(E('summary', '', '다른 사용액까지 포함한 이번 달 누계 입력'));
      const amend = E('div','py-inline'); amend.append(u,update);
      manual.append(E('p','py-m','이번 달 자동 결제를 포함한 전체 금액을 입력하세요.'), amend);
      row.append(manual); panel.append(row);
    }
    $('py-prompt').value = d.clobe_prompt || '';
    $('py-clobe-cmd').textContent = d.clobe_command || '';
    $('py-german').textContent = Object.entries(d.german || {}).map(([site,on]) =>
      (site.includes('haribo') ? '하리보' : '아포디스카운터') + (on ? ' · 자동 결제 설정 켜짐' : ' · 장바구니까지')).join('   /   ');
  }

  function wireClobe() {
    $('py-auth').onclick = async () => {
      const out = $('py-auth-state');
      out.textContent = '확인 중';
      try {
        const response = await window.barunFetch('/api/action',{method:'POST',headers:{'Content-Type':'application/json'},
          body:JSON.stringify({action:'pay', op:'clobe_status'})});
        out.textContent = (await response.json()).msg;
      } catch { out.textContent = '연결 상태를 확인하지 못했어요.'; }
    };
    $('py-copy').onclick = async () => {
      const el = $('py-prompt');
      try { await navigator.clipboard.writeText(el.value); $('py-budget-msg').textContent = '질문을 복사했어요.'; }
      catch { el.focus(); el.select(); $('py-budget-msg').textContent = '선택한 질문을 복사해 주세요.'; }
    };
    const field = $('py-totals'), btn = $('py-import'), box = $('py-preview');
    let batch;
    field.oninput = () => { batch = null; btn.disabled = true; box.textContent = ''; };
    $('py-review').onclick = () => {
      field.oninput();
      const ids = new Set(), rows = [], lines = [];
      for (const line of field.value.trim().split(/\r?\n/)) {
        const match = /^([A-Za-z0-9_-]{1,20}),(\d{1,11}),(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d)$/.exec(line.trim());
        const c = match && D.cards.find(x => x.id === match[1]);
        if (!c || ids.has(c.id)) { box.textContent = '카드 코드와 형식을 확인해 주세요. 카드별로 한 줄만 받아요.'; return; }
        ids.add(c.id);
        rows.push({card:c.id, spent:Number(match[2]), as_of:match[3]});
        lines.push(c.name + ' · ' + won(match[2]) + ' · ' + match[3].replace('T',' '));
      }
      box.textContent = lines.join('\n'); batch = {rows, month:D.month}; btn.disabled = false;
    };
    btn.onclick = async () => {
      if (!batch || batch.month !== D.month) return;
      btn.disabled = true;
      try {
        const response = await window.barunFetch('/api/action',{method:'POST',headers:{'Content-Type':'application/json'},
          body:JSON.stringify({action:'pay', op:'clobe', ...batch})});
        const r = await response.json();
        if (r.ok) { field.value=''; field.oninput(); await load(); }
        box.textContent = r.msg;
      } catch { box.textContent='저장 여부를 확인하지 못했어요. 새로고침해서 확인해 주세요.'; }
    };
  }

  async function pickNow() {
    const out = $('py-q-out'); out.textContent = '고르는 중…';
    try {
      const r = await window.barunFetch('/api/action', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'pay', op: 'pick', shop: $('py-q-shop').value, krw: Number(String($('py-q-krw').value).replace(/[^\d]/g, '')) || 0 }) });
      const j = await r.json();
      if (!j.ok) { out.textContent = j.msg; return; }
      let p; try { p = JSON.parse(j.msg); } catch (e) { out.textContent = j.msg; return; }
      out.innerHTML = '';
      const box = E('div', 'py-box'); const top = E('div', 'py-pick-top');
      top.append(E('b', '', p.name), E('span', 'badge run', `끝 ${p.last4}`)); box.append(top);
      if (p.left != null) box.append(E('div', 'py-m', '결제 후 남은 한도 ' + won(p.left - Number($('py-q-krw').value.replace(/[^0-9]/g,'')))));
      if (p.why) box.append(E('div', 'py-m', p.why));
      box.append(E('div', 'py-m', `예상 적립 ${won(p.reward)} · 해외 수수료 ${won(p.fee)}`));
      if ((p.others || []).length) {
        const ul = E('ul', 'py-others');
        for (const o of p.others) ul.append(E('li', '', `${o.name}(끝 ${o.last4}) · 적립 ${won(o.reward)} · 수수료 ${won(o.fee)}`));
        box.append(ul);
      }
      out.append(box);
    } catch (e) { out.textContent = e.message === '로그인 필요' ? '' : '카드를 고르지 못했어요. 다시 눌러 주세요.'; }
  }

  function render(d) {
    D = d;
    $('py-budget').hidden = !d.cards.length;
    renderBudgets(d);
    const tot = d.cards.reduce((a, c) => ({ n: a.n + c.month.n, krw: a.krw + c.month.krw, rw: a.rw + c.month.reward }), { n: 0, krw: 0, rw: 0 });
    const on = d.cards.filter((c) => c.active).length;
    const st = $('py-stats'); st.innerHTML = '';
    const cta = $('py-cta'); cta.innerHTML = '';
    if (d.cards.length) {
      $('py-title').textContent = `${+d.month.slice(5)}월 AI 카드 결제 ${tot.n}건 · ${won(tot.krw)}`;
      $('py-lead').textContent = '지정 카드가 없으면 월 목표가 남은 카드를 먼저 보고, 적립금과 수수료를 비교해요.';
      st.hidden = false; cta.hidden = true;
      st.append(stat('쓰는 카드', `${on}장`, `전체 ${d.cards.length}장`, on ? 'ok' : 'warn'), stat('이번 달 결제', won(tot.krw), `${tot.n}건`),
        stat('예상 적립', won(tot.rw), '적립 혜택으로 계산', tot.rw ? 'ok' : ''), stat('구매처 지정', `${Object.keys(d.shop_cards).length}곳`, '구매처별 우선 사용'));
    } else {   // 카드가 없으면 0만 네 칸 대신 할 일 하나(2026-11-12 화면 점검)
      $('py-title').textContent = '등록한 카드가 없어요';
      $('py-lead').textContent = '먼저 카드를 추가하세요. 카드번호는 끝 4자리만 저장해요.';
      st.hidden = true; cta.hidden = false;
      const b = E('button', 'btn primary', '카드 추가하기'); b.type = 'button';
      b.onclick = () => { $('py-add').scrollIntoView({ behavior: 'smooth', block: 'center' }); const i = $('py-edit').querySelector('.py-add input'); if (i) i.focus({ preventScroll: true }); };
      cta.append(b);
    }
    const dl = $('py-shop-list'); dl.innerHTML = ''; for (const sh of d.shops) { const o = E('option'); o.value = sh; dl.append(o); }
    const name = Object.fromEntries(d.cards.map((c) => [c.id, `${c.name}(끝 ${c.last4})`]));
    const anyRw = d.recent.some((p) => p.reward_krw);   // 예상 적립이 한 줄도 없으면 칸을 숨김
    const rt = E('table', 'py-tbl');
    rt.innerHTML = `<thead><tr><th>시각</th><th>구매처</th><th>산 것</th><th class="r">금액</th><th>상태</th><th>카드</th>${anyRw ? '<th class="r">예상 적립</th>' : ''}</tr></thead>`;
    const tb = E('tbody');
    for (const p of d.recent) {
      const tr = E('tr');
      const [lab, cls] = PST[p.status] || [p.status ? (window.koLabel ? window.koLabel(p.status) : p.status) : '', ''];
      const stc = E('td', 'py-st'); if (lab) stc.append(E('span', 'badge ' + cls, lab));
      const wt = E('td', 'py-what'), ws = p.what || [];        // 산 것(시트 줄)·주문번호 — barun/pay_log(디스코드 #자동-결제와 같은 글)
      wt.append(E('span', '', ws.length ? ws[0] + (ws.length > 1 ? ` 외 ${ws.length - 1}건` : '') : '—'));
      if (ws.length > 1) wt.title = ws.join('\n');
      if (p.shop_order) wt.append(E('small', '', `주문 ${p.shop_order}`));
      tr.append(E('td', 'py-when', when(p.at)), E('td', 'py-shop', p.shop ? shopName(p.shop) : '—'), wt, E('td', 'r py-amt', p.krw ? won(p.krw) : '—'), stc,
        E('td', 'py-cd', p.card ? (name[p.card] || p.card) : (p.how || '—')));
      if (anyRw) tr.append(p.reward_krw ? E('td', 'r py-rw', won(p.reward_krw)) : E('td', 'r py-rw dash', '—'));
      tb.append(tr);
    }
    rt.append(tb);
    const wrap = E('div', 'py-tbl-wrap'); wrap.append(rt);
    $('py-recent').innerHTML = ''; $('py-recent').append(d.recent.length ? wrap : E('div', 'empty', '자동 결제 내역이 없어요.'));
  }

  async function load() {
    if (busy) return; busy = true;
    try {
      const r = await (window.barunFetch || fetch)('/api/pay');
      if (!r.ok) throw new Error(`서버 응답 ${r.status}`);
      render(await r.json());
    } catch (e) {   // 토큰 창은 barunFetch가 띄움
      if (e.message !== '로그인 필요' && !D) {
        $('py-title').textContent = '결제 정보를 읽지 못했어요';
        $('py-lead').textContent = '1분 뒤에 다시 읽어요. 계속 안 되면 화면을 새로 고쳐 주세요.';
      }
    } finally { busy = false; }
  }

  if (!install()) document.addEventListener('DOMContentLoaded', install);
})();
