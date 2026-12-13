// ========================================================
// Smishing Guard - JavaScript Controller
// 모바일 스미싱 탐지 & 3개 탭(검사/내역/설정) 통합 스크립트
// ========================================================

// ========================================
// 1. 공통 요소 및 토스트 알림
// ========================================

const headerSubtitle = document.getElementById("header-subtitle");
const toastNotification = document.getElementById("toastNotification");
const toastMessage = document.getElementById("toastMessage");
let toastTimer = null;

function showToast(msg) {
  if (!toastNotification || !toastMessage) return;
  if (toastTimer) clearTimeout(toastTimer);

  toastMessage.textContent = msg;
  toastNotification.classList.remove("opacity-0", "pointer-events-none");
  toastNotification.classList.add("opacity-100");

  toastTimer = setTimeout(() => {
    toastNotification.classList.remove("opacity-100");
    toastNotification.classList.add("opacity-0", "pointer-events-none");
  }, 2400);
}


// ========================================
// 2. 탭 내비게이션 전환 로직 (검사 / 내역 / 설정)
// ========================================

const navTabs = document.querySelectorAll(".nav-tab");
const tabViews = {
  inspection: document.getElementById("view-inspection"),
  history: document.getElementById("view-history"),
  settings: document.getElementById("view-settings")
};

navTabs.forEach((tab) => {
  tab.addEventListener("click", (e) => {
    e.preventDefault();
    const targetTab = tab.getAttribute("data-tab");

    // 1. 탭 버튼 스타일 갱신
    navTabs.forEach((t) => {
      t.classList.remove("active", "text-primary");
      t.classList.add("text-on-surface-variant");
      const icon = t.querySelector(".material-symbols-outlined");
      if (icon) icon.style.fontVariationSettings = "'FILL' 0";
    });

    tab.classList.add("active", "text-primary");
    tab.classList.remove("text-on-surface-variant");
    const activeIcon = tab.querySelector(".material-symbols-outlined");
    if (activeIcon) activeIcon.style.fontVariationSettings = "'FILL' 1";

    // 2. 뷰 전환
    Object.keys(tabViews).forEach((key) => {
      const view = tabViews[key];
      if (!view) return;
      if (key === targetTab) {
        view.classList.remove("hidden");
        view.classList.add("animate-fade-in");
      } else {
        view.classList.add("hidden");
      }
    });

    // 3. 헤더 서브타이틀 갱신
    if (headerSubtitle) {
      if (targetTab === "inspection") headerSubtitle.textContent = "Sms Inspection";
      else if (targetTab === "history") headerSubtitle.textContent = "Detection History";
      else if (targetTab === "settings") headerSubtitle.textContent = "Security Settings";
    }

    // 최상단으로 스크롤
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
});


// ========================================
// 3. [탭 1: 문자 검사] DOM 요소
// ========================================

const smsInput = document.getElementById("sms-input");
const charCounter = document.getElementById("char-counter");
const btnClearText = document.getElementById("btn-clear-text");
const btnLoadSample = document.getElementById("btn-load-sample");

const btnStartInspection = document.getElementById("btn-start-inspection");
const scanBtnText = document.getElementById("scan-btn-text");
const scanSpinner = document.getElementById("scan-spinner");
const loadingBanner = document.getElementById("loading-banner");

const analysisFailureDashboard = document.getElementById("analysis-failure-dashboard");
const analysisFailureDescription = document.getElementById("analysis-failure-description");
const btnRetryInspection = document.getElementById("btn-retry-inspection");
const resultDashboard = document.getElementById("result-dashboard");
const riskBadge = document.getElementById("risk-badge");
const riskBadgeText = document.getElementById("risk-badge-text");
const riskBadgeIcon = document.getElementById("risk-badge-icon");
const verdictCircle = document.getElementById("verdict-circle");
const verdictCircleIcon = document.getElementById("verdict-circle-icon");
const riskScoreNum = document.getElementById("risk-score-num");
const riskScoreLabel = document.getElementById("risk-score-label");
const riskTitle = document.getElementById("risk-title");
const riskDescription = document.getElementById("risk-description");
const urlRiskScoreValue = document.getElementById("url-risk-score-value");
const urlRiskScoreDescription = document.getElementById("url-risk-score-description");


const riskReasonsCount = document.getElementById("risk-reasons-count");
const riskReasonsBadge = document.getElementById("risk-reasons-badge");
const riskReasonsList = document.getElementById("risk-reasons-list");

const detectedUrlsSection = document.getElementById("detected-urls-section");
const detectedUrlText = document.getElementById("detected-url-text");
const btnCopyUrl = document.getElementById("btn-copy-url");
const btnCopyText = document.getElementById("btn-copy-text");
const detectedUrlTags = document.getElementById("detected-url-tags");

const actionGuidelinesList = document.getElementById("action-guidelines-list");
const btnShareResult = document.getElementById("btn-share-result");

// 상태 저장 변수
let rawDetectedUrl = "";

const SAMPLE_SMISHING_TEXT =
  "[Web발신]\n[국민건강보험] 고객님께서 미수령하신 환급금 487,200원이 확인되었습니다. 금일 18시 미신청 시 국고 환수 조치됩니다.\n신청하기: bit.ly/3x9QpLz";


// ========================================
// 4. [탭 1] Mock 분석 데이터셋
// ========================================

const mockResults = {
  high: {
    risk_score: 92,
    risk_level: "high",
    level_label: "치명적 위협",
    verdict_title: "스미싱 사기 확률 매우 높음",
    verdict_desc: "악성 APK 다운로드 유도 및 금융/공공기관 사칭 패턴이 감지되었습니다.",
    metrics: {
      similarity: "98.4%",
      server: "High",
      reports: "1,429건"
    },
    reasons: [
      {
        icon: "account_balance",
        title: "금융/공공기관 사칭 키워드",
        tag: "기관 도용",
        desc: "‘국민건강보험공단’, ‘미수령 환급금 확인’ 등 신뢰성 있는 공공기관 명의를 무단 도용하여 심리적 경계를 무너뜨립니다."
      },
      {
        icon: "link_off",
        title: "단축 URL 난독화 패턴",
        tag: "리다이렉트",
        desc: "단축 주소(bit.ly) 추적 결과, 최종 도착지가 해외 비인가 악성 서버로 강제 리디렉션됩니다."
      },
      {
        icon: "alarm_on",
        title: "긴급 심리 압박 수법",
        tag: "소멸 조장",
        desc: "‘금일 18시 미신청 시 전액 국고 환수 및 소멸’ 문구로 이용자가 사실 확인을 거치지 않고 즉각 링크를 누르도록 강제 유도합니다."
      }
    ],
    detected_urls: [
      {
        url: "hxxps://khealth-nhis-claim[.]top/apk/nhis.apk",
        rawUrl: "https://khealth-nhis-claim.top/apk/nhis.apk",
        tags: [
          { icon: "android", text: "악성 앱 자동 설치", isDanger: true },
          { icon: "phishing", text: "피싱 사이트 경고", isDanger: true },
          { icon: "dns", text: "미확인 해외 IP: 185.220.***", isDanger: false }
        ]
      }
    ],
    guidelines: [
      {
        step: "1",
        title: "첨부 링크 클릭 및 파일 열람 절대 금지",
        desc: "모바일 브라우저를 통해 악성 스크립트가 실행되거나 스마트폰 원격제어 앱(APK)이 자동 다운로드될 수 있습니다.",
        badgeClass: "bg-error text-on-error"
      },
      {
        step: "2",
        title: "수신 문자 즉시 삭제 및 발신번호 차단",
        desc: "해당 발신번호를 기기 내 스팸 목록에 등록하고 문자 메시지 대화방을 영구 삭제하세요.",
        badgeClass: "bg-primary text-on-primary"
      },
      {
        step: "3",
        title: "피해 발생 시 신속 긴급 신고",
        desc: "이미 링크를 눌렀거나 개인정보를 입력했다면 경찰청(182) 또는 KISA 불법스팸대응센터(118)에 즉시 조치를 요청하세요.",
        badgeClass: "bg-secondary text-on-secondary"
      }
    ]
  },
  medium: {
    risk_score: 55,
    risk_level: "medium",
    level_label: "의심 주의",
    verdict_title: "주의가 필요한 메시지",
    verdict_desc: "개인정보 입력 유도 및 신원 확인이 불분명한 외부 링크 패턴이 감지되었습니다.",
    metrics: {
      similarity: "55.2%",
      server: "Medium",
      reports: "48건"
    },
    reasons: [
      {
        icon: "lock_reset",
        title: "개인정보 및 인증 요구",
        tag: "정보 요구",
        desc: "계정 잠금 해제 또는 본인 인증 명목으로 비공식 외부 페이지 접속을 유도하고 있습니다."
      },
      {
        icon: "alternate_email",
        title: "미확인 발신 경로",
        tag: "발신 의심",
        desc: "공식 고객센터 번호가 아닌 인터넷 웹발신 대량 발송 번호로 확인됩니다."
      }
    ],
    detected_urls: [
      {
        url: "hxxps://user-verify-portal[.]click/login",
        rawUrl: "https://user-verify-portal.click/login",
        tags: [
          { icon: "phishing", text: "개인정보 탈취 주의", isDanger: true },
          { icon: "dns", text: "신규 등록 도메인 (3일차)", isDanger: false }
        ]
      }
    ],
    guidelines: [
      {
        step: "1",
        title: "공식 앱 또는 포털에서 직접 접속",
        desc: "문자 속 링크를 누르지 말고 공식 앱이나 포털 사이트 검색을 통해 직접 계정 상태를 확인하세요.",
        badgeClass: "bg-amber-600 text-white"
      },
      {
        step: "2",
        title: "해당 기관 공식 고객센터 교차 검증",
        desc: "포털 또는 금융사 대표번호로 직접 통화하여 실제 발송된 알림이 맞는지 확인하세요.",
        badgeClass: "bg-primary text-on-primary"
      }
    ]
  },
  low: {
    risk_score: 12,
    risk_level: "low",
    level_label: "정상 안전",
    verdict_title: "스미싱 위협 요소 미발견",
    verdict_desc: "알려진 악성 패턴, 사기 키워드, 악성 도메인이 감지되지 않은 정상적인 메시지입니다.",
    metrics: {
      similarity: "4.1%",
      server: "Safe",
      reports: "0건"
    },
    reasons: [
      {
        icon: "check_circle",
        title: "정상 안내문 형식",
        tag: "패턴 정상",
        desc: "악성 앱 설치를 유도하거나 금융 정보를 요구하는 비정상 키워드가 발견되지 않았습니다."
      },
      {
        icon: "verified",
        title: "유해 URL 미포함",
        tag: "링크 안전",
        desc: "알려진 피싱 및 멀웨어 유포 블랙리스트 도메인이 감지되지 않았습니다."
      }
    ],
    detected_urls: [],
    guidelines: [
      {
        step: "1",
        title: "정상 안내 메시지 확인 완료",
        desc: "특별한 위험 요소는 없으나, 모르는 번호의 링크 요청 시에는 항시 주의하는 습관을 권장합니다.",
        badgeClass: "bg-emerald-600 text-white"
      }
    ]
  }
};


// ========================================
// 5. [탭 1] 문자 입력 핸들러
// ========================================

function resetAnalysis() {
  loadingBanner.classList.add("hidden");
  resultDashboard.classList.add("hidden");
  analysisFailureDashboard.classList.add("hidden");

  btnStartInspection.disabled = false;
  scanBtnText.textContent = "스미싱 및 사기 위험도 검사하기";
  scanSpinner.classList.add("hidden");
}

function updateCharCounter() {
  const length = smsInput.value.length;
  charCounter.textContent = `${length} / 1000자`;
}

// 텍스트 이벤트
smsInput.addEventListener("input", () => {
  updateCharCounter();
  resetAnalysis();
});

btnClearText.addEventListener("click", () => {
  smsInput.value = "";
  updateCharCounter();
  smsInput.focus();
  resetAnalysis();
});

btnLoadSample.addEventListener("click", () => {
  smsInput.value = SAMPLE_SMISHING_TEXT;
  updateCharCounter();
  resetAnalysis();
  showToast("예시 스미싱 문자가 입력되었습니다.");
});


// ========================================
// 5.5 [신규] 백엔드 API 연동 및 데이터 변환 유틸
// ========================================

const BACKEND_API_BASE = "https://smishing-detector-91tv.onrender.com";
const DIAGNOSE_API_URL = `${BACKEND_API_BASE}/diagnose`;

/**
 * 백엔드 /diagnose 응답 데이터를 기존 프론트엔드 대시보드 규격으로 변환
 * @param {Object} data - 백엔드 응답 JSON
 * @returns {Object} 프론트엔드 UI용 변환 데이터 객체
 */
function convertBackendResult(data) {
  // 1. verdict 변환
  // "위험" -> high, "주의" -> medium, 그 외 -> low
  let risk_level = "low";
  let level_label = "정상 안전";
  let verdict_title = "스미싱 위협 요소 미발견";

  const verdict = (data && data.verdict) ? String(data.verdict).trim() : "";
  if (verdict === "위험") {
    risk_level = "high";
    level_label = "치명적 위협";
    verdict_title = "스미싱 사기 확률 매우 높음";
  } else if (verdict === "주의") {
    risk_level = "medium";
    level_label = "의심 주의";
    verdict_title = "주의가 필요한 메시지";
  } else {
    risk_level = "low";
    level_label = "정상 안전";
    verdict_title = "스미싱 위협 요소 미발견";
  }

  // 2. 대표 위험도 점수: ml_probability와 url_score 중 큰 값 사용 (0~100 정수)
  const mlProb = typeof data?.ml_probability === "number" ? data.ml_probability : 0;
  const urlScore = typeof data?.url_score === "number" ? data.url_score : 0;
  const rawScore = Math.max(mlProb, urlScore);
  const risk_score = Math.min(100, Math.max(0, Math.round(rawScore)));
  // URL 점수는 최종 판정과 별개입니다. 서버에서 숫자가 전달된 경우에만 표시합니다.
  const has_url_score = typeof data?.url_score === "number" && Number.isFinite(data.url_score);
  const url_score = has_url_score ? Math.min(100, Math.max(0, data.url_score)) : null;

  // 3. verdict_detail: 결과 설명(verdict_desc)에 사용 및 reasons에 추가
  const verdict_desc = data?.verdict_detail || (
    risk_level === "high"
      ? "악성 링크 또는 금융/기관 사칭 패턴이 감지되었습니다."
      : risk_level === "medium"
        ? "확인되지 않은 외부 링크 또는 개인정보 입력 유도 패턴이 감지되었습니다."
        : "알려진 위협 패턴이나 악성 링크가 감지되지 않은 정상 메시지입니다."
  );

  const reasons = [];

  // 종합 분석 결과 항목 추가
  if (data?.verdict_detail) {
    reasons.push({
      icon: risk_level === "high" ? "report_problem" : risk_level === "medium" ? "help" : "check_circle",
      title: "AI 종합 판정 요약",
      tag: risk_level === "high" ? "위험 감지" : risk_level === "medium" ? "의심 주의" : "정상 판정",
      desc: data.verdict_detail
    });
  }

  // 4. url_details[].risk_factors -> 각각 의심 요소(reasons)로 변환
  if (Array.isArray(data?.url_details)) {
    data.url_details.forEach((u) => {
      if (Array.isArray(u.risk_factors)) {
        u.risk_factors.forEach((factor) => {
          reasons.push({
            icon: "link_off",
            title: "의심 URL 분석 결과",
            tag: "URL 위험",
            desc: factor
          });
        });
      }
    });
  }

  // 백엔드에서 반환된 세부 사유가 없을 경우 중립적인 기본 안내 문구 표시
  if (reasons.length === 0) {
    reasons.push({
      icon: "fact_check",
      title: "분석 완료",
      tag: "분석 결과",
      desc: "백엔드 분석이 완료되었으며 추가적인 세부 위험 요인은 반환되지 않았습니다."
    });
  }

  // 5. url_details -> detected_urls 형식으로 변환
  // original_url, final_url, is_redirected 정보 활용
  const detected_urls = [];
  if (Array.isArray(data?.url_details) && data.url_details.length > 0) {
    data.url_details.forEach((u) => {
      const tags = [];
      if (u.is_redirected) {
        tags.push({
          icon: "alt_route",
          text: `리다이렉트 감지: ${u.final_url || "타겟 경로 변경"}`,
          isDanger: true
        });
      }
      if (Array.isArray(u.risk_factors)) {
        u.risk_factors.forEach((rf) => {
          tags.push({ icon: "warning", text: rf, isDanger: true });
        });
      }
      // 개별 URL 점수는 내부 분석 데이터로만 보관하고 사용자 화면에는 표시하지 않습니다.
      // 위험 요인은 위의 risk_factors 태그로 계속 설명합니다.

      detected_urls.push({
        url: u.original_url || u.final_url || "의심 링크",
        rawUrl: u.final_url || u.original_url || "",
        tags: tags
      });
    });
  }

  // 6. metrics 변환
  // similarity: ml_probability
  // URL 점수는 별도 UI 카드에 표시 (metrics 값은 내부 호환용 유지)
  // reports: response_time_ms
  const metrics = {
    similarity: `${mlProb.toFixed(1)}%`,
    server: `${urlScore}점`,
    reports: data?.response_time_ms ? `${Number(data.response_time_ms).toFixed(1)}ms` : "0ms"
  };

  // 7. guidelines 매핑 (기존 mock 가이드라인 활용)
  const guidelines = (mockResults[risk_level] && mockResults[risk_level].guidelines)
    ? mockResults[risk_level].guidelines
    : mockResults.low.guidelines;

  return {
    risk_score,
    url_score,
    has_url_score,
    risk_level,
    level_label,
    verdict_title,
    verdict_desc,
    metrics,
    reasons,
    detected_urls,
    guidelines
  };
}


// 네 번째 상태: 분석 실패 (안전/주의/위험 결과 대시보드와 분리)
function displayAnalysisFailure(message) {
  resultDashboard.classList.add("hidden");
  analysisFailureDescription.textContent = message;
  analysisFailureDashboard.classList.remove("hidden");
  analysisFailureDashboard.scrollIntoView({ behavior: "smooth", block: "start" });
}

// ========================================
// 6. [탭 1] 스미싱 검사 실행 로직 (실제 백엔드 API 연동)
// ========================================

btnStartInspection.addEventListener("click", async () => {
  const text = smsInput.value.trim();

  // 문자가 입력되지 않은 경우
  if (!text) {
    alert("검사할 의심 문자 또는 URL을 입력해 주세요.");
    smsInput.focus();
    return;
  }

  resetAnalysis();

  // 분석 중 UI 상태 활성화
  btnStartInspection.disabled = true;
  scanBtnText.textContent = "AI 위협 판별 및 URL 분석 중...";
  scanSpinner.classList.remove("hidden");
  loadingBanner.classList.remove("hidden");

  try {
    // 실제 백엔드 POST 요청
    const response = await fetch(DIAGNOSE_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        message: text
      })
    });

    if (!response.ok) {
      throw new Error(`분석 서버 응답 에러 (HTTP ${response.status})`);
    }

    const data = await response.json();
    // 분석 실패 또는 알 수 없는 응답을 안전 판정으로 오인하지 않도록 차단
    const verdict = typeof data?.verdict === "string" ? data.verdict.trim() : "";
    if (data?.analysis_failed === true || verdict === "분석 실패") {
      const failure = new Error("서버에서 분석을 완료하지 못했습니다. 잠시 후 다시 검사해 주세요.");
      failure.isAnalysisFailure = true;
      throw failure;
    }
    if (!["위험", "주의", "안전"].includes(verdict)) {
      const failure = new Error("서버 판정 결과를 확인할 수 없습니다. 잠시 후 다시 검사해 주세요.");
      failure.isAnalysisFailure = true;
      throw failure;
    }

    // 백엔드 응답을 프론트엔드 대시보드 규격으로 변환
    const convertedData = convertBackendResult(data);

    // 결과 대시보드 렌더링
    displayResult(convertedData);

    // localStorage에 검사 결과 기록 추가 및 최근 탐지 내역 누적
    addDetectionRecord(convertedData, text);

    // 정상 완료 시 1회 짧은 진동 알림
    triggerCompletionVibration();

    // 결과 대시보드로 부드럽게 스크롤 이동
    resultDashboard.scrollIntoView({
      behavior: "smooth",
      block: "start"
    });

  } catch (error) {
    console.error("스미싱 분석 API 연동 실패:", error);
    const message = error?.isAnalysisFailure
      ? error.message
      : "서버 오류 또는 네트워크 문제로 분석을 완료하지 못했습니다. 잠시 후 다시 검사해 주세요.";
    displayAnalysisFailure(message);
    showToast("분석 실패: 다시 검사해 주세요.");
  } finally {
    // UI 상태 원상 복구
    loadingBanner.classList.add("hidden");
    scanSpinner.classList.add("hidden");
    scanBtnText.textContent = "스미싱 및 사기 위험도 검사하기";
    btnStartInspection.disabled = false;
  }
});

// 실패 화면에서 다시 검사해도 입력 문자는 그대로 유지
btnRetryInspection.addEventListener("click", () => {
  btnStartInspection.click();
});

// [백업용] 기존 키워드 기반 Mock 검사 함수 (오프라인/테스트용 유지)
function runMockInspectionBackup(text) {
  let mockData = mockResults.high;
  if (text) {
    const hasHighRiskKeywords = /환급|국민건강|bit\.ly|택배|부고|긴급|수신거부|apk|모바일\s*초대/i.test(text);
    const hasMediumRiskKeywords = /인증|확인|계정|보안|비밀번호|로그인/i.test(text);
    if (hasHighRiskKeywords) {
      mockData = mockResults.high;
    } else if (hasMediumRiskKeywords) {
      mockData = mockResults.medium;
    } else if (text.length > 5) {
      mockData = mockResults.low;
    }
  }
  displayResult(mockData);
  addDetectionRecord(mockData, text);
}


// 검사 정상 완료 시 짧은 진동 실행 (1회)
function triggerCompletionVibration() {
  if (!appSettings.completionVibrate) return;

  try {
    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      navigator.vibrate(200);
    }
  } catch (err) {
    // 진동 API 미지원 브라우저에서는 오류 없이 건너뜀
  }
}

// ========================================
// 7. [탭 1] 결과 대시보드 렌더링
// ========================================

function displayResult(data) {
  // 최종 판정은 백엔드 verdict에서 변환된 risk_level을 그대로 표시합니다.
  // 일반 사용자에게는 URL 점수만 표시하고 피싱 유사도·분석 시간은 숨깁니다.
  riskTitle.textContent = data.verdict_title;
  riskDescription.textContent = data.verdict_desc;

  applyRiskTheme(data.risk_level);

  // URL 점수는 백엔드가 반환한 수치를 그대로 사용하며, 최종 판정을 변경하지 않습니다.
  if (urlRiskScoreValue && urlRiskScoreDescription) {
    if (!data.detected_urls || data.detected_urls.length === 0) {
      urlRiskScoreValue.textContent = "검출된 URL 없음";
      urlRiskScoreValue.className = "text-[13px] font-bold text-on-surface-variant text-right";
      urlRiskScoreDescription.textContent = "분석 결과에서 URL이 발견되지 않았습니다.";
    } else if (!data.has_url_score) {
      urlRiskScoreValue.textContent = "점수 확인 불가";
      urlRiskScoreValue.className = "text-[13px] font-bold text-on-surface-variant text-right";
      urlRiskScoreDescription.textContent = "URL은 탐지되었지만 서버에서 위험 점수를 제공하지 않았습니다.";
    } else {
      urlRiskScoreValue.textContent = `${Number(data.url_score.toFixed(1))}점 / 100점`;
      urlRiskScoreValue.className = "text-[17px] font-black text-primary whitespace-nowrap";
      urlRiskScoreDescription.textContent = "URL 자체의 분석 점수이며, 문자 전체의 최종 판정과는 다릅니다.";
    }
  }

  renderReasons(data.reasons, data.risk_level);
  renderDetectedUrls(data.detected_urls, data.risk_level);
  renderActionGuidelines(data.guidelines);

  resultDashboard.classList.remove("hidden");
  resultDashboard.classList.add("animate-fade-in");
}

function applyRiskTheme(level) {
  riskBadge.className = "inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[12px] font-bold shadow-sm transition-colors";
  verdictCircle.className = "w-40 h-40 rounded-full border-[10px] bg-white flex flex-col items-center justify-center gap-1 transition-colors duration-300";
  riskScoreLabel.textContent = "최종 문자 판정";

  if (level === "high") {
    verdictCircle.classList.add("border-red-500");
    verdictCircleIcon.className = "material-symbols-outlined text-[27px] text-error";
    verdictCircleIcon.textContent = "warning";
    riskScoreNum.textContent = "위험";
    riskScoreNum.className = "text-[29px] font-black text-error tracking-tight leading-none";
    riskTitle.className = "font-bold text-[17px] text-error";

    riskBadge.classList.add("bg-error-container", "text-on-error-container");
    riskBadgeIcon.className = "material-symbols-outlined text-error text-[16px]";
    riskBadgeIcon.textContent = "warning";
    riskBadgeText.textContent = "위험";

    riskReasonsBadge.className = "px-2 py-0.5 rounded-full bg-error-container text-on-error-container text-[11px] font-bold";
    riskReasonsBadge.textContent = "주의 요망";
  } else if (level === "medium") {
    verdictCircle.classList.add("border-amber-500");
    verdictCircleIcon.className = "material-symbols-outlined text-[27px] text-amber-600";
    verdictCircleIcon.textContent = "help";
    riskScoreNum.textContent = "주의";
    riskScoreNum.className = "text-[29px] font-black text-amber-600 tracking-tight leading-none";
    riskTitle.className = "font-bold text-[17px] text-amber-600";

    riskBadge.classList.add("bg-amber-100", "text-amber-800");
    riskBadgeIcon.className = "material-symbols-outlined text-amber-600 text-[16px]";
    riskBadgeIcon.textContent = "help";
    riskBadgeText.textContent = "주의";

    riskReasonsBadge.className = "px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[11px] font-bold";
    riskReasonsBadge.textContent = "확인 요망";
  } else {
    verdictCircle.classList.add("border-emerald-500");
    verdictCircleIcon.className = "material-symbols-outlined text-[27px] text-emerald-600";
    verdictCircleIcon.textContent = "verified";
    riskScoreNum.textContent = "안전";
    riskScoreNum.className = "text-[29px] font-black text-emerald-600 tracking-tight leading-none";
    riskTitle.className = "font-bold text-[17px] text-emerald-600";

    riskBadge.classList.add("bg-emerald-100", "text-emerald-800");
    riskBadgeIcon.className = "material-symbols-outlined text-emerald-600 text-[16px]";
    riskBadgeIcon.textContent = "verified";
    riskBadgeText.textContent = "안전";

    riskReasonsBadge.className = "px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-bold";
    riskReasonsBadge.textContent = "위협 없음";
  }
}

function renderReasons(reasons, level) {
  riskReasonsList.replaceChildren();

  if (!reasons || reasons.length === 0) {
    riskReasonsCount.textContent = "0";
    const emptyNotice = document.createElement("p");
    emptyNotice.className = "text-[12px] text-on-surface-variant py-2 text-center";
    emptyNotice.textContent = "감지된 의심 요소가 없습니다.";
    riskReasonsList.appendChild(emptyNotice);
    return;
  }

  riskReasonsCount.textContent = reasons.length;

  reasons.forEach((item) => {
    const isObject = typeof item === "object" && item !== null;
    const title = isObject ? item.title : item;
    const desc = isObject ? item.desc : "";
    const tag = isObject ? item.tag : (level === "high" ? "의심" : "안내");
    const icon = isObject ? item.icon : (level === "high" ? "report_problem" : "info");

    const row = document.createElement("div");
    row.className = "flex items-start gap-2.5 p-2.5 rounded-xl bg-surface-container-low transition-all";

    const iconBgClass = level === "high"
      ? "bg-error-container text-on-error-container"
      : level === "medium"
        ? "bg-amber-100 text-amber-800"
        : "bg-emerald-100 text-emerald-800";

    const tagClass = level === "high"
      ? "text-error bg-error/10"
      : level === "medium"
        ? "text-amber-700 bg-amber-500/10"
        : "text-emerald-700 bg-emerald-500/10";

    row.innerHTML = `
      <div class="w-8 h-8 rounded-full ${iconBgClass} flex items-center justify-center flex-shrink-0 mt-0.5">
        <span class="material-symbols-outlined text-[17px]">${icon}</span>
      </div>
      <div class="flex flex-col min-w-0 flex-1">
        <div class="flex items-center justify-between gap-1">
          <span class="font-bold text-[13px] text-on-surface truncate">${title}</span>
          <span class="text-[10px] font-semibold ${tagClass} px-1.5 py-0.5 rounded flex-shrink-0">${tag}</span>
        </div>
        ${desc ? `<p class="text-[12px] text-on-surface-variant mt-0.5 leading-relaxed">${desc}</p>` : ""}
      </div>
    `;

    riskReasonsList.appendChild(row);
  });
}

function renderDetectedUrls(urls, level) {
  if (!urls || urls.length === 0) {
    detectedUrlsSection.classList.add("hidden");
    rawDetectedUrl = "";
    return;
  }

  // URL 카드 색상은 백엔드 최종 판정(안전/주의/위험)을 따릅니다.
  // URL 점수만으로 최종 판정을 다시 계산하지 않습니다.
  const themes = {
    low: {
      section: "bg-emerald-50 border-emerald-200",
      text: "text-emerald-700",
      status: "bg-emerald-100 text-emerald-800",
      statusLabel: "안전 판정",
      innerBorder: "border-emerald-200",
      tag: "bg-emerald-100 text-emerald-800 border-emerald-200",
      icon: "verified"
    },
    medium: {
      section: "bg-amber-50 border-amber-200",
      text: "text-amber-700",
      status: "bg-amber-100 text-amber-800",
      statusLabel: "주의 판정",
      innerBorder: "border-amber-200",
      tag: "bg-amber-100 text-amber-800 border-amber-200",
      icon: "warning"
    },
    high: {
      section: "bg-red-50 border-red-200",
      text: "text-red-700",
      status: "bg-red-100 text-red-800",
      statusLabel: "직접 접속 주의",
      innerBorder: "border-red-200",
      tag: "bg-red-100 text-red-800 border-red-200",
      icon: "dangerous"
    }
  };
  const theme = themes[level] || themes.medium;
  const commonSection = "rounded-2xl p-4.5 flex flex-col gap-2.5 border shadow-sm relative overflow-hidden";
  detectedUrlsSection.className = `${commonSection} ${theme.section}`;

  const heading = document.getElementById("detected-url-heading");
  const headingIcon = document.getElementById("detected-url-heading-icon");
  const status = document.getElementById("detected-url-status");
  const urlContainer = document.getElementById("detected-url-container");
  const linkIcon = document.getElementById("detected-url-link-icon");
  if (heading) heading.className = `font-bold text-[15px] ${theme.text}`;
  if (headingIcon) headingIcon.className = `material-symbols-outlined text-[20px] ${theme.text}`;
  if (status) {
    status.textContent = theme.statusLabel;
    status.className = `text-[11px] font-bold px-2 py-0.5 rounded-full ${theme.status}`;
  }
  if (urlContainer) {
    urlContainer.className = `bg-surface-container-lowest p-2.5 rounded-xl border shadow-sm flex items-center justify-between gap-2 ${theme.innerBorder}`;
  }
  if (linkIcon) {
    linkIcon.textContent = theme.icon;
    linkIcon.className = `material-symbols-outlined text-[18px] flex-shrink-0 ${theme.text}`;
  }
  detectedUrlText.className = `text-[12px] font-mono font-medium truncate select-all ${theme.text}`;

  const first = urls[0];
  const urlDisplay = typeof first === "object" ? first.url : first;
  rawDetectedUrl = typeof first === "object" ? (first.rawUrl || first.url) : first;
  detectedUrlText.textContent = urlDisplay;
  detectedUrlTags.replaceChildren();

  if (typeof first === "object" && Array.isArray(first.tags)) {
    first.tags.forEach((t) => {
      const badge = document.createElement("span");
      badge.className = `px-2 py-0.5 rounded-full text-[11px] font-medium flex items-center gap-1 shadow-sm border ${theme.tag}`;
      const icon = document.createElement("span");
      icon.className = "material-symbols-outlined text-[13px]";
      icon.textContent = t.icon || "info";
      const label = document.createElement("span");
      label.textContent = t.text || "";
      badge.append(icon, label);
      detectedUrlTags.appendChild(badge);
    });
  }
}

function renderActionGuidelines(guidelines) {
  if (!guidelines || guidelines.length === 0) return;

  actionGuidelinesList.replaceChildren();

  guidelines.forEach((g) => {
    const item = document.createElement("div");
    item.className = "flex items-start gap-2.5 p-2.5 rounded-xl bg-surface-container-low";
    item.innerHTML = `
      <span class="w-6 h-6 rounded-full ${g.badgeClass || 'bg-primary text-on-primary'} text-[12px] flex items-center justify-center flex-shrink-0 mt-0.5 font-bold">${g.step}</span>
      <div class="flex flex-col min-w-0">
        <span class="font-bold text-[13px] text-on-surface">${g.title}</span>
        <p class="text-[12px] text-on-surface-variant mt-0.5 leading-normal">${g.desc}</p>
      </div>
    `;
    actionGuidelinesList.appendChild(item);
  });
}

// URL 복사
btnCopyUrl.addEventListener("click", () => {
  const textToCopy = rawDetectedUrl || detectedUrlText.textContent;
  if (!textToCopy) return;

  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(textToCopy).then(() => {
      btnCopyText.textContent = "복사됨!";
      btnCopyUrl.classList.add("copy-badge-success");

      setTimeout(() => {
        btnCopyText.textContent = "복사";
        btnCopyUrl.classList.remove("copy-badge-success");
      }, 1800);
      showToast("위험 URL이 클립보드에 복사되었습니다.");
    });
  }
});

// 결과 공유
btnShareResult.addEventListener("click", () => {
  const shareTitle = "[Smishing Guard] 의심 문자 스미싱 검사 결과";
  const shareText = `🚨 [${riskBadgeText.textContent}] ${riskTitle.textContent}\n${riskDescription.textContent}\n\n의심 링크 및 APK 설치에 각별히 유의하세요!`;

  if (navigator.share) {
    navigator.share({
      title: shareTitle,
      text: shareText,
      url: window.location.href
    }).catch(() => { });
  } else if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(`${shareTitle}\n\n${shareText}`).then(() => {
      showToast("검사 결과가 클립보드에 복사되었습니다.");
    });
  }
});


// ========================================
// 8. [탭 2: 탐지 내역] localStorage 연동 & 동적 렌더링
// ========================================

const STORAGE_KEY = "smishing_guard_history";

const statTotalCount = document.getElementById("stat-total-count");
const statThreatCount = document.getElementById("stat-threat-count");
const statSafeCount = document.getElementById("stat-safe-count");
const statDefenseRate = document.getElementById("stat-defense-rate");
const statBarSafe = document.getElementById("stat-bar-safe");
const statBarThreat = document.getElementById("stat-bar-threat");

const filterCountAll = document.getElementById("filter-count-all");
const filterCountHigh = document.getElementById("filter-count-high");
const filterCountWarning = document.getElementById("filter-count-warning");
const filterCountSafe = document.getElementById("filter-count-safe");

const historyCardList = document.getElementById("historyCardList");
const emptyResultView = document.getElementById("emptyResultView");
const emptyResultTitle = document.getElementById("emptyResultTitle");
const emptyResultDesc = document.getElementById("emptyResultDesc");

const smsSearchInput = document.getElementById("smsSearchInput");
const clearSearchBtn = document.getElementById("clearSearchBtn");
const filterChips = document.querySelectorAll(".filter-chip");
const sortToggleBtn = document.getElementById("sortToggleBtn");
const exportHistoryBtn = document.getElementById("exportHistoryBtn");
const clearAllBtn = document.getElementById("clearAllBtn");

let currentFilter = "all";
let currentSearch = "";
let sortAsc = false;

// HTML 이스케이프 유틸
function escapeHtml(str) {
  if (!str) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

// 현재 일시 포맷 (YYYY.MM.DD HH:mm)
function formatCurrentDateTime() {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  const hh = String(now.getHours()).padStart(2, "0");
  const min = String(now.getMinutes()).padStart(2, "0");
  return `${yyyy}.${mm}.${dd} ${hh}:${min}`;
}

// localStorage 읽기
function getStoredHistory() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (err) {
    console.error("localStorage 로드 실패:", err);
    return [];
  }
}

// localStorage 저장
function saveStoredHistory(items) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch (err) {
    console.error("localStorage 저장 실패:", err);
  }
}

// 검사 완료 시 새로운 탐지 내역 추가
function addDetectionRecord(scanData, rawText) {
  let type = "high";
  if (scanData.risk_level === "medium") {
    type = "warning";
  } else if (scanData.risk_level === "low") {
    type = "safe";
  }

  let title = "";
  let snippet = "";

  if (rawText) {
    const lines = rawText.split("\n").map(l => l.trim()).filter(Boolean);
    title = lines[0] || scanData.verdict_title;
    if (title.length > 38) title = title.substring(0, 38) + "...";
    snippet = rawText;
  } else {
    title = scanData.verdict_title;
    snippet = scanData.verdict_desc;
  }

  let tags = [];
  if (type === "high") {
    tags = ["#스미싱위험", "#URL주의", "위험 판정"];
  } else if (type === "warning") {
    tags = ["#주의필요", "#확인필요", "주의 판정"];
  } else {
    tags = ["#위험요소미발견", "안전 판정"];
  }

  const record = {
    id: "hist_" + Date.now() + "_" + Math.random().toString(36).substring(2, 6),
    timestamp: formatCurrentDateTime(),
    timestampRaw: Date.now(),
    type,
    score: scanData.risk_score,
    title,
    snippet,
    tags
  };

  const history = getStoredHistory();
  history.unshift(record);
  saveStoredHistory(history);

  renderHistoryList();
  showToast("탐지 내역에 검사 결과가 저장되었습니다.");
}

// 탐지 내역 삭제
function deleteHistoryItem(id) {
  let history = getStoredHistory();
  history = history.filter(item => item.id !== id);
  saveStoredHistory(history);
  renderHistoryList();
  showToast("탐지 기록이 삭제되었습니다.");
}

// 탐지 내역 전체 삭제
function clearAllHistory() {
  const history = getStoredHistory();
  if (history.length === 0) {
    showToast("삭제할 탐지 내역이 없습니다.");
    return;
  }

  if (confirm("보관된 모든 스미싱 탐지 내역을 삭제하시겠습니까?")) {
    localStorage.removeItem(STORAGE_KEY);
    renderHistoryList();
    showToast("모든 기록이 안전하게 비워졌습니다.");
  }
}

// 탐지 내역 화면 렌더링 함수
function renderHistoryList() {
  const history = getStoredHistory();
  const total = history.length;
  const highCount = history.filter(h => h.type === "high").length;
  const warningCount = history.filter(h => h.type === "warning").length;
  const safeCount = history.filter(h => h.type === "safe").length;

  // 1. 상단 통계 벤토 업데이트
  if (statTotalCount) statTotalCount.textContent = total;
  if (statThreatCount) statThreatCount.textContent = highCount;
  if (statSafeCount) statSafeCount.textContent = safeCount;

  // 2. 필터 칩 숫자 배지 업데이트
  if (filterCountAll) filterCountAll.textContent = total;
  if (filterCountHigh) filterCountHigh.textContent = highCount;
  if (filterCountWarning) filterCountWarning.textContent = warningCount;
  if (filterCountSafe) filterCountSafe.textContent = safeCount;

  // 3. 방어율 게이지 바 업데이트
  if (statDefenseRate && statBarSafe && statBarThreat) {
    if (total === 0) {
      statDefenseRate.textContent = "100% 무해화";
      statBarSafe.style.width = "100%";
      statBarThreat.style.width = "0%";
    } else {
      const threatPct = Math.round((highCount / total) * 100);
      const safePct = 100 - threatPct;
      statDefenseRate.textContent = `${safePct}% 안전 확인`;
      statBarSafe.style.width = `${safePct}%`;
      statBarThreat.style.width = `${threatPct}%`;
    }
  }

  // 4. 필터링 & 검색 적용
  let filtered = history.filter((item) => {
    const matchesFilter = currentFilter === "all" || item.type === currentFilter;
    if (!matchesFilter) return false;

    if (!currentSearch) return true;
    const searchTarget = `${item.title} ${item.snippet} ${(item.tags || []).join(" ")} ${item.timestamp}`.toLowerCase();
    return searchTarget.includes(currentSearch.toLowerCase());
  });

  // 5. 정렬 적용
  filtered.sort((a, b) => {
    return sortAsc ? (a.timestampRaw - b.timestampRaw) : (b.timestampRaw - a.timestampRaw);
  });

  // 6. DOM 렌더링
  if (!historyCardList) return;
  historyCardList.replaceChildren();

  if (filtered.length === 0) {
    emptyResultView.classList.remove("hidden");
    emptyResultView.classList.add("flex");

    if (total === 0) {
      if (emptyResultTitle) emptyResultTitle.textContent = "보관된 탐지 내역이 없습니다";
      if (emptyResultDesc) emptyResultDesc.textContent = "의심 문자를 검사하면 이곳에 실시간 분석 기록이 누적됩니다.";
    } else {
      if (emptyResultTitle) emptyResultTitle.textContent = "일치하는 탐지 내역이 없습니다";
      if (emptyResultDesc) emptyResultDesc.textContent = "다른 검색어나 필터 조건을 선택해 보세요.";
    }
    return;
  }

  emptyResultView.classList.add("hidden");
  emptyResultView.classList.remove("flex");

  filtered.forEach((item) => {
    const article = document.createElement("article");
    article.className = "history-item relative bg-surface-container-lowest rounded-2xl p-4 shadow-sm border border-outline-variant/30 overflow-hidden flex flex-col gap-2.5 transition-all animate-fade-in";
    article.setAttribute("data-id", item.id);
    article.setAttribute("data-type", item.type);

    let barColor = "bg-primary";
    let badgeBg = "bg-emerald-100 text-emerald-800";
    let badgeIcon = "verified_user";
    let badgeLabel = "안전";

    if (item.type === "high") {
      barColor = "bg-error";
      badgeBg = "bg-error-container text-on-error-container";
      badgeIcon = "gpp_bad";
      badgeLabel = "위험";
    } else if (item.type === "warning") {
      barColor = "bg-amber-500";
      badgeBg = "bg-amber-100 text-amber-800";
      badgeIcon = "warning";
      badgeLabel = "주의";
    }

    const tagsHtml = (item.tags || []).map((t, idx) => {
      let tagStyle = "bg-surface-container text-on-surface-variant";
      if (item.type === "high" && idx === item.tags.length - 1) {
        tagStyle = "bg-error-container/60 text-error font-medium";
      } else if (item.type === "warning" && idx === item.tags.length - 1) {
        tagStyle = "bg-secondary-fixed text-on-secondary-fixed-variant font-medium";
      }
      return `<span class="inline-flex items-center px-2 py-0.5 rounded-full ${tagStyle} text-[10px]">${escapeHtml(t)}</span>`;
    }).join(" ");

    article.innerHTML = `
      <div class="absolute left-0 top-0 bottom-0 w-1.5 ${barColor}"></div>
      <div class="flex items-start justify-between gap-2">
        <div class="flex items-center gap-1.5 flex-wrap">
          <span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full ${badgeBg} text-[11px] font-bold shadow-sm">
            <span class="material-symbols-outlined text-[13px]">${badgeIcon}</span>
            ${badgeLabel}
          </span>
          <span class="text-[11px] text-on-surface-variant">${escapeHtml(item.timestamp)}</span>
        </div>
        <button class="item-delete-btn p-1 rounded-full text-on-surface-variant hover:text-error hover:bg-surface-container transition-colors" data-id="${item.id}" title="기록 삭제">
          <span class="material-symbols-outlined text-[18px]">delete</span>
        </button>
      </div>
      <div>
        <h2 class="font-bold text-[14px] text-on-surface mb-1 truncate select-text">
          ${escapeHtml(item.title)}
        </h2>
        <p class="text-[12px] text-on-surface-variant line-clamp-2 bg-surface-container-low p-2 rounded-xl leading-relaxed select-text">
          ${escapeHtml(item.snippet)}
        </p>
      </div>
      <div class="flex items-center gap-1.5 flex-wrap">
        ${tagsHtml}
      </div>
    `;

    // 개별 삭제 버튼 이벤트 바인딩
    const delBtn = article.querySelector(".item-delete-btn");
    if (delBtn) {
      delBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        deleteHistoryItem(item.id);
      });
    }

    historyCardList.appendChild(article);
  });
}

// 필터 칩 클릭 이벤트 바인딩
filterChips.forEach((chip) => {
  chip.addEventListener("click", () => {
    filterChips.forEach((c) => {
      c.classList.remove("bg-primary", "text-on-primary", "active-chip");
      c.classList.add("bg-surface-container-lowest", "text-on-surface-variant");
    });

    chip.classList.add("bg-primary", "text-on-primary", "active-chip");
    chip.classList.remove("bg-surface-container-lowest", "text-on-surface-variant");

    currentFilter = chip.getAttribute("data-filter") || "all";
    renderHistoryList();
  });
});

// 검색 입력 이벤트
if (smsSearchInput) {
  smsSearchInput.addEventListener("input", (e) => {
    currentSearch = e.target.value.trim();
    if (currentSearch.length > 0) {
      clearSearchBtn.classList.remove("hidden");
    } else {
      clearSearchBtn.classList.add("hidden");
    }
    renderHistoryList();
  });
}

// 검색어 초기화 버튼
if (clearSearchBtn) {
  clearSearchBtn.addEventListener("click", () => {
    smsSearchInput.value = "";
    currentSearch = "";
    clearSearchBtn.classList.add("hidden");
    renderHistoryList();
    smsSearchInput.focus();
  });
}

// 정렬 순서 토글 (최신순 / 과거순)
if (sortToggleBtn) {
  sortToggleBtn.addEventListener("click", () => {
    sortAsc = !sortAsc;
    const label = sortToggleBtn.querySelector("span:last-child");
    if (label) label.textContent = sortAsc ? "과거순" : "최신순";
    renderHistoryList();
    showToast(sortAsc ? "과거순으로 정렬되었습니다." : "최신순으로 정렬되었습니다.");
  });
}

// 전체 비우기 버튼
if (clearAllBtn) {
  clearAllBtn.addEventListener("click", clearAllHistory);
}

// 리포트 JSON 내보내기 버튼
if (exportHistoryBtn) {
  exportHistoryBtn.addEventListener("click", () => {
    const history = getStoredHistory();
    if (history.length === 0) {
      showToast("내보낼 탐지 내역이 없습니다.");
      return;
    }
    const blob = new Blob([JSON.stringify(history, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `smishing_history_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("탐지 내역 JSON 리포트가 내보내기 되었습니다.");
  });
}


// ========================================
// 9. [탭 3: 설정] 토글(localStorage 저장) 및 데이터 초기화
// ========================================

const SETTINGS_STORAGE_KEY = "smishing_guard_settings";
const DEFAULT_SETTINGS = {
  completionVibrate: true
};

function getStoredSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw);
    return {
      completionVibrate: typeof parsed.completionVibrate === "boolean"
        ? parsed.completionVibrate
        : DEFAULT_SETTINGS.completionVibrate
    };
  } catch (err) {
    console.error("설정 로드 실패:", err);
    return { ...DEFAULT_SETTINGS };
  }
}

function saveStoredSettings(settings) {
  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch (err) {
    console.error("설정 저장 실패:", err);
  }
}

let appSettings = getStoredSettings();

const settingToggles = document.querySelectorAll(".setting-toggle");
settingToggles.forEach((toggle) => {
  const settingKey = toggle.getAttribute("data-setting");
  if (settingKey && settingKey in appSettings) {
    toggle.checked = appSettings[settingKey];
  }

  toggle.addEventListener("change", (e) => {
    const key = e.target.getAttribute("data-setting");
    if (key) {
      appSettings[key] = e.target.checked;
      saveStoredSettings(appSettings);
    }

    const row = e.target.closest("div.flex");
    const title = row ? row.querySelector(".font-bold")?.textContent || "항목" : "설정";
    showToast(e.target.checked ? `${title} 활성화됨` : `${title} 비활성화됨`);
  });
});

const syncNowBtn = document.getElementById("sync-now-btn");
const syncIcon = document.getElementById("sync-icon");
const syncText = document.getElementById("sync-text");

if (syncNowBtn) {
  syncNowBtn.addEventListener("click", () => {
    syncIcon.classList.add("animate-spin");
    syncText.textContent = "동기화 중...";
    syncNowBtn.disabled = true;

    setTimeout(() => {
      syncIcon.classList.remove("animate-spin");
      syncText.textContent = "동기화 완료";
      showToast("KISA 및 경찰청 보안 DB가 최신화되었습니다.");

      setTimeout(() => {
        syncText.textContent = "지금 동기화";
        syncNowBtn.disabled = false;
      }, 1800);
    }, 1200);
  });
}

const purgeDataBtn = document.getElementById("purge-data-btn");
if (purgeDataBtn) {
  purgeDataBtn.addEventListener("click", () => {
    if (confirm("저장된 모든 문자 검사 내역 및 캐시 분석 데이터를 완전히 삭제하시겠습니까?")) {
      localStorage.removeItem(STORAGE_KEY);
      renderHistoryList();
      showToast("보관된 모든 분석 데이터가 안전하게 삭제되었습니다.");
    }
  });
}

// 앱 실행 시 저장된 탐지 내역 초기 렌더링
renderHistoryList();
