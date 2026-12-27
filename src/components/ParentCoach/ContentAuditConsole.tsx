import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  CheckCircle2,
  EyeOff,
  RotateCcw,
  Filter,
  AlertCircle,
} from 'lucide-react';
import {
  ContentAuditRegistry,
  ContentAuditRecord,
  ContentRiskTier,
} from '../../domain/cognitive/ContentAuditRegistry';

const CONTENT_METADATA: Record<string, { title: string; category: string; icon: string }> = {
  'cup-size': { title: '杯子大小故事叶', category: '多视角探索', icon: '🍵' },
  'rain-weather': { title: '下雨与晴天故事叶', category: '情绪接纳', icon: '🌦️' },
  'thought-detective-lab': { title: '想法侦探社', category: '认知辨析空间', icon: '🔍' },
  'starlight-cabin': { title: '星光小屋', category: '自我特质点亮', icon: '✨' },
  'difficulty-breaker': { title: '困难粉碎机', category: '行动小步拆解', icon: '🔨' },
  'game_toy_boat': { title: '玩具船谈判桌', category: '分享协商游戏', icon: '⛵' },
  'SCENE_C_RAINY_OUTDOOR_CANCEL_V1': { title: '雨天户外取消情境', category: '视角权衡场景', icon: '🌧️' },
  'courage-house': { title: '勇气说话屋', category: '求助与隐私空间', icon: '🏠' },
  'two-homes-bridge': { title: '双向小桥', category: '出行过渡仪式', icon: '🌉' },
  'game_friend_asks_home': { title: '朋友来做客', category: '自主边界小游戏', icon: '🏡' },
  'SCENE_A_PEER_ASKING_RESIDENCE_V1': { title: '同伴好奇询问安排', category: '自主边界情境', icon: '🗣️' },
  'family-transition': { title: '家庭变化去自责故事', category: '去自责归因', icon: '🍃' },
  'parent-phone': { title: '大人延迟回复电话故事', category: '事实与猜想', icon: '📱' },
  'peer-question': { title: '同伴好奇提问故事', category: '舒适表达', icon: '❓' },
  'game_crayon_detective': { title: '蜡笔小侦探', category: '辨析与安全游戏', icon: '🖍️' },
  'SCENE_B_PEER_BULLYING_FAMILY_V1': { title: '面对家庭起哄欺凌', category: '安全红线情境', icon: '🛡️' },
  'game_forest_bridge': { title: '小溪搭桥大冒险', category: '空间路径规划', icon: '🌉' },
  'game_block_builder': { title: '积木对称小屋', category: '空间镜像建构', icon: '🧱' },
  'game_shape_mosaic': { title: '七巧星光拼拼乐', category: '图形旋转拼合', icon: '✨' },
};

export const ContentAuditConsole: React.FC = () => {
  const [records, setRecords] = useState<ContentAuditRecord[]>(() =>
    ContentAuditRegistry.getAllRecords()
  );
  const [filterRisk, setFilterRisk] = useState<string>('ALL');
  const [noticeMessage, setNoticeMessage] = useState<{
    text: string;
    type: 'success' | 'error';
  } | null>(null);

  const refreshRecords = () => {
    setRecords(ContentAuditRegistry.getAllRecords());
  };

  useEffect(() => {
    refreshRecords();
  }, []);

  const stats = (() => {
    const total = records.length;
    const openCount = records.filter(
      (r) => r.auditStatus === 'PASSED' && !r.isRevoked
    ).length;
    const hiddenCount = total - openCount;
    const lowCount = records.filter(
      (r) => r.riskTier === ContentRiskTier.LOW_EXPLORATION
    ).length;
    const medCount = records.filter(
      (r) => r.riskTier === ContentRiskTier.MEDIUM_FAMILY_PEER_PRIVACY
    ).length;
    const highCount = records.filter(
      (r) => r.riskTier === ContentRiskTier.HIGH_SAFETY_CRISIS
    ).length;
    return { total, openCount, hiddenCount, lowCount, medCount, highCount };
  })();

  const filteredRecords = records.filter(
    (r) => filterRisk === 'ALL' || r.riskTier === filterRisk
  );

  const handleToggleVisibility = (record: ContentAuditRecord) => {
    const isOpen = record.auditStatus === 'PASSED' && !record.isRevoked;
    const meta = CONTENT_METADATA[record.contentId] || { title: record.contentId };
    const saved = isOpen
      ? ContentAuditRegistry.hideContent(record.contentId, '家长在本机暂时隐藏该项')
      : ContentAuditRegistry.openContent(record.contentId, '家长在本机重新开放该项');
    refreshRecords();
    setNoticeMessage(
      saved
        ? {
            text: isOpen
              ? `已暂时隐藏「${meta.title}」，随时可以再次开放。`
              : `已重新开放「${meta.title}」，孩子端可以正常体验。`,
            type: 'success',
          }
        : {
            text: '本机存储写入未完成，请稍后再试。',
            type: 'error',
          }
    );
  };

  const handleResetToDefault = () => {
    const saved = ContentAuditRegistry.resetToDefault();
    refreshRecords();
    setNoticeMessage(
      saved
        ? { text: `已恢复默认设置，全部 ${ContentAuditRegistry.getAllRecords().length} 项成长内容均已对孩子开放。`, type: 'success' }
        : { text: '恢复默认设置失败，请检查本机存储权限。', type: 'error' }
    );
  };

  const getRiskBadge = (risk: ContentRiskTier) => {
    switch (risk) {
      case ContentRiskTier.LOW_EXPLORATION:
        return (
          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-[#E9F1E8] text-[#2F5B3F] border border-[#C6DBC4]">
            日常探索
          </span>
        );
      case ContentRiskTier.MEDIUM_FAMILY_PEER_PRIVACY:
        return (
          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-[#FBF1DF] text-[#7D531A] border border-[#E6CEA5]">
            家庭与同伴
          </span>
        );
      case ContentRiskTier.HIGH_SAFETY_CRISIS:
        return (
          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-[#FCEBE8] text-[#8F3428] border border-[#ECC3BC]">
            安全防护
          </span>
        );
      default:
        return null;
    }
  };

  return (
    <div className="space-y-5 max-w-5xl mx-auto pb-12 w-full min-w-0">
      {/* 北欧亚麻暖色顶部面板 */}
      <div className="bg-[#FAF6EE] text-[#3D352B] rounded-3xl p-4 sm:p-7 shadow-xs border border-[#E5DEC9] w-full min-w-0">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 min-w-0">
          <div className="space-y-1.5 min-w-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="p-2 bg-[#E9F1E8] text-[#3B6E4C] rounded-xl shrink-0 border border-[#C6DBC4]">
                <ShieldCheck className="w-5 h-5 sm:w-6 sm:h-6" />
              </span>
              <h2 className="text-lg sm:text-2xl font-black tracking-tight text-[#3D352B] truncate">
                内容开放管理
              </h2>
            </div>
            <p className="text-sm text-[#6E6458] font-medium leading-relaxed max-w-2xl">
              全部 {records.length} 项适龄思考与故事内容默认对孩子开放；您可以根据家庭节奏，一键暂时隐藏或重新开放任意一项。
            </p>
          </div>

          <button
            type="button"
            data-testid="reset-audit-defaults-btn"
            onClick={handleResetToDefault}
            className="min-h-[56px] px-5 py-3 bg-[#3B6E4C] hover:bg-[#315D40] active:scale-[0.97] text-white text-sm font-bold rounded-2xl transition-all shadow-xs flex items-center justify-center gap-2 cursor-pointer shrink-0"
          >
            <RotateCcw className="w-4 h-4 shrink-0" />
            <span>恢复全部默认开放</span>
          </button>
        </div>

        {/* 统计栏 */}
        <div className="grid grid-cols-3 gap-2.5 sm:gap-3 mt-5 pt-5 border-t border-[#E5DEC9] min-w-0">
          <div className="bg-[#F4EEE2] rounded-2xl p-3 border border-[#E5DEC9] min-w-0">
            <span className="text-xs text-[#6E6458] font-bold block truncate">全部内容</span>
            <span className="text-lg sm:text-2xl font-black text-[#3D352B]">{stats.total} 项</span>
          </div>
          <div className="bg-[#E9F1E8] rounded-2xl p-3 border border-[#C6DBC4] min-w-0">
            <span className="text-xs text-[#2F5B3F] font-bold block truncate">已对孩子开放</span>
            <span className="text-lg sm:text-2xl font-black text-[#2F5B3F]">{stats.openCount} 项</span>
          </div>
          <div className="bg-[#F4EEE2] rounded-2xl p-3 border border-[#E5DEC9] min-w-0">
            <span className="text-xs text-[#7D531A] font-bold block truncate">已暂时隐藏</span>
            <span className="text-lg sm:text-2xl font-black text-[#7D531A]">{stats.hiddenCount} 项</span>
          </div>
        </div>
      </div>

      {/* 操作反馈 */}
      {noticeMessage && (
        <div
          role="status"
          className={`p-4 rounded-2xl border flex items-center justify-between gap-3 text-sm font-bold ${
            noticeMessage.type === 'success'
              ? 'bg-[#E9F1E8] border-[#C6DBC4] text-[#2F5B3F]'
              : 'bg-[#FCEBE8] border-[#ECC3BC] text-[#8F3428]'
          }`}
        >
          <div className="flex items-center gap-2">
            {noticeMessage.type === 'success' ? (
              <CheckCircle2 className="w-5 h-5 text-[#3B6E4C] shrink-0" />
            ) : (
              <AlertCircle className="w-5 h-5 text-[#B44132] shrink-0" />
            )}
            <span>{noticeMessage.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setNoticeMessage(null)}
            className="min-h-[44px] min-w-[44px] text-[#6E6458] hover:text-[#3D352B] font-bold rounded-xl cursor-pointer"
            aria-label="关闭提示"
          >
            ✕
          </button>
        </div>
      )}

      {/* 分类筛选 */}
      <div className="bg-[#FAF6EE] rounded-2xl p-3.5 border border-[#E5DEC9] flex flex-wrap items-center gap-2 w-full min-w-0">
        <div className="flex items-center gap-1.5 text-sm font-bold text-[#6E6458] pr-1 shrink-0">
          <Filter className="w-4 h-4" />
          <span>分类：</span>
        </div>
        <button
          type="button"
          onClick={() => setFilterRisk('ALL')}
          className={`min-h-[56px] px-4 py-2 rounded-2xl text-sm font-bold cursor-pointer transition-colors ${
            filterRisk === 'ALL'
              ? 'bg-[#3B6E4C] text-white'
              : 'bg-[#F4EEE2] text-[#5C5347] hover:bg-[#EAE1D0] border border-[#E5DEC9]'
          }`}
        >
          全部 ({stats.total})
        </button>
        <button
          type="button"
          onClick={() => setFilterRisk(ContentRiskTier.LOW_EXPLORATION)}
          className={`min-h-[56px] px-4 py-2 rounded-2xl text-sm font-bold cursor-pointer transition-colors ${
            filterRisk === ContentRiskTier.LOW_EXPLORATION
              ? 'bg-[#3B6E4C] text-white'
              : 'bg-[#E9F1E8] text-[#2F5B3F] hover:bg-[#DCE8DA] border border-[#C6DBC4]'
          }`}
        >
          日常探索 ({stats.lowCount})
        </button>
        <button
          type="button"
          onClick={() => setFilterRisk(ContentRiskTier.MEDIUM_FAMILY_PEER_PRIVACY)}
          className={`min-h-[56px] px-4 py-2 rounded-2xl text-sm font-bold cursor-pointer transition-colors ${
            filterRisk === ContentRiskTier.MEDIUM_FAMILY_PEER_PRIVACY
              ? 'bg-[#8F6022] text-white'
              : 'bg-[#FBF1DF] text-[#7D531A] hover:bg-[#F3E2C4] border border-[#E6CEA5]'
          }`}
        >
          家庭与同伴 ({stats.medCount})
        </button>
        <button
          type="button"
          onClick={() => setFilterRisk(ContentRiskTier.HIGH_SAFETY_CRISIS)}
          className={`min-h-[56px] px-4 py-2 rounded-2xl text-sm font-bold cursor-pointer transition-colors ${
            filterRisk === ContentRiskTier.HIGH_SAFETY_CRISIS
              ? 'bg-[#9E3C2F] text-white'
              : 'bg-[#FCEBE8] text-[#8F3428] hover:bg-[#F6DBD6] border border-[#ECC3BC]'
          }`}
        >
          安全防护 ({stats.highCount})
        </button>
      </div>

      {/* 内容卡片网格 */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredRecords.map((rec) => {
          const meta = CONTENT_METADATA[rec.contentId] || {
            title: rec.contentId,
            category: '成长内容',
            icon: '🌱',
          };
          const isOpen = rec.auditStatus === 'PASSED' && !rec.isRevoked;

          return (
            <div
              key={rec.contentId}
              data-testid={`audit-card-${rec.contentId}`}
              className="bg-[#FAF6EE] rounded-3xl p-4 sm:p-5 border border-[#E5DEC9] shadow-xs flex flex-col justify-between gap-4 min-w-0"
            >
              <div className="space-y-3 min-w-0">
                <div className="flex items-start justify-between gap-2 min-w-0">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-11 h-11 rounded-2xl bg-[#F4EEE2] border border-[#E5DEC9] flex items-center justify-center text-xl shrink-0">
                      {meta.icon}
                    </span>
                    <div className="min-w-0">
                      <h3 className="text-base font-black text-[#3D352B] truncate">
                        {meta.title}
                      </h3>
                      <p className="text-xs text-[#6E6458] font-medium truncate">
                        {meta.category}
                      </p>
                    </div>
                  </div>
                  {isOpen ? (
                    <span className="inline-flex items-center gap-1 px-3 py-1 rounded-xl text-xs font-bold bg-[#3B6E4C] text-white shrink-0">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      已开放
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-3 py-1 rounded-xl text-xs font-bold bg-[#E5DEC9] text-[#5C5347] shrink-0">
                      <EyeOff className="w-3.5 h-3.5" />
                      已暂时隐藏
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {getRiskBadge(rec.riskTier)}
                </div>

                <p className="text-sm text-[#5C5347] bg-[#F4EEE2] rounded-2xl p-3 border border-[#E5DEC9] leading-relaxed">
                  {rec.pedagogicalNotes || '适龄儿童思考与陪伴内容。'}
                </p>
              </div>

              <div className="pt-2 border-t border-[#E5DEC9] flex items-center justify-end">
                <button
                  type="button"
                  data-testid={`audit-toggle-btn-${rec.contentId}`}
                  onClick={() => handleToggleVisibility(rec)}
                  className={`min-h-[56px] w-full sm:w-auto px-5 py-3 rounded-2xl text-sm font-bold transition-colors cursor-pointer ${
                    isOpen
                      ? 'bg-[#F4EEE2] hover:bg-[#EAE1D0] text-[#5C5347] border border-[#D4CBB8]'
                      : 'bg-[#3B6E4C] hover:bg-[#315D40] text-white'
                  }`}
                >
                  {isOpen ? '暂时隐藏' : '立即开放'}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
