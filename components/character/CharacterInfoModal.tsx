'use client';

import { useEffect } from 'react';
import type { InputValues } from '@/types';
import CharacterInfoStep from '@/components/character/CharacterInfoStep';
import type { ExpBonusAuto } from '@/data/expDoping';
import { lockScroll, unlockScroll } from '@/lib/scrollLock';

interface Props {
  charName: string;
  /** API가 읽어 온 패시브/스킬 값들 (도핑 key → %). API 정보가 없는 캐릭터면 null */
  expBonusAuto?: ExpBonusAuto | null;
  initialInputs: InputValues;
  onApply: (inputs: InputValues) => void;
  onClose: () => void;
  loadSources?: { name: string; inputs: InputValues }[];
  apiMasterLabelCount?: number | null;
}

export default function CharacterInfoModal({ charName, expBonusAuto, initialInputs, onApply, onClose, loadSources, apiMasterLabelCount }: Props) {
  useEffect(() => {
    lockScroll();
    return unlockScroll;
  }, []);

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[60]">
      <div className="bg-white dark:bg-zinc-900 rounded-xl shadow-xl p-6 w-[calc(100%-2rem)] max-w-[820px] max-h-[88vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-bold text-gray-900 dark:text-zinc-100">정보 수정</h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 dark:hover:text-zinc-300 transition-colors cursor-pointer text-xl leading-none"
          >×</button>
        </div>
        <CharacterInfoStep
          charName={charName}
          expBonusAuto={expBonusAuto}
          initialInputs={initialInputs}
          submitLabel="적용"
          disableIfUnchanged
          loadSources={loadSources}
          apiMasterLabelCount={apiMasterLabelCount}
          onSubmit={inputs => { onApply(inputs); onClose(); }}
        />
      </div>
    </div>
  );
}
