import { fireEvent, render, screen } from '@testing-library/preact';
import { beforeEach, describe, expect, it } from 'vitest';
import { mode } from '../../src/app/state';
import { ModeSwitcher } from '../../src/ui/components/ModeSwitcher';

describe('ModeSwitcher', () => {
  beforeEach(() => {
    mode.value = 'anatomy';
  });

  it('marks the active mode and switches on click', async () => {
    render(<ModeSwitcher />);
    expect(screen.getByRole('button', { name: 'Anatomy' }).getAttribute('aria-pressed')).toBe(
      'true',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Disorders' }));
    expect(mode.value).toBe('disorders');
    expect(
      (await screen.findByRole('button', { name: 'Disorders' })).getAttribute('aria-pressed'),
    ).toBe('true');
  });
});
