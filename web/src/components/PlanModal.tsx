import { useEffect, useState } from 'react';
import { Button, Modal } from '@mantine/core';
import { IconCheck } from '@tabler/icons-react';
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
import { ICON_SIZE } from '../theme';
import { ModalSteps } from './ModalSteps';
import { Problem } from './Problem';
import { Traveler } from './Traveler';

type Step =
  { kind: 'plan' } | { kind: 'pay'; offer: PlanOffer } | { kind: 'cancel' };

const PLAN: Step = { kind: 'plan' };
const HERO_SIZE = 72;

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
  const { planName, status, renews, paying, offers } = planStatus(subscription);

  return (
    <div className="dunari-form">
      <div className="dunari-plan-hero">
        <Traveler size={HERO_SIZE} />
        <div>
          <strong>{paying ? planName : PLAN_TEXTS.pitch}</strong>
          {paying && status && <small>{status}</small>}
          <ul>
            {PLAN_TEXTS.benefits.map((benefit) => (
              <li key={benefit}>
                <IconCheck aria-hidden size={ICON_SIZE.sm} />
                {benefit}
              </li>
            ))}
          </ul>
        </div>
      </div>
      {!waiting && offers.length > 0 && (
        <ul className="dunari-plan-offers" aria-label={PLAN_TEXTS.title}>
          {offers.map((offer) => (
            <li key={offer.plan} data-featured={offer.featured || undefined}>
              {offer.saving && (
                <span className="dunari-plan-badge">{offer.saving}</span>
              )}
              <span className="dunari-plan-name">{offer.name}</span>
              <span className="dunari-plan-price">
                {offer.was && <s>{offer.was}</s>}
                <strong>{offer.amount}</strong>
                <small>{offer.cycle}</small>
              </span>
              {offer.perMonth && (
                <small className="dunari-plan-note">{offer.perMonth}</small>
              )}
              <Button
                fullWidth
                variant={offer.featured ? 'filled' : 'default'}
                aria-label={`${PLAN_TEXTS.subscribe}: ${offer.name}`}
                disabled={busy}
                onClick={() => onStep({ kind: 'pay', offer })}
              >
                {PLAN_TEXTS.subscribe}
              </Button>
            </li>
          ))}
        </ul>
      )}
      {renews && (
        <button
          type="button"
          className="dunari-link dunari-plan-cancel"
          disabled={busy}
          onClick={() => onStep({ kind: 'cancel' })}
        >
          {PLAN_TEXTS.cancel}
        </button>
      )}
      {waiting && (
        <p role="status" className="dunari-caption">
          {returned ? PLAN_TEXTS.paid : PLAN_TEXTS.waiting}
        </p>
      )}
      {guideOff && paying && (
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
      title={PLAN_TEXTS.title}
      size="lg"
      centered
    >
      <Steps guideOff={guideOff} onPaid={onPaid} />
    </Modal>
  );
}
