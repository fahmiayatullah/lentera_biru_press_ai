import { Fragment } from 'react';

interface VerifyTextProps {
  text: string;
  className?: string;
}

const VERIFY_TOKEN_REGEX = /(\[PERLU VERIFIKASI\])/g;

export function VerifyText({ text, className = '' }: VerifyTextProps) {
  const parts = text.split(VERIFY_TOKEN_REGEX);

  return (
    <div className={`whitespace-pre-wrap break-words ${className}`}>
      {parts.map((part, idx) =>
        part === '[PERLU VERIFIKASI]' ? (
          <span key={idx} className="verify-badge">
            [PERLU VERIFIKASI]
          </span>
        ) : (
          <Fragment key={idx}>{part}</Fragment>
        ),
      )}
    </div>
  );
}
