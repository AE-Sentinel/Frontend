export function validateValues(values) {
  if (!Array.isArray(values) || values.length !== 2) throw new Error('센서 1·2의 역치를 모두 입력해 주세요.');
  return values.map((v, i) => {
    if (!Number.isInteger(v.on) || !Number.isInteger(v.off) || v.on < 100 || v.on > 1000000 || v.off < 0 || v.off >= v.on)
      throw new Error(`센서 ${i + 1}: 켜짐은 100~1,000,000, 꺼짐은 0 이상이며 켜짐보다 작아야 합니다.`);
    return { on: v.on, off: v.off };
  });
}

export function readbackMatches(status, command) {
  return Boolean(status?.online && status.serverTimeMs <= command.expiresAtMs && status.channels?.length === 2 && status.channels.every((c, i) =>
    c.online && c.channel === i + 1 && c.onCount === command.values[i].on && c.offCount === command.values[i].off
    && Date.parse(c.observedAt) >= command.issuedAtMs));
}
