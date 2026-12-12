'use client';

import { useState } from 'react';
import { Check, Copy, FileSpreadsheet } from 'lucide-react';

export interface SheetRow {
  tier: string;
  platform: string;
  title: string;
  url: string;
  description: string;
  status: string;
}

export function CopySheetButton({
  rows,
  mode = 'tsv',
  label,
}: {
  rows: SheetRow[];
  mode?: 'tsv' | 'csv';
  label?: string;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    const header = ['Tier', 'Platform', 'Title', 'URL', 'Description', 'Status'];
    const sep = mode === 'tsv' ? '\t' : ',';
    const sanitize = (val: string) => {
      const clean = (val || '').replace(/[\r\n\t]+/g, ' ').trim();
      if (mode === 'csv') {
        return `"${clean.replace(/"/g, '""')}"`;
      }
      return clean;
    };

    const lines = [
      header.join(sep),
      ...rows.map((r) =>
        [
          sanitize(r.tier),
          sanitize(r.platform),
          sanitize(r.title),
          sanitize(r.url),
          sanitize(r.description),
          sanitize(r.status),
        ].join(sep)
      ),
    ];

    await navigator.clipboard.writeText(lines.join('\n'));
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100"
    >
      {copied ? (
        <>
          <Check className="h-3.5 w-3.5 text-emerald-600" />
          Copied {mode.toUpperCase()} for Google Sheets!
        </>
      ) : (
        <>
          {mode === 'tsv' ? (
            <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" />
          ) : (
            <Copy className="h-3.5 w-3.5 text-emerald-700" />
          )}
          {label || `Copy ${mode.toUpperCase()} for Google Sheets`}
        </>
      )}
    </button>
  );
}
