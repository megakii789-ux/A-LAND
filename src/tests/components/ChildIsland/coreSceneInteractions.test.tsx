import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CheckCircle2 } from 'lucide-react';
import type { WeatherRecord } from '../../../types';
import { WeatherStationModal } from '../../../components/ChildIsland/WeatherStationModal';
import { CourageHouseModal } from '../../../components/ChildIsland/CourageHouse/CourageHouseModal';
import { ThoughtDetectiveLabModal } from '../../../components/ChildIsland/ThoughtDetectiveLab/ThoughtDetectiveLabModal';
import { StarlightCabinModal } from '../../../components/ChildIsland/StarlightCabin/StarlightCabinModal';
import { evaluateResponsibilityCirclePlacement, evaluateThreeBoxesPlacement } from '../../../components/ChildIsland/ThoughtDetectiveLab/ThoughtDetectiveLabValidation';
import { renderScene } from './sceneTestRenderer';

const mocks = vi.hoisted(() => ({
  app: {
    todayWeather: null as WeatherRecord | null,
    starlightTraits: [] as string[],
    personalization: {
      companionId: 'guoguo_squirrel' as const,
      voiceMode: 'warm-gentle' as const,
      companionTone: 'gentle' as const,
      soundEnabled: true,
      voiceEnabled: true,
      reducedMotion: false,
    },
    saveTodayWeather: vi.fn(), addStarlightTrait: vi.fn(), removeStarlightTrait: vi.fn(),
  },
  speak: vi.fn(), stop: vi.fn(), bloom: vi.fn(),
}));
vi.mock('../../../context/AppContext', () => ({ useApp: () => mocks.app, useOptionalApp: () => mocks.app }));
vi.mock('../../../utils/speech', () => ({ speechNarrator: { speak: mocks.speak, stop: mocks.stop } }));
vi.mock('../../../utils/sound', () => ({ sounds: { playClick: vi.fn(), playBell: vi.fn(), playWarmBloom: mocks.bloom } }));
vi.mock('../../../domain/cognitive/productExperienceMetrics', () => ({
  loadProductExperienceMetrics: () => ({ completedDetectiveCaseIds: [], completedTransferScenarioIds: [] }),
}));
// Nested games are outside T-005; the four modal components and validator run unchanged.
vi.mock('../../../components/InteractiveGames/FriendAsksHomeGame/FriendAsksHomeGame', () => ({ FriendAsksHomeGame: () => null }));
vi.mock('../../../components/InteractiveGames/CrayonDetectiveGame/CrayonDetectiveGame', () => ({ CrayonDetectiveGame: () => null }));
vi.mock('../../../components/InteractiveGames/TransferLab/TransferScenariosModal', () => ({ TransferScenariosModal: () => null }));
vi.mock('../../../components/ChildIsland/DifficultyBreaker/DifficultyBreakerModal', () => ({ DifficultyBreakerModal: () => null }));

const views: Array<{ unmount: () => void }> = [];
function track<T extends { unmount: () => void }>(view: T): T { views.push(view); return view; }
const weatherProps = () => ({ isOpen: true, onClose: vi.fn(), onGoToCalm: vi.fn() });
function weather() {
  const props = weatherProps();
  return { props, view: track(renderScene(WeatherStationModal, props)) };
}
function letters() {
  const props = { isOpen: true, onClose: vi.fn() };
  const view = track(renderScene(CourageHouseModal, props));
  view.click(view.label('打开不寄出的信心事抽屉'));
  return { props, view };
}
function stars(initial: string[] = []) {
  mocks.app.starlightTraits = initial;
  const props = { isOpen: true, onClose: vi.fn() };
  const view = track(renderScene(StarlightCabinModal, props));
  view.click(view.label('打开强项花园'));
  return { props, view };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  mocks.app.todayWeather = null;
  mocks.app.starlightTraits = [];
  mocks.app.saveTodayWeather.mockImplementation((value: Omit<WeatherRecord, 'id' | 'timestamp'>) => {
    mocks.app.todayWeather = { ...value, id: 'today', timestamp: '2026-11-10T10:00:00Z' };
  });
  mocks.app.addStarlightTrait.mockImplementation((trait: string) => {
    if (!mocks.app.starlightTraits.includes(trait)) mocks.app.starlightTraits = [...mocks.app.starlightTraits, trait];
  });
  mocks.app.removeStarlightTrait.mockImplementation((trait: string) => {
    mocks.app.starlightTraits = mocks.app.starlightTraits.filter(value => value !== trait);
  });
});
afterEach(() => { views.splice(0).forEach(view => view.unmount()); vi.useRealTimers(); });

describe('T-005 weather lifecycle and distinct choices', () => {
  it('excludes primary from secondary choices and clears a secondary that becomes primary', () => {
    const { view } = weather();
    view.click(view.label('看今天头顶的天气'));
    view.change(view.label('勾选是否有两种天气同时存在'), true);
    expect(view.all(node => node.props['aria-label'] === '第二种天气：晴天')).toHaveLength(0);
    view.click(view.label('第二种天气：雨天'));
    view.click(view.label('天气选择：雨天'));
    view.click(view.label('记下今天的天气'));
    expect(mocks.app.saveTodayWeather).toHaveBeenLastCalledWith(expect.objectContaining({ primary: 'rainy', secondary: null }));
  });

  it('saves two distinct weather choices and clears the secondary when dual weather is disabled', () => {
    const { view, props } = weather();
    view.click(view.label('看今天头顶的天气'));
    view.change(view.label('勾选是否有两种天气同时存在'), true);
    view.click(view.label('第二种天气：雨天'));
    view.click(view.label('记下今天的天气'));
    expect(mocks.app.saveTodayWeather).toHaveBeenLastCalledWith(expect.objectContaining({ primary: 'sunny', secondary: 'rainy' }));
    view.rerender({ ...props, isOpen: false }); view.rerender(props);
    view.click(view.label('看今天头顶的天气'));
    expect(view.label('勾选是否有两种天气同时存在').props.checked).toBe(true);
    view.change(view.label('勾选是否有两种天气同时存在'), false);
    view.click(view.label('记下今天的天气'));
    expect(mocks.app.saveTodayWeather).toHaveBeenLastCalledWith(expect.objectContaining({ secondary: null }));
  });

  it.each(['直接关闭', '不去平静角，只想在小岛上玩轻巧的东西'])('cleans up the heavy-weather exit: %s', label => {
    const { view, props } = weather();
    view.click(view.label('看今天头顶的天气'));
    view.click(view.label('天气选择：雷雨'));
    view.click(view.label('感觉程度：强烈'));
    view.click(view.label('记下今天的天气'));
    mocks.stop.mockClear(); mocks.speak.mockClear();
    view.click(view.label(label));
    expect(mocks.stop).toHaveBeenCalledOnce();
    expect(props.onClose).toHaveBeenCalledWith();
    expect(mocks.speak).not.toHaveBeenCalled();
    view.rerender({ ...props, isOpen: false });
    // Cleanup must not stop narration that a destination scene has just started.
    expect(mocks.stop).toHaveBeenCalledOnce();
  });

  it('normalizes stored duplicates and resets unsaved choices on reopen', () => {
    mocks.app.todayWeather = { id: 'old', timestamp: '2026-11-10T10:00:00Z', primary: 'cloudy', secondary: 'cloudy', intensity: 1, bodySensations: [] };
    const { view, props } = weather();
    view.click(view.label('看今天头顶的天气'));
    expect(view.label('勾选是否有两种天气同时存在').props.checked).toBe(false);
    view.click(view.label('天气选择：雾天'));
    view.rerender({ ...props, isOpen: false });
    view.rerender(props);
    view.click(view.label('看今天头顶的天气'));
    view.click(view.label('记下今天的天气'));
    expect(mocks.app.saveTodayWeather).toHaveBeenLastCalledWith(expect.objectContaining({ primary: 'cloudy', secondary: null }));
  });

  it.each(['关闭天气站', '我不想选，直接回小岛'])('stops narration immediately on %s and does not restart after exit', label => {
    const { view, props } = weather();
    mocks.stop.mockClear(); mocks.speak.mockClear();
    view.click(view.label(label));
    expect(mocks.stop).toHaveBeenCalled();
    expect(props.onClose).toHaveBeenCalledWith();
    expect(mocks.speak).not.toHaveBeenCalled();
  });

  it('keeps the heavy-weather step after saving, then cleans up on calm navigation and resets on reopen', () => {
    const { view, props } = weather();
    view.click(view.label('看今天头顶的天气'));
    view.click(view.label('天气选择：雷雨'));
    view.click(view.label('感觉程度：强烈'));
    view.click(view.label('记下今天的天气'));
    view.click(view.label('我想和大人在一起抱抱'));
    expect(view.text()).toContain('已经准备好啦');
    mocks.stop.mockClear();
    view.click(view.label('去绿草平静角深呼吸'));
    expect(mocks.stop).toHaveBeenCalled();
    expect(props.onGoToCalm).toHaveBeenCalledOnce();
    view.rerender({ ...props, isOpen: false }); view.rerender(props);
    view.click(view.label('看今天头顶的天气'));
    view.click(view.label('记下今天的天气'));
    expect(view.text()).not.toContain('已经准备好啦');
  });

  it('cleans up on external close and unmount, while initially closed modals leave other speech alone', () => {
    const props = weatherProps();
    const view = track(renderScene(WeatherStationModal, { ...props, isOpen: false }));
    expect(mocks.stop).not.toHaveBeenCalled();
    view.rerender(props); mocks.stop.mockClear();
    view.rerender({ ...props, isOpen: false });
    expect(mocks.stop).toHaveBeenCalled();
    view.rerender(props); mocks.stop.mockClear(); view.unmount();
    expect(mocks.stop).toHaveBeenCalled();
  });
});

describe('T-005 detective truthful classification', () => {
  it.each(['visible', 'heart', 'guess'] as const)('validates every three-box placement for %s', target => {
    for (const chosen of ['visible', 'heart', 'guess'] as const) {
      const items = [{ id: 'item', text: '一张卡片', target, placed: target }];
      const result = evaluateThreeBoxesPlacement(items, 'item', chosen);
      expect(result.isMatch).toBe(chosen === target);
      expect(result.updatedItems[0].placed).toBe(chosen === target ? target : null);
      expect(result.spokenGuidance.length).toBeGreaterThan(0);
      expect(items[0].placed).toBe(target);
    }
  });

  it.each(['下雨', '别人的想法', '大人之间商量生活费和日程'])('does not affirm personal control of %s', text => {
    const target = text.startsWith('大人') ? 'adult' : 'outside';
    const result = evaluateResponsibilityCirclePlacement([{ id: 'x', text, target, placed: target }], 'x', 'mine');
    expect(result.isMatch).toBe(false);
    expect(result.updatedItems[0].placed).toBeNull();
    expect(result.isPsychologicalSafetyGuard).toBe(true);
    expect(result.spokenGuidance).toContain('不需要');
  });

  it.each(['adult', 'mine', 'together', 'outside'] as const)('validates all responsibility destinations for %s', target => {
    const items = [{ id: 'item', text: '一件事', target, placed: target }, { id: 'other', text: '另一件事', target: 'mine', placed: 'mine' }];
    for (const chosen of ['adult', 'mine', 'together', 'outside'] as const) {
      const result = evaluateResponsibilityCirclePlacement(items, 'item', chosen);
      expect(result.isMatch).toBe(chosen === target);
      expect(result.updatedItems[0].placed).toBe(chosen === target ? target : null);
      expect(result.updatedItems[1]).toBe(items[1]);
      expect(result.spokenGuidance.length).toBeGreaterThan(0);
    }
  });

  it('unknown IDs never produce success or mutate another card', () => {
    const items = [{ id: 'one', text: '刷牙', target: 'mine', placed: null }];
    expect(evaluateResponsibilityCirclePlacement(items, 'missing', 'mine')).toMatchObject({ isMatch: false, updatedItems: items });
    expect(evaluateThreeBoxesPlacement(items, 'missing', 'visible')).toMatchObject({ isMatch: false, updatedItems: items });
  });

  it('removes an old green check on an incorrect retry, then allows correction using the validator result', () => {
    const view = track(renderScene(ThoughtDetectiveLabModal, { isOpen: true, onClose: vi.fn() }));
    view.click(view.label('三个分类盒子'));
    const row = () => view.testId('classification-box-1');
    const choose = (text: string) => view.click(view.all(node => node.type === 'button' && view.text(node) === text, row())[0]);
    expect(view.all(node => node.type === CheckCircle2, row())).toHaveLength(1);
    choose('心里的');
    expect(view.all(node => node.type === CheckCircle2, row())).toHaveLength(0);
    expect(view.text(view.testId('three-boxes-feedback'))).toContain('眼睛');
    expect(mocks.bloom).not.toHaveBeenCalled();
    choose('看得见');
    expect(view.all(node => node.type === CheckCircle2, row())).toHaveLength(1);
    expect(mocks.bloom).toHaveBeenCalledOnce();
  });

  it.each(['c4', 'c6', 'c7'])('rejects non-child responsibilities in the actual UI (%s)', id => {
    const view = track(renderScene(ThoughtDetectiveLabModal, { isOpen: true, onClose: vi.fn() }));
    view.click(view.label('责任圈拼图'));
    const row = () => view.testId(`classification-circle-${id}`);
    expect(row()).toBeDefined();
    view.click(view.all(node => node.type === 'button' && view.text(node) === '我的事', row())[0]);
    expect(view.all(node => node.type === CheckCircle2, row())).toHaveLength(0);
    expect(view.text(view.testId('responsibility-circle-feedback'))).toContain('不需要');
    expect(mocks.bloom).not.toHaveBeenCalled();
  });
});

describe('T-005 courage rapid input and timer cleanup', () => {
  it('does not erase a second draft when the first acknowledgement expires', () => {
    const { view } = letters();
    view.change(view.label('写下你的小秘密心事'), '第一封');
    view.click(view.label('盖上盖子，放进抽屉'));
    expect(view.label('写下你的小秘密心事').props.value).toBe('');
    vi.advanceTimersByTime(1000);
    view.change(view.label('写下你的小秘密心事'), '第二封还在写');
    vi.advanceTimersByTime(2500); view.rerender();
    expect(view.label('写下你的小秘密心事').props.value).toBe('第二封还在写');
    expect(view.testId('secret-letter-saved-banner')).toBeUndefined();
  });

  it('restarts feedback for a second submission without leaving competing timers', () => {
    const { view } = letters();
    view.change(view.label('写下你的小秘密心事'), '第一封'); view.click(view.label('盖上盖子，放进抽屉'));
    vi.advanceTimersByTime(2000);
    view.change(view.label('写下你的小秘密心事'), '第二封'); view.click(view.label('盖上盖子，放进抽屉'));
    expect(vi.getTimerCount()).toBe(1);
    vi.advanceTimersByTime(1000); view.rerender();
    expect(view.testId('secret-letter-saved-banner')).toBeDefined();
    vi.advanceTimersByTime(2000); view.rerender();
    expect(view.testId('secret-letter-saved-banner')).toBeUndefined();
  });

  it('clears timers and success feedback across close/reopen and unmount', () => {
    const { view, props } = letters();
    view.change(view.label('写下你的小秘密心事'), '第一封'); view.click(view.label('盖上盖子，放进抽屉'));
    view.rerender({ ...props, isOpen: false });
    expect(vi.getTimerCount()).toBe(0);
    view.rerender(props);
    expect(view.testId('secret-letter-saved-banner')).toBeUndefined();
    view.change(view.label('写下你的小秘密心事'), '第二封'); view.click(view.label('盖上盖子，放进抽屉'));
    view.unmount(); expect(vi.getTimerCount()).toBe(0);
  });
});

describe('T-005 starlight reversible deletion and empty guidance', () => {
  it('requires confirmation, permits cancel, then supports undo after removing the last card', () => {
    const { view } = stars(['搭好积木']);
    view.click(view.label('移除强项：搭好积木'));
    expect(mocks.app.starlightTraits).toEqual(['搭好积木']);
    view.click(view.label('留下这张卡片'));
    expect(mocks.app.removeStarlightTrait).not.toHaveBeenCalled();
    view.click(view.label('移除强项：搭好积木'));
    view.click(view.label('确认移除这张卡片'));
    expect(mocks.app.starlightTraits).toEqual([]);
    expect(view.testId('starlight-empty-traits')).toBeDefined();
    expect(view.testId('starlight-empty-illustration')).toBeDefined();
    view.click(view.label('撤销移除：搭好积木'));
    expect(mocks.app.starlightTraits).toEqual(['搭好积木']);
    expect(view.testId('starlight-empty-traits')).toBeUndefined();
  });

  it('keeps each deletion undoable, including after closing and reopening the mounted modal', () => {
    const { view, props } = stars(['画画', '跑步']);
    for (const name of ['画画', '跑步']) {
      view.click(view.label(`移除强项：${name}`)); view.click(view.label('确认移除这张卡片'));
    }
    view.rerender({ ...props, isOpen: false }); view.rerender(props);
    view.click(view.label('打开强项花园'));
    view.click(view.label('撤销移除：画画')); view.click(view.label('撤销移除：跑步'));
    expect(mocks.app.starlightTraits).toEqual(['画画', '跑步']);
  });

  it('closes an unconfirmed deletion without changing a card and guides an initially empty garden', () => {
    const { view, props } = stars();
    expect(view.testId('starlight-empty-illustration')).toBeDefined();
    expect(view.label('把新强项记下来').props.disabled).toBe(true);
    view.change(view.label('输入我的新强项'), '  自己收拾书包  ');
    view.click(view.label('把新强项记下来'));
    expect(mocks.app.starlightTraits).toEqual(['自己收拾书包']);
    view.click(view.label('移除强项：自己收拾书包'));
    view.rerender({ ...props, isOpen: false }); view.rerender(props);
    view.click(view.label('打开强项花园'));
    expect(view.all(node => node.props['aria-label'] === '确认移除这张卡片')).toHaveLength(0);
    expect(mocks.app.starlightTraits).toEqual(['自己收拾书包']);
  });

  it('does not duplicate a card if it was added again before undo', () => {
    const { view } = stars(['画画']);
    view.click(view.label('移除强项：画画')); view.click(view.label('确认移除这张卡片'));
    view.change(view.label('输入我的新强项'), '画画'); view.click(view.label('把新强项记下来'));
    mocks.app.addStarlightTrait.mockClear();
    view.click(view.label('撤销移除：画画'));
    expect(mocks.app.addStarlightTrait).not.toHaveBeenCalled();
    expect(mocks.app.starlightTraits).toEqual(['画画']);
  });
});
