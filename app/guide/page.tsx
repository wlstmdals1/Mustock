import type { Metadata } from "next";
import { TERMS } from "@/app/lib/terms";

export const metadata: Metadata = {
  title: "용어 사전 · 뮤즈증권",
  alternates: { canonical: "/guide" },
};

export default function GuidePage() {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8">
      <h1 className="text-2xl font-bold tracking-tight">용어 사전</h1>
      <p className="mt-1 text-sm text-muted">
        뮤즈증권은 어려운 주식 용어 대신 익숙한 공연·영화 용어를 써요. 화면에서
        점선 밑줄이 있는 단어를 누르거나 마우스를 올리면 언제든 다시 볼 수 있어요.
      </p>

      {/* 폰: 용어마다 카드 한 장 (세 칸 표는 뜻이 4~6줄로 꺾여 읽기 힘들다) */}
      <ul className="mt-6 flex flex-col gap-2 sm:hidden">
        {Object.entries(TERMS).map(([k, t]) => (
          <li key={k} className="rounded-xl border border-foreground/10 px-4 py-3">
            <p className="font-semibold">
              {t.label}
              <span className="ml-2 text-sm font-normal text-muted">주식 용어 {t.stock}</span>
            </p>
            <p className="mt-1 text-sm text-muted">{t.desc}</p>
          </li>
        ))}
      </ul>
      <div className="mt-6 hidden overflow-x-auto rounded-xl border border-foreground/10 sm:block">
        <table className="w-full text-sm">
          <thead className="border-b border-foreground/10 bg-foreground/[0.02] text-muted">
            <tr>
              <th className="whitespace-nowrap px-4 py-2.5 text-left font-medium">
                뮤즈증권 용어
              </th>
              <th className="whitespace-nowrap px-4 py-2.5 text-left font-medium">
                주식 용어
              </th>
              <th className="px-4 py-2.5 text-left font-medium">뜻</th>
            </tr>
          </thead>
          <tbody>
            {Object.entries(TERMS).map(([k, t]) => (
              <tr key={k} className="border-b border-foreground/5 last:border-0">
                <td className="whitespace-nowrap px-4 py-3 font-semibold">{t.label}</td>
                <td className="whitespace-nowrap px-4 py-3 text-muted">{t.stock}</td>
                <td className="px-4 py-3 text-muted">{t.desc}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}
