// Test dei quattro pulsanti di voto: sottotitoli in italiano, voto al clic, stato disabilitato.
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import '../../i18n';
import { RatingBar } from './RatingBar';

describe('RatingBar', () => {
  it('mostra i quattro voti con il sottotitolo', () => {
    render(<RatingBar onRate={() => {}} disabled={false} />);
    expect(screen.getByText('Di nuovo')).toBeTruthy();
    expect(screen.getByText('di nuovo')).toBeTruthy();
    expect(screen.getByText('la so poco')).toBeTruthy();
    expect(screen.getByText('abbastanza')).toBeTruthy();
    expect(screen.getByText('subito')).toBeTruthy();
  });

  it('registra il voto del pulsante premuto', () => {
    const onRate = vi.fn();
    render(<RatingBar onRate={onRate} disabled={false} />);
    fireEvent.click(screen.getByRole('button', { name: /Bene/ }));
    expect(onRate).toHaveBeenCalledWith(3);
  });

  it('non registra nulla quando è disabilitata', () => {
    const onRate = vi.fn();
    render(<RatingBar onRate={onRate} disabled />);
    const buttons = screen.getAllByRole('button');
    expect(buttons.every((b) => (b as HTMLButtonElement).disabled)).toBe(true);
    fireEvent.click(buttons[0]!);
    expect(onRate).not.toHaveBeenCalled();
  });
});
