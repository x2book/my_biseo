# 마이 비서 (안드로이드)

캐릭터 비서 + 일정 알림 앱. 화면은 `app/src/main/assets/www` 의 웹 화면을 앱 안에서 띄우고,
이미지 저장·알람 예약·사진 고르기만 안드로이드 코드(`app/src/main/java`)가 맡습니다.

## APK 받기
`main` 브랜치에 올리면 GitHub Actions 가 APK 를 빌드해서 **Releases > latest** 에 `my-biseo.apk` 로 올립니다.
폰에서 그 파일을 내려받아 설치합니다.

## 직접 빌드
Android Studio 로 이 폴더를 열거나, JDK 17 과 Gradle 8.9 로 `gradle assembleDebug` 를 실행합니다.

## 서명 키
`app/test-signing.keystore` 는 테스트 빌드 전용 키입니다(비밀번호 `android`).
같은 키로 서명해야 기존 앱 위에 덮어 설치되어 데이터가 유지됩니다. 스토어 배포 전에는 새 키로 바꾸세요.

## 폰 내장 AI
대화 탭은 LiteRT-LM 으로 폰 안에서 AI 를 돌립니다. 모델 파일(.litertlm)은 앱에 들어 있지 않으므로
폰에 내려받은 뒤 설정 > 폰 내장 AI 대화 > "AI 모델 파일 고르기" 로 넣습니다.

## 잠금화면 비서
설정 > "잠금화면에서 비서 보기" 를 켜면 화면이 꺼질 때 비서 화면을 맨 앞으로 올려, 다시 켰을 때 잠금화면 위에 보이게 합니다.
'다른 앱 위에 표시' 권한이 필요합니다.
