// 홈 업데이트 소식은 제목 한 줄로 표시하고 펼치면 이번 변경과 이전 내역을 보여 준다.
(() => {
  const KEY = 'barun.upd.seen';
  const E = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const seen = () => { try { return new Set(JSON.parse(localStorage.getItem(KEY) || '[]')); } catch (e) { return new Set(); } };
  const mark = (id) => { try { const s = seen(); s.add(id); localStorage.setItem(KEY, JSON.stringify([...s].slice(-50))); } catch (e) { /* 기억 못 해도 화면은 그대로 */ } };
  let data = null;

  const css = E('style');
  css.textContent = `
    #upd-sec { border: 2px solid var(--blue); background: var(--card); }
    #upd-sec.folded { border-width: 1px; border-color: var(--line); }
    #upd-sec .upd-h { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
    #upd-sec .upd-title { flex:1; min-width:0; overflow:hidden; white-space:nowrap; text-overflow:ellipsis; }
    #upd-sec details[open] .upd-title { white-space:normal; }
    #upd-sec details[open] .upd-arrow { transform: rotate(180deg); }
    #upd-sec .upd-h::before, #upd-sec .upd-h::after { display:none; }
    #upd-sec .upd-pill { display: inline-flex; align-items: center; height: 20px; padding: 0 8px; border-radius: 10px; background: var(--blue-bg); color: var(--blue-ink); font-size: 12px; font-weight: 600; }
    #upd-sec .upd-lead { margin: 6px 0 10px; color: var(--muted); }
    #upd-sec .upd-group { margin: 10px 0 4px; font-weight: 700; font-size: 14px; }
    #upd-sec ul.upd-list { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 8px; }
    #upd-sec ul.upd-list li { border: 1px solid var(--line); border-radius: 8px; padding: 8px 10px; }
    #upd-sec ul.upd-list li b { display: block; margin-bottom: 2px; }
    #upd-sec ul.upd-list li .q { display: block; margin-top: 4px; font-size: 12px; color: var(--blue-ink); }
    #upd-sec ul.upd-list li .c { font-size: 11px; color: var(--ink-muted); margin-left: 4px; }
    #upd-sec details.upd-old { margin-top: 10px; }
    #upd-sec details.upd-more summary { cursor: pointer; color: var(--blue-ink); font-weight: 600; }
    #upd-sec details.upd-old summary { cursor: pointer; color: var(--muted); }
    @media (max-width: 600px) { #upd-sec ul.upd-list { grid-template-columns: 1fr; } }
  `;
  document.head.append(css);

  function items(u, wrap) {
    for (const [kind, label] of Object.entries(data.kinds || {})) {
      const xs = u.items.filter((i) => i.kind === kind);
      if (!xs.length) continue;
      wrap.append(E('div', 'upd-group', `${label} ${xs.length}`));
      const ul = E('ul', 'upd-list');
      for (const i of xs) {
        const li = E('li'); const b = E('b', null, i.title);
        if (i.commit) b.append(E('span', 'c', i.commit));
        li.append(b, E('span', null, i.desc));
        if (i.quote) li.append(E('span', 'q', `“${i.quote}”`));
        ul.append(li);
      }
      wrap.append(ul);
    }
  }

  function render() {
    const home = document.getElementById('p-home');
    const ups = (data && data.updates) || [];
    let c = document.getElementById('upd-sec');
    if (!home || !ups.length) { if (c) c.hidden = true; return; }
    if (!c) { c = E('div', 'card'); c.id = 'upd-sec'; const st = home.querySelector('.card.status'); if (st) st.after(c); else home.prepend(c); }
    const u = ups[0], done = seen().has(u.id);
    c.hidden = false; c.textContent = ''; c.classList.toggle('folded', done);
    const details = E('details', 'upd-more');
    const h = E('summary', 'upd-h');
    h.append(E('span', 'upd-pill', done ? '업데이트' : '새 소식'), E('span', '', u.at.slice(5).replace('-', '/')),
      E('span', 'upd-title', u.title), E('span', 'upd-arrow', '⌄'));
    details.append(h);
    if (u.lead) details.append(E('p', 'upd-lead', u.lead));
    items(u, details);
    c.append(details);
    details.ontoggle = () => {
      if (details.open) { mark(u.id); h.firstChild.textContent = '업데이트'; c.classList.add('folded'); }
    };
    const old = ups.slice(1);
    if (old.length) {
      const d = E('details', 'upd-old'); d.append(E('summary', null, `지난 업데이트 ${old.length}개`));
      for (const o of old) { const box = E('div'); box.append(E('div', 'upd-group', `${o.at} · ${o.title}`)); items(o, box); d.append(box); }
      details.append(d);
    }
  }

  document.addEventListener('barun:login', load);
  async function load() {
    if (document.getElementById('login')) return;
    try { const r = await (window.barunFetch || fetch)('/api/updates'); if (r.ok) { data = await r.json(); render(); } } catch (e) { /* 못 읽으면 카드 없이 */ }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', load); else load();
  document.addEventListener('barun:page', (e) => { if (e.detail === 'home') render(); });
})();
