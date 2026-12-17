'use client';

import TooltipWrapper from '@/components/ui/TooltipWrapper';
import { rareLabel, type BoosterItem } from '@/data/boosterItems';

/** 골드리치의 저금통의 '소환 몬스터' 버튼 둘(일반 · 골드) — 경험치표 · 시뮬레이터 · 종합 계산기가 같이 쓴다.
 *  버튼 크기는 놓이는 자리마다 달라 모양은 부르는 쪽이 정한다. 확률 툴팁은 아이템의 chance에서 만든다. */
export default function RareMobButtons({ chance, rare, onChange, buttonClass }: {
  chance: NonNullable<BoosterItem['rare']>['chance'];
  rare: boolean;
  onChange: (rare: boolean) => void;
  buttonClass: (on: boolean) => string;
}) {
  const pct = Math.round(chance * 100);
  return (
    <div className="flex gap-1">
      {[false, true].map(v => (
        <TooltipWrapper key={String(v)} tip={`${v ? pct : 100 - pct}% 확률`}>
          <button onClick={() => onChange(v)} aria-pressed={rare === v} className={buttonClass(rare === v)}>{rareLabel(v)}</button>
        </TooltipWrapper>
      ))}
    </div>
  );
}
