import React from 'react';
import { INITIAL_LEAF_SCENARIOS } from '../../data/mockData';
import type { MedalRecord } from '../../types';

interface OffscreenRelayCardProps {
  completedLeaves: string[];
  medals: MedalRecord[];
}

export const OffscreenRelayCard: React.FC<OffscreenRelayCardProps> = ({ completedLeaves, medals }) => {
  const completed = new Set(completedLeaves);
  const items = new Map<string, { title: string; source: string; action: string; tip: string }>();
  for (const leaf of INITIAL_LEAF_SCENARIOS) {
    if (!completed.has(leaf.id) || !leaf.offscreenTask?.action.trim()) continue;
    items.set(`leaf-${leaf.id}`, {
      title: leaf.title,
      source: '故事林探索',
      action: leaf.offscreenTask.action,
      tip: leaf.offscreenTask.tipForAdult,
    });
  }
  for (const medal of medals) {
    if (!medal.unlocked || !medal.offscreenAction?.trim()) continue;
    items.set(`medal-${medal.id}`, {
      title: medal.title,
      source: '小岛活动印记',
      action: medal.offscreenAction,
      tip: medal.meaning,
    });
  }
  return (
    <section data-testid="parent-offscreen-relay-card" className="bg-[#FFFCF7] border border-[#DFD6C5] rounded-3xl p-4 sm:p-6 space-y-3 text-[#2A2622]">
      <h3 className="text-base font-bold">离屏亲子小约定接力卡</h3>
      <p className="text-sm text-[#5B5248] leading-relaxed">根据小岛已有探索记录，挑一个轻松的小动作接到现实生活里。尊重孩子的意愿，不考核、不催促；大人先陪伴和倾听。</p>
      {items.size === 0 ? (
        <p data-testid="parent-offscreen-relay-empty" className="bg-[#F6F3EC] border border-[#DFD6C5] rounded-2xl p-3 text-sm text-[#5B5248] leading-relaxed">
          暂无已完成的故事叶片或已解锁的活动印记。等有真实探索记录时，这里会出现对应的小约定；现在也可以放下屏幕，陪孩子自在玩一会儿。
        </p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {[...items.entries()].map(([id, item]) => (
            <li key={id} data-testid={`parent-offscreen-relay-${id}`} className="min-w-0 bg-[#F6F3EC] border border-[#DFD6C5] rounded-2xl p-3 space-y-2 break-words">
              <p className="text-xs font-bold text-[var(--qy-moss-ink)]">{item.source}</p>
              <h4 className="text-sm font-bold">{item.title}</h4>
              <p className="text-sm leading-relaxed"><strong>一起试试：</strong>{item.action}</p>
              <p className="text-sm leading-relaxed text-[#5B5248]"><strong>大人接话参考：</strong>{item.tip}</p>
            </li>
          ))}
        </ul>
      )}
      <p className="text-xs text-[#6C6359]">小岛记录不代表孩子已经在现实中完成这些约定。</p>
    </section>
  );
};
