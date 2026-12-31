import React from 'react';
import { ChevronLeft, ChevronRight, RotateCw, RotateCcw, Trash2, Undo2, Copy, Check } from 'lucide-react';
import { PageAction } from '@/lib/pdf-engine';
import { useI18n } from '@/lib/i18n';

interface PageThumbnailProps {
  action: PageAction;
  displayNumber: number;
  isSelected?: boolean;
  fragmentBadge?: string;
  isDragOver?: boolean;
  onToggleSelect?: (id: string) => void;
  onRotateCw: (id: string) => void;
  onRotateCcw: (id: string) => void;
  onToggleDelete: (id: string) => void;
  onDuplicate?: (id: string) => void;
  onMove: (id: string, direction: -1 | 1) => void;
  onDragStart?: (id: string) => void;
  onDragOver?: (e: React.DragEvent, id: string) => void;
  onDrop?: (id: string) => void;
  onDragEnd?: () => void;
  canMovePrevious: boolean;
  canMoveNext: boolean;
}

export function PageThumbnail({
  action,
  displayNumber,
  isSelected = false,
  fragmentBadge,
  isDragOver = false,
  onToggleSelect,
  onRotateCw,
  onRotateCcw,
  onToggleDelete,
  onDuplicate,
  onMove,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
  canMovePrevious,
  canMoveNext,
}: PageThumbnailProps) {
  const { t } = useI18n();
  const isDeleted = action.isDeleted;
  const rotation = action.rotateAngle || 0;

  return (
    <div
      draggable={!isDeleted}
      onDragStart={() => onDragStart?.(action.id)}
      onDragOver={(e) => onDragOver?.(e, action.id)}
      onDrop={() => onDrop?.(action.id)}
      onDragEnd={() => onDragEnd?.()}
      className={`relative rounded-lg p-2.5 border transition flex flex-col items-center select-none ${
        isDeleted
          ? 'bg-surface-300 border-rose-950/60 opacity-40 grayscale'
          : isDragOver
            ? 'bg-surface-100 border-indigo-400 ring-2 ring-indigo-500/30'
            : isSelected
              ? 'bg-surface-100 border-emerald-500/80 ring-1 ring-emerald-500/30'
              : 'bg-surface-100 border-border hover:border-zinc-500'
      }`}
    >
      {/* Top Header */}
      <div className="w-full flex items-center justify-between mb-1.5 text-xs gap-1">
        <div className="flex items-center gap-1.5">
          {onToggleSelect && !isDeleted && (
            <button
              type="button"
              onClick={() => onToggleSelect(action.id)}
              className={`w-4 h-4 rounded border flex items-center justify-center transition cursor-pointer ${
                isSelected
                  ? 'bg-emerald-500 border-emerald-500 text-black'
                  : 'border-zinc-600 hover:border-zinc-400 bg-surface-200'
              }`}
              title={isSelected ? 'Deselect page' : 'Select page'}
            >
              {isSelected && <Check className="w-2.5 h-2.5 stroke-[3]" />}
            </button>
          )}
          <span
            className={`font-mono text-[10px] ${
              isDeleted ? 'text-rose-400' : 'text-zinc-400'
            }`}
          >
            #{displayNumber}
          </span>
        </div>

        <div className="flex items-center gap-1">
          {fragmentBadge && !isDeleted && (
            <span className="px-1.5 py-0.5 rounded bg-indigo-500/20 border border-indigo-500/40 text-indigo-300 text-[9px] font-mono">
              {fragmentBadge}
            </span>
          )}
          {rotation !== 0 && !isDeleted && (
            <span className="text-[10px] font-mono text-zinc-400">
              {rotation}°
            </span>
          )}
        </div>
      </div>

      {/* Thumbnail Area */}
      <div
        onClick={() => !isDeleted && onToggleSelect?.(action.id)}
        className={`w-32 h-44 bg-surface-300 rounded overflow-hidden border border-border flex items-center justify-center relative ${
          !isDeleted && onToggleSelect ? 'cursor-pointer' : ''
        }`}
      >
        {action.sourceType === 'blank' ? (
          <div className="w-full h-full bg-white/95 flex flex-col items-center justify-center text-zinc-400">
            <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-500">
              {t('Halaman Kosong', 'Blank Page')}
            </span>
          </div>
        ) : action.thumbnailUrl ? (
          <img
            src={action.thumbnailUrl}
            alt={`Page ${displayNumber}`}
            style={{ transform: `rotate(${rotation}deg)` }}
            className="max-w-full max-h-full object-contain pointer-events-none"
          />
        ) : (
          <div className="text-zinc-600 font-mono text-xs">P{displayNumber}</div>
        )}

        {isDeleted && (
          <div className="absolute inset-0 bg-surface-300/90 flex items-center justify-center p-2 text-center">
            <span className="text-rose-400 text-[10px] font-mono uppercase">
              {t('Dihapus', 'Removed')}
            </span>
          </div>
        )}
      </div>

      {/* Action Buttons Bar */}
      <div className="w-full flex items-center justify-center gap-0.5 mt-2 pt-1.5 border-t border-border/60">
        <button
          onClick={() => onMove(action.id, -1)}
          disabled={isDeleted || !canMovePrevious}
          className="p-1 rounded text-zinc-400 hover:text-white hover:bg-surface-50 disabled:opacity-20 transition cursor-pointer"
          title="Move page earlier"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
        </button>

        <button
          onClick={() => onRotateCcw(action.id)}
          disabled={isDeleted}
          className="p-1 rounded text-zinc-400 hover:text-white hover:bg-surface-50 disabled:opacity-20 transition cursor-pointer"
          title="Rotate -90°"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>

        <button
          onClick={() => onRotateCw(action.id)}
          disabled={isDeleted}
          className="p-1 rounded text-zinc-400 hover:text-white hover:bg-surface-50 disabled:opacity-20 transition cursor-pointer"
          title="Rotate +90°"
        >
          <RotateCw className="w-3.5 h-3.5" />
        </button>

        {onDuplicate && (
          <button
            onClick={() => onDuplicate(action.id)}
            disabled={isDeleted}
            className="p-1 rounded text-zinc-400 hover:text-white hover:bg-surface-50 disabled:opacity-20 transition cursor-pointer"
            title="Duplicate page"
          >
            <Copy className="w-3.5 h-3.5" />
          </button>
        )}

        <button
          onClick={() => onToggleDelete(action.id)}
          className={`p-1 rounded transition cursor-pointer ${
            isDeleted
              ? 'text-emerald-400 hover:bg-surface-50'
              : 'text-zinc-400 hover:text-rose-400 hover:bg-surface-50'
          }`}
          title={isDeleted ? 'Restore' : 'Delete'}
        >
          {isDeleted ? <Undo2 className="w-3.5 h-3.5" /> : <Trash2 className="w-3.5 h-3.5" />}
        </button>

        <button
          onClick={() => onMove(action.id, 1)}
          disabled={isDeleted || !canMoveNext}
          className="p-1 rounded text-zinc-400 hover:text-white hover:bg-surface-50 disabled:opacity-20 transition cursor-pointer"
          title="Move page later"
        >
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
