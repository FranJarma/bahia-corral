export function reservationDisplayTitle(unitName: string, guestName: string): string {
  return `Reserva ${unitName.trim()} - ${guestName.trim()}`.replace(/\s+/g, ' ');
}
