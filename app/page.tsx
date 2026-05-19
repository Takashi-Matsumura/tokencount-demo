import { Dashboard } from "@/app/components/Dashboard";
import { Playground } from "@/app/components/Playground";

export default function Page() {
  return (
    <main className="mx-auto w-full max-w-6xl p-6 flex flex-col gap-8 font-sans">
      <header>
        <h1 className="text-2xl font-semibold">llama.cpp トークン生成モニター</h1>
        <p className="text-sm text-zinc-500 mt-1">
          常駐する llama.cpp サーバーの生成トークン量をリアルタイムに監視します。
        </p>
      </header>
      <Dashboard />
      <Playground />
    </main>
  );
}
