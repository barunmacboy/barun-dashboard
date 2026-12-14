// 맡긴 일에서 내 질문과 근거를 다시 보고, 결과가 바뀐 질문만 추적한다.
(() => {
  const root = document.getElementById('desk-questions');
  if (!root || !window.barunDesk) return;
  const { E, button, field, request, nonce, say, status } = window.barunDesk;
  const style = E('style');
  style.textContent = '.dq{margin-bottom:16px}.dq h2{margin-right:auto}.dq .dq-list{display:grid;gap:12px;max-height:55vh;overflow:auto;overscroll-behavior:contain}' +
    '.dq .dq-reply{display:grid;gap:8px;min-width:0}.dq .dq-reply+.dq-reply{border-top:1px solid var(--line);padding-top:12px}' +
    '.dq .dq-data{overflow:auto}.dq table{font-size:13px;width:100%;border-collapse:collapse}.dq th,.dq td{text-align:start;padding:7px;white-space:normal;overflow-wrap:anywhere;min-width:50px}' +
    '.dq .dq-link{color:var(--blue-ink);font-weight:600}.dq .dk-field{flex:1 1 210px}.dq .dq-foot{font-size:13px;color:var(--sub)}' +
    '.dq .dq-list:not(:empty),.dq .dq-track:not(:empty){margin:14px 0}.dq .dq-track{display:flex;align-items:center;flex-wrap:wrap;gap:8px}' +
    '.dq .dq-track p{flex:1 1 200px}.dq .dq-track:empty{display:none}.dq .dk-row [hidden]{display:none}';
  document.head.append(style);
  const panel = E('section', 'card dk dq'), head = E('div','dk-row'), choose = E('select');
  const feed = E('div','dq-list'), watch = E('div','dq-track'), form = E('form','dk-row end'), input = E('input');
  const send = button('질문하기', null, 'primary'), hint = status(), suggestions = E('div','dk-row dk-block');
  const examples = ['어제 주문 요약', '지연 주문', '배대지 현황', '승인 대기', '소싱 현황', '자동으로 처리한 일'];
  const stamp = s => (s || '').slice(0,16).replace('T',' ');
  const active = () => !document.getElementById('p-tasks').hidden && !document.hidden && !document.getElementById('login');
  let current = null, ticket = 0, sending = false, retry, timer, messages = [];
  input.required = true; input.maxLength = 320; input.autocomplete = 'off';
  send.type = 'submit';
  choose.setAttribute('aria-label', '최근 질문 기록');
  feed.setAttribute('aria-label','저장된 질문과 답변');
  const fresh = button('새 질문', () => { start(); input.focus(); });
  const refresh = button('기록 새로고침', () => load(), 'ghost');
  head.append(E('h2', '', '업무 질문'), fresh, refresh);
  form.append(field('장부에서 확인할 내용', input), send);
  panel.append(head, E('p','dq-foot', '주문·배송·소싱과 할 일을 조회해요. 연락처와 계정 정보는 빼 주세요.'),
    field('최근 질문 기록', choose), feed, watch, form, suggestions, hint);
  root.append(panel);
  function buttons(list) {
    suggestions.replaceChildren(...list.map(text => button(text, () => {
      if (!sending) ask(text, !current).catch(e => say(hint, e.message, true));
    },'ghost')));
  }
  function start() {
    if (sending) return;
    clearTimeout(timer); ticket++; current = null; messages = []; retry = null;
    choose.value = ''; input.value = ''; input.placeholder = '어제 들어온 주문은 몇 건이야?';
    feed.replaceChildren(); watch.replaceChildren(); say(hint,''); buttons(examples);
  }
  function saveTable(result) {
    const cell = value => {
      const s = String(value ?? '');
      return '"' + (/^\s*[=+\-@]/.test(s) ? "'" : '') + s.replaceAll('"','""') + '"';
    };
    const csv = [result.columns,...result.rows].map(r => r.map(cell).join(',')).join('\r\n');
    const link = E('a'), url = URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}));
    link.download = '업무조회-' + result.at.slice(0,10) + '.csv'; link.href = url; link.click();
    setTimeout(() => URL.revokeObjectURL(url),1000);
  }
  function reply(m) {
    const section = E('article','dq-reply'), result = m.result;
    section.append(E('p','dk-dim', (m.automatic ? '자동 확인 · ' : '') + stamp(m.at) + ' · ' + m.question),
      E('p','',result.summary));
    if (result.rows.length) {
      const box = E('div','dq-data'), table = E('table');
      table.setAttribute('aria-label',result.source);
      for (const [idx, row] of [result.columns, ...result.rows].entries()) {
        const tr = E('tr');
        for (const v of row) tr.append(E(idx ? 'td' : 'th', '', String(v ?? '미확인')));
        table.append(tr);
      }
      box.append(table); section.append(box);
    }
    const links = E('div','dk-row');
    if (result.source) links.append(E('span','dq-foot', result.source + (result.at ? ' · 자료 갱신 ' + stamp(result.at) : '')));
    if (result.page) links.append(button('관련 화면', () => window.showTab(result.page), 'ghost'));
    if (result.rows.length) links.append(button('표 내려받기', () => saveTable(result), 'ghost'));
    if (links.children.length) section.append(links);
    return section;
  }
  function render(data, older = false) {
    if (older && data.version !== current?.version) { load(data.id); return; }
    const prevHeight = feed.scrollHeight;
    const empty = E('option','','새 대화'); empty.value = '';
    choose.replaceChildren(empty);
    for (const t of data.threads) {
      const o = E('option','',(t.due ? '추적 중 · ' : '') + t.title + ' · ' + stamp(t.updated));
      o.value = t.id; choose.append(o);
    }
    choose.value = data.id;
    messages = older ? [...data.replies, ...messages] : data.replies;
    current = data.id ? data : null;
    feed.replaceChildren(); watch.replaceChildren();
    if (data.more) feed.append(button('이전 기록', () => load(data.id, messages[0].seq), 'ghost'));
    for (const m of messages) feed.append(reply(m));
    feed.scrollTop = older ? feed.scrollHeight - prevHeight : feed.scrollHeight;
    if (data.watching) {
      watch.append(E('p','dk-dim', '추적 중 · ' + data.watching + ' · 다음 ' + stamp(data.due) +
        (data.checked ? ' · 마지막 확인 ' + stamp(data.checked) : '') + ' · 종료 ' + stamp(data.until)),
        button('추적 끝내기', () => schedule('unfollow')));
    } else if (data.can_watch) {
      watch.append(E('p','dk-dim','한 시간마다 같은 조건으로 확인하고 답이 바뀌면 이 대화에 남겨요.'),
        button('하루 동안 추적', () => schedule('follow')));
    } else if (data.checked) {
      watch.append(E('p','dk-dim', stamp(data.checked) + '에 자동 확인을 마쳤어요.'));
    }
    input.placeholder = data.id ? '이어서 물어보세요' : '어제 들어온 주문은 몇 건이야?';
    buttons(messages.at(-1)?.result.prompts || examples);
    clearTimeout(timer);
    if (data.watching && active()) timer = setTimeout(() => load(), 60000);
  }
  async function load(id = current?.id || '', before = 0) {
    if (sending || !active()) return;
    const n = ++ticket;
    try {
      const d = await request({op:'history', thread:id, before});
      if (n === ticket) { render(d, !!before); say(hint,''); }
    } catch (e) { if (n === ticket) { choose.value = current?.id || ''; say(hint,e.message,true); } }
  }
  function lock(b) {
    sending = b; send.disabled = input.disabled = fresh.disabled = choose.disabled = refresh.disabled = b;
  }
  async function schedule(op) {
    if (sending || !current) return;
    const n = ++ticket; lock(true);
    try {
      const d = await request({op,thread:current.id,version:current.version});
      if (ticket === n) {render(d); say(hint,'');}
    } catch(e) { say(hint,e.message,true); }
    finally { lock(false); }
  }
  async function ask(question, first = false) {
    if (sending) throw new Error('앞 질문을 확인하고 있어요.');
    const body = {op:'question',question,thread:first ? '' : current?.id || '',version:first ? 0 : current?.version || 0};
    const fingerprint = JSON.stringify(body);
    if (retry?.fingerprint !== fingerprint) retry = {fingerprint,nonce:nonce()};
    const n = ++ticket;
    lock(true); say(hint,'조회하고 있어요.');
    try {
      const d = await request({...body, nonce:retry.nonce});
      if (n === ticket) {
        retry = null; render(d); say(hint,'');
        if (input.value.trim() === question) input.value = '';
      }
    } finally { lock(false); }
  }
  window.askDesk = text => ask(text,true);
  form.onsubmit = ev => {
    ev.preventDefault();
    if (input.value.trim()) ask(input.value.trim(),!current).catch(e=>say(hint,e.message,true));
  };
  choose.onchange = () => { if (choose.value) load(choose.value); else start(); };
  document.addEventListener('barun:page',e=>{ if(e.detail==='tasks') load(); else clearTimeout(timer); });
  document.addEventListener('barun:login',()=>{ lock(false); start(); choose.replaceChildren(); load(); });
  document.addEventListener('visibilitychange',()=>{ if(active()) load(); });
  start();
  if (active()) load();
})();
