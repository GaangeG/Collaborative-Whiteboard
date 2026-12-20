'use client';

import { useBoardStore } from '@/store/useBoardStore';
import { useTranslation } from '@/store/useLanguageStore';
import { TemplateId } from '@/utils/boardTemplates';
import { LayoutTemplate, X, ArrowRight } from 'lucide-react';

function TemplatePreview({ id }: { id: TemplateId }) {
  switch (id) {
    case 'kanban':
      return (
        <svg viewBox="0 0 180 96" className="w-full h-24 rounded-xl bg-stone-50 border border-zinc-200/80">
          <rect x="12" y="12" width="46" height="72" rx="6" fill="#ffffff" stroke="#cbd5e1" strokeWidth="1.5" />
          <rect x="12" y="12" width="46" height="14" rx="5" fill="#bae6fd" />
          <rect x="18" y="32" width="34" height="16" rx="3" fill="#fef08a" />
          <rect x="18" y="54" width="34" height="16" rx="3" fill="#fef08a" />
          <rect x="67" y="12" width="46" height="72" rx="6" fill="#ffffff" stroke="#cbd5e1" strokeWidth="1.5" />
          <rect x="67" y="12" width="46" height="14" rx="5" fill="#fde68a" />
          <rect x="73" y="32" width="34" height="18" rx="3" fill="#fed7aa" />
          <rect x="122" y="12" width="46" height="72" rx="6" fill="#ffffff" stroke="#cbd5e1" strokeWidth="1.5" />
          <rect x="122" y="12" width="46" height="14" rx="5" fill="#bbf7d0" />
          <rect x="128" y="32" width="34" height="18" rx="3" fill="#bbf7d0" />
        </svg>
      );
    case 'swot':
      return (
        <svg viewBox="0 0 180 96" className="w-full h-24 rounded-xl bg-stone-50 border border-zinc-200/80">
          <rect x="14" y="10" width="72" height="35" rx="6" fill="#ecfdf5" stroke="#10b981" strokeWidth="1.5" />
          <rect x="94" y="10" width="72" height="35" rx="6" fill="#fff1f2" stroke="#f43f5e" strokeWidth="1.5" />
          <rect x="14" y="51" width="72" height="35" rx="6" fill="#f0f9ff" stroke="#0ea5e9" strokeWidth="1.5" />
          <rect x="94" y="51" width="72" height="35" rx="6" fill="#fffbeb" stroke="#f59e0b" strokeWidth="1.5" />
          <rect x="22" y="21" width="42" height="14" rx="3" fill="#a7f3d0" />
          <rect x="102" y="21" width="42" height="14" rx="3" fill="#fecdd3" />
          <rect x="22" y="62" width="42" height="14" rx="3" fill="#bae6fd" />
          <rect x="102" y="62" width="42" height="14" rx="3" fill="#fde68a" />
        </svg>
      );
    case 'flowchart':
      return (
        <svg viewBox="0 0 180 96" className="w-full h-24 rounded-xl bg-stone-50 border border-zinc-200/80">
          <rect x="66" y="8" width="48" height="14" rx="5" fill="#ccfbf1" stroke="#0d9488" strokeWidth="1.5" />
          <line x1="90" y1="22" x2="90" y2="30" stroke="#71717a" strokeWidth="1.5" />
          <rect x="64" y="30" width="52" height="14" rx="2" fill="#dbeafe" stroke="#2563eb" strokeWidth="1.5" />
          <line x1="90" y1="44" x2="90" y2="51" stroke="#71717a" strokeWidth="1.5" />
          <polygon points="90,51 112,62 90,73 68,62" fill="#fef3c7" stroke="#d97706" strokeWidth="1.5" />
          <line x1="68" y1="62" x2="42" y2="75" stroke="#16a34a" strokeWidth="1.5" />
          <line x1="112" y1="62" x2="138" y2="75" stroke="#e11d48" strokeWidth="1.5" />
          <rect x="18" y="75" width="48" height="13" rx="4" fill="#dcfce7" stroke="#16a34a" strokeWidth="1.5" />
          <rect x="114" y="75" width="48" height="13" rx="4" fill="#ffe4e6" stroke="#e11d48" strokeWidth="1.5" />
        </svg>
      );
    case 'mindmap':
      return (
        <svg viewBox="0 0 180 96" className="w-full h-24 rounded-xl bg-stone-50 border border-zinc-200/80">
          <line x1="90" y1="48" x2="38" y2="24" stroke="#0284c7" strokeWidth="1.5" />
          <line x1="90" y1="48" x2="142" y2="24" stroke="#7c3aed" strokeWidth="1.5" />
          <line x1="90" y1="48" x2="38" y2="72" stroke="#059669" strokeWidth="1.5" />
          <line x1="90" y1="48" x2="142" y2="72" stroke="#d97706" strokeWidth="1.5" />
          <rect x="66" y="38" width="48" height="20" rx="8" fill="#18181b" />
          <rect x="16" y="14" width="44" height="18" rx="6" fill="#e0f2fe" stroke="#0284c7" strokeWidth="1.5" />
          <rect x="120" y="14" width="44" height="18" rx="6" fill="#ede9fe" stroke="#7c3aed" strokeWidth="1.5" />
          <rect x="16" y="64" width="44" height="18" rx="6" fill="#d1fae5" stroke="#059669" strokeWidth="1.5" />
          <rect x="120" y="64" width="44" height="18" rx="6" fill="#fef3c7" stroke="#d97706" strokeWidth="1.5" />
        </svg>
      );
    case 'retrospective':
      return (
        <svg viewBox="0 0 180 96" className="w-full h-24 rounded-xl bg-stone-50 border border-zinc-200/80">
          <rect x="12" y="12" width="46" height="72" rx="6" fill="#ffffff" stroke="#cbd5e1" strokeWidth="1.5" />
          <rect x="12" y="12" width="46" height="14" rx="5" fill="#bbf7d0" />
          <rect x="18" y="34" width="34" height="24" rx="3" fill="#bbf7d0" />
          <rect x="67" y="12" width="46" height="72" rx="6" fill="#ffffff" stroke="#cbd5e1" strokeWidth="1.5" />
          <rect x="67" y="12" width="46" height="14" rx="5" fill="#fde68a" />
          <rect x="73" y="34" width="34" height="24" rx="3" fill="#fef08a" />
          <rect x="122" y="12" width="46" height="72" rx="6" fill="#ffffff" stroke="#cbd5e1" strokeWidth="1.5" />
          <rect x="122" y="12" width="46" height="14" rx="5" fill="#c7d2fe" />
          <rect x="128" y="34" width="34" height="24" rx="3" fill="#ddd6fe" />
        </svg>
      );
  }
}

const TEMPLATE_IDS: TemplateId[] = ['kanban', 'swot', 'flowchart', 'mindmap', 'retrospective'];

export default function TemplatesModal() {
  const isTemplatesModalOpen = useBoardStore((state) => state.isTemplatesModalOpen);
  const setTemplatesModalOpen = useBoardStore((state) => state.setTemplatesModalOpen);
  const requestInsertTemplate = useBoardStore((state) => state.requestInsertTemplate);
  const boardRole = useBoardStore((state) => state.boardRole);
  const { t } = useTranslation();

  if (!isTemplatesModalOpen || boardRole === 'viewer') return null;

  return (
    <div
      className="fixed inset-0 z-[2000] bg-zinc-950/50 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) setTemplatesModalOpen(false);
        e.stopPropagation();
      }}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === 'Escape') setTemplatesModalOpen(false);
      }}
    >
      <div className="bg-white rounded-3xl shadow-2xl border border-zinc-200/90 w-full max-w-2xl max-h-[86vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-zinc-100 bg-stone-50/80 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-zinc-900 text-white flex items-center justify-center shadow-sm">
              <LayoutTemplate size={18} className="text-teal-400" />
            </div>
            <div>
              <h2 className="text-base font-bold tracking-tight text-zinc-900">
                {t.templates.modalTitle}
              </h2>
              <p className="text-xs text-zinc-500">{t.templates.modalSubtitle}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setTemplatesModalOpen(false)}
            className="w-8 h-8 rounded-xl text-zinc-400 hover:text-zinc-800 hover:bg-zinc-200/60 flex items-center justify-center transition-colors cursor-pointer"
            title={t.common.close}
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-6 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-4">
          {TEMPLATE_IDS.map((id) => {
            const item = t.templates.items[id];
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  requestInsertTemplate(id);
                  setTemplatesModalOpen(false);
                }}
                className="group text-left p-3.5 rounded-2xl border border-zinc-200/90 hover:border-teal-500/80 hover:shadow-md bg-white transition-all flex flex-col gap-3 cursor-pointer"
              >
                <TemplatePreview id={id} />
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-zinc-900 group-hover:text-teal-700 transition-colors">
                      {item.title}
                    </h3>
                    <p className="text-xs text-zinc-500 mt-0.5 leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                  <span className="w-7 h-7 rounded-xl bg-stone-100 group-hover:bg-teal-600 group-hover:text-white text-zinc-500 flex items-center justify-center shrink-0 transition-colors mt-0.5">
                    <ArrowRight size={14} />
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
