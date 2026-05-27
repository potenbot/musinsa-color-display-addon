# 무신사 컬러 옵션 툴팁 확장프로그램

무신사 상품 페이지에서 **컬러 옵션 이미지에 마우스오버**하면 해당 상품의 정확한 컬러명이 포함된 **상품명을 툴팁으로 표시**해주는 크롬 확장프로그램입니다.

## 설치 방법

1. 이 폴더 전체를 원하는 위치에 압축 해제 (또는 그냥 보관)
2. 크롬 브라우저에서 `chrome://extensions/` 접속
3. 우측 상단 **개발자 모드** 토글 ON
4. **압축해제된 확장 프로그램을 로드합니다** 클릭
5. 이 폴더(`musinsa-color-tooltip`) 선택

## 사용 방법

1. 무신사 상품 상세 페이지 접속 (`https://www.musinsa.com/products/...`)
2. 컬러 옵션 이미지에 마우스를 올리면 툴팁이 표시됨
3. 마우스를 내리면 툴팁이 사라짐

## 동작 원리

- `a[data-item-id]` 속성을 가진 컬러 옵션 앵커 태그를 감지
- `mouseenter` 시 해당 상품 URL로 fetch 요청을 보내 HTML에서 상품명 파싱
- 파싱된 상품명은 캐시에 저장 (같은 상품 재호버 시 즉시 표시)
- MutationObserver로 SPA 페이지 전환에도 대응

## 파일 구조

```
musinsa-color-tooltip/
├── manifest.json   # 확장프로그램 설정
├── content.js      # 메인 로직 (툴팁 + 상품명 fetch)
├── tooltip.css     # 툴팁 스타일
├── icon16.png
├── icon48.png
└── icon128.png
```
