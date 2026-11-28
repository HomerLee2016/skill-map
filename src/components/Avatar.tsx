import { parseAvatar } from '../services/userProfile';

/** A round avatar: emoji, uploaded picture, or a person outline when none is chosen. */
export function Avatar({ avatar, size = 26, className = '' }: { avatar: string; size?: number; className?: string }) {
  const view = parseAvatar(avatar);
  const style = { width: size, height: size, fontSize: Math.round(size * 0.58) };
  return (
    <span className={`avatar ${className}`.trim()} style={style} aria-hidden="true">
      {view.kind === 'emoji' ? view.emoji : null}
      {view.kind === 'image' ? <img src={view.src} alt="" width={size} height={size} /> : null}
      {view.kind === 'none' ? (
        <svg viewBox="0 0 24 24" width={Math.round(size * 0.62)} height={Math.round(size * 0.62)} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="8" r="4" />
          <path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7" />
        </svg>
      ) : null}
    </span>
  );
}
