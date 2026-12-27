import React, { useState, useEffect, useRef } from 'react';
import {
  ShieldCheck,
  Download,
  X,
  FileText,
  CheckCircle2,
  HeartHandshake
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { sounds } from '../../utils/sound';
import { useModalReliability } from '../common/StorybookPageDeck';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

export const PrivacyDeclarationModal: React.FC<Props> = ({ isOpen, onClose }) => {
  const {
    completedLeaves = [],
    tonightAt,
    daysToNextSwitch,
    packedItems = [],
    medals = [],
    saveLocal,
    setSaveLocal,
    isDemoMode,
    clearAllData
  } = useApp() ?? {};

  const [downloadNotice, setDownloadNotice] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useModalReliability({ isOpen, onClose, scrollRef });

  useEffect(() => {
    if (!isOpen) {
      setDownloadNotice(null);
      setConfirmClear(false);
      return;
    }
    return () => {
      if (noticeTimerRef.current !== null) {
        clearTimeout(noticeTimerRef.current);
        noticeTimerRef.current = null;
      }
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const handleEnable = () => {
    if (isDemoMode || typeof setSaveLocal !== 'function') return;
    sounds.playClick();
    setSaveLocal(true);
  };

  const handleConfirmClear = () => {
    sounds.playClick();
    if (typeof clearAllData !== 'function') return;
    clearAllData();
    setConfirmClear(false);
    onClose();
  };

  const handleExportLocalJson = () => {
    sounds.playClick();
    const exportData = {
      product: '小岛',
      exportNotice: '本文件为端侧本地非敏感配置导出。文件仅保存在本设备，请妥善保管。',
      exportDate: new Date().toISOString(),
      privacyCommitment: {
        localStorageOnly: true,
        noCloudUpload: true,
        noVoiceOrBiometricCollection: true,
        noAIPsychologicalProfiling: true
      },
      settings: {
        tonightAt,
        daysToNextSwitch,
        packedItems
      },
      progress: {
        completedLeafCount: completedLeaves.length,
        completedLeaves,
        unlockedMedals: medals.filter(m => m.unlocked).map(m => m.id)
      }
    };

    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `小岛_本地配置_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    sounds.playBell();
    setDownloadNotice('已生成本机下载文件。该文件仅保存在您的设备本地，未上传任何云端。');
    if (noticeTimerRef.current !== null) clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = setTimeout(() => {
      noticeTimerRef.current = null;
      setDownloadNotice(null);
    }, 5000);
  };

  return (
    <>
      <div role="dialog" aria-modal="true" aria-labelledby="privacy-declaration-modal-title" className="fixed inset-0 z-50 flex items-center justify-center bg-[#2A2622]/45 backdrop-blur-xs p-2.5 sm:p-4 animate-in fade-in duration-200">
        <div className="qy-paper-cream rounded-[30px] border-2 border-[#CBBBA0] max-w-lg w-full shadow-2xl relative text-[#2A2622] max-h-[90dvh] flex flex-col overflow-hidden">
          {/* Header (Anchored) */}
          <div className="shrink-0 flex items-center justify-between gap-2 px-5 pt-5 pb-4 sm:px-7 sm:pt-6 border-b border-[#CBBBA0]/60">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-2xl bg-[#EBF2EA] border border-[#8EB296] text-[#254A33] flex items-center justify-center shadow-xs shrink-0">
                <ShieldCheck className="w-5 h-5 text-[#3B6E4C]" />
              </div>
              <div className="min-w-0">
                <h3 id="privacy-declaration-modal-title" className="text-lg font-black text-[#2A2622]">儿童与家庭隐私保护声明</h3>
                <p className="text-xs text-[#6C6359] font-medium">零云端上传 · 本地安全运行 · 隐私透明</p>
              </div>
            </div>
            <button
              onClick={() => {
                sounds.playClick();
                onClose();
              }}
              className="shrink-0 text-[#6C6359] hover:text-[#2A2622] min-w-[56px] min-h-[56px] p-2 rounded-2xl qy-glass-wood hover:bg-[#EFECE5] transition-colors cursor-pointer flex items-center justify-center"
              aria-label="关闭隐私保护声明弹窗"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div ref={scrollRef} className="qy-modal-scroll-body overscroll-contain flex-1 min-h-0 overflow-y-auto px-5 sm:px-7 space-y-4 pt-4 pb-4">
            {/* Core Privacy Promise */}
            <div className="qy-glass-wood p-4 rounded-2xl bg-[#EBF2EA]/80 border border-[#8EB296] text-[#254A33] space-y-2">
              <div className="flex items-center gap-2 font-black text-sm text-[#254A33]">
                <HeartHandshake className="w-4 h-4 text-[#3B6E4C] shrink-0" />
                <span>为 6 岁儿童与家庭定制的高等级隐私保护</span>
              </div>
              <p className="text-xs text-[#3B6E4C] leading-relaxed font-medium">
                本产品坚持数据最小化与儿童安全第一原则，所有儿童互动与生活记录均在您的设备本地完成，守护纯粹、安心的家庭空间。
              </p>
            </div>

            {/* Privacy Rules */}
            <div className="qy-glass-wood p-4 rounded-2xl border border-[#CBBBA0] space-y-2.5 text-xs">
              <span className="font-black text-[#2A2622] block text-sm">我们的隐私保护承诺：</span>
              <ul className="space-y-2 text-[#463E35] leading-relaxed">
                <li className="flex items-start gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#3B6E4C] mt-1.5 shrink-0" />
                  <span><strong>纯本地存储：</strong>孩子的自由表达、录音、画作与心愿仅保存在当前设备的本地存储中，不上传任何云端服务器。</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#3B6E4C] mt-1.5 shrink-0" />
                  <span><strong>不采集身份隐私：</strong>不要求提供、亦不存储孩子的真实姓名、身份证件、家庭住址、就读学校或精确位置。</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#3B6E4C] mt-1.5 shrink-0" />
                  <span><strong>无心理算法推测：</strong>不在儿童端使用生成式 AI 进行心理评估、性格推断或情绪诊断，不做声纹或人脸情绪识别。</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#3B6E4C] mt-1.5 shrink-0" />
                  <span><strong>无广告与商业追踪：</strong>无第三方广告插件，不进行任何商业行为画像，给孩子安静专注的探索环境。</span>
                </li>
              </ul>
            </div>

            {/* Local persistence is explicit and revocable; sensitive schedule consent remains separate. */}
            <section data-testid="privacy-local-storage-control-card" className="qy-glass-wood p-4 rounded-2xl bg-[#FAF7F0] border border-[#CBBBA0] space-y-3 text-sm">
              <h4 className="font-black text-[#2A2622]">本机保存与数据管理</h4>
              <p data-testid="privacy-save-local-status" className="font-bold text-[#254A33]" role="status">
                {Boolean(saveLocal) ? '本机保存：已开启（默认在本机自动保存）' : '本机保存：已暂停'}
              </p>
              <p className="text-[#463E35] leading-relaxed">
                默认在当前设备本地保存探索进度、小夜灯设置与现实小约定印章，绝不上传云端；随时可以暂停保存或清空全部记录。
              </p>
              {Boolean(saveLocal) ? (
                <button type="button" data-testid="privacy-save-local-disable-btn" aria-label="暂停本机保存"
                  onClick={() => { sounds.playClick(); if (typeof setSaveLocal === 'function') setSaveLocal(false); }}
                  className="w-full min-h-[56px] min-w-[56px] rounded-xl p-3 font-bold border border-[#CFA66B] bg-[#F8F0DF] text-[#5A3F1B] cursor-pointer qy-tactile-press">
                  暂停本机保存
                </button>
              ) : (
                <button type="button" data-testid="privacy-save-local-enable-btn" aria-label="开启本机保存"
                  disabled={Boolean(isDemoMode)} onClick={handleEnable}
                  className="w-full min-h-[56px] min-w-[56px] rounded-xl p-3 font-bold border border-[#8EB296] bg-[#EBF2EA] text-[#254A33] disabled:opacity-50 cursor-pointer qy-tactile-press">
                  开启本机保存
                </button>
              )}
              {Boolean(isDemoMode) && <p className="text-[#5A3F1B]">演示时不能开启本机保存。</p>}
              <div className="border-t border-[#CBBBA0] pt-3 space-y-2">
                <p className="text-[#463E35] leading-relaxed">如需抹去小岛的本机记录与当前探索进度，请二次确认清空。清空后无法恢复。</p>
                {confirmClear ? (
                  <div className="rounded-xl border border-[#C98E80] bg-[#F6ECE8] p-3 space-y-2">
                    <p className="font-bold text-[#6D342B]">确定清空本机全部记录吗？</p>
                    <button type="button" data-testid="privacy-clear-all-confirm-btn" onClick={handleConfirmClear}
                      className="w-full min-h-[56px] min-w-[56px] rounded-xl p-3 font-bold bg-[#6D342B] text-[#FAF7F0] cursor-pointer qy-tactile-press">
                      确认清空本机全部记录
                    </button>
                    <button type="button" data-testid="privacy-clear-all-cancel-btn" onClick={() => { sounds.playClick(); setConfirmClear(false); }}
                      className="w-full min-h-[56px] min-w-[56px] rounded-xl p-3 font-bold border border-[#CBBBA0] qy-glass-wood text-[#463E35] cursor-pointer qy-tactile-press">取消</button>
                  </div>
                ) : (
                  <button type="button" data-testid="privacy-clear-all-btn" aria-label="清空本机全部记录"
                    onClick={() => { sounds.playClick(); setConfirmClear(true); }}
                    className="w-full min-h-[56px] min-w-[56px] rounded-xl p-3 font-bold border border-[#C98E80] bg-[#F6ECE8] text-[#6D342B] cursor-pointer qy-tactile-press">
                    清空本机全部记录
                  </button>
                )}
              </div>
            </section>

            {/* Local Non-sensitive Export Section */}
            <div className="qy-glass-wood p-4 rounded-2xl bg-[#EAF1F5]/75 border border-[#8AAEC3] text-xs space-y-3">
              <div className="flex items-center gap-2 font-black text-[#234358] text-sm">
                <FileText className="w-4 h-4 text-[#3A6D8C]" />
                <span>本地配置导出（完全由您掌控）</span>
              </div>
              <p className="text-[#463E35] leading-relaxed font-medium">
                如需在更换浏览器前备份非敏感的生活设置（如日程记录、出行清单与阅读进度），可导出纯文本 JSON 文件并保存在当前设备中。
              </p>

              <button
                type="button"
                onClick={handleExportLocalJson}
                className="w-full min-h-[56px] min-w-[56px] py-3 px-4 bg-[#3A6D8C] hover:bg-[#2F5A74] text-[#FAF7F0] font-black rounded-2xl flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer text-xs sm:text-sm qy-tactile-press"
              >
                <Download className="w-4 h-4" />
                <span>导出本地配置至本机文件 (.json)</span>
              </button>

              {downloadNotice && (
                <div className="p-2.5 rounded-xl bg-[#EBF2EA] border border-[#8EB296] text-[#254A33] font-bold text-xs flex items-center gap-2 animate-in fade-in">
                  <CheckCircle2 className="w-4 h-4 text-[#3B6E4C] shrink-0" />
                  <span>{downloadNotice}</span>
                </div>
              )}
            </div>
          </div>

          {/* Footer (Anchored) */}
          <div className="shrink-0 px-5 pb-5 pt-3 sm:px-7 sm:pb-6 border-t border-[#CBBBA0]/60 flex justify-end">
            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                onClose();
              }}
              className="min-h-[56px] min-w-[56px] px-6 py-2.5 bg-[#2A2622] text-[#FAF7F0] font-black rounded-2xl text-sm hover:bg-[#3F3A34] transition-colors cursor-pointer qy-tactile-press"
            >
              了解并返回
            </button>
          </div>
        </div>
      </div>
    </>
  );
};
