import Link from "next/link";
import {
  isConfigured,
  PROVIDERS,
  providerLabel,
  safeNext,
  type Provider,
} from "@/app/lib/auth";

const ERRORS: Record<string, string> = {
  cancelled: "로그인을 취소했어요.",
  state: "로그인 요청이 만료됐어요. 다시 시도해 주세요.",
  oauth: "계정 정보를 가져오지 못했어요. 잠시 후 다시 시도해 주세요.",
  provider: "지원하지 않는 로그인 방식이에요.",
  locked: "비밀번호를 5회 틀려 간편 인증이 초기화됐어요. 다시 로그인해 주세요.",
};

const STYLE: Record<Provider, { className: string; icon: string }> = {
  kakao: { className: "bg-[#FEE500] text-[#191919]", icon: "💬" },
  naver: { className: "bg-[#03C75A] text-white", icon: "N" },
  google: {
    className: "border border-foreground/15 bg-white text-[#1f1f1f]",
    icon: "G",
  },
};

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const sp = await searchParams;
  const next = safeNext(typeof sp.next === "string" ? sp.next : null);
  const error = typeof sp.error === "string" ? ERRORS[sp.error] : undefined;
  const anyDemo = PROVIDERS.some((p) => !isConfigured(p));

  return (
    <main className="flex flex-1 items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="text-center">
          <div className="text-4xl" aria-hidden>
            🎬
          </div>
          <h1 className="mt-3 text-2xl font-bold tracking-tight">
            3초 만에 시작하는 작품 투자
          </h1>
          <p className="mt-2 text-sm text-muted">
            설치 없이 지금 쓰는 계정으로 바로 시작하세요.
            <br />
            가입하면 가상 투자금 <span className="font-semibold text-foreground">1,000만 원</span>을 드려요.
          </p>
        </div>

        {error && (
          <p
            role="alert"
            className="mt-6 rounded-lg border border-red-600/30 bg-red-600/10 px-3 py-2 text-center text-sm text-red-600"
          >
            {error}
          </p>
        )}

        <div className="mt-8 flex flex-col gap-2.5">
          {PROVIDERS.map((p) => (
            // 외부 OAuth 리다이렉트를 타야 하므로 클라이언트 라우팅이 아닌 일반 링크
            <a
              key={p}
              href={`/api/auth/${p}?next=${encodeURIComponent(next)}`}
              className={`relative flex h-12 items-center justify-center rounded-xl font-semibold transition-opacity hover:opacity-90 ${STYLE[p].className}`}
            >
              <span className="absolute left-4 w-6 text-center font-bold" aria-hidden>
                {STYLE[p].icon}
              </span>
              {providerLabel(p)}로 시작하기
              {!isConfigured(p) && (
                <span className="absolute right-4 rounded-full bg-black/10 px-1.5 py-0.5 text-[10px] font-medium">
                  체험
                </span>
              )}
            </a>
          ))}
        </div>

        <div className="mt-6 text-center">
          <Link
            href={next}
            className="text-sm text-muted underline-offset-4 hover:text-foreground hover:underline"
          >
            로그인 없이 먼저 둘러볼게요
          </Link>
        </div>

        <ul className="mt-10 space-y-1.5 rounded-xl border border-foreground/10 p-4 text-xs text-muted">
          <li>· 다음부터는 간편 비밀번호 6자리나 생체 인증으로 바로 들어와요.</li>
          <li>· 실제 돈이 오가지 않는 모의투자예요. 작품의 실제 흥행과는 무관해요.</li>
          {anyDemo && (
            <li>
              · <span className="font-medium">체험</span> 표시가 있는 버튼은 실제 계정
              연동 없이 체험용 계정으로 로그인돼요.
            </li>
          )}
        </ul>
      </div>
    </main>
  );
}
