// 새 기능 알림 한 곳(2026-11-13 사장님 "새로운 기능들에 대해 NEW 라고 뱃지나 화살표 등으로 알려주는 기능도 만들어줘. 누락된 곳 없는지 꼼꼼히 검증하고").
// 화면 기능을 새로 만들거나 크게 바꾸면 FEATURES에 한 줄 — {id, at: 만든 날, page: 화면 이름(index.html PAGES — ''면 화면 전체),
//   target: NEW를 붙일 글자 칸(CSS 선택자 — 없으면 그 화면 위 '새 기능' 줄), put: 'start'(칸 맨 앞에 — 옆으로 넘기는 줄 끝은 휴대폰에서 안 보임), title, desc(한 문장)}.
//  · 만든 날부터 14일만 보이고, 이 브라우저에서 확인하면 꺼짐(사람·기기마다 따로 — localStorage)
//  · 메뉴 NEW(그 화면에 아직 안 본 새 기능) · 가리킨 칸 옆 작은 NEW 표 · 칸이 없거나 아직 안 그려졌으면 화면 위 '새 기능' 줄
//  · 한눈에 '새로 생긴 기능' 카드(맨 아래) — 누르면 그 화면으로 가서 그 칸을 반짝이고 화살표 말풍선
//  · 2026-11-15 사장님 'new도 좀 덜 강조되게 하고 아주 조금만': 옅은 바탕 작은 글자, 깜빡임 없음, 말풍선은 저절로 안 뜸(카드에서 누를 때만)
// 빠진 곳 검사: dashboard/tests/test_whatsnew.py(화면 이름·가리킨 칸이 코드에 있는지·날짜)
(() => {
  const DAYS = 14, KEY = 'barun.wn.seen';
  const FEATURES = [
    { id: 'owner-names', at: '2026-12-12', page: 'settings', target: '[data-key="orders.owner_names"]', title: '임창수·하진실 줄은 사장님 개인',
      desc: '시트 수령인이 임창수·하진실이면 재고·수익으로 세지 않아요. 해외송장이 나오면 훗타운에 그 이름·포인트 자동결제로 신청해요.' },
    { id: 'ads-boost-auto', at: '2026-12-12', page: 'settings', target: '[data-key="ads.boost_auto"]', title: '판매 끊긴 위너 상품 광고에 넣기',
      desc: '판매가 끊긴 쿠팡 위너 상품 중 수익률 12.5% 이상은 카드로 묻지 않고 켜진 광고 캠페인에 넣고 #가격에 한 줄 남겨요. 광고 수익률 1,000% 이하 빼기는 그대로 걸려요.' },
    { id: 'card-tidy', at: '2026-12-11', page: 'settings', target: '[data-key="notify.done_delete_min"]', title: '디스코드 #할-일 저절로 정리',
      desc: '완료한 카드 글은 30분 뒤 지우고, 7일째 그대로인 카드는 내려 두고, 오래전에 만든 카드에 새 일이 생기면 새 글로 맨 위에 다시 올려요. 세 숫자는 여기서 바꿔요.' },
    { id: 'decision-expire', at: '2026-12-10', page: 'settings', target: '[data-key="notify.decision_expire_days"]', title: '답 없는 결정 카드 정리',
      desc: '버튼을 14일 넘게 기다린 카드에 마지막 알림을 한 번 보내고, 3일 뒤에도 답이 없으면 정책·설정 카드만 지금 기준 그대로 두고 닫아요. 결제·발송·가격 같은 승인은 닫지 않아요.' },
    { id: 'helpseller-reply-auto', at: '2026-12-09', page: 'settings', target: '[data-key="inquiry.helpseller_reply_auto"]', title: '쿠팡 셀러지원·고객센터 문의 바로 답하기',
      desc: '배송예정일 경과 같은 문의에 주문 줄·송장처럼 확인한 사실만으로 답할 수 있으면 승인 카드 없이 답하고 #보낸-문의에 한 줄 남겨요.' },
    { id: 'card-reply', at: '2026-12-09', page: 'todo', target: '.todo .reply-toggle', title: '카드에서 에이전트에게 말하기',
      desc: '할 일 카드의 [💬 말하기]를 눌러 적어 보내면 디스코드 카드 글에 답글을 단 것처럼 에이전트가 이어서 처리해요.' },
    { id: 'updates-card', at: '2026-12-09', page: 'home', target: '#upd-sec', title: '📣 업데이트 소식',
      desc: '사장님 말씀·점검으로 고친 것을 묶어 한눈에 맨 위에 크게 보여 줘요. 디스코드 #업데이트 채널과 같은 내역이에요. [확인했어요]를 누르면 한 줄로 접혀요.' },
    { id: 'rebuy-name', at: '2026-12-08', page: 'data', title: "'구매취소' → '재구매 필요(구매처 환불)'",
      desc: '구매처가 품절 등으로 우리 구매를 환불한 줄이에요. 고객 취소와 헷갈리지 않게 이름을 바꿨어요.' },
    { id: 'hold-remind', at: '2026-12-08', page: 'settings', target: '[data-key="ship.hold_remind_h"]', title: '배대지 보류 카드 다시 알림',
      desc: '입고·출고 보류 카드는 배대지에서 보류가 풀려야 닫혀요. 그대로 이 시간이 지나면 같은 카드로 다시 알려 드려요.' },
    { id: 'order-overdue-daily', at: '2026-12-08', page: 'settings', target: '[data-key="order.late_daily_hour"]', title: '발송기한 지난 주문 매일 알림 시각',
      desc: '발송기한이 지났는데 아직 안 보낸 주문을 카드 한 장에 모아, 다 보낼 때까지 매일 이 시각에 알려 드려요.' },
    { id: 'buy-soldout', at: '2026-12-06', page: 'auto', target: '#au-buy-card', title: '막는 이유에 구매처 품절·사장님 결제',
      desc: '하리보처럼 공홈 품절이면 \'구매처 품절\', 프로헬스처럼 사장님이 결제하기로 정한 곳은 \'사장님이 결제(결정)\'로 보여요. 고칠 말도 구매처에 맞게 바꿨어요.' },
    { id: 'hakuju-deposit', at: '2026-12-04', page: 'settings', target: '[data-key="pay.hakuju_deposit_auto"]', title: '하쿠주 결제를 AI가 예치금으로',
      desc: '재팬인사이트 2차결제는 사이버머니, 체리집 상품값·배송비는 예치금으로 AI가 내요. 잔액이 모자라거나 받는 분이 다르거나 손해면 지금처럼 결제 카드가 와요.' },
    { id: 'buy-compare', at: '2026-12-04', page: 'settings', target: '[data-key="buy.compare_shops"]', title: '아마존·Chewy 값 비교해 싼 곳에서 구매',
      desc: '같은 상품을 두 곳에서 살 수 있으면 배송비까지 더해 비교하고, 더 싼 곳으로 주문을 옮겨 사요. Chewy 49달러 미만 배송비 규칙도 설정에서 바꿀 수 있어요.' },
    { id: 'generic-buy', at: '2026-12-04', page: 'settings', target: '[data-key="buy.generic_shops"]', title: '하리보·apodiscounter 등도 대신 구매',
      desc: '전용 코드가 없던 구매처 주문도 AI가 장바구니에 담아 배대지 주소로 주문서까지 준비해요. 결제까지 맡기려면 사이트에 카드를 저장하고 자동화 켜고 끄기에서 그 구매처를 켜요.' },
    { id: 'buy-shops', at: '2026-12-04', page: 'auto', target: '#au-buy-card', title: '구매처별 자동 구매와 막는 이유',
      desc: '최근 7일 해외구매 주문을 구매처마다 나눠 AI가 산 비율, 막는 이유(장치 없음·결제수단 없음·자동 결제 꺼짐·관문 걸림·로그인 풀림 등), 풀면 오르는 자동화율과 할 일을 보여 줘요.' },
    { id: 'db-hourly-keep', at: '2026-12-04', page: 'settings', target: '[data-key="infra.db_hourly_keep"]', title: '맥미니 매시 DB 사본 수',
      desc: '저장 공간이 모자라 맥미니에 남기는 1시간마다 DB 사본을 48개에서 24개로 줄였어요. 외부(GitHub) 매시 사본은 그대로 24시간치예요.' },
    { id: 'account-winner', at: '2026-12-04', page: 'settings', target: '[data-key="pricing.account_winner"]', title: '헬스플래닛도 매일 위너 되찾기',
      desc: '매일 06:30 Wing을 헬스플래닛으로 잠깐 바꿔 위너를 놓친 옵션을 바른청년과 같은 기준으로 추천가에 맞추고 바른청년으로 되돌려요. 판매 막기 옵션은 그대로 둬요.' },
    { id: 'ship-watch', at: '2026-12-03', page: 'settings', target: '[data-key="ship_watch.days"]', title: '출고소요일 어기는 상품 매일 알림',
      desc: '바른청년·헬스플래닛 쿠팡 상품 중 발송기한을 넘긴 상품을 매일 찾아, 추천 출고소요일과 함께 #할-일 카드로 물어요. [늘리기]를 눌러야만 바꿔요.' },
    { id: 'amazon-de-buy', at: '2026-12-03', page: 'settings', target: '', title: '아마존 독일도 대신 구매',
      desc: 'amazon.de 주문도 구독 할인으로 담아 훗타운 독일로 결제 화면까지 준비해요. AI가 결제까지 하려면 설정 \'AI가 실제로 결제하는 구매처\'에서 아마존 독일을 켜 주세요.' },
    { id: 'winner-follow', at: '2026-12-02', page: 'settings', target: '[data-key="winner.follow_n"]', title: '따라 내리는 판매자면 자동 인하 하루 쉼',
      desc: '위너 추천가로 내린 뒤 경쟁 판매자가 곧 또 내려 10원씩 반복되면, 그 옵션은 정한 시간 동안 자동으로 내리지 않고 #가격에 한 줄 남겨요.' },
    { id: 'same-info', at: '2026-12-02', page: 'settings', target: '[data-key="notify.same_info_h"]', title: '같은 글은 다시 안 올림',
      desc: '#가격-위너 같은 분야 채널에 같은 내용이 또 나오면 이 시간 동안은 다시 올리지 않고, 내용이 바뀌면 바로 올려요.' },
    { id: 'login-urgent', at: '2026-11-30', page: 'settings', target: '[data-key="login.urgent_sites"]', title: 'Wing 로그인 풀리면 따로 긴급 카드',
      desc: '여기 적은 사이트(기본 Wing)는 로그인이 풀리면 묶음 로그인 카드에 섞지 않고 그 사이트만의 긴급 카드로 알려요.' },
    { id: 'streak-card', at: '2026-11-30', page: 'settings', target: '[data-key="alert.streak_n"]', title: '이어서 느리거나 실패하면 카드 하나',
      desc: '장부 계산 같은 단계가 이 횟수만큼 이어 상한 시간을 넘거나 배대지 스크립트가 이어 실패하면 할 일 카드가 오고, 괜찮아지면 닫혀요.' },
    { id: 'board-runner', at: '2026-11-26', page: 'tasks', target: '#tk-sec', title: '맡긴 일의 담당 모델 확인',
      desc: 'Claude 한도로 Codex가 이어받은 일은 맡긴 일 목록에서 담당 모델과 진행 상황을 확인할 수 있어요.' },
    { id: 'helpseller-auto', at: '2026-11-25', page: 'settings', target: '[data-key="sales.helpseller_auto"]', title: '쿠팡 셀러지원 정정·결합 문의 바로 보내기',
      desc: '카탈로그 오매칭·제목·사진·수량 정정과 수량 옵션 결합 문의는 승인 카드 없이 보내고 #보낸-문의에 한 줄 남겨요. 같은 등록상품은 한 번, 실패만 카드로 와요.' },
    { id: 'inquiry-label-diff', at: '2026-11-25', page: 'settings', target: '[data-key="sourcing.inquiry_only_label_diff"]', title: '성분표가 다를 때만 제조사·배대지 문의 카드',
      desc: '국내에 다른 판매자가 있는 상품은 제조사·배대지·관세청 문의 카드 없이 등록을 이어가요. 성분표가 판매처끼리 서로 다를 때만 카드가 와요.' },
    { id: 'winner-preapprove', at: '2026-11-25', page: 'settings', target: '[data-key="pricing.winner_approve_auto"]', title: '위너 승인 카드 없이 바로 적용',
      desc: '쿠팡 위너 승인 요청 중 추천가로 바꿔도 손해가 아닌 상품은 카드 없이 바로 바꾸고 #가격에 한 줄 남겨요. 실패만 카드로 와요.' },
    { id: 'naver-delay-auto', at: '2026-11-25', page: 'settings', target: '[data-key="ship.naver_delay_auto"]', title: '네이버 발송지연 바로 넣기',
      desc: '발송기한을 못 맞출 네이버 주문은 카드 없이 발송지연(사유 해외 배송)을 바로 넣고 #주문에 한 줄 남겨요. 실패만 카드로 와요.' },
    { id: 'box-mate', at: '2026-11-25', page: 'settings', target: '[data-key="ship.box_mate_days"]', title: '아마존 한 상자 미리 확인',
      desc: '아마존·Chewy 줄은 같은 구매처에서 며칠 안에 산 송장 모르는 주문이 있으면 한 상자로 함께 올 수 있어 그 송장부터 확인하고 훗타운에 신청해요.' },
    { id: 'food-stop', at: '2026-11-25', page: 'settings', target: '[data-key="account.food_stop"]', title: '영업정지 기간 바른청년 하쿠주 멈춤',
      desc: '이 기간에는 바른청년 쿠팡 하쿠주 네 옵션을 판매중지로 두고 17시 회차도 다시 켜지 않아요.' },
    { id: 'customer-sms', at: '2026-11-25', page: 'sms', target: '#sm-title', title: '고객 안내 문자',
      desc: '고객에게 간 문자 내역, 보낼 차례인 한진 송장 안내, 문구 고치기, 시험 보내기, 서브번호·날짜 일수 같은 문자 설정을 한 화면에서 해요.' },
    { id: 'digit-gap', at: '2026-11-23', page: 'settings', target: '[data-key="price_room.digit_gap"]', title: '자동 올림은 앞자리를 안 바꿈',
      desc: '자동으로 올린 값이 맨 앞자리를 바꾸면(301,000원) 그 바로 아래(299,000원)에서 멈춰요.' },
    { id: 'sold-explore', at: '2026-11-23', page: 'settings', target: '[data-key="price_room.explore_pct"]', title: '혼자 파는 팔린 옵션 시험 인상',
      desc: '다른 판매자가 없고 팔린 적 있는 위너 옵션은 하루 한 번 조금씩 올려 보고, 노출제한·위너를 잃으면 되돌려 올릴 수 있는 값을 찾아요.' },
    { id: 'clearance-ads', at: '2026-11-23', page: 'settings', target: '[data-key="ads.clearance_auto"]', title: '위너인 떨이 재고 광고',
      desc: '센터에 오래 머문 떨이 재고가 이미 위너면 값을 내리지 않고 AI가 쿠팡 광고에 넣고, 다 팔리면 그 광고를 꺼요.' },
    { id: 'sold-min-rate', at: '2026-11-23', page: 'settings', target: '[data-key="price.sold_min_rate"]', title: '팔린 상품 최소 수익률',
      desc: '쿠팡에서 팔린 적 있는 옵션의 수익률이 이 값(기본 8%)보다 낮으면 AI가 위너를 지키는 선까지 가격을 올려요.' },
    { id: 'claim-row-color', at: '2026-11-23', page: 'data', title: '취소·반품 요청 줄 연분홍',
      desc: '취소·반품·교환 요청을 받고 아직 처리 중인 주문 줄은 연분홍, 끝난 취소·반품은 연보라로 보여요.' },
    { id: 'switches', at: '2026-11-18', page: 'switches', target: '#sw-title', title: '자동화 켜고 끄기',
      desc: 'AI가 스스로 하는 일을 업무별 토글로 켜고 꺼요. 스위치마다 무엇을 하는지와 실제 예시가 있어요.' },
    { id: 'pay-page', at: '2026-11-06', page: 'pay', target: '#py-title', title: '결제 화면',
      desc: 'AI가 결제할 카드와 적립 혜택, 구매처별 카드, AI가 쓴 금액을 한 화면에서 봐요.' },
    { id: 'sheet-row-color', at: '2026-11-09', page: 'data', title: '주문 시트 줄 색 칠하기',
      desc: '줄을 고르면 아래 막대에 색 단추가 생겨요. ⌥1~7로 칠하고 같은 키를 다시 누르면 풀려요. ⌥0은 모두 풀어요.' },
    { id: 'sheet-tab-hide', at: '2026-11-09', page: 'data', title: '탭마다 기본으로 숨긴 칸',
      desc: '일본 탭은 주문일시·국가, 기타유럽을 뺀 탭은 국가 칸을 기본으로 숨겨요. 열 보이기에서 켜면 다시 보여요.' },
    { id: 'invoice-check', at: '2026-11-09', page: 'todo', title: '송장 칸 실수 알림',
      desc: '같은 국내송장이 다른 받는 분 줄에 있거나 해외·국내 송장이 어긋나면 발송 전에 카드로 알리고 [고치기]를 보여 줘요.' },
    { id: 'jp-shop-list', at: '2026-11-10', page: 'data', title: '일본 탭 구매처 고르기',
      desc: '일본 탭 구매처 칸에서 포스트몰·재팬인사이트·amazon.co.jp 중 하나를 골라요.' },
    { id: 'shop-free-input', at: '2026-11-18', page: 'data', title: '구매처 직접입력',
      desc: '구매처 칸 목록 맨 위 직접입력을 고르면 목록에 없는 구매처도 적을 수 있어요. 비워 두면 빈칸이에요.' },
    { id: 'renewal', at: '2026-11-12', page: '', title: '현황판 새 디자인',
      desc: '모든 화면의 글·버튼·움직임을 다듬었어요. 마우스를 올리면 카드에 옅은 빛이 따라가요.' },
    { id: 'stock-clearance-days', at: '2026-11-20', page: 'settings', target: '[data-key="stock.clearance_days"]', title: '훗타운 재고 떨이 시작 일수',
      desc: '훗타운 센터에 온 지 이만큼 지난 재고 상자는 AI가 떨이에 넣어 위너가 되게 값을 내려요. 다 팔리면 원래 값으로 돌려요.' },
    { id: 'jinsight-time', at: '2026-11-17', page: 'settings', title: '재팬인사이트 점검 시각',
      desc: '하쿠주 재팬인사이트 확인·발송을 매일 09:30에 한 번 해요. 시각은 여기서 바꿀 수 있어요.' },
    { id: 'account-hold-markup', at: '2026-11-15', page: 'settings', title: '다른 쿠팡 계정 판매 막기 인상액',
      desc: '헬스플래닛 옵션을 원래 가격보다 이만큼 올려 둬요. 판매를 시작할 때 0으로 바꾸면 원래 가격으로 돌아가요.' },
    { id: 'settings-page', at: '2026-11-12', page: 'settings', target: '#st-title', title: '설정 화면',
      desc: '한도·기준 시간·자동 처리 스위치·예약 시각·AI 모델을 한곳에서 바꿔요. 칸마다 설명과 바꾸면 생기는 일이 있어요.' },
    { id: 'acct-add', at: '2026-11-12', page: 'settings', target: '#st-acct-card .card-h h2', title: '쿠팡 계정 추가',
      desc: '다른 쿠팡 계정 키를 여기서 넣으면 연결을 확인한 뒤 저장하고, 그 계정 주문도 바른청년처럼 처리해요.' },
    { id: 'loading', at: '2026-11-13', page: '', title: '불러오는 중 표시',
      desc: '자료를 받는 동안 맨 위 파란 막대, 도는 고리, 회색 뼈대가 보여요.' },
    { id: 'mobile-scroll', at: '2026-11-13', page: '', title: '휴대폰 화면 정리',
      desc: '카드 안 긴 목록은 접고 [더 보기]로 펼쳐요. 표와 업무 흐름 칸에서 손가락이 갇히지 않아요.' },
    { id: 'ship-delay', at: '2026-11-13', page: 'settings', target: '[data-key="ship.delay_days_jp"] .st-l b', title: '발송지연 안내일',
      desc: '네이버 발송지연 안내일을 오늘부터 영업일로 일본 3일·다른 나라 5일로 정해요. 한국 공휴일은 빼요.' },
    { id: 'register-acct', at: '2026-11-13', page: 'settings', target: '[data-key="account.coupang_register"] .st-l b', title: '쿠팡 등록 계정',
      desc: '새 쿠팡 상품과 수량 옵션을 어느 계정에 올릴지 골라요. 소싱 자동 등록도 이 값을 따라요.' },
    { id: 'acct-sourcing', at: '2026-11-13', page: 'sourcing', target: '#sc-acct .k', title: '쿠팡 등록 계정 표시',
      desc: '상품 발굴 맨 위에 지금 쿠팡 등록 계정과 [바꾸기]가 있어요.' },
    { id: 'acct-catalog', at: '2026-11-13', page: 'catalog', target: '#ct-kpis .acct-stat .k', title: '다른 쿠팡 계정 상품',
      desc: '헬스플래닛처럼 다른 계정에 올린 상품을 숫자 칸과 보라 이름표로 보여요. 누르면 그 계정 상품만 봐요.' },
    { id: 'acct-flow', at: '2026-11-13', page: 'flow', target: '#fl-plat', put: 'start', title: '판매 계정으로 거르기',
      desc: '쿠팡·바른청년, 쿠팡·헬스플래닛으로 거르고, 다른 계정 주문엔 보라 이름표가 붙어요.' },
    { id: 'acct-data', at: '2026-11-13', page: 'data', target: '.dt-tables [data-table="orders"]', title: '판매 계정 칸',
      desc: '쿠팡·네이버 주문 표에 판매 계정 칸과 거르기가 생겼어요. 주문 시트는 플랫폼 칸에 쿠팡·헬스플래닛처럼 보여요.' },
    { id: 'acct-paths', at: '2026-11-13', page: 'paths', title: '주문 경로 계정 이름표',
      desc: '다른 쿠팡 계정 주문은 줄에 보라 이름표가 붙어요.' },
    { id: 'acct-health', at: '2026-11-13', page: 'health', target: '#acct-sec .card-h h2', title: '판매 계정 상태',
      desc: '다른 쿠팡 계정 키로 상품을 읽었는지, 심사·반려와 30일 주문을 보여요.' },
    { id: 'acct-home', at: '2026-11-13', page: 'home', target: '#sys [data-goto="health:acct-sec"] .k', title: '판매 계정',
      desc: '시스템 카드에 판매 계정과 새 상품을 올리는 계정이 보여요.' },
    { id: 'pay-methods', at: '2026-11-14', page: 'settings', target: '#st-pay-card .card-h h2', title: '결제 수단',
      desc: '카드 끝 4자리와 구매처마다 쓸 카드, 그 사이트에 카드가 저장됐는지를 설정에서 관리해요. 에이전트가 결제할 때 이걸 봐요.' },
    { id: 'first-confirm', at: '2026-11-16', page: 'settings', target: '[data-key="pay.first_confirm"]', title: '첫 결제 확인 끄기',
      desc: '구매처마다 처음 한 번 받던 결제 확인을 끌 수 있어요. 지금은 꺼져 있어 관문만 통과하면 바로 결제해요.' },
    { id: 'pay-what', at: '2026-11-15', page: 'pay', target: '#py-recent-h', title: '결제마다 산 것',
      desc: 'AI가 결제할 때마다 산 것과 주문번호가 보여요. 디스코드 #자동-결제에도 한 줄씩 올라가요.' },
    { id: 'amazon-autopay', at: '2026-11-15', page: 'settings', target: '[data-key="pay.auto_pay_shops"]', title: '아마존·Chewy 자동 결제',
      desc: '아마존(미국·일본·이탈리아·스페인)·Chewy도 AI가 사이트에 저장된 결제수단으로 결제해요. 관문 상한을 넘거나 결과를 모르면 멈추고 알려요. 빼면 장바구니까지만 해요.' },
    { id: 'disk', at: '2026-11-14', page: 'home', target: '#sys [data-goto="health"] .k', title: '저장 공간',
      desc: '맥미니에 남은 저장 공간을 보여 줘요. 설정 기준(20GB·8GB) 아래면 노랑·빨강으로 바뀌고 매일 감사가 알려요.' },
    { id: 'whatsnew', at: '2026-11-13', page: 'home', target: '#wn-sec .card-h h2', title: '새 기능 알림',
      desc: '새로 생긴 기능에 NEW 표가 붙어요. 확인하면 꺼지고, 14일이 지나면 저절로 사라져요.' },
  ];
  const root = typeof window !== 'undefined' ? window : globalThis;
  root.BARUN_FEATURES = FEATURES;          // 시험(dashboard/tests/test_whatsnew.py)이 읽음
  if (typeof document === 'undefined') return;

  const E = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; } };
  let seen = load();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(seen)); } catch (e) { /* 개인 창 등 — 이번 화면에서만 기억 */ } };
  const born = (f) => new Date(`${f.at}T00:00:00`).getTime();
  const fresh = (f) => Date.now() - born(f) < DAYS * 864e5;
  const live = (f) => fresh(f) && !seen[f.id];
  const keepNow = new Set();               // 이번 화면에서 확인한 것 — 화면을 옮길 때까지 NEW 표는 그대로(바로 사라지면 뭐가 새건지 못 봄)
  const shown = (f) => live(f) || keepNow.has(f.id);
  const cur = () => ((document.querySelector('main .page:not([hidden])') || {}).id || '').slice(2);
  const pageName = (p) => (document.querySelector(`.nav-i[data-tab="${p}"] .lab`) || {}).textContent || '';
  const missing = new Map();               // 가리킨 칸을 처음 못 찾은 때 — 4초 넘게 없으면 화면 위 줄로
  const timers = new Map();
  let tipFor = null, sigBar = '', sigHome = '';

  function see(ids, keep) {
    const t = Date.now();
    for (const id of ids) { seen[id] = t; if (keep) keepNow.add(id); else keepNow.delete(id); }
    save(); nav(); home(); if (!keep) marks();
  }

  // ── 메뉴 NEW ──
  function nav() {
    const by = {};
    for (const f of FEATURES) if (f.page && live(f)) (by[f.page] = by[f.page] || []).push(f.title);
    document.querySelectorAll('.nav-i[data-tab]').forEach((b) => {
      const ts = by[b.dataset.tab]; let n = b.querySelector('.nb.wn');
      if (!n && ts) { n = E('span', 'nb wn', 'NEW'); b.append(n); }
      if (n) { n.hidden = !ts || !!b.querySelector('.nb.new:not([hidden])'); n.title = ts ? `새 기능: ${ts.join(', ')}` : ''; }   // 새 자료 NEW가 이미 있으면 하나만
    });
    document.querySelectorAll('.tb-i[data-tab]').forEach((b) => {
      const cnt = b.querySelector('.nb:not([hidden])');          // 숫자 표가 있으면 점은 안 겹치게
      b.classList.toggle('has-new', !!by[b.dataset.tab] && !cnt);
    });
    const more = document.getElementById('tb-more');
    if (more) more.classList.toggle('has-new', !!document.querySelector('.nav-i .nb.new:not([hidden]), .nav-i .nb.wn:not([hidden])'));
  }

  // ── 가리킨 칸 옆 NEW · 화면 위 '새 기능' 줄 · 화살표 말풍선 ──
  const io = 'IntersectionObserver' in window ? new IntersectionObserver((es) => {
    for (const e of es) {                                         // 칸이 3초 넘게 보였으면 확인한 것으로(표는 화면을 옮길 때까지)
      const id = e.target.dataset.id;
      if (e.isIntersecting && !timers.has(id)) timers.set(id, setTimeout(() => { timers.delete(id); if (id !== tipFor && !seen[id]) see([id], true); }, 3000));   // 말풍선이 가리키는 것은 [알겠어요]로만
      else if (!e.isIntersecting) { clearTimeout(timers.get(id)); timers.delete(id); }
    }
  }, { threshold: 0.6 }) : null;

  function marks() {
    const p = cur();
    if (!p) return;
    const here = [];
    for (const f of FEATURES) {
      if (f.page !== p || !f.target) continue;
      const el = document.querySelector(f.target);
      if (!shown(f)) { document.querySelectorAll(`.wn-pill[data-id="${f.id}"]`).forEach((x) => x.remove()); continue; }
      if (!el || !el.getClientRects().length) { if (!missing.has(f.id)) missing.set(f.id, Date.now()); continue; }
      missing.delete(f.id);
      if (!el.querySelector(`:scope > .wn-pill[data-id="${f.id}"]`)) {
        const pill = E('span', 'wn-pill', 'NEW'); pill.dataset.id = f.id; pill.title = `${f.title} — ${f.desc}`;
        if (f.put === 'start') { pill.classList.add('start'); el.prepend(pill); } else el.append(pill);
        if (io) io.observe(pill);
      }
      here.push(f);
    }
    bar(p);
    const keep = tipFor && here.find((f) => f.id === tipFor && shown(f));
    tip(keep || null);   // 말풍선은 '새로 생긴 기능' 카드에서 눌렀을 때만(go) — 저절로 띄우지 않음(2026-11-15)
  }

  function bar(p) {
    const items = FEATURES.filter((f) => f.page === p && shown(f) && (!f.target || (missing.has(f.id) && Date.now() - missing.get(f.id) > 4000)));
    const sig = p + ':' + items.map((f) => f.id).join(',');
    let b = document.getElementById('wn-bar');
    if (sig === sigBar && b && b.isConnected) return;          // 같은 내용이면 다시 그리지 않음(감시가 제 그림에 다시 불리는 것을 막음)
    sigBar = sig;
    if (!items.length) { if (b) b.hidden = true; return; }
    if (!b) { b = E('section', 'card wn-bar'); b.id = 'wn-bar'; b.setAttribute('aria-label', '이 화면의 새 기능'); }
    const sec = document.getElementById('p-' + p);
    if (sec && b.parentElement !== sec) sec.prepend(b);          // 지금 화면 맨 위(화면을 옮기면 그 화면으로)
    b.hidden = false; b.textContent = '';
    const h = E('div', 'wn-bh'); h.append(E('span', 'wn-pill', 'NEW'), E('b', null, '이 화면의 새 기능'));
    const ok = E('button', 'btn sm', '확인했어요'); ok.type = 'button'; ok.onclick = () => { sigBar = ''; see(items.map((f) => f.id)); };
    h.append(ok);
    const ul = E('ul', 'wn-list');
    for (const f of items) { const li = E('li'); li.append(E('b', null, f.title), E('span', null, f.desc)); ul.append(li); }
    b.append(h, ul);
  }

  function tip(f) {
    let t = document.getElementById('wn-tip');
    if (!f) { if (t) t.hidden = true; tipFor = null; return; }
    if (!t) { t = E('div', 'wn-tip'); t.id = 'wn-tip'; t.setAttribute('role', 'status'); document.body.append(t); }
    if (tipFor !== f.id) {
      tipFor = f.id; t.textContent = '';
      const ok = E('button', 'btn sm primary', '알겠어요'); ok.type = 'button';
      ok.onclick = () => { const id = tipFor; tipFor = null; document.querySelectorAll(`.wn-pill[data-id="${id}"]`).forEach((x) => x.remove()); see([id]); };
      t.append(E('span', 'wn-arrow'), E('span', 'wn-k', '새로 생겼어요'), E('b', null, f.title), E('p', null, f.desc), ok);
    }
    place();
  }
  function place() {
    const t = document.getElementById('wn-tip');
    if (!t || !tipFor) return;
    const pill = document.querySelector(`.wn-pill[data-id="${tipFor}"]`);
    const r = pill && pill.getBoundingClientRect(), top = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--bar-h')) || 60;
    const vis = r && r.width && r.bottom > top && r.top < innerHeight - 90 && !document.querySelector('dialog[open]');
    t.hidden = !vis;
    if (!vis) return;
    const w = Math.min(300, innerWidth - 24);
    t.style.width = `${w}px`;
    const left = Math.min(Math.max(12, r.left + r.width / 2 - 28), innerWidth - w - 12);
    const below = r.bottom + 12 + t.offsetHeight < innerHeight - 8;
    t.style.left = `${left}px`; t.style.top = `${below ? r.bottom + 10 : r.top - 10 - t.offsetHeight}px`;
    t.classList.toggle('up', !below); t.style.setProperty('--ax', `${Math.max(14, Math.min(w - 14, r.left + r.width / 2 - left))}px`);
  }

  // ── 한눈에 '새로 생긴 기능' ──
  function home() {
    const stack = (document.getElementById('mine-sec') || {}).parentElement;
    if (!stack) return;
    const all = FEATURES.filter(fresh).sort((a, b) => b.at.localeCompare(a.at)), on = all.filter(live);
    const sig = all.map((f) => f.id + (live(f) ? '+' : '-')).join(',');
    let c = document.getElementById('wn-sec');
    if (sig === sigHome && c && c.isConnected) return;
    sigHome = sig;
    if (!all.length) { if (c) c.hidden = true; return; }
    if (!c) { c = E('div', 'card'); c.id = 'wn-sec'; stack.prepend(c); }
    c.hidden = false; c.textContent = '';
    const h = E('div', 'card-h'), h2 = E('h2', null, '새로 생긴 기능');
    h.append(h2, E('span', 'desc', on.length ? `아직 안 본 것 ${on.length}개 · 최근 ${DAYS}일` : `최근 ${DAYS}일 ${all.length}개를 다 봤어요`));
    if (on.length) { const ok = E('button', 'more-link', '모두 확인'); ok.type = 'button'; ok.onclick = () => see(on.map((f) => f.id)); h.append(ok); }
    c.append(h);
    const row = (f) => {
      const li = E('li', live(f) ? 'on' : 'off'), b = E('button'); b.type = 'button';
      const t = E('span', 't'); t.append(E('b', null, f.title)); if (live(f)) t.append(E('span', 'wn-pill', 'NEW'));
      b.append(t, E('span', 'd', f.desc), E('span', 'm', `${f.at.slice(5).replace('-', '/')} · ${f.page ? pageName(f.page) || f.page : '모든 화면'}${f.page ? ' · 보러 가기 ›' : ''}`));
      b.onclick = () => go(f); li.append(b); return li;
    };
    const list = (fs) => { const ul = E('ul', 'wn-home'); fs.forEach((f) => ul.append(row(f))); return ul; };
    const fold = (label, fs) => { const d = E('details', 'wn-more'); d.append(E('summary', null, label), list(fs)); return d; };
    const rest = all.filter((f) => !live(f));
    if (on.length) { c.append(list(on)); if (rest.length) c.append(fold(`본 것 ${rest.length}개`, rest)); }
    else c.append(fold('다시 보기', all));                        // 다 봤으면 접어 둠
  }
  function go(f) {
    if (!f.page) { see([f.id]); return; }                        // 화면 전체 기능은 확인만
    if (window.showTab) window.showTab(f.page);
    let n = 0;
    const tick = () => {
      const el = f.target && document.querySelector(f.target);
      if (el && el.getClientRects().length) {
        const box = el.closest('.card, .stat, .st-row, .sc-acct, .ct-seg, .tab, li, section') || el;
        box.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
        box.classList.add('wn-flash'); setTimeout(() => box.classList.remove('wn-flash'), 2400);
        if (live(f)) { tipFor = null; marks(); tip(f); }
      } else if (n++ < 30) setTimeout(tick, 200);
      else { const b = document.getElementById('wn-bar'); if (b && !b.hidden) b.scrollIntoView({ block: 'start' }); }
    };
    setTimeout(tick, 200);
  }

  // ── 모양 ──
  const css = E('style');
  css.textContent = `
    .nb.wn { font-size: 9.5px; letter-spacing: .04em; padding: 0 4px; line-height: 15px; min-width: 0; background: var(--red-bg); color: var(--red-ink); }
    .wn-pill { display: inline-flex; align-items: center; flex: none; height: 14px; padding: 0 4px; margin-left: 5px; border-radius: 4px; background: var(--red-bg); color: var(--red-ink);
      font-size: 9px; font-weight: 700; letter-spacing: .04em; line-height: 14px; vertical-align: 2px; font-style: normal; white-space: nowrap; }
    .wn-bh .wn-pill, .wn-home .wn-pill { margin-left: 0; } .wn-pill.start { margin: 0 6px 0 4px; align-self: center; }
    .wn-tip { position: fixed; z-index: 85; background: var(--ink); color: var(--card); border-radius: 12px; padding: 12px 14px; box-shadow: var(--pop); font-size: 13px; line-height: 1.5; }
    .wn-tip .wn-k { display: block; font-size: 12px; font-weight: 700; color: color-mix(in srgb, var(--card) 70%, transparent); }
    .wn-tip b { display: block; font-size: 14.5px; margin: 2px 0; } .wn-tip p { margin: 0 0 10px; color: color-mix(in srgb, var(--card) 86%, transparent); }
    .wn-tip .wn-arrow { position: absolute; top: -5px; left: var(--ax, 24px); width: 12px; height: 12px; background: var(--ink); transform: translateX(-50%) rotate(45deg); border-radius: 2px; }
    .wn-tip.up .wn-arrow { top: auto; bottom: -5px; }
    .wn-bh { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; } .wn-bh b { font-size: 15px; } .wn-bh .btn { margin-left: auto; }
    .wn-list { list-style: none; margin: 10px 0 0; padding: 0; display: grid; gap: 8px; }
    .wn-list li { display: grid; gap: 2px; font-size: 13.5px; color: var(--sub); } .wn-list li b { color: var(--ink); font-size: 14px; }
    #wn-sec { order: 9; } .wn-home { list-style: none; margin: 4px 0 0; padding: 0; display: grid; }
    .wn-home li + li { border-top: 1px solid var(--line); }
    .wn-home button { all: unset; box-sizing: border-box; display: grid; gap: 2px; width: 100%; padding: 10px 4px; cursor: pointer; border-radius: 10px; }
    .wn-home button:hover { background: var(--hover); } .wn-home button:focus-visible { outline: 2px solid var(--blue); }
    .wn-home .t { display: flex; align-items: center; gap: 6px; font-size: 14.5px; } .wn-home .d { font-size: 13px; color: var(--sub); line-height: 1.45; }
    .wn-home .m { font-size: 12px; color: var(--muted); } .wn-home li.off .t b { font-weight: 600; color: var(--sub); }
    .wn-more > summary { font-size: 13px; color: var(--sub); padding: 8px 0 0; }
    @media (prefers-reduced-motion: no-preference) {
      .wn-tip:not([hidden]) { animation: wn-in .28s var(--ease-out, ease-out); }
      .wn-flash { animation: wn-flash 2.4s var(--ease-out, ease-out); }
    }
    @keyframes wn-in { from { opacity: 0; transform: translateY(4px); } }
    @keyframes wn-flash { 0%, 55% { box-shadow: 0 0 0 2px color-mix(in srgb, var(--blue) 35%, transparent); } 100% { box-shadow: 0 0 0 3px transparent; } }`;
  document.head.append(css);

  // ── 언제 ──
  let mt = 0;
  const later = () => { clearTimeout(mt); mt = setTimeout(() => { marks(); home(); }, 250); };
  document.addEventListener('barun:page', () => { keepNow.clear(); tipFor = null; sigBar = ''; missing.clear(); setTimeout(() => { nav(); marks(); }, 300); });
  let st = 0;
  window.addEventListener('scroll', () => { place(); if (tipFor && document.getElementById('wn-tip')?.hidden) { clearTimeout(st); st = setTimeout(() => { tipFor = null; marks(); }, 400); } }, { passive: true });   // 가리키던 칸이 화면 밖으로 나가면 보이는 다음 것으로
  window.addEventListener('resize', place);
  const start = () => {
    new MutationObserver(later).observe(document.querySelector('main.pages') || document.body, { childList: true, subtree: true, characterData: true });
    nav(); marks(); home();
    setInterval(() => { if (!document.hidden) { nav(); marks(); } }, 5000);   // 칸이 늦게 그려진 화면·4초 넘게 없는 칸
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  window.barunWhatsNew = { features: FEATURES, see, reset: () => { seen = {}; save(); keepNow.clear(); sigBar = sigHome = ''; nav(); marks(); home(); } };
})();
