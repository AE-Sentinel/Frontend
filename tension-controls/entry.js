import { Amplify } from 'aws-amplify';
import { fetchAuthSession } from 'aws-amplify/auth';
import { installControls } from './controls.js';

// The same Cognito session as the operating app; no keys or device certificates in the browser.
Amplify.configure({ Auth: { Cognito: {
  userPoolId: 'ap-northeast-2_sklohYdWP', userPoolClientId: '63get5712jaqcn7t28kt5o7ovv',
} } });
const API = 'https://7vrzqs3ekb.execute-api.ap-northeast-2.amazonaws.com/v1/settings/tension-thresholds';

installControls(async (method, body) => {
  const session = await fetchAuthSession();
  const token = session.tokens?.idToken?.toString();
  if (!token) throw new Error('로그인 후 역치를 변경할 수 있습니다.');
  const response = await fetch(API, {
    method, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(8000),
  });
  const result = await response.json();
  if (!response.ok || result.error) throw new Error(result.error?.message || `통신 오류 (${response.status})`);
  return result.data;
});
