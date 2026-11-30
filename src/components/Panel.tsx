import { useEffect, useState, type ReactNode } from "react";
import { Maximize2, Minimize2, TriangleAlert } from "lucide-react";
import { Skeleton } from "./Skeleton";

const hhmm = (iso: string) =>
  new Date(iso).toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit", hour12: false });

/** 패널 공통 틀: 제목, 데이터 기준 시각, 보조 동작, 로딩(스켈레톤)·빈 상태·오류. */
export function Panel({
  title,
  at,
  actions,
  error,
  loading,
  empty,
  className = "",
  guide,
  skeleton,
  expandable = true,
  children,
}: {
  title: ReactNode;
  at?: string | null;
  actions?: ReactNode;
  error?: string | null;
  loading?: boolean;
  empty?: string | false;
  className?: string;
  guide?: string;
  /** 로딩 중 표시할 스켈레톤. 실제 콘텐츠 배치에 맞춤. 없으면 목록 행 3개. */
  skeleton?: ReactNode;
  /** 헤더의 "전체 보기"로 카드를 화면 크기로 확대. 기본 사용. */
  expandable?: boolean;
  children?: ReactNode;
}) {
  const [full, setFull] = useFullView();
  return (
    <>
    {full && <div className="full-backdrop" onClick={() => setFull(false)} aria-hidden />}
    <section
      className={`card pn ${className} ${full ? "pn--full" : ""}`}
      aria-busy={loading}
      data-guide={guide}
      role={full ? "dialog" : undefined}
      aria-modal={full || undefined}
    >
      <div className="pn-head">
        <h2>{title}</h2>
        <span className="pn-meta">
          {at && <time dateTime={at}>기준 {hhmm(at)}</time>}
          {actions}
          {expandable && <FullViewButton full={full} onToggle={() => setFull(!full)} />}
        </span>
      </div>
      {error && (
        <p className="pn-error" role="alert">
          <TriangleAlert size={16} aria-hidden />
          {error}
        </p>
      )}
      {loading ? (
        skeleton ?? <Skeleton />
      ) : empty ? (
        <p className="pn-empty">{empty}</p>
      ) : (
        <div className="pn-body">{children}</div>
      )}
    </section>
    </>
  );
}

/** 카드 확대 상태. 확대 중에는 Esc로 닫고 뒤 페이지 스크롤을 잠금. 카드 요소를 다시 만들지 않아 3D, 대화 상태가 유지됨. */
export function useFullView() {
  const [full, setFull] = useState(false);
  useEffect(() => {
    if (!full) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setFull(false);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [full]);
  return [full, setFull] as const;
}

export function FullViewButton({ full, onToggle }: { full: boolean; onToggle: () => void }) {
  return (
    <button type="button" className="btn-sm full-toggle" onClick={onToggle} aria-label={full ? "전체 보기 닫기" : "전체 보기"}>
      {full ? <Minimize2 size={14} aria-hidden /> : <Maximize2 size={14} aria-hidden />}
      {full ? "닫기" : "전체 보기"}
    </button>
  );
}
