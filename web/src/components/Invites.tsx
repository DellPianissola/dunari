import { useEffect, useState } from 'react';
import { Button } from '@mantine/core';
import type { CreatedInvite, SpaceView } from '@dunari/contracts/spaces';
import { createInvite } from '@dunari/core/api/spaces';
import { useRequest } from '@dunari/core/api/useRequest';
import {
  inviteLink,
  isFullSpace,
  MEMBER_TEXTS,
  writtenCode,
} from '@dunari/core/lib/members';
import { useResizeMotion } from '../motion/useResizeMotion';
import { Info } from './Info';
import { Problem } from './Problem';

type Copied = 'code' | 'link';

const COPIED_MS = 2000;

export function Invites({ space }: { space: SpaceView }) {
  const [created, setCreated] = useState<CreatedInvite | null>(null);
  const [copied, setCopied] = useState<Copied | null>(null);
  const { busy, error, run } = useRequest();
  const { anchor, remember } = useResizeMotion<HTMLDivElement>(
    created !== null,
  );

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(null), COPIED_MS);
    return () => clearTimeout(timer);
  }, [copied]);

  const create = () =>
    run(async () => {
      const invite = await createInvite(space.id);
      remember();
      setCreated(invite);
      setCopied(null);
    });

  const copy = (what: Copied, text: string) =>
    navigator.clipboard.writeText(text).then(
      () => setCopied(what),
      () => undefined,
    );

  return (
    <section aria-label={MEMBER_TEXTS.invite}>
      <div>
        <div ref={anchor} className="dunari-section-head">
          <div className="dunari-explained">
            <p className="dunari-eyebrow">{MEMBER_TEXTS.invite}</p>
            <Info about={MEMBER_TEXTS.invite} text={MEMBER_TEXTS.inviteLead} />
          </div>
          {!isFullSpace(space) && (
            <Button
              variant={created ? 'default' : 'filled'}
              size="compact-md"
              disabled={busy}
              onClick={() => void create()}
            >
              {MEMBER_TEXTS.newInvite}
            </Button>
          )}
        </div>
        {created && (
          <div className="dunari-invite">
            <div className="dunari-goal-preview" data-ready>
              <output
                key={created.id}
                className="dunari-invite-code"
                aria-label={MEMBER_TEXTS.inviteCode}
              >
                {writtenCode(created.code)}
              </output>
              {'clipboard' in navigator && (
                <Button.Group>
                  <Button
                    variant="default"
                    size="compact-md"
                    onClick={() => void copy('code', writtenCode(created.code))}
                  >
                    {copied === 'code'
                      ? MEMBER_TEXTS.copied
                      : MEMBER_TEXTS.copy}
                  </Button>
                  <Button
                    variant="default"
                    size="compact-md"
                    onClick={() =>
                      void copy(
                        'link',
                        inviteLink(window.location.origin, created.code),
                      )
                    }
                  >
                    {copied === 'link'
                      ? MEMBER_TEXTS.linkCopied
                      : MEMBER_TEXTS.copyLink}
                  </Button>
                </Button.Group>
              )}
            </div>
            <p className="dunari-caption">{MEMBER_TEXTS.inviteOnce}</p>
          </div>
        )}
      </div>
      {isFullSpace(space) && (
        <p className="dunari-caption">{MEMBER_TEXTS.full}</p>
      )}
      <Problem text={error} />
    </section>
  );
}
