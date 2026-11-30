import { validateValues, readbackMatches } from './logic.mjs';

const fmt = n => Number.isFinite(n) ? n.toLocaleString('ko-KR') : '—';
const labels = ['대기', '영점 설정 중', '감시 중지', '감시 중', '복합센서 경고', '센서 오류', '경광등 시험'];

export function installControls(api) {
  if (document.getElementById('ae-tension-controls')) return;
  const host = document.createElement('section');
  host.id = 'ae-tension-controls';
  host.setAttribute('aria-label', '복합센서 역치 실시간 설정');
  const layout = document.createElement('style');
  layout.textContent = '.dash-rail:has(>#ae-tension-controls[data-expanded="true"]){overflow-y:auto}.dash-rail:has(>#ae-tension-controls[data-expanded="true"])>.pn-guide{flex:none}';
  host.append(layout);
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = `<style>
    :host{display:block;flex:none;margin:12px 0;color:#152c46;font-family:inherit}
    *{box-sizing:border-box} details{background:#fff;border:1px solid #c9d9eb;border-radius:12px;overflow:hidden}
    summary{display:flex;align-items:center;justify-content:space-between;gap:8px;cursor:pointer;padding:14px 16px;font-weight:750;font-size:14px;list-style:none}
    summary::-webkit-details-marker{display:none} summary::after{content:'＋';color:#1471cf;font-size:20px}
    details[open] summary::after{content:'−'} summary:focus-visible,button:focus-visible,input:focus-visible{outline:3px solid #67afff;outline-offset:2px}
    form{padding:0 16px 16px} .hint{font-size:11px;line-height:1.6;color:#61758e;margin:0 0 12px}
    fieldset{border:0;background:#f3f7fc;border-radius:8px;margin:0 0 10px;padding:12px;min-width:0}
    legend{float:left;padding:0;font-size:13px;font-weight:750} .live{clear:both;padding:5px 0 10px;font-size:12px;line-height:1.5}
    .grid{display:grid;grid-template-columns:1fr 1fr;gap:10px} label{display:block;font-size:11px;color:#526780}
    input{display:block;width:100%;border:1px solid #b8cade;border-radius:6px;margin-top:5px;padding:9px 8px;font:600 15px inherit;color:#16314d;background:#fff}
    .actual{font-size:11px;color:#5e728a;margin:8px 0 0} button{border:0;border-radius:7px;background:#0865bf;color:white;padding:11px 14px;font:700 13px inherit;cursor:pointer;width:100%}
    button:disabled{opacity:.5;cursor:default} .notice{font-size:12px;line-height:1.6;margin:10px 0 0;min-height:20px;overflow-wrap:anywhere}
    .notice[data-tone=success]{color:#168057}.notice[data-tone=error]{color:#c53131}.notice[data-tone=pending]{color:#0768bd}
    .foot{font-size:10px;color:#6e8096;line-height:1.6;margin:9px 0 0}
    :host-context([data-theme=dark]){color:#e6edf7}
    :host-context([data-theme=dark]) details{background:#152235;border-color:#3c506b}
    :host-context([data-theme=dark]) fieldset{background:#1c2e45}
    :host-context([data-theme=dark]) input{background:#0e1e32;color:#eef4ff;border-color:#536d8c}
    :host-context([data-theme=dark]) label,:host-context([data-theme=dark]) .hint,:host-context([data-theme=dark]) .actual,:host-context([data-theme=dark]) .foot{color:#adbed5}
    :host-context([data-theme=dark]) .notice[data-tone=success]{color:#69d8ab}
    :host-context([data-theme=dark]) .notice[data-tone=error]{color:#ff9a9a}
    :host-context([data-theme=dark]) .notice[data-tone=pending]{color:#81bdff}
  </style><details><summary>역치 실시간 설정</summary><form>
    <p class="hint">낮게 설정할수록 민감하게 반응합니다. 단위: ADC count</p>
    ${[1, 2].map(i => `<fieldset><legend>센서 ${i}</legend><div class="live" id="live-${i}">수신 상태 확인 중…</div>
      <div class="grid"><label for="on-${i}">경고 켜짐<input id="on-${i}" aria-label="센서 ${i} 켜짐 역치" type="number" min="100" max="1000000" step="1" required inputmode="numeric"></label>
      <label for="off-${i}">경고 꺼짐<input id="off-${i}" aria-label="센서 ${i} 꺼짐 역치" type="number" min="0" max="999999" step="1" required inputmode="numeric"></label></div>
      <p class="actual" id="actual-${i}">현재 적용값 확인 중</p></fieldset>`).join('')}
    <button type="submit" disabled>역치 적용</button><p class="notice" role="status" aria-live="polite"></p>
    <p class="foot">꺼짐 값은 켜짐 값보다 작아야 합니다. 두 값 사이에서는 이전 경고 상태를 유지합니다. 영점과 감시 상태는 바꾸지 않습니다.</p>
  </form></details>`;
  const details = root.querySelector('details'), form = root.querySelector('form');
  const button = root.querySelector('button'), notice = root.querySelector('.notice');
  const inputs = [...root.querySelectorAll('input')];
  let current = null, initialized = false, dirty = false, pending = null, sending = false, refreshing = false;
  let refreshedAt = 0, serverAt = 0;
  function message(text, tone = '') { notice.textContent = text; notice.dataset.tone = tone; }
  function render() {
    const fresh = current?.online && performance.now() - refreshedAt < 5000;
    button.disabled = !fresh || sending || !!pending;
    button.textContent = sending || pending ? '아두이노 적용 확인 중…' : '역치 적용';
    inputs.forEach(input => { input.disabled = sending || !!pending; });
    for (let i = 1; i <= 2; i++) {
      const c = current?.channels?.[i - 1];
      root.getElementById(`live-${i}`).textContent = fresh && c?.online
        ? `현재 ${fmt(c.change)} · ${labels[c.deviceState === 5 ? 5 : c.state] || '상태 확인 필요'}` : 'USB 센서 수신 끊김';
      root.getElementById(`actual-${i}`).textContent = c ? `현재 적용: 켜짐 ${fmt(c.onCount)} / 꺼짐 ${fmt(c.offCount)}` : '현재 적용값 확인 중';
      if (c && (!initialized || !dirty) && !pending && !sending && Number.isInteger(c.onCount) && Number.isInteger(c.offCount)) {
        root.getElementById(`on-${i}`).value = String(c.onCount);
        root.getElementById(`off-${i}`).value = String(c.offCount);
      }
    }
    if (current?.channels?.every(c => Number.isInteger(c.onCount))) initialized = true;
  }
  async function refresh() {
    if (refreshing || !host.isConnected || !details.open) return;
    refreshing = true;
    try {
      current = await api('GET');
      refreshedAt = performance.now(); serverAt = current.serverTimeMs;
      if (pending && readbackMatches(current, pending)) {
        pending = null; dirty = false;
        message('적용 완료 · 아두이노 응답으로 확인했습니다.', 'success');
      } else if (pending && current.serverTimeMs > pending.expiresAtMs + 2000) {
        pending = null;
        message('적용을 확인하지 못했습니다. 현재 적용값과 USB 게이트웨이를 확인한 뒤 다시 시도해 주세요.', 'error');
      }
      if (!current.online && !pending) message('USB 게이트웨이 연결 후 역치를 변경할 수 있습니다.', 'error');
      else if (current.online && notice.textContent === 'USB 게이트웨이 연결 후 역치를 변경할 수 있습니다.') message('USB 연결됨 · 역치를 변경할 수 있습니다.');
    } catch (err) {
      current = null;
      message(err.message || '연결을 확인해 주세요.', 'error');
    } finally { refreshing = false; render(); }
  }
  inputs.forEach(input => input.addEventListener('input', () => { dirty = true; }));
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (!current?.online || sending || pending) return;
    try {
      const desired = validateValues([1, 2].map(i => ({ on: root.getElementById(`on-${i}`).valueAsNumber, off: root.getElementById(`off-${i}`).valueAsNumber })));
      const expected = current.channels.map(c => ({ on: c.onCount, off: c.offCount }));
      sending = true; message('설정 요청 전송 중…', 'pending'); render();
      const result = await api('PUT', { values: desired, expected });
      if (result.status === 'ALREADY_APPLIED') { dirty = false; message('이미 아두이노에 적용된 값입니다.', 'success'); }
      else { pending = result; message('아두이노가 새 역치를 확인하면 적용 완료로 표시됩니다.', 'pending'); }
    } catch (err) { message(err.message || '설정을 보내지 못했습니다.', 'error'); }
    finally { sending = false; render(); refresh(); }
  });
  details.addEventListener('toggle', () => {
    host.dataset.expanded = String(details.open);
    if (details.open) refresh();
  });
  setInterval(() => {
    if (pending && serverAt + performance.now() - refreshedAt > pending.expiresAtMs + 2000) {
      pending = null; message('적용 확인 시간이 지났습니다. 현재 적용값을 확인해 주세요.', 'error');
    }
    if (details.open) { render(); refresh(); }
  }, 1200);
  function mount() {
    // 2026-11-30: lives in the settings tab (환경 설정), not under the dashboard tension card.
    const slot = document.getElementById('tension-threshold-slot');
    if (slot && host.parentElement !== slot) slot.append(host);
    if (!slot && host.isConnected) host.remove();
  }
  let queued = false;
  new MutationObserver(() => {
    if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; mount(); }); }
  }).observe(document.getElementById('root') || document.body, { childList: true, subtree: true });
  mount();
  return host;
}
