import { IconCheck, IconCircle } from '@tabler/icons-react';
import { passwordChecks } from '@dunari/core/lib/password';
import { ICON_SIZE } from '../../theme';

export function PasswordChecklist({ password }: { password: string }) {
  return (
    <ul className="dunari-checklist">
      {passwordChecks(password).map((check) => (
        <li key={check.label} data-met={check.met || undefined}>
          {check.met ? (
            <IconCheck aria-hidden size={ICON_SIZE.xs} />
          ) : (
            <IconCircle aria-hidden size={ICON_SIZE.xs} />
          )}
          {check.label}
        </li>
      ))}
    </ul>
  );
}
