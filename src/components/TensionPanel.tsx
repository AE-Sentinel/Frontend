import { Siren, TriangleAlert } from "lucide-react";
import { Panel } from "./Panel";
import { lineName } from "../lib/realVesselMooring";
import { fmtCount, TENSION_METHOD, TENSION_UNIT, TENSION_ZONE_M, tensionLines, useNow, type TensionTone } from "../lib/tension";
import type { LineStatus } from "../lib/types";

const BADGE: Record<TensionTone, string> = { DANGER: "DANGER", NORMAL: "NORMAL", WARN: "CAUTION", OFF: "OFFLINE" };

const hms = (iso: string) =>
  new Date(iso).toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });

/** 센서별 변화량, 켜짐 기준, 해제 기준, 경고 상태. always면 수신 전에도 센서 1, 2를 "수신 대기"로 표시. */
export function TensionPanel({
  lines,
  onSelectLine,
  always = false,
}: {
  lines: LineStatus[];
  onSelectLine?: (line: LineStatus) => void;
  always?: boolean;
}) {
  const now = useNow(lines.some((l) => l.tension));
  const items = tensionLines(lines, now, false);
  if (!items.length) {
    if (!always) return null;
    return (
      <Panel title={TENSION_METHOD} className="pn-tension" actions={<span>단위 {TENSION_UNIT}</span>}>
        <ul className="tn-list">
          {[1, 2].map((ch) => (
            <li key={ch}>
              <div className="tn-row tn-row--OFF">
                <span className="tn-name">
                  <b>센서 {ch}</b>
                </span>
                <span className="badge badge--OFFLINE">
                  <span className="dot dot--OFFLINE" />
                  수신 대기
                </span>
                <dl className="tn-vals is-stale">
                  <div><dt>변화량</dt><dd>—</dd></div>
                  <div><dt>켜짐 기준</dt><dd>—</dd></div>
                  <div><dt>해제 기준</dt><dd>—</dd></div>
                </dl>
              </div>
            </li>
          ))}
        </ul>
        <p className="tn-note">게이트웨이에서 아직 받은 데이터가 없습니다. 게이트웨이를 실행하면 측정값이 표시됩니다.</p>
      </Panel>
    );
  }
  const latest = items.reduce((a, b) => (Date.parse(b.t.observedAt) > Date.parse(a.t.observedAt) ? b : a));
  const live = !latest.view.stale && latest.t.link === "OK";
  return (
    <Panel title={TENSION_METHOD} at={latest.t.receivedAt} className="pn-tension" actions={<span>단위 {TENSION_UNIT}</span>}>
      <ul className="tn-list">
        {items.map(({ line, t, view }) => {
          const body = (
            <>
              <span className="tn-name">
                <b>센서 {t.channel}</b> {lineName(line.lineId)}
              </span>
              <span className={`badge badge--${BADGE[view.tone]}`}>
                <span className={`dot dot--${BADGE[view.tone]}`} />
                {view.label}
              </span>
              <dl className={`tn-vals ${view.stale || t.link === "LOST" ? "is-stale" : ""}`}>
                <div>
                  <dt>변화량</dt>
                  <dd>{t.link === "OK" ? fmtCount(t.change) : "—"}</dd>
                </div>
                <div>
                  <dt>켜짐 기준</dt>
                  <dd>{fmtCount(t.onCount)}</dd>
                </div>
                <div>
                  <dt>해제 기준</dt>
                  <dd>{fmtCount(t.offCount)}</dd>
                </div>
              </dl>
            </>
          );
          return (
            <li key={line.lineId}>
              {onSelectLine ? (
                <button type="button" className={`tn-row tn-row--${view.tone}`} onClick={() => onSelectLine(line)}>
                  {body}
                </button>
              ) : (
                <div className={`tn-row tn-row--${view.tone}`}>{body}</div>
              )}
            </li>
          );
        })}
      </ul>
      <p className="tn-foot">
        경광등 {live ? `${latest.t.relay ? "ON" : "OFF"} (릴레이 출력 명령)` : "상태 확인 불가"} · 자동 경보{" "}
        {live ? (latest.t.armed ? "활성" : "해제") : "확인 불가"} · {latest.t.transport} · 마지막 수신 {hms(latest.t.receivedAt)}
      </p>
      <p className="tn-note">
        영점 대비 ADC 변화량입니다. 실제 장력(N)이나 AI 파단 확률이 아닙니다. 경고 시 위험 반경 {TENSION_ZONE_M} m는 계산값이
        아닌 표시용 기준입니다.
      </p>
    </Panel>
  );
}

/** 3D 장면 상단 배너: 장력 경고(빨강), 수신 끊김과 센서 오류(주의). */
export function TensionBanner({ lines, onSelectLine }: { lines: LineStatus[]; onSelectLine: (line: LineStatus) => void }) {
  const now = useNow(lines.some((l) => l.tension));
  const items = tensionLines(lines, now);
  const alarms = items.filter((i) => i.view.tone === "DANGER");
  if (alarms.length) {
    return (
      <section className="twin-banner" role="alert">
        <Siren size={22} aria-hidden className="twin-banner-icon" />
        <div>
          <b>
            {TENSION_METHOD} · {alarms.map((a) => `센서 ${a.t.channel} ${lineName(a.line.lineId)}`).join(", ")}
          </b>
          <p>
            {alarms
              .map((a) => `변화량 ${fmtCount(a.t.change)} ${TENSION_UNIT} (켜짐 ${fmtCount(a.t.onCount)} / 해제 ${fmtCount(a.t.offCount)})`)
              .join(" · ")}{" "}
            · 경광등 {alarms[0].t.relay ? "ON" : "OFF"} · 기준 반경 {TENSION_ZONE_M} m(표시용) 밖 대피 유도
          </p>
        </div>
        <button className="btn-sm" onClick={() => onSelectLine(alarms[0].line)}>
          상세
        </button>
      </section>
    );
  }
  const faults = items.filter((i) => i.view.stale || i.t.link === "LOST" || i.t.state === 5);
  if (!faults.length) return null;
  return (
    <section className="twin-banner twin-banner--warn" role="status">
      <TriangleAlert size={22} aria-hidden className="twin-banner-icon" />
      <div>
        <b>
          복합센서 {faults[0].view.label} · {faults.map((f) => `센서 ${f.t.channel}`).join(", ")}
        </b>
        <p>
          {faults[0].view.stale
            ? "정상 여부를 확인할 수 없습니다. 노트북 게이트웨이 실행과 인터넷 연결을 확인하십시오."
            : faults[0].t.link === "LOST"
              ? "정상 여부를 확인할 수 없습니다. 블루투스 또는 USB 연결과 아두이노 전원을 확인하십시오."
              : "센서 배선(D3/D4, D5/D6)을 확인한 뒤 USB 시리얼에서 TARE를 실행하십시오."}
        </p>
      </div>
    </section>
  );
}
