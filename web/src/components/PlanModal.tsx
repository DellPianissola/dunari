import { useEffect, useState } from 'react';
import { Button, Modal } from '@mantine/core';
import {
  type SubscriptionActions,
  useSubscription,
} from '@dunari/core/api/useSubscription';
import { ACCOUNT_TEXTS } from '@dunari/core/lib/account';
import {
  paidCheckoutReturn,
  PLAN_TEXTS,
  type PlanOffer,
  planStatus,
} from '@dunari/core/lib/plans';
import { SCREEN_TEXTS } from '@dunari/core/lib/screens';
import { forgetCheckoutReturn, openPaymentTab } from '../paymentTab';
import { Info } from './Info';
import { ModalSteps } from './ModalSteps';
import { Problem } from './Problem';

type Step =
  { kind: 'plan' } | { kind: 'pay'; offer: PlanOffer } | { kind: 'cancel' };

const PLAN: Step = { kind: 'plan' };

function Overview({
  actions,
  returned,
  guideOff,
  onStep,
}: {
  actions: SubscriptionActions;
  returned: boolean;
  guideOff: boolean;
  onStep(step: Step): void;
}) {
  const { subscription, busy, error, waiting } = actions;
  if (!subscription) {
    return (
      <div className="dunari-form">
        <Problem text={error} />
        {error && (
          <div className="dunari-modal-footer">
            <Button variant="default" onClick={actions.reload}>
              {ACCOUNT_TEXTS.retry}
            </Button>
          </div>
        )}
      </div>
    );
  }
  const { planName, status, renews, offers } = planStatus(subscription);

  return (
    <div className="dunari-form">
      <ul className="dunari-plain-rows" aria-label={PLAN_TEXTS.title}>
        <li>
          <span>
            <span className="dunari-ledger-name">
              <strong>{planName}</strong>
              {status && <small>{status}</small>}
            </span>
          </span>
          {renews && (
            <button
              type="button"
              className="dunari-link"
              disabled={busy}
              onClick={() => onStep({ kind: 'cancel' })}
            >
              {PLAN_TEXTS.cancel}
            </button>
          )}
        </li>
        {!waiting &&
          offers.map((offer) => (
            <li key={offer.plan}>
              <span>
                <span className="dunari-ledger-name">
                  <strong>
                    {offer.name} · {offer.price}
                  </strong>
                  {offer.saving && <small>{offer.saving}</small>}
                </span>
              </span>
              <button
                type="button"
                className="dunari-link"
                aria-label={`${PLAN_TEXTS.subscribe}: ${offer.name}`}
                disabled={busy}
                onClick={() => onStep({ kind: 'pay', offer })}
              >
                {PLAN_TEXTS.subscribe}
              </button>
            </li>
          ))}
      </ul>
      {waiting && (
        <p role="status" className="dunari-caption">
          {returned ? PLAN_TEXTS.paid : PLAN_TEXTS.waiting}
        </p>
      )}
      {guideOff && subscription.plan !== 'FREE' && (
        <p role="status" className="dunari-caption">
          {PLAN_TEXTS.guideOff}
        </p>
      )}
      <Problem text={error} />
    </div>
  );
}

function Steps({ guideOff, onPaid }: { guideOff: boolean; onPaid(): void }) {
  const [returned] = useState(() => paidCheckoutReturn(window.location.search));
  const [paidNow, setPaidNow] = useState(false);
  const actions = useSubscription({
    openPayment: openPaymentTab,
    awaitingPayment: returned,
    onPaid: () => {
      setPaidNow(true);
      onPaid();
    },
  });
  const [step, setStep] = useState<Step>(PLAN);
  const back = () => setStep(PLAN);

  useEffect(forgetCheckoutReturn, []);

  return (
    <ModalSteps step={step.kind} depth={step.kind === 'plan' ? 0 : 1}>
      {step.kind === 'plan' && (
        <Overview
          actions={actions}
          returned={returned}
          guideOff={guideOff && !paidNow}
          onStep={setStep}
        />
      )}
      {step.kind === 'pay' && (
        <div className="dunari-form">
          <strong>
            {step.offer.name} · {step.offer.price}
          </strong>
          <p className="dunari-caption">{PLAN_TEXTS.payNotice}</p>
          <div className="dunari-modal-footer">
            <Button variant="default" onClick={back}>
              {SCREEN_TEXTS.back}
            </Button>
            <Button
              autoFocus
              onClick={() => {
                actions.subscribe(step.offer.plan);
                back();
              }}
            >
              {PLAN_TEXTS.goPay}
            </Button>
          </div>
        </div>
      )}
      {step.kind === 'cancel' && (
        <div className="dunari-form">
          <p className="dunari-caption">{PLAN_TEXTS.cancelMessage}</p>
          <div className="dunari-modal-footer">
            <Button variant="default" autoFocus onClick={back}>
              {SCREEN_TEXTS.back}
            </Button>
            <Button
              color="red"
              onClick={() => {
                actions.cancel();
                back();
              }}
            >
              {PLAN_TEXTS.cancel}
            </Button>
          </div>
        </div>
      )}
    </ModalSteps>
  );
}

export function PlanModal({
  opened,
  guideOff = false,
  onPaid,
  onClose,
}: {
  opened: boolean;
  guideOff?: boolean;
  onPaid(): void;
  onClose(): void;
}) {
  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={
        <span className="dunari-explained">
          {PLAN_TEXTS.title}
          <Info about={PLAN_TEXTS.title} text={PLAN_TEXTS.includes} />
        </span>
      }
      centered
    >
      <Steps guideOff={guideOff} onPaid={onPaid} />
    </Modal>
  );
}
