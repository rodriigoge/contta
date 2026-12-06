import { fireEvent, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';
import { HideValuesButton, Money } from '../components';
import { PrivacyProvider, usePrivacy } from '../privacy';

const mockStore = new Map<string, string>();
jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: {
    getItemSync: (key: string) => mockStore.get(key) ?? null,
    setItemSync: (key: string, value: string) => mockStore.set(key, value),
  },
}));

function Sample() {
  const { money } = usePrivacy();
  return (
    <>
      <HideValuesButton color="#000" />
      <Money value={1234.56} />
      <Text>{money(-58.9)}</Text>
    </>
  );
}

beforeEach(() => mockStore.clear());

it('hides and shows every amount, and remembers the choice', async () => {
  await render(
    <PrivacyProvider>
      <Sample />
    </PrivacyProvider>,
  );
  expect(screen.getByText('−R$ 58,90')).toBeTruthy();
  expect(screen.getByLabelText('1.234 reais e 56 centavos')).toBeTruthy();

  await fireEvent.press(screen.getByLabelText('Ocultar valores'));
  expect(screen.queryByText('−R$ 58,90')).toBeNull();
  expect(screen.getAllByText('R$ ••••')).toHaveLength(2);
  expect(screen.getByLabelText('Valor oculto')).toBeTruthy();
  expect(mockStore.get('contta.hideValues')).toBe('on');

  await fireEvent.press(screen.getByLabelText('Mostrar valores'));
  expect(screen.getByText('−R$ 58,90')).toBeTruthy();
  expect(mockStore.get('contta.hideValues')).toBe('off');
});

it('opens hidden when it was left hidden', async () => {
  mockStore.set('contta.hideValues', 'on');
  await render(
    <PrivacyProvider>
      <Sample />
    </PrivacyProvider>,
  );
  expect(screen.getByLabelText('Mostrar valores')).toBeTruthy();
  expect(screen.getByLabelText('Valor oculto')).toBeTruthy();
});
