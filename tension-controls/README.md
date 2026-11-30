# 운영 역치 설정 모듈

2026-11-30 Amplify main job 19에 배포한 모듈의 소스다. 자체 Shadow DOM 설정 패널을 붙인다. 2026-11-30부터 부착 위치는 환경 설정 화면의 `#tension-threshold-slot`이다(이전: 관제 화면 `.pn-tension` 뒤). 운영 당시 최신 React 소스가 Git에 없어 기존 운영 자산을 보존하는 별도 번들로 배포했다. 현재 Frontend main의 React 코드는 변경하지 않는다.

```sh
cd tension-controls
npm ci
npm test
npm run build
```

`dist/tension-controls-v3.js`를 `frontend/public/assets/`에 복사해 커밋하고 index.html의 head에 `<script defer src="/assets/tension-controls-v3.js"></script>`가 있는지 확인한다. 루트 `npm run build`만으로 이 추가 모듈이 자동 포함되지는 않는다. 기존 운영 배포본에 이미 있는 스크립트 태그를 중복 추가하지 않는다.

이 번들은 별도 Amplify 인스턴스로 기존 Cognito 세션을 사용한다. `entry.js`를 앱에 직접 import해 기존 Amplify OAuth 설정을 덮어쓰지 않는다. 다른 환경에 배포할 때 entry.js의 공개 Cognito/API 식별자를 해당 환경으로 변경한다. 인증서와 개인키는 필요 없다.

후속 React 통합 시 controls.js/logic.mjs의 동작과 검증 로직을 옮기고 기존 앱의 API·인증 모듈을 재사용한다.

[백엔드](https://github.com/AWS-PBL-6/Backend/tree/feat/live-tension-thresholds) · [게이트웨이](https://github.com/AWS-PBL-6/Edge-IoT/tree/feat/live-tension-thresholds/edge-iot) · [운영 문서](https://github.com/AWS-PBL-6/docs/blob/feat/live-tension-thresholds/docs/operations/tension-threshold-controls.md)
