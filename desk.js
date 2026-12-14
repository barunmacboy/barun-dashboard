// 현황판 안에서 판매 상태를 확인하고 스토어별 소싱 설정을 시험한다. 실제 운영 설정과 승인에는 손대지 않는다.
(() => {
  const $ = id => document.getElementById(id);
  const E = (tag, cls = '', text = '') => {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text !== '') el.textContent = text;
    return el;
  };
  const button = (text, fn, kind = 'weak') => {
    const el = E('button', 'btn sm ' + kind, text);
    el.type = 'button'; el.onclick = fn;
    return el;
  };
  const field = (label, input) => {
    const wrap = E('label', 'dk-field', label); wrap.append(input); return wrap;
  };
  const when = t => (t || '').slice(5, 16).replace('T', ' ').replace('-', '/');
  const nonce = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), v => v.toString(16).padStart(2, '0')).join('');
  const css = E('style');
  css.textContent = `
    #desk-here {margin-bottom:16px}
    .dk {font-size:14px; color:var(--ink); min-width:0}
    .dk h2,.dk h3,.dk p {margin:0; line-height:1.55; overflow-wrap:anywhere}
    .dk h2 {font-size:18px} .dk h3 {font-size:15px}
    .dk-row {display:flex; gap:10px; align-items:center; flex-wrap:wrap}
    .dk-row.end {align-items:end} .dk-dim,.dk-field {color:var(--sub);font-size:13px}
    .dk input,.dk select {box-sizing:border-box;display:block;width:100%;border:1px solid var(--line);border-radius:10px;
      color:var(--ink);font:inherit;font-size:15px;min-height:42px;padding:8px 10px;background:var(--fill2)}
    .dk input:focus,.dk select:focus {outline:2px solid var(--blue);outline-offset:1px}
    .dk .btn {min-height:38px;white-space:normal} .dk-row.end .btn {min-height:42px}
    .dk-field {display:grid;gap:5px;min-width:0;flex:1 1 150px}
    .dk .dk-status:not(:empty) {margin-top:10px;color:var(--blue-ink)}
    .dk .dk-status.err {color:var(--red-ink)}
    .dk-work {display:grid;grid-template-columns:minmax(180px,1fr) minmax(0,2fr);gap:20px;margin-top:18px;
      border-top:1px solid var(--line);padding-top:16px}
    .dk-pick {display:flex;flex-direction:column;gap:6px;max-height:375px;overflow:auto}
    .dk .dk-choice {background:transparent;font:inherit;color:var(--ink);text-align:left;padding:12px;cursor:pointer;
      border:0;border-radius:11px;display:grid;gap:5px}
    .dk .dk-choice:hover {background:var(--hover)}
    .dk .dk-choice[aria-pressed="true"] {background:var(--blue-bg);color:var(--blue-ink)}
    .dk .dk-choice strong {display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere}
    .dk-feed {max-height:330px;overflow:auto;display:flex;flex-direction:column;gap:8px;margin:14px 0;scrollbar-gutter:stable}
    .dk-msg {max-width:92%;padding:10px 13px;white-space:pre-wrap;border-radius:12px;align-self:start;background:var(--fill2);overflow-wrap:anywhere}
    .dk-msg.mine {align-self:end;background:var(--blue-bg)}
    .dk-msg small {display:block;margin-bottom:3px;color:var(--sub)}
    .dk details>summary {font-weight:650;font-size:16px;cursor:pointer}
    .dk-grid {display:grid;grid-template-columns:repeat(auto-fit,minmax(min(162px,100%),1fr));gap:14px;margin:12px 0}
    .dk-block {margin-top:16px}
    .dk .dk-result {border-radius:12px;padding:14px;background:var(--fill2);display:grid;gap:8px;overflow-wrap:anywhere}
    .dk .dk-compare {display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:12px 0}
    .dk .dk-sample {display:grid;grid-template-columns:2fr 1fr 1fr;gap:10px;padding:10px 0;border-bottom:1px solid var(--line);
      align-items:center;word-break:keep-all;overflow-wrap:anywhere;font-size:14px}
    .dk .dk-sample small {display:block;color:var(--sub);margin-top:3px}
    .dk .dk-change {color:var(--blue-ink);font-weight:600}
    @media(max-width:720px){.dk-work {grid-template-columns:1fr;gap:14px}.dk-pick {flex-direction:row;max-width:100%;min-width:0}
      .dk .dk-choice {flex:0 0 190px}.dk input,.dk select {font-size:16px}.dk-field {flex-basis:125px}.dk .btn {min-height:42px}}
  `;
  document.head.append(css);
  const status = () => { const p = E('p', 'dk-status'); p.setAttribute('role', 'status'); return p; };
  function say(el, text, error = false) {
    el.className = 'dk-status' + (error ? ' err' : ''); el.textContent = text;
  }
  async function request(body, path = '/api/desk') {
    const res = await window.barunFetch(path, body ? {
      method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)
    } : {});
    const data = await res.json();
    if (!res.ok || data.ok === false) throw new Error(data.msg || '자료를 불러오지 못했어요.');
    return data;
  }
  function choices(select, stores) {
    const previous = select.value;
    select.replaceChildren();
    if (!Object.keys(stores).length || (previous && !stores[previous])) {
      const option = E('option', '', Object.keys(stores).length ? '스토어를 다시 선택하세요' : '연결된 스토어 없음');
      option.value = ''; option.disabled = true; select.append(option);
    }
    for (const [id, name] of Object.entries(stores)) {
      const option = E('option', '', name); option.value = id; select.append(option);
    }
    if (previous) select.value = stores[previous] ? previous : '';
    select.disabled = !Object.keys(stores).length;
  }

  window.barunDesk = Object.freeze({ E, button, field, request, nonce, say, status });
  const panel = E('section', 'card dk'), store = E('select'), pid = E('input'), note = status(), work = E('div');
  const form = E('form', 'dk-row end dk-block');
  pid.inputMode = 'numeric'; pid.required = true; pid.pattern = '[1-9][0-9]{0,19}'; pid.placeholder = '등록상품번호'; pid.maxLength = 20;
  const send = button('판매 상태 확인', null, 'primary'); send.type = 'submit'; send.disabled = true;
  const missing = status();
  store.required = true;
  store.onchange = () => { send.disabled = working || !store.value; };
  const refresh = button('새로고침', () => loadDesk(), 'ghost');
  form.append(field('쿠팡 스토어', store), field('등록상품번호', pid), send);
  const header = E('div', 'dk-row'); header.append(E('h2', '', '상품 확인'), refresh);
  panel.append(header, E('p', 'dk-dim', '판매자 기준으로 승인 상태와 재고를 봐요. 5분 안에 확인한 상품은 최근 결과를 열어요.'), form, missing, note, work);
  $('desk-here').append(panel);
  let selected = '', seq = 0, poll, working = false, storesKey = '', history = [], shown = '';
  const state = {queued: '확인 대기', running: '확인 중', failed: '확인 필요', done: '조회 끝'};
  const active = () => !$('p-tasks').hidden && !document.hidden && !$('login');
  function render(data, older) {
    selected = data.selected;
    const current = data.jobs.find(x => x.id === selected);
    say(missing, data.excluded ? '연결이 없거나 업체가 겹친 계정 ' + data.excluded + '개를 뺐어요. 설정에서 쿠팡 계정을 확인해 주세요.' : '', !!data.excluded);
    if (storesKey !== JSON.stringify(data.stores)) {
      choices(store, data.stores); storesKey = JSON.stringify(data.stores);
      send.disabled = !store.value;
    }
    if (!current) {
      work.replaceChildren(E('p', 'dk-block dk-dim', '등록상품번호는 쿠팡 Wing 상품 목록에서 찾을 수 있어요.'));
      return;
    }
    const key = JSON.stringify([selected, data.jobs.map(x => [x.id, x.version]), storesKey]);
    if (!older && shown === key) return;
    shown = key;
    history = older ? [...data.turns, ...history] : data.turns;
    const layout = E('div', 'dk-work'), list = E('div', 'dk-pick'), detail = E('div');
    list.setAttribute('aria-label', '최근 확인한 상품');
    for (const x of data.jobs) {
      const b = E('button', 'dk-choice');
      b.type = 'button'; b.setAttribute('aria-pressed', String(x.id === selected));
      b.append(E('span', 'dk-dim', (data.stores[x.store] || '연결 해제') + ' · ' + x.product),
        E('strong', '', x.name || '쿠팡 판매 상태'), E('span', 'dk-dim', state[x.state] + ' · ' + when(x.updated)));
      b.onclick = () => { if (!working) loadDesk(x.id); };
      list.append(b);
    }
    detail.append(E('h3', '', current.name || current.product),
      E('p', 'dk-dim', (data.stores[current.store] || '연결 해제') + ' · ' + current.product +
        (current.checked ? ' · 마지막 조회 ' + when(current.checked) : '')));
    if (current.state === 'queued' && current.due) detail.append(E('p', 'dk-change', '확인 예정 ' + when(current.due) +
      (current.watch_left ? ' · ' + current.watch_left + '회 남음' : '')));
    const feed = E('div', 'dk-feed');
    if (data.more) feed.append(button('이전 기록', () => loadDesk(selected, history[0].seq), 'ghost'));
    for (const turn of history) {
      const msg = E('div', 'dk-msg' + (turn.actor === '현황판' ? '' : ' mine'));
      msg.append(E('small', '', turn.actor + ' · ' + when(turn.at)), E('p', '', turn.message));
      feed.append(msg);
    }
    const actions = E('div', 'dk-row');
    function add(op, text) {
      actions.append(button(text, () => act({op, job: current.id, version: current.version}), op === 'again' ? 'primary' : 'weak'));
    }
    if (current.state === 'running') actions.append(E('span', 'dk-dim', '쿠팡에서 읽고 있어요.'));
    else {
      if (current.checked) { add('stock', '옵션별 재고'); add('diff', '지난번과 비교'); }
      if (current.state === 'queued') add('cancel', '조회 예약 취소');
      else if (!data.stores[current.store]) {
        actions.append(E('span', 'dk-dim', '당시 계정이 연결돼 있지 않아 저장된 기록만 볼 수 있어요.'));
      } else {
        add('again', '지금 다시 확인'); add('later', '6시간 뒤 한 번 더');
        if (current.checked) add('watch', '6시간마다 4회 확인');
      }
    }
    detail.append(feed, actions);
    layout.append(list, detail); work.replaceChildren(layout);
    if (!older) feed.scrollTop = feed.scrollHeight;
    const picked = list.querySelector('[aria-pressed="true"]');
    if (picked) { list.scrollLeft = picked.offsetLeft - list.offsetLeft; list.scrollTop = picked.offsetTop - list.offsetTop; }
  }
  async function loadDesk(job = selected, before = 0) {
    const ticket = ++seq;
    clearTimeout(poll);
    if (!active()) return;
    try {
      const data = await request(null, '/api/desk?job=' + encodeURIComponent(job) + '&before=' + before);
      if (ticket !== seq) return;
      render(data, before > 0);
      if (note.classList.contains('err')) say(note, '');
      const busy = data.jobs.some(x => ['running', 'queued'].includes(x.state) && (x.state === 'running' || Date.parse(x.due) <= Date.now() + 3000));
      poll = setTimeout(() => loadDesk(), busy ? 2500 : 30000);
    } catch (e) {
      if (ticket === seq) { say(note, e.message, true); poll = setTimeout(() => loadDesk(), 15000); }
    }
  }
  async function act(command) {
    if (working) return;
    working = true; send.disabled = true; clearTimeout(poll); seq++;
    try {
      const reply = await request({...command, nonce: nonce()});
      say(note, '');
      await loadDesk(reply.id);
    } catch (e) { await loadDesk(); say(note, e.message, true); }
    finally { working = false; send.disabled = !store.value; }
  }
  form.onsubmit = ev => { ev.preventDefault(); act({op: 'check', store: store.value, product: pid.value.trim()}); };
  $('desk-quick').onclick = () => { $('ask-dlg').close(); window.showTab('tasks'); pid.focus(); };

  // 스토어별 초안은 별도 저장한다. 내보내는 파일에는 스토어 이름과 계정 연결을 담지 않는다.
  const area = E('section', 'card dk'), details = E('details'), cfgStore = E('select'), cfgNote = status();
  const fields = E('div'), stats = E('div'), tools = E('div', 'dk-row dk-block'), cfgTop = E('div', 'dk-row dk-block');
  const file = E('input'); file.type = 'file'; file.accept = '.json,application/json'; file.hidden = true;
  const locationCheck = E('div');
  const cfgMissing = status(), sample = E('div'), peer = E('select'), sampling = E('div', 'dk-block');
  const checkSample = button('장부 후보로 비교', async () => {
    if (!profile || profile.store !== cfgStore.value) return;
    const ticket = ++version, target = peer.value;
    sample.replaceChildren(E('p', 'dk-dim dk-block', '장부에서 후보를 읽고 있어요.'));
    try {
      const result = await request({op:'candidates', store:cfgStore.value, peer:target, payload:payload()});
      if (ticket !== version || target !== peer.value) return;
      showSample(result);
    } catch (e) { if (ticket === version && target === peer.value) sample.replaceChildren(E('p','dk-block',e.message)); }
  });
  peer.onchange = () => { version++; sample.replaceChildren(); };
  let availableStores = {};
  function showSample(result) {
    const aLabel = availableStores[cfgStore.value] + ' 편집안';
    const bLabel = peer.value ? availableStores[peer.value] + (result.revision ? ' 초안 ' + result.revision + '판' : ' 기본값') : '공통 기본값';
    const lead = E('p', 'dk-block', '후보 ' + result.total + '개 중 양쪽에서 고른 상품은 ' + result.both + '개예요.');
    const sides = E('div', 'dk-compare');
    for (const [label, d] of [[aLabel, result.a],[bLabel, result.b]]) {
      const side = E('div', 'dk-result');
      side.append(E('strong', '', label + ' · ' + d.selected + '개'),
        E('span','', Object.entries(d.used).map(([k,v]) => k + ' ' + v).join(' · ')),
        E('span','dk-dim','이번 회차 정원 밖 ' + d.remaining + '개'));
      for (const [k, v] of Object.entries(d.excluded)) side.append(E('span','dk-dim', k + ' ' + v + '개'));
      sides.append(side);
    }
    const row = (title, a, b, hint) => {
      const line = E('div','dk-sample'), name = E(hint ? 'span' : 'strong', '', title);
      if (hint) name.append(E('small','',hint));
      const pos = v => E('span', typeof v === 'number' ? 'dk-change' : 'dk-dim', typeof v === 'number' ? v + '번째' : v);
      line.append(name, pos(a), pos(b)); return line;
    };
    const list = E('div');
    if (result.rows.length) list.append(row('상품', aLabel, bLabel));
    for (const x of result.rows) list.append(row(x.title, x.a, x.b, x.source + ' · ' + x.id));
    sample.replaceChildren(lead, sides, list);
    sample.append(E('p','dk-dim', '발굴 규칙에 따라 리뷰 수나 가격에 0을 넣으면 각각 41개, 20,000원을 기준으로 봐요.'));
    if (result.count > result.rows.length) sample.append(E('p','dk-dim', '차이가 있는 상품부터 ' + result.rows.length + '개만 표시해요.'));
    sample.append(E('p', 'dk-dim dk-block', when(result.updated) + ' 장부 기준 · 회차당 후보 수, 출처 비율, 리뷰 수와 가격만 적용해요. 새 검색과 등록은 하지 않아요.'));
  }
  cfgTop.append(field('초안을 보관할 스토어', cfgStore), button('저장한 초안 열기', () => {
    if (!dirty || window.confirm('저장하지 않은 변경을 지우고 다시 열까요?')) openConfig();
  }));
  details.append(E('summary', '', '스토어별 소싱 설정 미리보기'),
    E('p', 'dk-dim dk-block', '현재 기준으로 후보 수를 비교해 보세요. 초안을 저장해도 실제 소싱과 등록은 바뀌지 않아요.'),
    cfgTop, cfgMissing, locationCheck, cfgNote, fields, stats, tools, file, sampling, sample);
  area.append(details); $('desk-profile').append(area);
  let profile, inputs, pct, days, version = 0, dirty = false;
  function build(data, values) {
    profile = data; inputs = {}; pct = {};
    locationCheck.replaceChildren();
    if (data.links) {
      const conn = E('div', 'dk-result dk-block');
      conn.append(E('strong', '', '배송지 점검 · ' + data.links.state), E('span', '', data.links.summary),
        E('span', 'dk-dim', (data.links.at ? data.links.at.replace('T', ' ') + ' 확인 기록 · ' : '') +
          '소싱 파일에는 계정과 주소가 들어가지 않아요.'));
      locationCheck.append(conn);
    }
    sample.replaceChildren();
    const choose = E('div','dk-row end');
    choices(peer, Object.fromEntries([['','공통 기본값'], ...Object.entries(availableStores).filter(([k]) => k !== data.store)]));
    peer.value = '';
    choose.append(field('비교할 기준', peer), checkSample);
    sampling.replaceChildren(choose);
    const grid = E('div', 'dk-grid'), ratios = E('div', 'dk-grid');
    function item(group, dest, key, label, value, lo, hi) {
      const input = E('input'); input.type = 'number'; input.min = lo; input.max = hi; input.value = value;
      input.oninput = edited; input.required = true;
      dest[key] = input; group.append(field(label, input));
    }
    for (const [key, [lab, lo, hi]] of Object.entries(data.fields)) item(grid, inputs, key, lab, values.values[key], lo, hi);
    days = E('input'); days.value = values.days.join(', '); days.oninput = edited;
    grid.append(field('성과 확인일(쉼표로 구분)', days));
    for (const [key, value] of Object.entries(values.percent)) item(ratios, pct, key, key + ' (%)', value, 0, 100);
    fields.replaceChildren(E('h3', 'dk-block', '발굴과 점검'), grid, E('h3', '', '출처별 배분'), ratios);
    tools.replaceChildren(button('비교하기', () => preview('preview')), button('초안 저장', () => preview('draft'), 'primary'),
      button('현재 기준 채우기', () => { build(profile, profile.base); edited(); }, 'ghost'),
      button('파일로 받기', () => preview('export'), 'ghost'), button('파일 불러오기', () => file.click(), 'ghost'));
  }
  function edited() {
    version++; dirty = true; stats.replaceChildren(); sample.replaceChildren();
    say(cfgNote, '아직 저장하지 않은 초안이에요.');
  }
  function payload() {
    const vals = group => Object.fromEntries(Object.entries(group).map(([key, v]) => [key, v.value === '' ? null : Number(v.value)]));
    return {version: 1, values: vals(inputs), percent: vals(pct), days: days.value.split(',').map(Number)};
  }
  function compare(data) {
    const box = E('div', 'dk-result'), v = data.profile, base = data.base, out = data.estimate;
    box.append(E('strong', '', '한 회차 배분 · ' + Object.entries(out.share).map(([s, n]) => s + ' ' + n + '건').join(' · ')),
      E('p', 'dk-dim', '설정 비율로 계산했어요. 실제 배정은 판매 성과와 오늘 남은 한도에 따라 달라져요.'));
    const diff = [];
    function add(k, a, b) { if (String(a) !== String(b)) diff.push(k + ' ' + a + ' → ' + b); }
    for (const [key, [label]] of Object.entries(data.fields)) add(label, base.values[key], v.values[key]);
    for (const key of Object.keys(v.percent)) add(key, base.percent[key] + '%', v.percent[key] + '%');
    add('성과 확인일', base.days, v.days);
    box.append(E('p', 'dk-change', diff.length ? diff.join(' · ') : '현재 기준과 같아요.'));
    stats.replaceChildren(box);
  }
  async function openConfig() {
    const tick = ++version;
    try {
      const available = await request();
      if (tick !== version) return;
      locationCheck.replaceChildren();
      availableStores = available.stores;
      choices(cfgStore, available.stores);
      say(cfgMissing, available.excluded ? '쿠팡 계정 ' + available.excluded + '개는 연결이 없거나 업체가 겹쳐서 뺐어요.' : '', !!available.excluded);
      if (!cfgStore.value) {
        fields.replaceChildren(); tools.replaceChildren(); stats.replaceChildren();
        profile = null; dirty = false; sample.replaceChildren(); sampling.replaceChildren();
        say(cfgNote, cfgStore.disabled ? '설정에서 쿠팡 계정을 연결해 주세요.' : '사용할 스토어를 다시 선택해 주세요.', true);
        return;
      }
      const data = await request({op:'profile', store:cfgStore.value});
      if (tick !== version || data.store !== cfgStore.value) return;
      build(data, data.profile); compare(data); dirty = false;
      say(cfgNote, data.revision ? '저장한 초안 ' + data.revision + '판' : '첫 초안은 현재 기준으로 시작해요.');
    } catch (e) { if (tick === version) say(cfgNote, e.message, true); }
  }
  async function preview(action, loaded) {
    if (!profile || profile.store !== cfgStore.value) return;
    const ticket = ++version, store = cfgStore.value;
    try {
      const data = await request({op:action === 'draft' ? 'draft' : 'preview', store, revision:profile.revision, payload:loaded || payload()});
      if (ticket !== version || store !== cfgStore.value) return;
      if (loaded) { build(data, data.profile); dirty = true; }
      compare(data);
      if (action === 'draft') {
        profile = data; dirty = false; say(cfgNote, '초안 ' + data.revision + '판을 저장했어요. 운영 설정은 그대로예요.');
      } else if (action === 'export') {
        const url = URL.createObjectURL(new Blob([JSON.stringify(data.profile, null, 2)], {type:'application/json'}));
        const link = E('a'); link.href = url; link.download = 'sourcing-v1.json'; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
        say(cfgNote, '계정 정보를 제외한 소싱 설정만 파일에 담았어요.');
      } else say(cfgNote, dirty ? '초안을 비교했어요. 저장하면 선택한 스토어에 보관해요.' : '현재 기준과 비교했어요.');
    } catch (e) { if (ticket === version) say(cfgNote, e.message, true); }
  }
  file.onchange = async () => {
    const chosen = file.files[0]; file.value = '';
    if (!chosen) return;
    const tick = version;
    try {
      if (chosen.size > 16384) throw new Error();
      const data = JSON.parse(await chosen.text());
      if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error();
      const keys = ['version', 'values', 'percent', 'days'];
      if (Object.keys(data).length !== keys.length || keys.some(k => !(k in data)) || data.version !== 1 ||
          !Array.isArray(data.days) || !data.days.every(Number.isInteger)) throw new Error();
      for (const category of ['values', 'percent']) {
        const allowed = Object.keys(profile.base[category]);
        if (Object.keys(data[category]).length !== allowed.length ||
            !allowed.every(k => Number.isInteger(data[category][k]))) throw new Error();
      }
      if (tick === version) await preview('preview', data);
    } catch { say(cfgNote, '현황판에서 받은 소싱 설정 파일인지 확인해 주세요. 최대 16KB까지 열 수 있어요.', true); }
  };
  cfgStore.onchange = () => {
    if (dirty && !window.confirm('저장하지 않은 변경을 지우고 다른 스토어로 이동할까요?')) {
      cfgStore.value = profile.store; return;
    }
    fields.replaceChildren(); tools.replaceChildren(); stats.replaceChildren();
    locationCheck.replaceChildren(); sample.replaceChildren(); sampling.replaceChildren(); openConfig();
  };
  details.ontoggle = () => { if (details.open && !profile) openConfig(); };
  document.addEventListener('barun:page', e => { if (e.detail === 'tasks') loadDesk(); else clearTimeout(poll); });
  document.addEventListener('visibilitychange', () => { if (active()) loadDesk(); });
  document.addEventListener('barun:login', () => { if (active()) loadDesk(); });
  if (active()) loadDesk();
})();
