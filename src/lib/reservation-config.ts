export function reservationMinutes(value: string | undefined, fallback: number) {
  if (!value?.trim()) return fallback;
  const minutes = Number(value);
  if (!Number.isInteger(minutes) || minutes < 15 || minutes > 1440) throw new Error("El plazo de reserva debe estar entre 15 y 1440 minutos.");
  return minutes;
}
export const initialReservationMinutes = () => reservationMinutes(process.env.STORE_RESERVATION_MINUTES, 1440);
export const paymentReservationMinutes = () => reservationMinutes(process.env.PAYMENT_RESERVATION_MINUTES, 120);
