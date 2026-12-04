import { AlertTriangle, Info } from 'lucide-react';
import type { ReactNode } from 'react';
import { createTranslator } from '../i18n';
import { useAppStore } from '../store/use-app-store';

/**
 * Отображает предупреждения, рекомендации и справку по основным ползункам нейросети.
 */
export function AiTranscriptionGuide(): ReactNode {
  const locale = useAppStore((s) => s.locale);
  const { t } = createTranslator(locale);

  return (
    <>
      <div className="p-4 rounded border border-accent-red/45 bg-accent-red/10 space-y-2">
        <div className="flex items-center gap-2 text-accent-red font-bold text-sm">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{t('ai_warn_title')}</span>
        </div>
        <p className="text-accent-red/90 leading-relaxed">{t('ai_warn_thermal')}</p>
      </div>

      <div className="p-4 rounded border border-border-subtle bg-bg-primary space-y-1.5">
        <div className="flex items-center gap-1.5 text-accent-cyan font-bold">
          <Info className="w-4 h-4 shrink-0" />
          <span>{t('ai_tips_title')}</span>
        </div>
        <ul className="list-disc list-inside text-fg-secondary space-y-1 pl-1">
          <li>{t('ai_tip_1')}</li>
          <li>{t('ai_tip_2')}</li>
          <li>{t('ai_tip_3')}</li>
        </ul>
      </div>

      <div className="p-4 rounded border border-border-subtle bg-bg-primary space-y-2.5">
        <div className="flex items-center gap-1.5 text-accent-purple font-bold">
          <Info className="w-4 h-4 shrink-0" />
          <span>{t('ai_sliders_guide_title')}</span>
        </div>

        <ul className="list-disc list-inside text-fg-secondary space-y-1 pl-1">
          <li>{t('ai_slider_desc_onset')}</li>
          <li>{t('ai_slider_desc_frame')}</li>
          <li>{t('ai_slider_desc_len')}</li>
        </ul>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
          <div className="p-2.5 rounded border border-accent-orange/35 bg-accent-orange/10 space-y-1">
            <div className="font-bold text-accent-orange">{t('ai_case_too_many_title')}</div>
            <p className="text-fg-secondary leading-relaxed">{t('ai_case_too_many_desc')}</p>
          </div>
          <div className="p-2.5 rounded border border-accent-green/35 bg-accent-green/10 space-y-1">
            <div className="font-bold text-accent-green">{t('ai_case_too_few_title')}</div>
            <p className="text-fg-secondary leading-relaxed">{t('ai_case_too_few_desc')}</p>
          </div>
        </div>
      </div>
    </>
  );
}
