import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Clock3, Plus, Trash2 } from "lucide-react";
import { api } from "../lib/api";
import type { EmailRecipient } from "../lib/types";

/** 경보 이메일 수신자: SNS 경보 토픽의 이메일 구독을 조회, 추가, 삭제. */
export function EmailRecipientsManage() {
  const [recipients, setRecipients] = useState<EmailRecipient[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setRecipients(await api.listEmailRecipients());
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "이메일 수신자 조회 실패");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const add = async () => {
    const value = email.trim();
    if (!value) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await api.addEmailRecipient(value);
      setEmail("");
      setNotice(`${value}로 확인 메일을 보냈습니다. 메일의 확인 링크를 누르면 경보 수신이 시작됩니다.`);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "이메일 수신자 추가 실패");
    } finally {
      setBusy(false);
    }
  };

  const remove = async (recipient: EmailRecipient) => {
    if (!recipient.id || !window.confirm(`${recipient.email} 이메일 수신자를 삭제할까요?`)) return;
    setBusy(true);
    try {
      await api.deleteEmailRecipient(recipient.id);
      setRecipients((prev) => prev.filter((r) => r.id !== recipient.id));
    } catch (e) {
      setError(e instanceof Error ? e.message : "삭제 실패");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h2>이메일 수신자</h2>
          <div className="muted" style={{ fontSize: 14 }}>
            CAUTION/DANGER 이벤트 발생 시 경보 이메일을 받습니다. 추가하면 확인 메일이 발송되고, 수신자가 확인해야 수신이
            시작됩니다.
          </div>
        </div>
      </div>

      <form
        className="recipient-row"
        style={{ marginBottom: 12 }}
        onSubmit={(e) => {
          e.preventDefault();
          void add();
        }}
      >
        <input
          className="input-light"
          type="email"
          required
          placeholder="수신할 이메일 주소"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          disabled={busy}
          aria-label="수신할 이메일 주소"
          style={{ flex: 1 }}
        />
        <button className="btn btn-accent btn-icon" type="submit" disabled={busy || !email.trim()}>
          <Plus size={14} /> 수신자 추가
        </button>
      </form>

      {error && <div className="banner-danger">{error}</div>}
      {notice && <div className="alert-msg">{notice}</div>}

      {loading ? (
        <div className="center" style={{ padding: 40 }}>
          <div className="spin" />
        </div>
      ) : (
        <div className="recipient-list">
          {recipients.map((r) => (
            <div className="recipient-row" key={r.id ?? `pending-${r.email}`}>
              <div className="recipient-main">
                <span className={`recipient-status ${r.status === "CONFIRMED" ? "recipient-status--on" : "recipient-status--off"}`}>
                  {r.status === "CONFIRMED" ? <CheckCircle2 size={15} /> : <Clock3 size={15} />}
                </span>
                <strong>{r.email}</strong>
              </div>
              <span className="badge">{r.status === "CONFIRMED" ? "수신 중" : "확인 대기"}</span>
              <span className="row-actions">
                {r.id ? (
                  <button className="btn-sm btn-danger" disabled={busy} onClick={() => remove(r)}>
                    <Trash2 size={13} /> 삭제
                  </button>
                ) : (
                  <span className="muted" style={{ fontSize: 14 }} title="SNS는 확인 전 구독을 삭제할 수 없습니다. 3일 뒤 자동 만료됩니다.">
                    확인 전 삭제 불가
                  </span>
                )}
              </span>
            </div>
          ))}
          {recipients.length === 0 && <div className="muted">등록된 이메일 수신자가 없습니다.</div>}
        </div>
      )}
    </div>
  );
}
