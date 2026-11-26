import React from 'react';
import { X, Layers } from 'lucide-react';
import { PortfolioItem } from '../types';
import { PortfolioForm } from './PortfolioForm';

interface PortfolioModalProps {
  isOpen: boolean;
  onClose: () => void;
  itemToEdit?: PortfolioItem | null;
}

export const PortfolioModal: React.FC<PortfolioModalProps> = ({
  isOpen,
  onClose,
  itemToEdit,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
      style={{ backgroundColor: 'rgba(20, 18, 15, 0.72)' }}
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-4xl max-h-[94vh] overflow-y-auto border border-rule my-auto"
        style={{ backgroundColor: 'var(--paper)', borderRadius: 0, color: 'var(--ink)' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Bar Studio */}
        <div className="flex items-center justify-between gap-4 px-5 sm:px-7 py-4 border-b border-rule bg-paper-2 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 border border-rule bg-paper flex items-center justify-center shrink-0">
              <Layers className="w-4 h-4 text-ink" />
            </div>
            <div className="min-w-0">
              <h3 className="font-serif font-bold text-xl text-ink leading-tight truncate">
                {itemToEdit ? `Edit: ${itemToEdit.title}` : 'Tambah Karya Baru'}
              </h3>
              <p className="label-mono text-xs text-ink-2 truncate">
                {itemToEdit
                  ? 'Perbarui media, kategori, atau tampilan di beranda.'
                  : 'Seret file langsung, tempel link YouTube, atau unggah dari perangkat.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 border border-rule bg-paper flex items-center justify-center text-ink hover:bg-ink hover:text-paper transition-colors duration-150 cursor-pointer shrink-0"
            aria-label="Tutup"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Workspace Form */}
        <div className="p-5 sm:p-7">
          <PortfolioForm itemToEdit={itemToEdit} onSuccess={onClose} onCancel={onClose} />
        </div>
      </div>
    </div>
  );
};
