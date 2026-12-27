import { Linking } from 'react-native';

const sello = (iso: string) => new Date(iso).toISOString().replace(/[-:]|\.\d{3}/g, '');

/** Abre Google Calendar con la cita ya escrita; la persona decide si la guarda. No lleva el motivo de la consulta. */
export function abrirCalendario({ titulo, inicio, fin, lugar }: { titulo: string; inicio: string; fin: string; lugar: string }) {
  const p = new URLSearchParams({ action: 'TEMPLATE', text: titulo, dates: `${sello(inicio)}/${sello(fin)}`, location: lugar });
  void Linking.openURL(`https://calendar.google.com/calendar/render?${p}`);
}
