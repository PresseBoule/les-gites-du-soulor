import type { ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { useAdmin } from '../contexts/AdminContext';
import { useIsMobile } from './ui/use-mobile';

/** On desktop and in the editor the original content stays fully visible. */
export function MobileDisclosure({ label, children }: { label: string; children: ReactNode }) {
  const isMobile = useIsMobile();
  const { isAdminMode } = useAdmin();
  if (!isMobile || isAdminMode) return <>{children}</>;

  return (
    <details className="group/disclosure rounded-xl border border-white/15 bg-white/5">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 px-4 py-2.5 text-sm font-medium text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white [&::-webkit-details-marker]:hidden">
        {label}
        <ChevronDown aria-hidden="true" size={18} className="shrink-0 text-[#c4a574] transition-transform group-open/disclosure:rotate-180 motion-reduce:transition-none" />
      </summary>
      <div className="px-4 pb-4 pt-2">{children}</div>
    </details>
  );
}
