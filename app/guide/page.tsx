import type { Metadata } from "next";
import { TERMS } from "@/app/lib/terms";

export const metadata: Metadata = {
  title: "용어 사전 · MUSTOCK",
};

export default function GuidePage() {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8">
      <h1 className="text-2xl font-bold tracking-tight">용어 사전</h1>
      <p className="mt-1 text-sm text-muted">
        MUSTOCK 은 어려운 주식 용어 대신 익숙한 공연·영화 용어를 써요. 화면에서
        점선 밑줄이 있는 단어에 마우스를 올리면 언제든 다시 볼 수 있어요.
      </p>

      <div className="mt-6 overflow-x-auto rounded-xl border border-foreground/10">
        <table className="w-full text-sm">
          <thead className="border-b border-foreground/10 bg-foreground/[0.02] text-muted">
            <tr>
              <th className="whitespace-nowrap px-4 py-2.5 text-left font-medium">
                MUSTOCK 용어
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
