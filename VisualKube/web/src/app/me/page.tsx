import type { Metadata } from "next";
import { getLessons } from "@/lib/content/loader";
import { toSummary } from "@/lib/content/schema";
import { MyPage } from "@/components/MyPage";

export const metadata: Metadata = { title: "내 학습 현황" };

export default function MePage() {
  return (
    <div className="container-page">
      <div className="page-head">
        <h1>내 학습 현황</h1>
        <p>완료한 단계, 퀴즈 점수, 내가 쓴 질문·답변·자료를 모았습니다.</p>
      </div>
      <MyPage lessons={getLessons().map(toSummary)} />
    </div>
  );
}
