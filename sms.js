// 문자 — 고객 안내 문자의 보내는 길·준비 상태·발송 내역·보낼 차례·문구·설정을 한 화면에(2026-11-25 사용자 "문자 발송 현황이나 문자 시스템 설정을
// 현황판에서 다 할 수 있게 · 여러 가지 변수와 설정을 할 것들을 모두 설정할 수 있게").
// 읽기: GET /api/sms(barun/views/sms.snapshot). 바꾸기: POST /api/action {action:'sms', op:'text_save'|'text_reset'|'test'|'mac_check'}.
// 설정 칸(talk.*)은 설정 화면의 칸을 그대로(window.barunSettingRow — POST {action:'settings', op:'set'}), 바깥에 쓰는 칸은 4초 안에 두 번.
(() => {
  const $ = (id) => document.getElementById(id);
  const E = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const when = (at) => String(at || '').slice(5, 16).replace('T', ' ');
  let D = null, busy = false, filt = 'all', q = '';

  function install() {
    const sec = $('p-sms'); if (!sec || sec.dataset.ready) return !!sec; sec.dataset.ready = '1';
    const css = E('style'); css.textContent = `
      #p-sms { display: grid; gap: 14px; }
      .sm-stats { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; }
      .sm-stat { border: 1px solid var(--line); border-radius: 10px; padding: 8px 12px; min-width: 120px; }
      .sm-stat .k { font-size: 12px; color: var(--muted); } .sm-stat .v { font-size: 15px; font-weight: 600; margin-top: 2px; }
      .sm-stat.bad .v { color: var(--red-ink); } .sm-stat.ok .v { color: var(--green-ink, var(--ink)); }
      .sm-bar { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; margin-top: 10px; }
      .sm-bar select, .sm-bar input { font: inherit; padding: 7px 10px; border-radius: 10px; border: 1px solid var(--line); background: var(--card); color: var(--ink); min-width: 0; }
      .sm-bar input[type=search] { flex: 1 1 200px; }
      .sm-msg { font-size: 13px; color: var(--sub); } .sm-msg.bad { color: var(--red-ink); }
      .sm-list { list-style: none; margin: 8px 0 0; padding: 0; display: grid; }
      .sm-row { border-top: 1px solid var(--line); padding: 10px 0; display: grid; gap: 4px; }
      .sm-list .sm-row:first-child { border-top: 0; }
      .sm-head { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; font-size: 14px; cursor: pointer; }
      .sm-head .t { color: var(--muted); font-size: 12.5px; font-variant-numeric: tabular-nums; }
      .sm-sub { font-size: 12.5px; color: var(--muted); }
      .sm-text { white-space: pre-wrap; word-break: break-all; font: 13px/1.55 inherit; background: var(--fill2, var(--fill)); border-radius: 8px; padding: 8px 10px; margin: 4px 0 0; }
      .sm-tpl { border-top: 1px solid var(--line); padding: 14px 0; display: grid; gap: 6px; }
      .sm-tpl:first-of-type { border-top: 0; }
      .sm-tpl h3 { margin: 0; font-size: 15px; display: flex; gap: 6px; align-items: center; flex-wrap: wrap; }
      .sm-tpl textarea { font: 13px/1.55 inherit; width: 100%; min-height: 170px; box-sizing: border-box; padding: 8px 10px; border-radius: 10px; border: 1px solid var(--line); background: var(--card); color: var(--ink); resize: vertical; }
      .sm-vars { display: flex; flex-wrap: wrap; gap: 4px; }
      .sm-vars code { font-size: 12px; background: var(--fill); border-radius: 6px; padding: 2px 6px; cursor: pointer; }
      .sm-two { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
      @media (max-width: 760px) { .sm-two { grid-template-columns: 1fr; } }`;
    document.head.append(css);
    const hero = E('div', 'card hero');
    hero.append(Object.assign(E('h2', '', '문자'), { id: 'sm-title' }),
      E('p', 'lead', '고객에게 가는 안내 문자예요. 보낸 내역, 보낼 차례, 문구, 서브번호·날짜 계산·시험 번호 같은 설정을 여기서 보고 바꿔요.'),
      Object.assign(E('div', 'sm-stats'), { id: 'sm-stats' }));
    const bar = E('div', 'sm-bar');
    const chk = E('button', 'btn sm', '맥 메시지 앱 다시 점검'); chk.type = 'button'; chk.onclick = () => act({ op: 'mac_check' }, chk, $('sm-hmsg'));
    const re = E('button', 'btn sm ghost', '새로 고침'); re.type = 'button'; re.onclick = () => load();
    bar.append(chk, re, Object.assign(E('span', 'sm-msg'), { id: 'sm-hmsg' }));
    hero.append(bar);
    sec.append(hero);
    for (const id of ['sm-test', 'sm-pending', 'sm-history', 'sm-templates', 'sm-settings']) sec.append(Object.assign(E('section', 'card'), { id }));
    document.addEventListener('barun:page', (e) => { if (e.detail === 'sms') load(); });
    if (!sec.hidden) load();
    return true;
  }

  async function act(body, btn, msg) {
    if (btn) btn.disabled = true;
    try {
      const r = await window.barunFetch('/api/action', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'sms', ...body }) });
      const j = await r.json();
      if (msg) { msg.textContent = j.msg || ''; msg.className = 'sm-msg' + (j.ok ? '' : ' bad'); }
      if (window.toast) window.toast(j.msg);
      if (j.ok) setTimeout(load, body.op === 'test' ? 8000 : 700);
      return j;
    } catch (e) { if (msg) { msg.textContent = '보내지 못했어요. 연결을 확인해 주세요'; msg.className = 'sm-msg bad'; } return null; }
    finally { if (btn) btn.disabled = false; }
  }

  const head = (box, title, desc) => { box.textContent = ''; const h = E('div', 'card-h'); h.append(E('h2', '', title)); if (desc) h.append(E('span', 'desc', desc)); box.append(h); return box; };
  const stat = (k, v, tone, title) => { const s = E('div', 'sm-stat' + (tone ? ' ' + tone : '')); s.append(E('div', 'k', k), E('div', 'v', v)); if (title) s.title = title; return s; };
  const res = (x) => x.ok ? E('span', 'badge ok', '보냄') : x.ok === false ? E('span', 'badge bad', '실패') : E('span', 'badge', '안 보냄');

  function renderStats(d) {
    const s = $('sm-stats'); s.textContent = '';
    s.append(stat('보내는 길', d.road), stat('맥 메시지 앱', d.mac.ok ? '보낼 수 있음' : '막힘', d.mac.ok ? 'ok' : 'bad', (d.mac.lack || []).join('\n')),
      stat('서브번호 앞 번호', d.prefix || '없음(원래 번호)'), stat('오늘 보냄', `${d.counts.today_ok}건`),
      stat('오늘 실패', `${d.counts.today_fail}건`, d.counts.today_fail ? 'bad' : ''), stat('7일 보냄', `${d.counts.week_ok}건`),
      stat('안내 받은 주문', `${d.counts.customers}건`));
    if (!d.mac.ok) { const m = $('sm-hmsg'); m.textContent = d.mac.lack[0] || ''; m.className = 'sm-msg bad'; }
  }

  function renderTest(d) {
    const box = head($('sm-test'), '시험 보내기', `받는 번호: ${(d.test_numbers || []).join(', ') || '설정에 없음'}`);
    const bar = E('div', 'sm-bar'), sel = E('select'), num = E('input'), b = E('button', 'btn sm', '시험 보내기'), msg = E('span', 'sm-msg');
    sel.append(new Option('모든 문구', ''));
    d.templates.forEach((t) => sel.append(new Option(t.title, t.kind)));
    sel.setAttribute('aria-label', '보낼 문구');
    num.type = 'tel'; num.placeholder = '다른 번호 하나(비우면 위 번호 모두)'; num.setAttribute('aria-label', '다른 번호');
    b.type = 'button'; b.onclick = () => act({ op: 'test', kinds: sel.value ? [sel.value] : [], nums: num.value.trim() ? [num.value.trim()] : [] }, b, msg);
    bar.append(sel, num, b, msg);
    box.append(E('p', 'sm-sub', '실제 안내와 같은 길(맥 메시지 앱·서브번호)로 보내요. 이름은 홍길동, 날짜는 오늘 기준으로 계산해요. 시험 번호는 아래 설정에서 바꿔요.'), bar);
  }

  function renderPending(d) {
    const p = d.pending || {}, hj = p.hanjin || [];
    const box = head($('sm-pending'), '보낼 차례', `한진 송장 안내 ${hj.length}건 · 쿠팡 발송 일정 안내 ${p.delay || 0}건`);
    if (p.why) box.append(E('p', 'sm-msg bad', p.why));
    box.append(E('p', 'sm-sub', '다음 회차(30분마다, 보낼 시간 안)에 나갈 글이에요. 한 번에 6건씩 보내요.'));
    const ul = E('ul', 'sm-list');
    hj.forEach((g) => {
      const li = E('li', 'sm-row'), h = E('div', 'sm-head');
      h.append(E('b', '', `${g['줄']} ${g['누구'] || ''}`), E('span', 'badge', g['단계'] === 'CLEARANCE' ? '통관 중' : '해외 운송 중'),
        E('span', 'sm-sub', g['센터'] || ''), E('span', 'sm-sub', g['왜 안 보냄'] === '미리보기' ? '보낼 차례' : g['왜 안 보냄']));
      const t = E('pre', 'sm-text', g['글'] || ''); t.hidden = true; h.onclick = () => { t.hidden = !t.hidden; };
      li.append(h, t); ul.append(li);
    });
    if (!hj.length) ul.append(E('li', 'sm-row sm-sub', '지금 보낼 한진 송장 안내가 없어요.'));
    box.append(ul);
    if ((p.hanjin_skip || []).length) {
      const det = E('details'); det.append(E('summary', 'sm-sub', `안 보내는 것 ${p.hanjin_skip.length}건(일정이 지났거나 시트 줄 없음)`));
      const u2 = E('ul', 'sm-list'); p.hanjin_skip.forEach((x) => u2.append(E('li', 'sm-row sm-sub', x))); det.append(u2); box.append(det);
    }
  }

  function renderHistory(d) {
    const box = head($('sm-history'), '발송 내역', `최근 ${d.history.length}건 · 줄을 누르면 보낸 글`);
    const bar = E('div', 'sm-bar'), s = E('input');
    for (const [k, label] of [['all', '전체'], ['ok', '보냄'], ['fail', '실패'], ['cust', '고객만'], ['test', '시험']]) {
      const b = E('button', 'btn sm' + (filt === k ? '' : ' ghost'), label); b.type = 'button'; b.onclick = () => { filt = k; renderHistory(D); }; bar.append(b);
    }
    s.type = 'search'; s.placeholder = '찾기(이름·줄·문구)'; s.value = q; s.oninput = () => { q = s.value.trim().toLowerCase(); draw(); };
    bar.append(s); box.append(bar);
    const ul = E('ul', 'sm-list'); box.append(ul);
    function draw() {
      ul.textContent = '';
      const xs = d.history.filter((x) => (filt === 'all' || (filt === 'ok' && x.ok) || (filt === 'fail' && x.ok === false) || (filt === 'cust' && !x.test) || (filt === 'test' && x.test))
        && (!q || [x.who, x.where, x.title, x.text, x.key].join(' ').toLowerCase().includes(q)));
      xs.slice(0, 200).forEach((x) => {
        const li = E('li', 'sm-row'), h = E('div', 'sm-head');
        h.append(E('span', 't', when(x.at)), res(x), E('b', '', x.title || x.kind), E('span', '', x.test ? '시험' : `${x.who || ''} ${x.where || ''}`.trim() || x.key),
          E('span', 'sm-sub', `${x.to || ''} · ${x.how || ''}${x.platform ? ' · ' + x.platform : ''}`));
        li.append(h);
        if (x.why) li.append(E('div', 'sm-sub', x.why));
        const t = E('pre', 'sm-text', x.text || '(글 기록 없음 — 2026-11-25 전 기록)'); t.hidden = true; h.onclick = () => { t.hidden = !t.hidden; };
        li.append(t); ul.append(li);
      });
      if (!xs.length) ul.append(E('li', 'sm-row sm-sub', '내역이 없어요.'));
    }
    draw();
  }

  function renderTemplates(d) {
    const box = head($('sm-templates'), '문구', '#{이름}은 보낼 때 채워지는 값이에요 — 날짜는 상황마다 계산돼요');
    d.templates.forEach((t) => {
      const w = E('div', 'sm-tpl'), h = E('h3');
      h.append(E('span', '', t.title), E('span', 'badge', t.mode === 'auto' ? '자동' : '버튼'),
        t.on === null ? E('span', 'badge', '켜고 끄기 없음') : E('span', 'badge' + (t.on ? ' ok' : ''), t.on ? '켜짐' : '꺼짐'),
        E('span', 'badge', t.road === 'mac' ? '문자' : '톡톡'));
      if (t.edited) h.append(E('span', 'badge warn', `고침 · ${t.by} ${when(t.at)}`));
      w.append(h, E('div', 'sm-sub', t.when));
      const vars = E('div', 'sm-vars'), ta = E('textarea');
      ta.value = t.text; ta.setAttribute('aria-label', `${t.title} 문구`);
      vars.append(E('span', 'sm-sub', '넣을 수 있는 값:'));
      t.allowed.forEach((v) => { const c = E('code', '', `#{${v}}`); c.title = '누르면 글에 넣어요'; c.onclick = () => { const p = ta.selectionStart; ta.setRangeText(`#{${v}}`, p, ta.selectionEnd, 'end'); ta.focus(); ta.dispatchEvent(new Event('input')); }; vars.append(c); });
      const two = E('div', 'sm-two'), pv = E('div');
      pv.append(E('div', 'sm-sub', '보기(홍길동·오늘 기준 날짜)'), E('pre', 'sm-text', t.preview));
      two.append(ta, pv);
      const bar = E('div', 'sm-bar'), save = E('button', 'btn sm', '저장'), msg = E('span', 'sm-msg');
      save.type = 'button'; save.disabled = true;
      ta.oninput = () => { save.disabled = ta.value === t.text; };
      save.onclick = () => act({ op: 'text_save', kind: t.kind, text: ta.value }, save, msg);
      bar.append(save);
      if (t.edited) { const r = E('button', 'btn sm ghost', '기본 문구로'); r.type = 'button'; r.onclick = () => act({ op: 'text_reset', kind: t.kind }, r, msg); bar.append(r); }
      const tb = E('button', 'btn sm ghost', '이 문구로 시험'); tb.type = 'button'; tb.onclick = () => act({ op: 'test', kinds: [t.kind] }, tb, msg); bar.append(tb, msg);
      w.append(vars, two, bar);
      box.append(w);
    });
  }

  async function renderSettings(d) {
    const box = head($('sm-settings'), '문자 설정', '무엇을 보낼지·서브번호·날짜 계산 일수·보낼 시간·시험 번호');
    if (!window.barunSettingRow) { box.append(E('p', 'sm-sub', '설정 화면의 "고객 문자" 묶음에서 바꿔요.')); return; }
    try {
      const r = await (window.barunFetch || fetch)('/api/settings'); if (!r.ok) return;
      const all = (await r.json()).items || [];
      const keys = new Set(d.settings_keys);
      all.filter((it) => keys.has(it.key)).sort((a, b) => d.settings_keys.indexOf(a.key) - d.settings_keys.indexOf(b.key))
        .forEach((it) => box.append(window.barunSettingRow(it)));
      box.onclick = (e) => { if (e.target.closest('button')) setTimeout(load, 1500); };
    } catch (e) { box.append(E('p', 'sm-msg bad', '설정을 못 읽었어요.')); }
  }

  function render(d) {
    D = d;
    renderStats(d); renderTest(d); renderPending(d); renderHistory(d); renderTemplates(d); renderSettings(d);
  }

  async function load() {
    if (busy) return; busy = true;
    try { const r = await (window.barunFetch || fetch)('/api/sms'); if (r.ok) render(await r.json()); }
    catch (e) { /* 토큰 창은 barunFetch가 띄움 */ } finally { busy = false; }
  }

  if (!install()) document.addEventListener('DOMContentLoaded', install);
})();
