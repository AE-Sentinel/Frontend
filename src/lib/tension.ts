import { useEffect, useState } from "react";
import type { LineStatus, RiskLevel, TensionSnapshot } from "./types";

/** 장력센서(로드셀 2채널) 임계값 경고 표시 규칙. 판정은 아두이노가 하고 화면은 전송된 상태만 반영함.
 *  값은 영점 대비 ADC count 변화량이며 Hz, N, AI 확률로 바꾸지 않음. */

/** 0.5초 주기 프레임이 이 시간 동안 없으면 통신 끊김(게이트웨이, 인터넷, AWS 구간). */
export const TENSION_STALE_MS = 5_000;
/** 마지막 프레임이 이보다 오래되면 장력 표시를 끔. 시연 종료 뒤 계류삭이 기존 표시로 복귀함. */
export const TENSION_HIDE_MS = 30 * 60_000;

export const TENSION_METHOD = "장력센서 임계값 경고";
export const TENSION_UNIT = "ADC count";

const STATE_LABEL = ["센서 대기", "영점 설정 중", "경보 비활성", "감시 중", "장력 경고", "센서 오류", "경광등 테스트"];

/** DANGER 경고, NORMAL 감시 중, WARN 센서 오류와 테스트, OFF 대기, 영점, 비활성, 끊김(정상 아님). */
export type TensionTone = "DANGER" | "NORMAL" | "WARN" | "OFF";

/** 기존 위험 색상 체계로 표시할 때의 대응. OFF는 호출 측에서 회색(비활성)으로 그림. */
export const TENSION_RISK: Record<TensionTone, RiskLevel> = { DANGER: "DANGER", WARN: "CAUTION", NORMAL: "NORMAL", OFF: "NORMAL" };

export interface TensionView {
  tone: TensionTone;
  label: string;
  /** 통신 끊김: 화면이 최신 프레임을 받지 못함. 아래 값은 마지막 수신값. */
  stale: boolean;
}

function seenAt(t: TensionSnapshot): number {
  return t.seenAt ?? Date.parse(t.receivedAt);
}

/** null이면 장력 표시 대상 아님(프레임 없음 또는 30분 경과). */
export function tensionView(t: TensionSnapshot | null | undefined, nowMs: number): TensionView | null {
  if (!t) return null;
  const age = nowMs - seenAt(t);
  if (!Number.isFinite(age) || age > TENSION_HIDE_MS) return null;
  // 통신 끊김: 게이트웨이→AWS→화면 구간. 수신 끊김: 아두이노→게이트웨이 구간(link=LOST).
  if (age > TENSION_STALE_MS) return { tone: "OFF", label: "통신 끊김", stale: true };
  if (t.link === "LOST") return { tone: "OFF", label: "수신 끊김", stale: false };
  const label = STATE_LABEL[t.state ?? -1] ?? "상태 미상";
  if (t.state === 4) return { tone: "DANGER", label, stale: false };
  if (t.state === 3) return { tone: "NORMAL", label, stale: false };
  if (t.state === 5 || t.state === 6) return { tone: "WARN", label, stale: false };
  return { tone: "OFF", label, stale: false };
}

export const fmtCount = (v: number | null | undefined) => (v == null ? "—" : v.toLocaleString("ko-KR"));

export function tensionLines(lines: LineStatus[], nowMs: number): { line: LineStatus; t: TensionSnapshot; view: TensionView }[] {
  return lines
    .flatMap((line) => {
      const view = tensionView(line.tension, nowMs);
      return view && line.tension ? [{ line, t: line.tension, view }] : [];
    })
    .sort((a, b) => a.t.channel - b.t.channel);
}

/** 1초마다 현재 시각으로 다시 그림. 장력 데이터가 있을 때만 타이머를 둠. */
export function useNow(active: boolean, ms = 1_000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const t = window.setInterval(() => setNow(Date.now()), ms);
    return () => window.clearInterval(t);
  }, [active, ms]);
  return now;
}
