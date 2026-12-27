import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { useState } from 'react';
import { AccessibilityInfo, Text } from 'react-native';
import { MOTION } from '../../../brand/theme';
import { animateInJs, shiftOf } from '../../testing/motion';
import { inScreen } from '../../testing/render';
import { Flow } from './Flow';
import * as rowPlaces from './rowPlaces';
import {
  Sheet,
  SHEET_CARD_ID,
  SHEET_FOOTER_ID,
  SHEET_GAP_ID,
  SheetFooter,
} from './Sheet';

const reduceMotion = jest.mocked(AccessibilityInfo.isReduceMotionEnabled);

const sheet = (visible: boolean, title = 'Editar gasto') =>
  inScreen(
    <Sheet visible={visible} title={title} onClose={jest.fn()}>
      <Text>{`corpo de ${title}`}</Text>
    </Sheet>,
  );
const pass = (ms: number) =>
  act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
  });

beforeEach(() => {
  animateInJs();
  jest.useFakeTimers();
  reduceMotion.mockResolvedValue(false);
});
afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
  reduceMotion.mockResolvedValue(true);
});

describe('Sheet', () => {
  it('leaves with what it was showing and only then goes away', async () => {
    await render(sheet(true));
    await pass(MOTION.duration.slow * 2);
    await screen.rerender(sheet(false, 'Novo gasto'));
    expect(screen.getByText('corpo de Editar gasto')).toBeOnTheScreen();
    expect(screen.queryByText('corpo de Novo gasto')).toBeNull();

    await pass(MOTION.duration.base * 2);
    expect(screen.queryByText('corpo de Editar gasto')).toBeNull();
  });

  it('stays when it is opened again on its way out', async () => {
    await render(sheet(true));
    await pass(MOTION.duration.slow * 2);
    await screen.rerender(sheet(false));
    await pass(MOTION.duration.base / 2);
    await screen.rerender(sheet(true, 'Novo gasto'));
    await pass(MOTION.duration.slow * 2);
    expect(screen.getByText('corpo de Novo gasto')).toBeOnTheScreen();
  });

  it('ignores the back button on its way out', async () => {
    const backs = () =>
      screen.container
        .queryAll((node) => node.props.visible && node.props.transparent)
        .map((node) => node.props.onRequestClose);
    await render(sheet(true));
    await pass(MOTION.duration.slow * 2);
    expect(backs()).toEqual([expect.any(Function)]);
    await screen.rerender(sheet(false));
    expect(backs()).toEqual([undefined]);
  });

  describe('between steps', () => {
    const SHORT = 200;
    const TALL = 500;
    const at = (step: string) =>
      inScreen(
        <Sheet visible title="Conta" step={step} onClose={jest.fn()}>
          <Text>{step}</Text>
        </Sheet>,
      );
    const shift = () => shiftOf(screen.getByTestId(SHEET_CARD_ID).props.style);
    const turn = async (from: number, to: number, next = '2') => {
      const placeOf = jest
        .spyOn(rowPlaces, 'placeOf')
        .mockReturnValue({ top: 0, height: from });
      await render(at('1'));
      await pass(1);
      await fireEvent(screen.getByTestId(SHEET_CARD_ID), 'layout', {
        nativeEvent: { layout: { height: from } },
      });
      await pass(MOTION.duration.slow * 2);
      expect(shift()).toBe(0);
      placeOf.mockReturnValue({ top: 0, height: to });
      await screen.rerender(at(next));
    };

    it('grows in the same pass when a list inside it changes by itself', async () => {
      function Lines() {
        const [lines, setLines] = useState(['luz']);
        return (
          <>
            <Text onPress={() => setLines([...lines, 'gás'])}>mais</Text>
            <Flow>
              {lines.map((line) => (
                <Text key={line}>{line}</Text>
              ))}
            </Flow>
          </>
        );
      }
      const placeOf = jest
        .spyOn(rowPlaces, 'placeOf')
        .mockReturnValue({ top: 0, height: SHORT });
      await render(
        inScreen(
          <Sheet visible title="Conta" onClose={jest.fn()}>
            <Lines />
          </Sheet>,
        ),
      );
      await pass(1);
      await fireEvent(screen.getByTestId(SHEET_CARD_ID), 'layout', {
        nativeEvent: { layout: { height: SHORT } },
      });
      await pass(MOTION.duration.slow * 2);

      placeOf.mockReturnValue({ top: 0, height: TALL });
      await fireEvent.press(screen.getByText('mais'));
      expect(shift()).toBeCloseTo(TALL - SHORT, 0);
    });

    it('keeps the footer where it was while the card moves under it', async () => {
      const placeOf = jest
        .spyOn(rowPlaces, 'placeOf')
        .mockReturnValue({ top: 0, height: SHORT });
      const withFooter = (lines: number) =>
        inScreen(
          <Sheet visible title="Conta" onClose={jest.fn()}>
            <Text>{lines}</Text>
            <SheetFooter>
              <Text>Salvar</Text>
            </SheetFooter>
          </Sheet>,
        );
      await render(withFooter(1));
      await pass(1);
      await fireEvent(screen.getByTestId(SHEET_CARD_ID), 'layout', {
        nativeEvent: { layout: { height: SHORT } },
      });
      await pass(MOTION.duration.slow * 2);

      placeOf.mockReturnValue({ top: 0, height: TALL });
      await screen.rerender(withFooter(2));
      const footer = shiftOf(screen.getByTestId(SHEET_FOOTER_ID).props.style);
      expect(shift()).toBeCloseTo(TALL - SHORT, 0);
      expect(shift() + footer).toBeCloseTo(0, 0);
    });

    it('grows too when the content changes inside a step', async () => {
      await turn(SHORT, TALL, '1');
      expect(shift()).toBeCloseTo(TALL - SHORT, 0);

      await pass(MOTION.duration.slow * 2);
      expect(shift()).toBe(0);
    });

    it('grows from the height it had', async () => {
      await turn(SHORT, TALL);
      expect(shift()).toBeCloseTo(TALL - SHORT, 0);
      expect(screen.queryByTestId(SHEET_GAP_ID)).toBeNull();

      await pass(MOTION.duration.slow * 2);
      expect(shift()).toBe(0);
    });

    it('shrinks without showing what is behind it', async () => {
      await turn(TALL, SHORT);
      expect(shift()).toBeCloseTo(SHORT - TALL, 0);
      expect(screen.getByTestId(SHEET_GAP_ID)).toHaveStyle({
        height: TALL - SHORT,
      });

      await pass(MOTION.duration.slow * 2);
      expect(shift()).toBe(0);
      expect(screen.queryByTestId(SHEET_GAP_ID)).toBeNull();
    });

    it('takes the new height at once when the system asks for less motion', async () => {
      reduceMotion.mockResolvedValue(true);
      await turn(SHORT, TALL);
      expect(shift()).toBe(0);
    });
  });

  it('goes away at once when the system asks for less motion', async () => {
    reduceMotion.mockResolvedValue(true);
    await render(sheet(true));
    await pass(1);
    await screen.rerender(sheet(false));
    expect(screen.queryByText('corpo de Editar gasto')).toBeNull();
  });
});
