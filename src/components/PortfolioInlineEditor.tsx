import React from 'react';
import { X, Layers, Maximize2 } from 'lucide-react';
import { PortfolioItem } from '../types';
import { PortfolioForm } from './PortfolioForm';

interface PortfolioInlineEditorProps {
  item: PortfolioItem;
  onClose: () => void;
  onOpenModal?: () => void;
}

export const PortfolioInlineEditor: React.FC<PortfolioInlineEditorProps> = ({
  item,
  onClose,
  onOpenModal,
}) => {
  return (
    <div
      className="mt-3 p-4 sm:p-5 border border-rule transition-colors duration-150"
      style={{ backgroundColor: 'var(--paper-2)', borderRadius: 0, color: 'var(--ink)' }}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 mb-4 border-b border-rule">
        <div className="flex items-center gap-2.5">
          <span
            className="flex items-center justify-center w-7 h-7 border border-rule"
            style={{ backgroundColor: 'var(--paper)' }}
          >
            <Layers className="w-3.5 h-3.5 text-ink" />
          </span>
          <div>
            <span className="label-mono text-xs text-ink font-bold block">
              Edit Cepat: {item.title}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {onOpenModal && (
            <button
              type="button"
              onClick={onOpenModal}
              className="p-1.5 text-ink hover:text-ink-2 cursor-pointer bg-transparent border-none"
              title="Buka di jendela penuh"
            >
              <Maximize2 className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-ink hover:text-ink-2 cursor-pointer bg-transparent border-none"
            title="Tutup"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <PortfolioForm itemToEdit={item} onSuccess={onClose} onCancel={onClose} compact />
    </div>
  );
};
