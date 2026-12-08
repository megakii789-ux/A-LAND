import React, { useState, useRef, useEffect } from 'react';
import { ShieldCheck, KeyRound, Lock, RotateCcw, AlertCircle, X } from 'lucide-react';
import {
  PASSCODE_MAX_LENGTH,
  PASSCODE_MIN_LENGTH,
  cancelPendingPinVerification,
  changeParentPasscode,
  hasConfiguredParentPasscode,
  isValidParentPasscodeFormat,
  resetParentPasscode,
  setParentPasscode,
  verifyParentPasscode,
} from '../domain/privacy/parentAccess';
import { sounds } from '../utils/sound';
import { useModalReliability } from './common/StorybookPageDeck';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  mode?: 'unlock' | 'change';
}

export const ParentGateModal: React.FC<Props> = ({
  isOpen,
  onClose,
  onSuccess,
  mode = 'unlock',
}) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const mountedRef = useRef(true);
  const requestSeqRef = useRef(0);
  const isOpenRef = useRef(isOpen);
  isOpenRef.current = isOpen;

  const [, setPasscodeVersion] = useState(0);
  const [isResetConfirm, setIsResetConfirm] = useState(false);
  const [currentPin, setCurrentPin] = useState('');
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const hasPasscode = hasConfiguredParentPasscode();

  const invalidateInFlight = () => {
    requestSeqRef.current += 1;
    cancelPendingPinVerification();
  };

  const resetFields = () => {
    setIsResetConfirm(false);
    setCurrentPin('');
    setPin('');
    setConfirmPin('');
    setErrorMessage(null);
    setIsSubmitting(false);
  };

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      requestSeqRef.current += 1;
      cancelPendingPinVerification();
    };
  }, []);

  useEffect(() => {
    if (isOpen) return;
    requestSeqRef.current += 1;
    cancelPendingPinVerification();
    setIsResetConfirm(false);
    setCurrentPin('');
    setPin('');
    setConfirmPin('');
    setErrorMessage(null);
    setIsSubmitting(false);
  }, [isOpen]);

  const handleClose = () => {
    sounds.playClick();
    invalidateInFlight();
    resetFields();
    onClose();
  };

  useModalReliability({ isOpen, onClose: handleClose, scrollRef });

  if (!isOpen) return null;

  const isChangeMode = mode === 'change' && hasPasscode;
  const isSetupMode = !isResetConfirm && !hasPasscode;

  const sanitizeDigits = (raw: string) => raw.replace(/\D/g, '').slice(0, PASSCODE_MAX_LENGTH);

  const handleConfirmReset = () => {
    sounds.playClick();
    invalidateInFlight();
    const res = resetParentPasscode();
    if (!res.success) {
      setErrorMessage(res.error || '当前浏览器暂未能清除旧密码，请再试一次。');
      setIsSubmitting(false);
      return;
    }
    resetFields();
    setPasscodeVersion((v) => v + 1);
  };

  const executeSubmission = async (
    action: () => Promise<{ readonly success: boolean; readonly error?: string }>,
    fallbackError: string
  ) => {
    const reqId = ++requestSeqRef.current;
    setIsSubmitting(true);
    try {
      const res = await action();
      if (!mountedRef.current || !isOpenRef.current || requestSeqRef.current !== reqId) {
        return;
      }
      if (!res.success) {
        setErrorMessage(res.error || fallbackError);
        return;
      }
      resetFields();
      setPasscodeVersion((v) => v + 1);
      sounds.playBell();
      onSuccess();
    } catch {
      if (mountedRef.current && isOpenRef.current && requestSeqRef.current === reqId) {
        setErrorMessage(fallbackError);
      }
    } finally {
      if (mountedRef.current && requestSeqRef.current === reqId) {
        setIsSubmitting(false);
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setErrorMessage(null);

    if (isChangeMode) {
      if (!isValidParentPasscodeFormat(currentPin)) {
        setErrorMessage(`请先输入现在的 ${PASSCODE_MIN_LENGTH}–${PASSCODE_MAX_LENGTH} 位数字密码。`);
        return;
      }
      if (!isValidParentPasscodeFormat(pin)) {
        setErrorMessage(`新密码请设为 ${PASSCODE_MIN_LENGTH}–${PASSCODE_MAX_LENGTH} 位数字。`);
        return;
      }
      if (pin !== confirmPin) {
        setErrorMessage('两次输入的新密码不一样，请核对后再试。');
        return;
      }
      await executeSubmission(
        () => changeParentPasscode(currentPin, pin),
        '密码修改未成功，请再试一次。'
      );
      return;
    }

    if (isSetupMode) {
      if (!isValidParentPasscodeFormat(pin)) {
        setErrorMessage(`请设置 ${PASSCODE_MIN_LENGTH}–${PASSCODE_MAX_LENGTH} 位数字密码。`);
        return;
      }
      if (pin !== confirmPin) {
        setErrorMessage('两次输入的密码不一样，请再核对一下。');
        return;
      }
      await executeSubmission(
        () => setParentPasscode(pin),
        '密码保存未成功，请再试一次。'
      );
      return;
    }

    if (!isValidParentPasscodeFormat(pin)) {
      setErrorMessage(`请输入 ${PASSCODE_MIN_LENGTH}–${PASSCODE_MAX_LENGTH} 位数字密码。`);
      return;
    }
    await executeSubmission(
      () => verifyParentPasscode(pin),
      '密码不太对，请再试一次；如果忘了，可以点下方重新设置。'
    );
  };

  const titleText = isResetConfirm
    ? '重设家长密码'
    : isChangeMode
      ? '修改家长密码'
      : isSetupMode
        ? '设置家长保护密码'
        : '家长端密码验证';

  const subtitleText = isResetConfirm
    ? '仅清除旧密码，不会删掉孩子的成长记录'
    : isChangeMode
      ? '验证原密码后可更换新的 4–6 位数字密码'
      : isSetupMode
        ? '设一个 4–6 位数字密码，防止孩子误触进设置页'
        : '输入 4–6 位家长密码即可进入，切回孩子小岛会自动锁好';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="家长端密码验证"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#2A2622]/45 backdrop-blur-xs p-4 animate-in fade-in duration-200"
    >
      <div
        ref={scrollRef}
        className="qy-paper-cream border-2 border-[#CFA66B] rounded-[30px] p-6 sm:p-7 max-w-md w-full shadow-2xl relative text-[#2A2622] max-h-[90vh] overflow-y-auto"
      >
        <button
          type="button"
          onClick={handleClose}
          className="absolute top-4 right-4 text-[#6C6359] hover:text-[#2A2622] min-w-[56px] min-h-[56px] p-2 rounded-full qy-glass-wood hover:bg-[#EFECE5] transition-colors cursor-pointer flex items-center justify-center"
          aria-label="关闭"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3 mb-4 pr-14">
          <div className="w-12 h-12 rounded-2xl bg-[#EBF2EA] border border-[#8EB296] text-[#3B6E4C] flex items-center justify-center shadow-inner shrink-0">
            {isResetConfirm ? (
              <RotateCcw className="w-6 h-6" />
            ) : isSetupMode || isChangeMode ? (
              <KeyRound className="w-6 h-6" />
            ) : (
              <Lock className="w-6 h-6" />
            )}
          </div>
          <div className="min-w-0">
            <h3 className="text-lg font-black text-[#2A2622]">{titleText}</h3>
            <p className="text-xs text-[#6C6359] font-bold leading-snug">{subtitleText}</p>
          </div>
        </div>

        {isResetConfirm ? (
          <div className="space-y-4">
            <div className="qy-glass-wood p-4 rounded-2xl bg-[#F8F0DF]/90 border border-[#CFA66B] text-xs sm:text-sm text-[#463E35] leading-relaxed space-y-1.5">
              <p className="font-black text-[#2A2622] flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#3B6E4C] shrink-0" />
                <span>温和重设说明</span>
              </p>
              <p>
                确认重设只会清除本机记住的旧密码，并回到“设置 4–6 位新密码”步骤；孩子的天气、故事进度与印记都会完整保留。
              </p>
            </div>

            <div className="flex flex-col-reverse sm:flex-row gap-3 pt-1">
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  setIsResetConfirm(false);
                  setErrorMessage(null);
                }}
                className="flex-1 min-h-[56px] min-w-[56px] py-3 px-4 rounded-2xl border border-[#CBBBA0] qy-glass-wood text-[#463E35] hover:bg-[#EFECE5] font-black text-sm transition-colors cursor-pointer qy-tactile-press"
              >
                取消返回
              </button>
              <button
                type="button"
                data-testid="parent-gate-confirm-reset-btn"
                onClick={handleConfirmReset}
                className="flex-1 min-h-[56px] min-w-[56px] py-3 px-4 rounded-2xl bg-[#B85F52] hover:bg-[#9E4E42] text-[#FAF7F0] font-black text-sm shadow-md transition-colors cursor-pointer qy-tactile-press"
              >
                确认重设密码
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="qy-glass-wood p-3.5 rounded-2xl bg-[#F8F0DF]/85 border border-[#CFA66B] text-xs text-[#463E35] leading-relaxed flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 text-[#3B6E4C] shrink-0 mt-0.5" />
              <span>
                密码仅加密保存在您当前设备中，不上传云端；每次回到孩子小岛后会自动重新锁好。
              </span>
            </div>

            {isChangeMode && (
              <div>
                <label
                  htmlFor="parent-gate-current-pin"
                  className="text-xs font-bold text-[#463E35] block mb-1.5"
                >
                  请输入当前密码：
                </label>
                <input
                  id="parent-gate-current-pin"
                  data-testid="parent-gate-current-pin-input"
                  type="password"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={PASSCODE_MAX_LENGTH}
                  disabled={isSubmitting}
                  value={currentPin}
                  onChange={(e) => {
                    setCurrentPin(sanitizeDigits(e.target.value));
                    setErrorMessage(null);
                  }}
                  placeholder="输入现在的 4–6 位数字"
                  aria-label="请输入当前家长密码"
                  className="w-full min-h-[56px] text-center tracking-widest text-xl font-black px-4 py-3 rounded-2xl border-2 border-[#CBBBA0] focus:outline-hidden focus:ring-4 focus:ring-[#8EB296]/50 focus:border-[#3B6E4C] bg-[#FAF7F0] text-[#2A2622]"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="parent-gate-pin"
                className="text-xs font-bold text-[#463E35] block mb-1.5"
              >
                {isChangeMode
                  ? '请设置新的 4–6 位数字密码：'
                  : isSetupMode
                    ? '设置 4–6 位数字密码：'
                    : '请输入家长密码：'}
              </label>
              <input
                id="parent-gate-pin"
                data-testid="parent-gate-pin-input"
                type="password"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={PASSCODE_MAX_LENGTH}
                disabled={isSubmitting}
                value={pin}
                onChange={(e) => {
                  setPin(sanitizeDigits(e.target.value));
                  setErrorMessage(null);
                }}
                placeholder="输入 4–6 位数字"
                aria-label={isSetupMode || isChangeMode ? '输入 4 到 6 位数字新密码' : '输入家长密码'}
                className="w-full min-h-[56px] text-center tracking-widest text-xl font-black px-4 py-3 rounded-2xl border-2 border-[#CBBBA0] focus:outline-hidden focus:ring-4 focus:ring-[#8EB296]/50 focus:border-[#3B6E4C] bg-[#FAF7F0] text-[#2A2622]"
              />
            </div>

            {(isSetupMode || isChangeMode) && (
              <div>
                <label
                  htmlFor="parent-gate-pin-confirm"
                  className="text-xs font-bold text-[#463E35] block mb-1.5"
                >
                  再输入一次确认密码：
                </label>
                <input
                  id="parent-gate-pin-confirm"
                  data-testid="parent-gate-pin-confirm-input"
                  type="password"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={PASSCODE_MAX_LENGTH}
                  disabled={isSubmitting}
                  value={confirmPin}
                  onChange={(e) => {
                    setConfirmPin(sanitizeDigits(e.target.value));
                    setErrorMessage(null);
                  }}
                  placeholder="请再次输入相同数字"
                  aria-label="再次输入以确认数字密码"
                  className="w-full min-h-[56px] text-center tracking-widest text-xl font-black px-4 py-3 rounded-2xl border-2 border-[#CBBBA0] focus:outline-hidden focus:ring-4 focus:ring-[#8EB296]/50 focus:border-[#3B6E4C] bg-[#FAF7F0] text-[#2A2622]"
                />
              </div>
            )}

            {errorMessage && (
              <div
                role="alert"
                data-testid="parent-gate-error"
                className="p-3 rounded-2xl bg-[#F6ECE8] border border-[#C98E80] text-[#6D342B] text-xs font-bold flex items-center gap-2 animate-in fade-in"
              >
                <AlertCircle className="w-4 h-4 shrink-0 text-[#B85F52]" />
                <span>{errorMessage}</span>
              </div>
            )}

            <div className="flex flex-col-reverse sm:flex-row gap-3 pt-1">
              <button
                type="button"
                onClick={handleClose}
                className="flex-1 min-h-[56px] min-w-[56px] py-3 px-4 rounded-2xl border border-[#CBBBA0] qy-glass-wood text-[#463E35] hover:bg-[#EFECE5] font-black text-sm transition-colors cursor-pointer qy-tactile-press"
              >
                {isChangeMode ? '暂不修改' : '返回孩子小岛'}
              </button>
              <button
                type="submit"
                data-testid="parent-gate-submit-btn"
                disabled={isSubmitting || pin.length < PASSCODE_MIN_LENGTH}
                className="flex-1 min-h-[56px] min-w-[56px] py-3 px-4 rounded-2xl bg-[#3B6E4C] hover:bg-[#2F593D] disabled:opacity-50 text-[#FAF7F0] font-black text-sm shadow-md transition-colors cursor-pointer qy-tactile-press"
              >
                {isSubmitting
                  ? '正在核对…'
                  : isChangeMode
                    ? '保存新密码'
                    : isSetupMode
                      ? '保存密码并进入'
                      : '验证并进入'}
              </button>
            </div>

            {!isSetupMode && !isChangeMode && (
              <div className="pt-1 flex justify-center">
                <button
                  type="button"
                  data-testid="parent-gate-forgot-btn"
                  onClick={() => {
                    sounds.playClick();
                    invalidateInFlight();
                    setIsResetConfirm(true);
                    setErrorMessage(null);
                    setIsSubmitting(false);
                  }}
                  className="min-h-[56px] min-w-[56px] px-4 py-2 rounded-xl text-xs font-bold text-[#6C6359] hover:text-[#2A2622] hover:bg-[#EFECE5]/70 underline underline-offset-4 transition-colors cursor-pointer"
                >
                  忘记密码？重新设置
                </button>
              </div>
            )}
          </form>
        )}
      </div>
    </div>
  );
};
