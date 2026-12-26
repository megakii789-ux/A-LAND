import React, { useState, useRef, useEffect } from 'react';
import { useReducedMotionFlag } from './StorybookStageShell';

export const DEFAULT_STORYBOOK_FALLBACK_PORTRAIT =
  '/visual-v2/storybook-v3/props/fallback_portrait_calm.webp';

function handleSafeImageError(
  event: React.SyntheticEvent<HTMLImageElement>,
  fallbackSrc: string,
  originalSrc?: string
): void {
  const img = event.currentTarget;
  if (img.dataset.fallbackApplied === 'true') {
    return;
  }
  img.dataset.fallbackApplied = 'true';
  img.src = fallbackSrc;
  console.info('[VisualAssetFallback]', { original: originalSrc ?? img.alt ?? 'image' });
}

export interface UseModalReliabilityOptions {
  isOpen: boolean;
  onClose: () => void;
  scrollRef?: React.RefObject<HTMLElement | null>;
  suppressEscapeWhenNestedOpen?: boolean;
  pageKey?: string | number;
}

const activeEscapeClosers: Array<() => void> = [];

/**
 * 统一弹窗可靠性 Hook：安全 Escape 关闭（LIFO 栈防连带双关 + 避让嵌套弹窗与输入框）+ 切页滚动回顶。
 * 严格遵循仅使用 useState / useRef / useEffect 三 Hook 约束以兼容 sceneTestRenderer。
 */
export function useModalReliability(options: UseModalReliabilityOptions): void {
  const { isOpen, onClose, scrollRef, suppressEscapeWhenNestedOpen, pageKey } = options;
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!isOpen || suppressEscapeWhenNestedOpen) {
      return undefined;
    }
    if (typeof document === 'undefined' || typeof document.addEventListener !== 'function') {
      return undefined;
    }

    const closer = () => {
      onCloseRef.current();
    };
    activeEscapeClosers.push(closer);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') {
        return;
      }
      if (activeEscapeClosers[activeEscapeClosers.length - 1] !== closer) {
        return;
      }
      const activeTag = document.activeElement?.tagName?.toUpperCase() ?? '';
      if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') {
        return;
      }
      if (typeof event.stopImmediatePropagation === 'function') {
        event.stopImmediatePropagation();
      }
      if (typeof event.stopPropagation === 'function') {
        event.stopPropagation();
      }
      closer();
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      const idx = activeEscapeClosers.lastIndexOf(closer);
      if (idx !== -1) {
        activeEscapeClosers.splice(idx, 1);
      }
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, suppressEscapeWhenNestedOpen]);

  useEffect(() => {
    if (pageKey === undefined) {
      return;
    }
    if (scrollRef && scrollRef.current) {
      scrollRef.current.scrollTop = 0;
    }
  }, [pageKey, scrollRef]);
}

export interface StorybookPageHeaderOptions {
  titleJSX: React.ReactNode;
  subtitleJSX?: React.ReactNode;
  cameoSrc?: string;
  cameoAlt?: string;
  onCloseRequest?: () => void;
  closeAriaLabel?: string;
}

export type StorybookPageHeaderProps = StorybookPageHeaderOptions;

/**
 * 纯函数绘本页眉 JSX 生成器（无 Hook，供 sceneTestRenderer 直接遍历 DOM 子树）。
 */
export function renderStorybookPageHeader(
  options: StorybookPageHeaderOptions
): React.ReactElement {
  const {
    titleJSX,
    subtitleJSX,
    cameoSrc,
    cameoAlt = '',
    onCloseRequest,
    closeAriaLabel = '关闭'
  } = options;

  return (
    <header className="space-y-1.5 pb-3 border-b border-[var(--qy-wood-rim)]">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          {cameoSrc ? (
            <img
              src={cameoSrc}
              alt={cameoAlt}
              onError={(e) => handleSafeImageError(e, DEFAULT_STORYBOOK_FALLBACK_PORTRAIT, cameoSrc)}
              className="w-11 h-11 rounded-2xl object-contain bg-[var(--qy-paper-cream-0)] border border-[var(--qy-ochre-border)] p-0.5 shrink-0 shadow-[var(--qy-shadow-lift-1)]"
            />
          ) : null}
          <div className="text-[17px] sm:text-xl leading-snug font-black text-[var(--qy-ink)] min-w-0 flex-1">
            {titleJSX}
          </div>
        </div>

        {onCloseRequest ? (
          <button
            type="button"
            onClick={onCloseRequest}
            aria-label={closeAriaLabel}
            className="qy-pressable min-h-[56px] min-w-[56px] rounded-2xl bg-[var(--qy-paper-cream-0)] hover:bg-[var(--qy-paper-cream-2)] text-[var(--qy-pebble-ink)] border border-[var(--qy-pebble-border)] shadow-[var(--qy-shadow-lift-1)] flex items-center justify-center shrink-0 transition-colors cursor-pointer focus-visible:ring-4 focus-visible:ring-[var(--qy-ochre-border)] focus-visible:outline-none"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="w-5 h-5"
              fill="none"
              stroke="currentColor"
              strokeWidth={2.2}
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        ) : null}
      </div>
      {subtitleJSX ? (
        <div className="text-xs sm:text-sm leading-relaxed text-[var(--qy-pebble-ink)]">
          {subtitleJSX}
        </div>
      ) : null}
    </header>
  );
}

export const StorybookPageHeader: React.FC<StorybookPageHeaderProps> = (props) =>
  renderStorybookPageHeader(props);

export interface StorybookPageFooterOptions {
  pageIndex: number;
  pageCount: number;
  onPrev?: () => void;
  onNext?: () => void;
  prevLabel?: string;
  nextLabel?: string;
  prevAriaLabel?: string;
  nextAriaLabel?: string;
  pageDotLabels?: readonly string[];
}

export type StorybookPageFooterProps = StorybookPageFooterOptions;

/**
 * 纯函数绘本页脚 JSX 生成器：含 ← 上一页 / 居中页码点 / 下一页 →（无 Hook，供 sceneTestRenderer 直接遍历）。
 */
export function renderStorybookPageFooter(
  options: StorybookPageFooterOptions
): React.ReactElement {
  const {
    pageIndex,
    pageCount,
    onPrev,
    onNext,
    prevLabel = '← 上一页',
    nextLabel = '下一页 →',
    prevAriaLabel,
    nextAriaLabel,
    pageDotLabels
  } = options;

  const safeCount = Math.max(1, pageCount);
  const clampedIndex = Math.max(0, Math.min(safeCount - 1, pageIndex));
  const isFirstPage = clampedIndex === 0;
  const isLastPage = clampedIndex >= safeCount - 1;

  return (
    <footer className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[var(--qy-wood-rim)]">
      <button
        type="button"
        onClick={onPrev}
        disabled={isFirstPage}
        aria-label={prevAriaLabel || prevLabel}
        className="qy-page-turn-btn qy-3d-wood-tile min-h-[56px] min-w-[56px] cursor-pointer focus-visible:ring-4 focus-visible:ring-[var(--qy-ochre-border)] focus-visible:outline-none"
      >
        <span>{prevLabel}</span>
      </button>

      <div className="flex items-center justify-center flex-wrap gap-0.5 px-2" aria-label="绘本页码进度">
        {Array.from({ length: safeCount }).map((_, idx) => {
          const isActive = idx === clampedIndex;
          const dotLabel = pageDotLabels?.[idx] ?? `第 ${idx + 1} 页`;
          return (
            <span
              key={idx}
              role="img"
              aria-label={dotLabel}
              className={isActive ? 'qy-page-dot qy-page-dot-active' : 'qy-page-dot'}
            />
          );
        })}
      </div>

      <button
        type="button"
        onClick={onNext}
        disabled={isLastPage}
        aria-label={nextAriaLabel || nextLabel}
        className="qy-page-turn-btn qy-3d-wood-tile min-h-[56px] min-w-[56px] cursor-pointer focus-visible:ring-4 focus-visible:ring-[var(--qy-ochre-border)] focus-visible:outline-none"
      >
        <span>{nextLabel}</span>
      </button>
    </footer>
  );
}

export const StorybookPageFooter: React.FC<StorybookPageFooterProps> = (props) =>
  renderStorybookPageFooter(props);

export interface StorybookSpreadCardProps {
  pageKey: string | number;
  children: React.ReactNode;
  leftImageSrc?: string;
  leftImageAlt?: string;
  rightImageSrc?: string;
  rightImageAlt?: string;
  onImageErrorFallback?: string;
  enable3dPageHinge?: boolean;
  'data-testid'?: string;
  className?: string;
}

/**
 * 双页绘本展开卡：切换 pageKey 时触发极淡右滑入场，并对坏图执行一次安全回退。
 */
export const StorybookSpreadCard: React.FC<StorybookSpreadCardProps> = ({
  pageKey,
  children,
  leftImageSrc,
  leftImageAlt = '',
  rightImageSrc,
  rightImageAlt = '',
  onImageErrorFallback = DEFAULT_STORYBOOK_FALLBACK_PORTRAIT,
  enable3dPageHinge = true,
  'data-testid': dataTestId,
  className = ''
}) => {
  const reducedMotion = useReducedMotionFlag();
  const leftImgRef = useRef<HTMLImageElement | null>(null);
  const rightImgRef = useRef<HTMLImageElement | null>(null);
  const [renderedPageKey, setRenderedPageKey] = useState<string | number>(pageKey);

  useEffect(() => {
    setRenderedPageKey(pageKey);
  }, [pageKey]);

  useEffect(() => {
    if (leftImgRef.current) {
      delete leftImgRef.current.dataset.fallbackApplied;
    }
  }, [leftImageSrc]);

  useEffect(() => {
    if (rightImgRef.current) {
      delete rightImgRef.current.dataset.fallbackApplied;
    }
  }, [rightImageSrc]);

  const hingeActive = enable3dPageHinge && !reducedMotion;

  return (
    <div
      data-testid={dataTestId}
      data-3d-book-stack="true"
      data-3d-page-hinge={hingeActive ? 'true' : 'false'}
      data-reduced-motion={reducedMotion ? 'true' : 'false'}
      style={hingeActive ? { perspective: 'var(--qy-3d-perspective-stage, 1100px)' } : undefined}
      className={`qy-book-spread qy-paper-fiber qy-3d-book-stack border border-[var(--qy-wood-rim)] ${className}`.trim()}
    >
      {enable3dPageHinge && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-2 left-1/2 w-5 -translate-x-1/2 rounded-full opacity-45"
          style={{
            background:
              'linear-gradient(90deg, transparent 0%, rgba(138, 108, 78, 0.14) 48%, rgba(255, 250, 240, 0.45) 54%, transparent 100%)',
          }}
        />
      )}
      <div
        key={String(renderedPageKey)}
        style={hingeActive ? { transformStyle: 'preserve-3d' } : undefined}
        className="qy-page-turn-enter relative grid grid-cols-1 gap-4 items-start"
      >
        {(leftImageSrc || rightImageSrc) ? (
          <div className="flex items-center justify-between gap-3">
            {leftImageSrc ? (
              <img
                ref={leftImgRef}
                src={leftImageSrc}
                alt={leftImageAlt}
                onError={(e) => handleSafeImageError(e, onImageErrorFallback, leftImageSrc)}
                className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl object-contain bg-[var(--qy-paper-cream-0)] border border-[var(--qy-wood-rim)] p-1 shrink-0 shadow-[var(--qy-shadow-lift-1)]"
              />
            ) : null}
            {rightImageSrc ? (
              <img
                ref={rightImgRef}
                src={rightImageSrc}
                alt={rightImageAlt}
                onError={(e) => handleSafeImageError(e, onImageErrorFallback, rightImageSrc)}
                className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl object-contain bg-[var(--qy-paper-cream-0)] border border-[var(--qy-wood-rim)] p-1 shrink-0 ml-auto shadow-[var(--qy-shadow-lift-1)]"
              />
            ) : null}
          </div>
        ) : null}
        <div className="qy-reading-body min-w-0">{children}</div>
      </div>
    </div>
  );
};
